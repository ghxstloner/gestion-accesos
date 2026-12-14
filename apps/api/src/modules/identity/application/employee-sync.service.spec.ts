/**
 * Flow (HR) employee sync: create / update / deactivate / link by cédula,
 * idempotency, configuration guards, and the Flow HTTP adapter pagination.
 */
/* eslint-disable @typescript-eslint/require-await */

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DocumentType } from '@prisma/client';
import {
  EmployeeSyncService,
  departmentOf,
  documentTypeForCedula,
} from './employee-sync.service';
import type {
  EmployeeRegistryPort,
  ExternalEmployeeRecord,
} from '../domain/employee-registry.port';
import type {
  EmployeeUserStorePort,
  NewSyncedUser,
  SyncAuditEntry,
  SyncedUserPatch,
  SyncedUserRow,
} from '../domain/repositories/employee-user-store.port';
import { FlowEmployeesClient } from '../infrastructure/flow/flow-employees.client';

const AITSA = {
  id: 'company-aitsa',
  legalName: 'Aeropuerto Internacional de Tocumen, S.A.',
};
const OTHER_COMPANY = 'company-other';

function makeEmployee(
  partial: Partial<ExternalEmployeeRecord> = {},
): ExternalEmployeeRecord {
  return {
    employeeNumber: '1001',
    document: '8-123-456',
    firstName: 'Ana María',
    lastName: 'Pérez Gómez',
    fullName: 'Ana María Pérez Gómez',
    active: true,
    statusLabel: 'Activo',
    hireDate: '2020-01-15',
    terminationDate: null,
    position: { code: 'P01', name: 'Oficial de Seguridad' },
    organization: [
      {
        level: 1,
        label: 'Gerencia',
        code: '10',
        name: 'Gerencia de Seguridad',
      },
      { level: 2, label: 'Departamento', code: '11', name: 'AVSEC' },
    ],
    ...partial,
  };
}

class FakeRegistry implements EmployeeRegistryPort {
  readonly source = 'FLOW';
  configured = true;
  records: ExternalEmployeeRecord[] = [];
  calls = 0;
  isConfigured() {
    return this.configured;
  }
  async listAll() {
    this.calls++;
    return this.records.map((r) => ({ ...r }));
  }
  async ping() {
    return { clientName: 'SGA', scopes: ['employees.read'], expiresAt: null };
  }
}

class InMemoryStore implements EmployeeUserStorePort {
  users = new Map<string, SyncedUserRow>();
  roles = new Map<string, string>();
  audits: SyncAuditEntry[] = [];
  revoked: string[] = [];
  writes = 0;
  private seq = 0;

  async findCompanyById(id: string) {
    return id === AITSA.id ? AITSA : null;
  }
  async findCompanyByTaxIdentifier(tax: string) {
    return tax === '155-1-2003' ? AITSA : null;
  }
  async findByExternalId(source: string, id: string) {
    return (
      [...this.users.values()].find(
        (u) => u.externalSource === source && u.externalEmployeeId === id,
      ) ?? null
    );
  }
  async findByDocument(doc: string, types: DocumentType[]) {
    return [...this.users.values()].filter(
      (u) =>
        u.normalizedDocumentNumber === doc && types.includes(u.documentType),
    );
  }
  async create(input: NewSyncedUser) {
    this.writes++;
    const row: SyncedUserRow = {
      id: `user-${++this.seq}`,
      documentType: input.documentType,
      documentNumber: input.documentNumber,
      normalizedDocumentNumber: input.normalizedDocumentNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      companyId: input.companyId,
      employeeNumber: input.employeeNumber,
      position: input.position,
      department: input.department,
      status: 'ACTIVE',
      externalSource: input.externalSource,
      externalEmployeeId: input.externalEmployeeId,
    };
    this.users.set(row.id, row);
    this.roles.set(row.id, input.roleCode);
    return row;
  }
  async update(id: string, patch: SyncedUserPatch) {
    this.writes++;
    Object.assign(this.users.get(id), patch);
  }
  async deactivate(id: string) {
    this.writes++;
    this.users.get(id).status = 'INACTIVE';
    this.revoked.push(id);
  }
  async recordAudit(entry: SyncAuditEntry) {
    this.audits.push(entry);
  }
  async findLatestAudit(actions: string[]) {
    const last = [...this.audits]
      .reverse()
      .find((a) => actions.includes(a.action));
    return last
      ? { action: last.action, occurredAt: new Date(), metadata: last.metadata }
      : null;
  }
  seed(partial: Partial<SyncedUserRow>): SyncedUserRow {
    const row: SyncedUserRow = {
      id: `seed-${++this.seq}`,
      documentType: 'NATIONAL_ID',
      documentNumber: '8-123-456',
      normalizedDocumentNumber: '8-123-456',
      firstName: 'Ana',
      lastName: 'Pérez',
      companyId: AITSA.id,
      employeeNumber: null,
      position: null,
      department: null,
      status: 'ACTIVE',
      externalSource: null,
      externalEmployeeId: null,
      ...partial,
    };
    this.users.set(row.id, row);
    return row;
  }
}

function setup(env: Record<string, string> = {}) {
  const registry = new FakeRegistry();
  const store = new InMemoryStore();
  const config = new ConfigService({
    FLOW_EMPLOYEES_COMPANY_ID: AITSA.id,
    ...env,
  });
  const service = new EmployeeSyncService(registry, store, config);
  return { registry, store, service };
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

describe('EmployeeSyncService', () => {
  it('creates new active employees as APPLICANT users of the configured company', async () => {
    const { registry, store, service } = setup();
    registry.records = [makeEmployee()];

    const summary = await service.sync({ actorUserId: 'admin-1' });

    expect(summary).toMatchObject({
      fetched: 1,
      created: 1,
      updated: 0,
      errors: [],
    });
    const [user] = [...store.users.values()];
    expect(user).toMatchObject({
      documentType: 'NATIONAL_ID',
      normalizedDocumentNumber: '8-123-456',
      firstName: 'Ana María',
      lastName: 'Pérez Gómez',
      companyId: AITSA.id,
      employeeNumber: '1001',
      position: 'Oficial de Seguridad',
      department: 'AVSEC',
      status: 'ACTIVE',
      externalSource: 'FLOW',
      externalEmployeeId: '1001',
    });
    expect(store.roles.get(user.id)).toBe('APPLICANT');
    expect(store.audits.map((a) => a.action)).toEqual([
      'user.created_by_hr_sync',
      'users.hr_sync_completed',
    ]);
  });

  it('is idempotent: a second run with the same data changes nothing', async () => {
    const { registry, store, service } = setup();
    registry.records = [
      makeEmployee(),
      makeEmployee({ employeeNumber: '1002', document: 'e-8-77' }),
    ];
    await service.sync();
    const writes = store.writes;

    const summary = await service.sync();

    expect(summary).toMatchObject({
      created: 0,
      updated: 0,
      unchanged: 2,
      deactivated: 0,
    });
    expect(store.writes).toBe(writes);
  });

  it('updates names, position and department of linked users', async () => {
    const { registry, store, service } = setup();
    const user = store.seed({
      externalSource: 'FLOW',
      externalEmployeeId: '1001',
      employeeNumber: '1001',
    });
    registry.records = [
      makeEmployee({ position: { code: 'P02', name: 'Supervisor' } }),
    ];

    const summary = await service.sync();

    expect(summary.updated).toBe(1);
    expect(store.users.get(user.id)).toMatchObject({
      firstName: 'Ana María',
      lastName: 'Pérez Gómez',
      position: 'Supervisor',
      department: 'AVSEC',
    });
    expect(store.audits[0].action).toBe('user.updated_by_hr_sync');
  });

  it('deactivates users of inactive employees (never deletes) and revokes sessions', async () => {
    const { registry, store, service } = setup();
    const user = store.seed({
      externalSource: 'FLOW',
      externalEmployeeId: '1001',
      employeeNumber: '1001',
      firstName: 'Ana María',
      lastName: 'Pérez Gómez',
      position: 'Oficial de Seguridad',
      department: 'AVSEC',
    });
    registry.records = [
      makeEmployee({
        active: false,
        statusLabel: 'Egresado',
        terminationDate: '2026-11-30',
      }),
    ];

    const summary = await service.sync();

    expect(summary).toMatchObject({ deactivated: 1, updated: 0 });
    expect(store.users.get(user.id)?.status).toBe('INACTIVE');
    expect(store.users.size).toBe(1);
    expect(store.revoked).toEqual([user.id]);
    expect(
      store.audits.find((a) => a.action === 'user.deactivated_by_hr_sync'),
    ).toBeDefined();

    const again = await service.sync();
    expect(again).toMatchObject({ deactivated: 0, unchanged: 1 });
  });

  it('does not create users for inactive employees', async () => {
    const { registry, store, service } = setup();
    registry.records = [makeEmployee({ active: false })];

    const summary = await service.sync();

    expect(summary).toMatchObject({ created: 0, skipped: 1 });
    expect(store.users.size).toBe(0);
  });

  it('links an existing manual user by cédula instead of duplicating it, keeping roles', async () => {
    const { registry, store, service } = setup();
    const manual = store.seed({
      documentNumber: ' 8-123-456 ',
      companyId: null,
    });
    registry.records = [makeEmployee({ document: '8-123-456 ' })];

    const summary = await service.sync();

    expect(summary).toMatchObject({ linked: 1, created: 0 });
    expect(store.users.size).toBe(1);
    expect(store.users.get(manual.id)).toMatchObject({
      externalSource: 'FLOW',
      externalEmployeeId: '1001',
      companyId: AITSA.id,
    });
    expect(store.roles.has(manual.id)).toBe(false);
    expect(store.audits[0].action).toBe('user.linked_to_hr_record');
  });

  it('never links or deactivates manual users of another company', async () => {
    const { registry, store, service } = setup();
    const other = store.seed({ companyId: OTHER_COMPANY });
    registry.records = [makeEmployee()];

    const summary = await service.sync();

    expect(summary.errors).toHaveLength(1);
    expect(store.users.get(other.id)?.externalSource).toBeNull();

    registry.records = [makeEmployee({ active: false })];
    const inactive = await service.sync();
    expect(inactive.skipped).toBe(1);
    expect(store.users.get(other.id)?.status).toBe('ACTIVE');
  });

  it('keeps one canonical record when a cédula has several fichas (rehire)', async () => {
    const { registry, store, service } = setup();
    registry.records = [
      makeEmployee({
        employeeNumber: '0900',
        active: false,
        hireDate: '2015-01-01',
      }),
      makeEmployee({ employeeNumber: '1001', active: true }),
    ];

    const summary = await service.sync();

    expect(summary).toMatchObject({ created: 1, skipped: 1 });
    const [user] = [...store.users.values()];
    expect(user).toMatchObject({
      externalEmployeeId: '1001',
      status: 'ACTIVE',
    });
  });

  it('maps E- cédulas to RESIDENCE_ID and picks the deepest org level', () => {
    expect(documentTypeForCedula('E-8-12345')).toBe('RESIDENCE_ID');
    expect(documentTypeForCedula('PE-1-234')).toBe('NATIONAL_ID');
    expect(documentTypeForCedula('8-123-456')).toBe('NATIONAL_ID');
    expect(departmentOf(makeEmployee({ organization: [] }))).toBeNull();
  });

  it('reports errors per record without aborting the run', async () => {
    const { registry, store, service } = setup();
    registry.records = [
      makeEmployee({ document: '' }),
      makeEmployee({ employeeNumber: '2', document: '3-3-3' }),
    ];

    const summary = await service.sync();

    expect(summary.created).toBe(1);
    expect(summary.errors).toHaveLength(1);
    expect(summary.errors[0].employeeNumber).toBe('1001');
    expect(summary.errors[0].message).toContain('cédula');
    expect(store.users.size).toBe(1);
  });

  it('fails clearly when Flow is not configured', async () => {
    const { registry, service } = setup();
    registry.configured = false;

    await expect(service.sync()).rejects.toThrow(/FLOW_API_BASE_URL/);
    expect(registry.calls).toBe(0);
    const status = await service.status();
    expect(status.configured).toBe(false);
    expect(status.message).toContain('FLOW_API_TOKEN');
  });

  it('fails without creating data when the company is not configured or unknown', async () => {
    const noCompany = setup({ FLOW_EMPLOYEES_COMPANY_ID: '' });
    noCompany.registry.records = [makeEmployee()];
    await expect(noCompany.service.sync()).rejects.toThrow(
      /FLOW_EMPLOYEES_COMPANY_ID/,
    );
    expect(noCompany.store.users.size).toBe(0);
    expect(noCompany.registry.calls).toBe(0);

    const badRuc = setup({
      FLOW_EMPLOYEES_COMPANY_ID: '',
      FLOW_EMPLOYEES_COMPANY_RUC: 'X-1',
    });
    await expect(badRuc.service.sync()).rejects.toThrow(/RUC X-1/);
    const status = await badRuc.service.status();
    expect(status.lastRun).toMatchObject({ ok: false });

    const byRuc = setup({
      FLOW_EMPLOYEES_COMPANY_ID: '',
      FLOW_EMPLOYEES_COMPANY_RUC: '155-1-2003',
    });
    byRuc.registry.records = [makeEmployee()];
    await expect(byRuc.service.sync()).resolves.toMatchObject({ created: 1 });
  });

  it('rejects concurrent runs', async () => {
    const { registry, service } = setup();
    let release!: () => void;
    registry.listAll = () =>
      new Promise((resolve) => {
        release = () => resolve([]);
      });

    const first = service.sync();
    await new Promise((r) => setImmediate(r));
    await expect(service.sync()).rejects.toThrow(/en curso/);
    release();
    await expect(first).resolves.toMatchObject({ fetched: 0 });
  });
});

describe('FlowEmployeesClient', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  function client(env: Record<string, string> = {}) {
    const c = new FlowEmployeesClient(
      new ConfigService({
        FLOW_API_BASE_URL: 'https://flow.example/api/v1/',
        FLOW_API_TOKEN: 'flow_secret',
        ...env,
      }),
    );
    c.pageDelayMs = 0;
    return c;
  }

  function page(n: number, last: number, items: unknown[]) {
    return new Response(
      JSON.stringify({
        data: items,
        meta: {
          pagination: { page: n, per_page: 100, total: 3, last_page: last },
        },
        links: { next: n < last ? 'x' : null, prev: null },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  it('walks every page with status=all and bearer auth', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        page(1, 2, [
          {
            employee_number: '1',
            document: '8-1-1',
            first_name: 'A',
            last_name: 'B',
            full_name: 'A B',
            status: 'active',
            position: { code: 'X', name: 'Técnico' },
            organization: [
              { level: 2, label: 'Depto', code: '2', name: 'TI' },
              { level: 1, label: 'Ger', code: '1', name: 'Gerencia' },
            ],
          },
          {
            employee_number: '2',
            document: '8-2-2',
            first_name: 'C',
            last_name: 'D',
            full_name: 'C D',
            status: 'inactive',
            position: null,
            organization: [],
          },
        ]),
      )
      .mockResolvedValueOnce(
        page(2, 2, [
          {
            employee_number: '3',
            document: 'E-8-3',
            first_name: 'E',
            last_name: 'F',
            full_name: 'E F',
            status: 'active',
            position: null,
            organization: [],
          },
        ]),
      );
    global.fetch = fetchMock;

    const records = await client().listAll();

    expect(records.map((r) => r.employeeNumber)).toEqual(['1', '2', '3']);
    expect(records[0].organization.map((o) => o.name)).toEqual([
      'Gerencia',
      'TI',
    ]);
    expect(records[1].active).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe(
      'https://flow.example/api/v1/integration/employees?status=all&page=2&per_page=100',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer flow_secret',
    );
    expect(init.signal).toBeDefined();
  });

  it('surfaces Flow error envelopes clearly', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'ip_not_allowed',
            message:
              'La dirección IP de origen no está autorizada para esta credencial.',
          },
        }),
        { status: 403 },
      ),
    );

    await expect(client().listAll()).rejects.toThrow(
      /HTTP 403 \(ip_not_allowed\): La dirección IP/,
    );
  });

  it('maps network failures and missing configuration to registry errors', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(client().listAll()).rejects.toThrow(
      /No se pudo conectar con Flow: ECONNREFUSED/,
    );

    const unconfigured = client({ FLOW_API_TOKEN: '' });
    expect(unconfigured.isConfigured()).toBe(false);
    await expect(unconfigured.listAll()).rejects.toThrow(/no está configurada/);
  });
});
