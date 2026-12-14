import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service';
import type { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { RequestService } from '../../requests/application/request.service';
import { CredentialService } from '../../credentials/application/credential.service';
import { CompanyService } from '../../organizations/application/company.service';
import { UserService } from '../../identity/application/user.service';
import { AuditService } from '../../audit/application/audit.service';
import { AlertService } from '../../alerts/application/alert.service';
import { ReviewService } from '../../reviews/application/review.service';
import {
  ALERT_SCOPE_LABELS,
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  COMPANY_STATUS_LABELS,
  CREDENTIAL_STATUS_LABELS,
  CREDENTIAL_TYPE_LABELS,
  CUSTODY_STATUS_LABELS,
  FILTER_LABELS,
  REQUEST_STATUS_LABELS,
  ROLE_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  USER_STATUS_LABELS,
} from '../domain/export-labels';
import {
  ACCESS_AREA_COLUMNS,
  ACCESS_POINT_COLUMNS,
  ALERT_COLUMNS,
  AUDIT_COLUMNS,
  COMPANY_COLUMNS,
  CREDENTIAL_COLUMNS,
  CUSTODY_COLUMNS,
  DOCUMENT_COLUMNS,
  EQUIPMENT_COLUMNS,
  PARTICIPANT_COLUMNS,
  REQUEST_COLUMNS,
  REQUEST_EVENT_COLUMNS,
  REVIEW_TASK_COLUMNS,
  SIGNER_COLUMNS,
  USER_COLUMNS,
  VEHICLE_COLUMNS,
  companyName,
  fullName,
  requestNumberOf,
  toAccessAreaRow,
  toAccessPointRow,
  toAlertRow,
  toAuditRow,
  toCompanyRow,
  toCredentialRow,
  toCustodyRow,
  toDocumentRow,
  toEquipmentRow,
  toParticipantRow,
  toRequestEventRow,
  toRequestRow,
  toReviewTaskRow,
  toSignerRow,
  toUserRow,
  toVehicleRow,
  type UserNameMap,
} from '../domain/export-rows';
import {
  EXPORT_MAX_ROWS,
  type AnyExportSheet,
} from '../domain/export-sheet.types';
import type {
  ExportAlertsQueryDto,
  ExportAuditQueryDto,
  ExportCompaniesQueryDto,
  ExportCredentialsQueryDto,
  ExportCustodyQueryDto,
  ExportRequestsQueryDto,
  ExportReviewsQueryDto,
  ExportUsersQueryDto,
} from '../presentation/export-query.dto';

/** Result of gathering one export: everything the workbook builder needs. */
export interface ExportDataset {
  title: string;
  fileBase: string;
  sheets: AnyExportSheet[];
  filters: Array<{ label: string; value: string }>;
  totalMatched: number;
  truncatedAt: number | null;
}

/** Statuses shown in the web review inbox (apps/web/app/(app)/reviews). */
export const REVIEW_INBOX_STATUSES = [
  'SUBMITTED',
  'UNDER_DOCUMENT_REVIEW',
  'PENDING_FINAL_APPROVAL',
  'DOCUMENTS_APPROVED',
  'RETURNED_FOR_CORRECTION',
  'REJECTED',
] as const;

const ID_CHUNK = 1_000;
/** Page size the capped list services (users/companies/alerts) accept. */
const CAPPED_PAGE_SIZE = 200;

const REQUEST_EXPORT_INCLUDE = {
  company: {
    select: { legalName: true, tradeName: true, taxIdentifier: true },
  },
  requestType: { select: { code: true, name: true } },
  rejectionReason: { select: { name: true } },
  createdByUser: {
    select: {
      firstName: true,
      middleName: true,
      lastName: true,
      secondLastName: true,
      email: true,
    },
  },
  participants: {
    orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
    include: {
      participantUser: {
        select: {
          firstName: true,
          middleName: true,
          lastName: true,
          secondLastName: true,
          documentType: true,
          documentNumber: true,
          department: true,
          position: true,
          email: true,
        },
      },
    },
  },
  vehicles: {
    orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
  },
  equipment: {
    orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
  },
  accessPoints: {
    include: { accessPoint: { select: { code: true, name: true } } },
  },
  accessAreas: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      accessArea: { select: { code: true, name: true, parentZoneCode: true } },
    },
  },
  documents: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      documentType: { select: { name: true } },
      versions: {
        orderBy: { versionNumber: 'desc' as const },
        take: 1,
        select: {
          originalFilename: true,
          uploadedAt: true,
          versionNumber: true,
          mimeType: true,
        },
      },
    },
  },
  events: { orderBy: { occurredAt: 'asc' as const } },
  workflowInstances: {
    where: { status: 'ACTIVE' as const },
    select: {
      tasks: {
        where: { status: { in: ['PENDING' as const, 'CLAIMED' as const] } },
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: {
          assignedRoleCode: true,
          nodeInstance: { select: { nodeKey: true } },
        },
      },
    },
  },
} satisfies Prisma.RequestInclude;

type RequestExportRow = Prisma.RequestGetPayload<{
  include: typeof REQUEST_EXPORT_INCLUDE;
}>;

function chunk<T>(items: readonly T[], size = ID_CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/** Re-orders `rows` to follow `ids` (the list endpoint's ordering). */
function inOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is T => !!r);
}

/**
 * Gathers the data for every Excel export. Each method obtains the matching
 * ids through the SAME application service used by the corresponding list
 * endpoint (so filtering, permission checks and company scoping stay
 * identical), then loads the enriched rows straight from Prisma with explicit
 * selects — never password hashes, tokens or other secrets.
 */
@Injectable()
export class ExportDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requestService: RequestService,
    private readonly credentialService: CredentialService,
    private readonly companyService: CompanyService,
    private readonly userService: UserService,
    private readonly auditService: AuditService,
    private readonly alertService: AlertService,
    private readonly reviewService: ReviewService,
  ) {}

  /* ─────────────────────────── shared helpers ─────────────────────────── */

  async describeActor(actor: AuthenticatedUser): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: actor.userId },
      select: {
        firstName: true,
        middleName: true,
        lastName: true,
        secondLastName: true,
      },
    });
    const name = fullName(user);
    return name ? `${name} (${actor.email})` : actor.email;
  }

  private async userNames(ids: Iterable<string | null | undefined>) {
    const unique = [...new Set([...ids].filter((v): v is string => !!v))];
    const map = new Map<string, string>();
    for (const part of chunk(unique)) {
      const rows = await this.prisma.user.findMany({
        where: { id: { in: part } },
        select: {
          id: true,
          firstName: true,
          middleName: true,
          lastName: true,
          secondLastName: true,
        },
      });
      for (const r of rows) map.set(r.id, fullName(r));
    }
    return map as UserNameMap;
  }

  private async companyNames(ids: Iterable<string | null | undefined>) {
    const unique = [...new Set([...ids].filter((v): v is string => !!v))];
    const map = new Map<string, string>();
    for (const part of chunk(unique)) {
      const rows = await this.prisma.company.findMany({
        where: { id: { in: part } },
        select: { id: true, legalName: true, tradeName: true },
      });
      for (const r of rows) map.set(r.id, companyName(r));
    }
    return map;
  }

  /**
   * Humanises the applied filters for the "Resumen" sheet: ids become names,
   * codes become Spanish labels.
   */
  private async describeFilters(
    raw: Record<string, string | undefined>,
    valueLabels: Record<string, Record<string, string>> = {},
  ): Promise<Array<{ label: string; value: string }>> {
    const entries = Object.entries(raw).filter(
      (e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '',
    );
    const userKeys = new Set([
      'createdByUserId',
      'actorUserId',
      'subjectUserId',
      'assignedToUserId',
    ]);
    const companyKeys = new Set(['companyId', 'actorCompanyId']);
    const users = await this.userNames(
      entries.filter(([k]) => userKeys.has(k)).map(([, v]) => v),
    );
    const companies = await this.companyNames(
      entries.filter(([k]) => companyKeys.has(k)).map(([, v]) => v),
    );
    const out: Array<{ label: string; value: string }> = [];
    for (const [key, value] of entries) {
      let shown = value;
      if (userKeys.has(key)) shown = users.get(value) ?? value;
      else if (companyKeys.has(key)) shown = companies.get(value) ?? value;
      else if (key === 'requestTypeId') {
        const item = await this.prisma.catalogItem.findUnique({
          where: { id: value },
          select: { name: true },
        });
        shown = item?.name ?? value;
      } else if (valueLabels[key]) shown = valueLabels[key][value] ?? value;
      out.push({ label: FILTER_LABELS[key] ?? key, value: shown });
    }
    return out;
  }

  /** Walks a page-capped list service until every row (≤ cap) is read. */
  private async collectPaged<T>(
    fetchPage: (
      page: number,
      size: number,
    ) => Promise<{ items: T[]; total: number }>,
  ): Promise<{ items: T[]; total: number }> {
    const items: T[] = [];
    let total: number;
    for (let page = 1; ; page += 1) {
      const res = await fetchPage(page, CAPPED_PAGE_SIZE);
      total = res.total;
      items.push(...res.items);
      if (
        res.items.length === 0 ||
        items.length >= total ||
        items.length >= EXPORT_MAX_ROWS
      ) {
        break;
      }
    }
    return { items: items.slice(0, EXPORT_MAX_ROWS), total };
  }

  private truncation(total: number): number | null {
    return total > EXPORT_MAX_ROWS ? EXPORT_MAX_ROWS : null;
  }

  /* ─────────────────────────────── requests ─────────────────────────────── */

  private async loadRequests(ids: string[]): Promise<RequestExportRow[]> {
    const rows: RequestExportRow[] = [];
    for (const part of chunk(ids)) {
      rows.push(
        ...(await this.prisma.request.findMany({
          where: { id: { in: part } },
          include: REQUEST_EXPORT_INCLUDE,
        })),
      );
    }
    return inOrder(ids, rows);
  }

  private async buildRequestSheets(
    requests: RequestExportRow[],
  ): Promise<AnyExportSheet[]> {
    const users = await this.userNames(
      requests.flatMap((r) => r.events.map((e) => e.actorUserId)),
    );
    const sheets = {
      requests: [] as ReturnType<typeof toRequestRow>[],
      participants: [] as ReturnType<typeof toParticipantRow>[],
      vehicles: [] as ReturnType<typeof toVehicleRow>[],
      equipment: [] as ReturnType<typeof toEquipmentRow>[],
      accessPoints: [] as ReturnType<typeof toAccessPointRow>[],
      areas: [] as ReturnType<typeof toAccessAreaRow>[],
      documents: [] as ReturnType<typeof toDocumentRow>[],
      events: [] as ReturnType<typeof toRequestEventRow>[],
    };
    for (const r of requests) {
      const number = requestNumberOf(r);
      const task = r.workflowInstances[0]?.tasks[0];
      sheets.requests.push(
        toRequestRow({
          ...r,
          currentStage: task?.nodeInstance.nodeKey ?? null,
          currentAssignedRole: task?.assignedRoleCode ?? null,
          participantsCount: r.participants.length,
        }),
      );
      const company = companyName(r.company);
      for (const p of r.participants) {
        sheets.participants.push(toParticipantRow(number, p, company));
      }
      for (const v of r.vehicles) sheets.vehicles.push(toVehicleRow(number, v));
      for (const e of r.equipment) {
        sheets.equipment.push(toEquipmentRow(number, e));
      }
      for (const ap of r.accessPoints) {
        sheets.accessPoints.push(toAccessPointRow(number, ap));
      }
      for (const a of r.accessAreas) {
        sheets.areas.push(toAccessAreaRow(number, a));
      }
      for (const d of r.documents) {
        sheets.documents.push(
          toDocumentRow(number, { ...d, latestVersion: d.versions[0] ?? null }),
        );
      }
      for (const e of r.events) {
        sheets.events.push(toRequestEventRow(number, e, users));
      }
    }
    return [
      { name: 'Solicitudes', columns: REQUEST_COLUMNS, rows: sheets.requests },
      {
        name: 'Participantes',
        columns: PARTICIPANT_COLUMNS,
        rows: sheets.participants,
      },
      { name: 'Vehículos', columns: VEHICLE_COLUMNS, rows: sheets.vehicles },
      { name: 'Equipos', columns: EQUIPMENT_COLUMNS, rows: sheets.equipment },
      {
        name: 'Puntos de acceso',
        columns: ACCESS_POINT_COLUMNS,
        rows: sheets.accessPoints,
      },
      { name: 'Zonas', columns: ACCESS_AREA_COLUMNS, rows: sheets.areas },
      { name: 'Documentos', columns: DOCUMENT_COLUMNS, rows: sheets.documents },
      {
        name: 'Historial',
        columns: REQUEST_EVENT_COLUMNS,
        rows: sheets.events,
      },
    ];
  }

  async requests(
    actor: AuthenticatedUser,
    q: ExportRequestsQueryDto,
  ): Promise<ExportDataset> {
    // Same service call as GET /requests (company scoping included).
    const page = await this.requestService.list(actor, {
      companyId: q.companyId,
      createdByUserId: q.createdByUserId,
      status: q.status,
      requestTypeId: q.requestTypeId,
      search: q.search,
      page: 1,
      pageSize: EXPORT_MAX_ROWS,
    });
    const requests = await this.loadRequests(page.items.map((r) => r.id));
    return {
      title: 'Exportación de solicitudes',
      fileBase: 'solicitudes',
      sheets: await this.buildRequestSheets(requests),
      filters: await this.describeFilters(
        { ...q },
        { status: REQUEST_STATUS_LABELS },
      ),
      totalMatched: page.total,
      truncatedAt: this.truncation(page.total),
    };
  }

  /* ───────────────────────────── credentials ───────────────────────────── */

  async credentials(
    actor: AuthenticatedUser,
    q: ExportCredentialsQueryDto,
  ): Promise<ExportDataset> {
    const page = await this.credentialService.list(
      actor,
      {
        status: q.status,
        credentialType: q.credentialType,
        requestId: q.requestId,
        subjectUserId: q.subjectUserId,
        cardCode: q.cardCode,
        credentialNumber: q.credentialNumber,
        search: q.search,
      },
      1,
      EXPORT_MAX_ROWS,
    );
    const ids = page.items.map((c) => c.id);
    const rows: Array<{ id: string } & Parameters<typeof toCredentialRow>[0]> =
      [];
    for (const part of chunk(ids)) {
      rows.push(
        ...(await this.prisma.credential.findMany({
          // `companyId` only narrows the already-scoped id set further.
          where: {
            id: { in: part },
            ...(q.companyId ? { request: { companyId: q.companyId } } : {}),
          },
          include: {
            subjectUser: {
              select: {
                firstName: true,
                middleName: true,
                lastName: true,
                secondLastName: true,
              },
            },
            request: {
              select: {
                requestNumber: true,
                company: { select: { legalName: true, tradeName: true } },
              },
            },
            deliveryRecord: {
              select: { receivedByName: true, receivedByIdentification: true },
            },
          },
        })),
      );
    }
    return {
      title: 'Exportación de credenciales y carnés',
      fileBase: 'credenciales',
      sheets: [
        {
          name: 'Credenciales',
          columns: CREDENTIAL_COLUMNS,
          rows: inOrder(ids, rows).map(toCredentialRow),
        },
      ],
      filters: await this.describeFilters(
        { ...q },
        {
          status: CREDENTIAL_STATUS_LABELS,
          credentialType: CREDENTIAL_TYPE_LABELS,
        },
      ),
      totalMatched: q.companyId ? rows.length : page.total,
      truncatedAt: this.truncation(page.total),
    };
  }

  /* ─────────────────────────────── custody ─────────────────────────────── */

  async custody(
    actor: AuthenticatedUser,
    q: ExportCustodyQueryDto,
  ): Promise<ExportDataset> {
    const page = await this.credentialService.listCustody(
      actor,
      { status: q.status, subjectUserId: q.subjectUserId, search: q.search },
      1,
      EXPORT_MAX_ROWS,
    );
    const credentialIds = page.items.map((r) => r.credentialId);
    const credentials = new Map<
      string,
      { credentialNumber: string; company: string }
    >();
    for (const part of chunk(credentialIds)) {
      const rows = await this.prisma.credential.findMany({
        where: { id: { in: part } },
        select: {
          id: true,
          credentialNumber: true,
          request: {
            select: {
              company: { select: { legalName: true, tradeName: true } },
            },
          },
        },
      });
      for (const r of rows) {
        credentials.set(r.id, {
          credentialNumber: r.credentialNumber,
          company: companyName(r.request.company),
        });
      }
    }
    const users = await this.userNames(
      page.items.flatMap((r) => [r.receivedByUserId, r.returnedByUserId]),
    );
    const rows = page.items.map((r) =>
      toCustodyRow(
        {
          ...r,
          status: this.credentialService.computeCustodyStatus(r),
          credentialNumber:
            credentials.get(r.credentialId)?.credentialNumber ?? '',
          company: credentials.get(r.credentialId)?.company ?? '',
        },
        users,
      ),
    );
    return {
      title: 'Exportación de custodia de documentos',
      fileBase: 'custodia',
      sheets: [{ name: 'Custodia', columns: CUSTODY_COLUMNS, rows }],
      filters: await this.describeFilters(
        { ...q },
        { status: CUSTODY_STATUS_LABELS },
      ),
      totalMatched: page.total,
      truncatedAt: this.truncation(page.total),
    };
  }

  /* ────────────────────────────── companies ────────────────────────────── */

  async companies(
    actor: AuthenticatedUser,
    q: ExportCompaniesQueryDto,
  ): Promise<ExportDataset> {
    const { items, total } = await this.collectPaged((page, limit) =>
      this.companyService.findAll({
        search: q.search,
        status: q.status,
        page,
        limit,
      }),
    );
    const ids = items.map((c) => c.id);
    const counts = new Map<string, { users: number; requests: number }>();
    for (const part of chunk(ids)) {
      const rows = await this.prisma.company.findMany({
        where: { id: { in: part } },
        select: {
          id: true,
          _count: { select: { users: true, requests: true } },
        },
      });
      for (const r of rows) counts.set(r.id, r._count);
    }
    const sheets: AnyExportSheet[] = [
      {
        name: 'Empresas',
        columns: COMPANY_COLUMNS,
        rows: items.map((c) => toCompanyRow(c, counts.get(c.id))),
      },
    ];

    // Authorized signers are only included for callers who may list them
    // (GET /authorized-signers requires `signers.read`).
    if (
      actor.permissions.includes('signers.read') ||
      actor.roles.includes('SYSTEM_ADMIN')
    ) {
      const signers: Parameters<typeof toSignerRow>[0][] = [];
      for (const part of chunk(ids)) {
        signers.push(
          ...(await this.prisma.companyAuthorizedSigner.findMany({
            where: { companyId: { in: part } },
            orderBy: [{ companyId: 'asc' }, { createdAt: 'asc' }],
            include: {
              company: { select: { legalName: true, tradeName: true } },
              signerUser: {
                select: {
                  firstName: true,
                  middleName: true,
                  lastName: true,
                  secondLastName: true,
                  email: true,
                  documentNumber: true,
                },
              },
            },
          })),
        );
      }
      sheets.push({
        name: 'Firmantes autorizados',
        columns: SIGNER_COLUMNS,
        rows: signers.map(toSignerRow),
      });
    }

    return {
      title: 'Exportación de empresas',
      fileBase: 'empresas',
      sheets,
      filters: await this.describeFilters(
        { ...q },
        { status: COMPANY_STATUS_LABELS },
      ),
      totalMatched: total,
      truncatedAt: this.truncation(total),
    };
  }

  /* ──────────────────────────────── users ──────────────────────────────── */

  async users(
    actor: AuthenticatedUser,
    q: ExportUsersQueryDto,
  ): Promise<ExportDataset> {
    const { items, total } = await this.collectPaged((page, limit) =>
      this.userService.findAll(
        {
          companyId: q.companyId,
          search: q.search,
          status: q.status,
          page,
          limit,
        },
        actor,
      ),
    );
    const role = q.role;
    const listed = role ? items.filter((u) => u.roles.includes(role)) : items;
    const ids = listed.map((u) => u.id);
    // Explicit select: never touches authIdentity.passwordHash, refresh
    // sessions or recovery challenges.
    const rows: Array<{ id: string } & Parameters<typeof toUserRow>[0]> = [];
    for (const part of chunk(ids)) {
      const found = await this.prisma.user.findMany({
        where: { id: { in: part } },
        select: {
          id: true,
          firstName: true,
          middleName: true,
          lastName: true,
          secondLastName: true,
          documentType: true,
          documentNumber: true,
          email: true,
          phone: true,
          mobile: true,
          department: true,
          position: true,
          employeeNumber: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          company: { select: { legalName: true, tradeName: true } },
          authIdentity: {
            select: { lastLoginAt: true, mustChangePassword: true },
          },
          userRoles: { select: { role: { select: { code: true } } } },
        },
      });
      rows.push(
        ...found.map(({ authIdentity, userRoles, ...u }) => ({
          ...u,
          roles: userRoles.map((ur) => ur.role.code),
          lastLoginAt: authIdentity?.lastLoginAt ?? null,
          mustChangePassword: authIdentity?.mustChangePassword ?? null,
        })),
      );
    }
    const matched = q.role ? listed.length : total;
    return {
      title: 'Exportación de usuarios',
      fileBase: 'usuarios',
      sheets: [
        {
          name: 'Usuarios',
          columns: USER_COLUMNS,
          rows: inOrder(ids, rows).map(toUserRow),
        },
      ],
      filters: await this.describeFilters(
        { ...q },
        { status: USER_STATUS_LABELS, role: ROLE_LABELS },
      ),
      totalMatched: matched,
      truncatedAt: this.truncation(total),
    };
  }

  /* ──────────────────────────────── audit ──────────────────────────────── */

  async audit(
    actor: AuthenticatedUser,
    q: ExportAuditQueryDto,
  ): Promise<ExportDataset> {
    // Mirrors GET /audit/query: COMPANY_ADMIN is pinned to their company.
    const actorCompanyId = actor.roles.includes('SYSTEM_ADMIN')
      ? q.actorCompanyId
      : (actor.companyId ?? undefined);
    const page = await this.auditService.query({
      from: q.from ? new Date(q.from) : undefined,
      to: q.to ? new Date(q.to) : undefined,
      actorUserId: q.actorUserId,
      actorCompanyId,
      action: q.action,
      aggregateType: q.aggregateType,
      aggregateId: q.aggregateId,
      correlationId: q.correlationId,
      result: q.result,
      page: 1,
      pageSize: EXPORT_MAX_ROWS,
    });
    const users = await this.userNames(page.items.map((r) => r.actorUserId));
    const companies = await this.companyNames(
      page.items.map((r) => r.actorCompanyId),
    );
    const rows = page.items.map((r) =>
      toAuditRow(
        { ...r, occurredAt: new Date(r.occurredAt) },
        users,
        companies,
      ),
    );
    return {
      title: 'Exportación de auditoría',
      fileBase: 'auditoria',
      sheets: [{ name: 'Auditoría', columns: AUDIT_COLUMNS, rows }],
      filters: await this.describeFilters({ ...q, actorCompanyId }),
      totalMatched: page.total,
      truncatedAt: this.truncation(page.total),
    };
  }

  /* ──────────────────────────────── alerts ──────────────────────────────── */

  async alerts(
    actor: AuthenticatedUser,
    q: ExportAlertsQueryDto,
  ): Promise<ExportDataset> {
    const { items, total } = await this.collectPaged((page, limit) =>
      this.alertService.list(actor, {
        scope: q.scope,
        severity: q.severity,
        status: q.status,
        page,
        limit,
      }),
    );
    const ids = items.map((a) => a.id);
    const rows: Array<{ id: string } & Parameters<typeof toAlertRow>[0]> = [];
    for (const part of chunk(ids)) {
      rows.push(
        ...(await this.prisma.operationalAlert.findMany({
          where: { id: { in: part } },
          include: {
            rule: { select: { name: true, scope: true } },
            company: { select: { legalName: true, tradeName: true } },
            acknowledger: {
              select: {
                firstName: true,
                middleName: true,
                lastName: true,
                secondLastName: true,
              },
            },
          },
        })),
      );
    }
    return {
      title: 'Exportación de alertas operativas',
      fileBase: 'alertas',
      sheets: [
        {
          name: 'Alertas',
          columns: ALERT_COLUMNS,
          rows: inOrder(ids, rows).map(toAlertRow),
        },
      ],
      filters: await this.describeFilters(
        { ...q },
        {
          scope: ALERT_SCOPE_LABELS,
          severity: ALERT_SEVERITY_LABELS,
          status: ALERT_STATUS_LABELS,
        },
      ),
      totalMatched: total,
      truncatedAt: this.truncation(total),
    };
  }

  /* ──────────────────────────────── reviews ──────────────────────────────── */

  async reviews(
    actor: AuthenticatedUser,
    q: ExportReviewsQueryDto,
  ): Promise<ExportDataset> {
    // Review tasks: same service as GET /reviews (asserts reviewer access).
    const taskPage = await this.reviewService.list(
      actor,
      {
        status: q.taskStatus,
        taskType: q.taskType,
        assignedRoleCode: q.assignedRoleCode,
        assignedToUserId: q.assignedToUserId,
      },
      1,
      EXPORT_MAX_ROWS,
    );

    // Inbox: the requests the review page lists (scoped by RequestService).
    const statuses = q.requestStatus
      ? [q.requestStatus]
      : [...REVIEW_INBOX_STATUSES];
    const requestIds: string[] = [];
    let inboxTotal = 0;
    for (const status of statuses) {
      const page = await this.requestService.list(actor, {
        status,
        requestTypeId: q.requestTypeId,
        page: 1,
        pageSize: EXPORT_MAX_ROWS,
      });
      inboxTotal += page.total;
      requestIds.push(...page.items.map((r) => r.id));
    }
    const requests = (await this.loadRequests(requestIds))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, EXPORT_MAX_ROWS);
    const requestSheets = await this.buildRequestSheets(requests);
    requestSheets[0] = { ...requestSheets[0], name: 'Bandeja de revisión' };

    const taskIds = taskPage.items.map((t) => t.id);
    const tasks: Array<{ id: string } & Parameters<typeof toReviewTaskRow>[0]> =
      [];
    for (const part of chunk(taskIds)) {
      tasks.push(
        ...(await this.prisma.reviewTask.findMany({
          where: { id: { in: part } },
          include: {
            request: {
              select: {
                requestNumber: true,
                status: true,
                company: { select: { legalName: true, tradeName: true } },
                requestType: { select: { code: true, name: true } },
              },
            },
          },
        })),
      );
    }
    const users = await this.userNames(tasks.map((t) => t.assignedToUserId));
    const now = new Date();

    return {
      title: 'Exportación de la bandeja de revisión',
      fileBase: 'revisiones',
      sheets: [
        ...requestSheets,
        {
          name: 'Tareas de revisión',
          columns: REVIEW_TASK_COLUMNS,
          rows: inOrder(taskIds, tasks).map((t) =>
            toReviewTaskRow(t, users, now),
          ),
        },
      ],
      filters: await this.describeFilters(
        { ...q },
        {
          requestStatus: REQUEST_STATUS_LABELS,
          taskStatus: TASK_STATUS_LABELS,
          taskType: TASK_TYPE_LABELS,
          assignedRoleCode: ROLE_LABELS,
        },
      ),
      totalMatched: inboxTotal,
      truncatedAt: this.truncation(Math.max(inboxTotal, taskPage.total)),
    };
  }
}
