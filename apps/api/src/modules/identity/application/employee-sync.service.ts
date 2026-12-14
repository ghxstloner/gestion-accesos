import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DocumentType } from '@prisma/client';
import {
  BusinessRuleError,
  ConflictError,
} from '../../../common/domain/errors/domain-error';
import { normalizeDocumentNumber } from '../domain/entities/user.entity';
import {
  EMPLOYEE_REGISTRY,
  type EmployeeRegistryConnectionInfo,
  type EmployeeRegistryPort,
  type ExternalEmployeeRecord,
} from '../domain/employee-registry.port';
import {
  EMPLOYEE_USER_STORE,
  type EmployeeUserStorePort,
  type SyncedUserPatch,
} from '../domain/repositories/employee-user-store.port';

export type EmployeeSyncTrigger = 'manual' | 'scheduled';

export interface EmployeeSyncSummary {
  source: string;
  trigger: EmployeeSyncTrigger;
  company: { id: string; legalName: string };
  /** Records returned by Flow (active + inactive). */
  fetched: number;
  created: number;
  updated: number;
  /** Existing SGA users (created by hand) linked to their Flow record by cédula. */
  linked: number;
  deactivated: number;
  unchanged: number;
  /** Inactive employees without SGA user, or duplicate fichas of one cédula. */
  skipped: number;
  errors: Array<{ employeeNumber: string; message: string }>;
  startedAt: Date;
  finishedAt: Date;
}

export interface EmployeeSyncLastRun {
  trigger: EmployeeSyncTrigger | null;
  ok: boolean;
  startedAt: Date | null;
  finishedAt: Date;
  summary: EmployeeSyncSummary | null;
  error: string | null;
}

export interface EmployeeSyncStatus {
  source: string;
  /** FLOW_API_BASE_URL + FLOW_API_TOKEN present. */
  configured: boolean;
  /** FLOW_EMPLOYEES_COMPANY_ID or FLOW_EMPLOYEES_COMPANY_RUC present. */
  companyConfigured: boolean;
  scheduleEnabled: boolean;
  cron: string;
  running: boolean;
  message: string | null;
  lastRun: EmployeeSyncLastRun | null;
  connection?: {
    ok: boolean;
    info: EmployeeRegistryConnectionInfo | null;
    error: string | null;
  };
}

export const DEFAULT_EMPLOYEE_SYNC_CRON = '30 3 * * *';
export const AUDIT_SYNC_COMPLETED = 'users.hr_sync_completed';
export const AUDIT_SYNC_FAILED = 'users.hr_sync_failed';
const NOT_CONFIGURED_MESSAGE =
  'La sincronización con RR.HH. (Flow) no está configurada: defina FLOW_API_BASE_URL y FLOW_API_TOKEN en el servidor.';
/** Document types a Panamanian cédula can be stored under in SGA. */
const CEDULA_TYPES: DocumentType[] = ['NATIONAL_ID', 'RESIDENCE_ID'];

type Outcome =
  'created' | 'updated' | 'linked' | 'deactivated' | 'unchanged' | 'skipped';

/**
 * Cédulas `E-…` are issued to foreign residents ("cédula de extranjero"),
 * which SGA's login offers as "Carné de residencia". Everything else
 * (`8-…`, `PE-…`, `N-…` naturalised citizens, `SB-…`) is a national cédula.
 */
export function documentTypeForCedula(normalized: string): DocumentType {
  return /^E-/.test(normalized) ? 'RESIDENCE_ID' : 'NATIONAL_ID';
}

function clip(value: string | null | undefined, max: number): string | null {
  const v = (value ?? '').trim().replace(/\s+/g, ' ');
  return v ? v.slice(0, max) : null;
}

/** Deepest organisation level with a name (e.g. Departamento / Sección). */
export function departmentOf(record: ExternalEmployeeRecord): string | null {
  const named = record.organization.filter((o) => o.name.trim());
  return named.length ? clip(named[named.length - 1].name, 120) : null;
}

export function namesOf(record: ExternalEmployeeRecord): {
  firstName: string | null;
  lastName: string | null;
} {
  let first = clip(record.firstName, 100);
  let last = clip(record.lastName, 100);
  if ((!first || !last) && record.fullName.trim()) {
    const parts = record.fullName.trim().split(/\s+/);
    if (!first)
      first = clip(
        parts.slice(0, Math.max(1, parts.length - 1)).join(' '),
        100,
      );
    if (!last && parts.length > 1) last = clip(parts[parts.length - 1], 100);
  }
  return { firstName: first, lastName: last };
}

/**
 * When one cédula appears under several fichas (rehire, transfer), keep a
 * single canonical record: an active one first, then the latest hire date.
 */
export function pickCanonicalRecords(records: ExternalEmployeeRecord[]): {
  canonical: ExternalEmployeeRecord[];
  superseded: ExternalEmployeeRecord[];
} {
  const byDoc = new Map<string, ExternalEmployeeRecord[]>();
  const canonical: ExternalEmployeeRecord[] = [];
  for (const r of records) {
    const doc = normalizeDocumentNumber(r.document);
    if (!doc) {
      canonical.push(r);
      continue;
    }
    const list = byDoc.get(doc) ?? [];
    list.push(r);
    byDoc.set(doc, list);
  }
  const superseded: ExternalEmployeeRecord[] = [];
  for (const list of byDoc.values()) {
    const sorted = [...list].sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return (b.hireDate ?? '').localeCompare(a.hireDate ?? '');
    });
    canonical.push(sorted[0]);
    superseded.push(...sorted.slice(1));
  }
  return { canonical, superseded };
}

/**
 * Keeps AITSA collaborators synchronised from the HR system "Flow".
 *
 * Match: (`external_source`='FLOW', `external_employee_id`=ficha) first, then
 * cédula — users created by hand are linked, never duplicated. Rules:
 *  - New active employees => user of the configured company, role APPLICANT,
 *    status ACTIVE and NO password: an administrator issues a temporary one
 *    from the user page (reset password) when the person needs to sign in.
 *  - Inactive employees => linked users of that company become INACTIVE
 *    (never deleted); inactive employees without user are not created.
 *  - Users are never moved between companies and roles are never changed.
 *  - INACTIVE/BLOCKED users are not reactivated automatically.
 */
@Injectable()
export class EmployeeSyncService {
  private readonly logger = new Logger(EmployeeSyncService.name);
  private running = false;
  private lastRun: EmployeeSyncLastRun | null = null;

  constructor(
    @Inject(EMPLOYEE_REGISTRY)
    private readonly registry: EmployeeRegistryPort,
    @Inject(EMPLOYEE_USER_STORE)
    private readonly store: EmployeeUserStorePort,
    private readonly config: ConfigService,
  ) {}

  isConfigured(): boolean {
    return this.registry.isConfigured();
  }

  isScheduleEnabled(): boolean {
    return (
      String(this.config.get('FLOW_SYNC_ENABLED') ?? '').toLowerCase() ===
      'true'
    );
  }

  cron(): string {
    return (
      this.config.get<string>('FLOW_SYNC_CRON')?.trim() ||
      DEFAULT_EMPLOYEE_SYNC_CRON
    );
  }

  async status(options: { check?: boolean } = {}): Promise<EmployeeSyncStatus> {
    const configured = this.isConfigured();
    const companyConfigured = Boolean(
      this.companyIdSetting() || this.companyRucSetting(),
    );
    const status: EmployeeSyncStatus = {
      source: this.registry.source,
      configured,
      companyConfigured,
      scheduleEnabled: this.isScheduleEnabled(),
      cron: this.cron(),
      running: this.running,
      message: !configured
        ? NOT_CONFIGURED_MESSAGE
        : !companyConfigured
          ? 'Falta indicar la empresa de los colaboradores: defina FLOW_EMPLOYEES_COMPANY_ID o FLOW_EMPLOYEES_COMPANY_RUC.'
          : null,
      lastRun: this.lastRun ?? (await this.lastRunFromAudit()),
    };
    if (options.check && configured) {
      try {
        status.connection = {
          ok: true,
          info: await this.registry.ping(),
          error: null,
        };
      } catch (err) {
        status.connection = {
          ok: false,
          info: null,
          error: (err as Error).message,
        };
      }
    }
    return status;
  }

  async sync(
    options: {
      trigger?: EmployeeSyncTrigger;
      actorUserId?: string | null;
    } = {},
  ): Promise<EmployeeSyncSummary> {
    if (!this.isConfigured())
      throw new BusinessRuleError(NOT_CONFIGURED_MESSAGE);
    if (this.running) {
      throw new ConflictError(
        'Ya hay una sincronización de colaboradores en curso',
      );
    }
    this.running = true;
    const trigger = options.trigger ?? 'manual';
    const actorUserId = options.actorUserId ?? null;
    const startedAt = new Date();
    try {
      const company = await this.resolveCompany();
      const records = await this.registry.listAll();
      const summary: EmployeeSyncSummary = {
        source: this.registry.source,
        trigger,
        company,
        fetched: records.length,
        created: 0,
        updated: 0,
        linked: 0,
        deactivated: 0,
        unchanged: 0,
        skipped: 0,
        errors: [],
        startedAt,
        finishedAt: startedAt,
      };
      const { canonical, superseded } = pickCanonicalRecords(records);
      summary.skipped += superseded.length;
      for (const record of canonical) {
        try {
          const outcome = await this.upsertRecord(
            record,
            company.id,
            actorUserId,
          );
          summary[outcome]++;
        } catch (err) {
          summary.errors.push({
            employeeNumber: record.employeeNumber,
            message: (err as Error).message,
          });
        }
      }
      summary.finishedAt = new Date();
      this.lastRun = {
        trigger,
        ok: true,
        startedAt,
        finishedAt: summary.finishedAt,
        summary,
        error: null,
      };
      await this.store.recordAudit({
        actorUserId,
        action: AUDIT_SYNC_COMPLETED,
        aggregateType: 'EmployeeSync',
        aggregateId: null,
        metadata: {
          ...summary,
          errors: summary.errors.slice(0, 50),
          errorCount: summary.errors.length,
          startedAt: startedAt.toISOString(),
          finishedAt: summary.finishedAt.toISOString(),
        },
      });
      this.logger.log(
        `Employee sync (${summary.source}, ${trigger}): fetched=${summary.fetched} ` +
          `created=${summary.created} updated=${summary.updated} linked=${summary.linked} ` +
          `deactivated=${summary.deactivated} unchanged=${summary.unchanged} ` +
          `skipped=${summary.skipped} errors=${summary.errors.length}`,
      );
      return summary;
    } catch (err) {
      const message = (err as Error).message;
      const finishedAt = new Date();
      this.lastRun = {
        trigger,
        ok: false,
        startedAt,
        finishedAt,
        summary: null,
        error: message,
      };
      await this.store
        .recordAudit({
          actorUserId,
          action: AUDIT_SYNC_FAILED,
          aggregateType: 'EmployeeSync',
          aggregateId: null,
          metadata: {
            trigger,
            error: message,
            startedAt: startedAt.toISOString(),
            finishedAt: finishedAt.toISOString(),
          },
        })
        .catch(() => undefined);
      throw err;
    } finally {
      this.running = false;
    }
  }

  async upsertRecord(
    record: ExternalEmployeeRecord,
    companyId: string,
    actorUserId: string | null = null,
  ): Promise<Outcome> {
    const source = this.registry.source;
    const now = new Date();
    const doc = normalizeDocumentNumber(record.document);
    const { firstName, lastName } = namesOf(record);
    if (!doc)
      throw new BusinessRuleError('El colaborador no tiene cédula en Flow');
    if (!firstName || !lastName) {
      throw new BusinessRuleError(
        'El colaborador no tiene nombre y apellido en Flow',
      );
    }

    const byExternal = await this.store.findByExternalId(
      source,
      record.employeeNumber,
    );
    const byDocument = await this.store.findByDocument(doc, CEDULA_TYPES);
    const docType = documentTypeForCedula(doc);

    let user = byExternal;
    let linking = false;
    if (user) {
      const other = byDocument.find((u) => u.id !== user.id);
      if (other && user.normalizedDocumentNumber !== doc) {
        throw new ConflictError(
          'La cédula del colaborador ya pertenece a otro usuario de SGA',
        );
      }
    } else if (byDocument.length) {
      user =
        byDocument.find((u) => u.documentType === docType) ?? byDocument[0];
      if (user.externalSource && user.externalSource !== source) {
        throw new ConflictError(
          `La cédula pertenece a un usuario sincronizado desde ${user.externalSource}`,
        );
      }
      if (!user.externalSource) {
        if (!record.active) return 'skipped';
        if (user.companyId && user.companyId !== companyId) {
          throw new ConflictError(
            'La cédula pertenece a un usuario de otra empresa en SGA; revíselo manualmente',
          );
        }
        linking = true;
      }
      // Same cédula, other FLOW ficha: the canonical record takes it over.
    }

    if (!user) {
      if (!record.active) return 'skipped';
      const created = await this.store.create(
        {
          documentType: docType,
          documentNumber: doc,
          normalizedDocumentNumber: doc,
          firstName,
          lastName,
          companyId,
          employeeNumber: record.employeeNumber,
          position: clip(record.position?.name, 120),
          department: departmentOf(record),
          externalSource: source,
          externalEmployeeId: record.employeeNumber,
          createdBy: actorUserId,
          roleCode: 'APPLICANT',
        },
        now,
      );
      await this.store.recordAudit({
        actorUserId,
        action: 'user.created_by_hr_sync',
        aggregateType: 'User',
        aggregateId: created.id,
        newData: {
          firstName,
          lastName,
          companyId,
          employeeNumber: record.employeeNumber,
          role: 'APPLICANT',
        },
        metadata: { source, externalEmployeeId: record.employeeNumber },
      });
      return 'created';
    }

    const desired: SyncedUserPatch = {
      firstName,
      lastName,
      employeeNumber: record.employeeNumber,
      position: clip(record.position?.name, 120) ?? user.position,
      department: departmentOf(record) ?? user.department,
      externalSource: source,
      externalEmployeeId: record.employeeNumber,
    };
    if (user.normalizedDocumentNumber !== doc) {
      desired.documentType = docType;
      desired.documentNumber = doc;
      desired.normalizedDocumentNumber = doc;
    }
    if (!user.companyId) desired.companyId = companyId;

    const patch: SyncedUserPatch = {};
    const previous: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(desired) as Array<
      [keyof SyncedUserPatch, SyncedUserPatch[keyof SyncedUserPatch]]
    >) {
      if (user[key] !== value) {
        (patch as Record<string, unknown>)[key] = value;
        previous[key] = user[key];
      }
    }
    const changed = Object.keys(patch).length > 0;
    if (changed) {
      await this.store.update(user.id, patch, now);
      await this.store.recordAudit({
        actorUserId,
        action: linking
          ? 'user.linked_to_hr_record'
          : 'user.updated_by_hr_sync',
        aggregateType: 'User',
        aggregateId: user.id,
        previousData: previous,
        newData: patch,
        metadata: { source, externalEmployeeId: record.employeeNumber },
      });
    }

    const effectiveCompanyId = desired.companyId ?? user.companyId;
    if (
      !record.active &&
      effectiveCompanyId === companyId &&
      (user.status === 'ACTIVE' || user.status === 'PENDING_ACTIVATION')
    ) {
      await this.store.deactivate(user.id, now);
      await this.store.recordAudit({
        actorUserId,
        action: 'user.deactivated_by_hr_sync',
        aggregateType: 'User',
        aggregateId: user.id,
        previousData: { status: user.status },
        newData: { status: 'INACTIVE' },
        metadata: {
          source,
          externalEmployeeId: record.employeeNumber,
          hrStatus: record.statusLabel,
          terminationDate: record.terminationDate,
        },
      });
      return 'deactivated';
    }
    if (linking) return 'linked';
    return changed ? 'updated' : 'unchanged';
  }

  private companyIdSetting(): string | undefined {
    return (
      this.config.get<string>('FLOW_EMPLOYEES_COMPANY_ID')?.trim() || undefined
    );
  }

  private companyRucSetting(): string | undefined {
    return (
      this.config.get<string>('FLOW_EMPLOYEES_COMPANY_RUC')?.trim() || undefined
    );
  }

  private async resolveCompany(): Promise<{ id: string; legalName: string }> {
    const id = this.companyIdSetting();
    const ruc = this.companyRucSetting();
    if (id) {
      const company = await this.store.findCompanyById(id);
      if (!company) {
        throw new BusinessRuleError(
          `FLOW_EMPLOYEES_COMPANY_ID (${id}) no corresponde a ninguna empresa de SGA`,
        );
      }
      return company;
    }
    if (ruc) {
      const company = await this.store.findCompanyByTaxIdentifier(ruc);
      if (!company) {
        throw new BusinessRuleError(
          `No existe en SGA una empresa con RUC ${ruc} (FLOW_EMPLOYEES_COMPANY_RUC). Sincronícela primero desde AITSA o créela.`,
        );
      }
      return company;
    }
    throw new BusinessRuleError(
      'No se indicó la empresa de los colaboradores de RR.HH.: defina FLOW_EMPLOYEES_COMPANY_ID o FLOW_EMPLOYEES_COMPANY_RUC (Aeropuerto Internacional de Tocumen, S.A.).',
    );
  }

  private async lastRunFromAudit(): Promise<EmployeeSyncLastRun | null> {
    const event = await this.store.findLatestAudit([
      AUDIT_SYNC_COMPLETED,
      AUDIT_SYNC_FAILED,
    ]);
    if (!event) return null;
    const meta = (event.metadata ?? {}) as Record<string, unknown>;
    const ok = event.action === AUDIT_SYNC_COMPLETED;
    const trigger =
      meta.trigger === 'manual' || meta.trigger === 'scheduled'
        ? meta.trigger
        : null;
    return {
      trigger,
      ok,
      startedAt:
        typeof meta.startedAt === 'string' ? new Date(meta.startedAt) : null,
      finishedAt: event.occurredAt,
      summary: ok ? (meta as unknown as EmployeeSyncSummary) : null,
      error: ok ? null : typeof meta.error === 'string' ? meta.error : null,
    };
  }
}
