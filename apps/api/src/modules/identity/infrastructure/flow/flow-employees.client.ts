import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmployeeRegistryConnectionInfo,
  EmployeeRegistryError,
  EmployeeRegistryPort,
  ExternalEmployeeRecord,
} from '../../domain/employee-registry.port';

const DEFAULT_TIMEOUT_MS = 20_000;
/** Flow `integration.per_page_max`. */
const PER_PAGE = 100;
/**
 * Flow allows 120 requests/min per client. 600 ms between pages keeps a full
 * pass at <= 100 req/min, leaving headroom for manual runs / connection tests.
 */
const DEFAULT_PAGE_DELAY_MS = 600;
/** Hard stop against a misbehaving `last_page` (100 x 2000 = 200k employees). */
const MAX_PAGES = 2_000;
const MAX_RATE_LIMIT_RETRIES = 3;

/**
 * HTTP adapter for the Flow Integration API (HR system of AITSA).
 *
 *  - GET {base}/api/v1/integration/employees?status=all&page=N&per_page=100
 *  - GET {base}/api/v1/integration/me (connection test)
 *
 * Auth: `Authorization: Bearer flow_<secret>` issued with
 * `php artisan flow:integration-client-create --scopes=employees.read`.
 * Envelope: `{ data, meta: { pagination: { page, per_page, total, last_page } }, links }`
 * or `{ error: { code, message } }`.
 */
@Injectable()
export class FlowEmployeesClient implements EmployeeRegistryPort {
  readonly source = 'FLOW';
  private readonly logger = new Logger(FlowEmployeesClient.name);
  private readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  /** Public so tests can disable the throttle. */
  pageDelayMs = DEFAULT_PAGE_DELAY_MS;

  constructor(config: ConfigService) {
    this.baseUrl = (config.get<string>('FLOW_API_BASE_URL') || '')
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/api\/v1(\/integration)?$/i, '');
    this.token = config.get<string>('FLOW_API_TOKEN')?.trim() || undefined;
    this.timeoutMs =
      Number(config.get('FLOW_API_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.token);
  }

  async listAll(): Promise<ExternalEmployeeRecord[]> {
    this.ensureConfigured();
    const records: ExternalEmployeeRecord[] = [];
    let page = 1;
    let lastPage: number;
    do {
      if (page > 1 && this.pageDelayMs > 0) await sleep(this.pageDelayMs);
      const params = new URLSearchParams({
        status: 'all',
        page: String(page),
        per_page: String(PER_PAGE),
      });
      const body = await this.getJson(
        `/api/v1/integration/employees?${params.toString()}`,
      );
      const { data, pagination } = parseEmployeePage(body);
      for (const raw of data) {
        const record = normalizeEmployee(raw);
        if (record) records.push(record);
        else this.logger.warn('Flow returned an employee without number');
      }
      lastPage = pagination?.lastPage ?? page;
      page++;
    } while (page <= lastPage && page <= MAX_PAGES);
    return records;
  }

  /** Calls `/integration/me` to validate URL, token, IP allowlist and scopes. */
  async ping(): Promise<EmployeeRegistryConnectionInfo> {
    this.ensureConfigured();
    const body = await this.getJson('/api/v1/integration/me');
    const data = asObject(asObject(body)?.data);
    const client = asObject(data?.client);
    const scopes = Array.isArray(data?.scopes)
      ? (data.scopes as unknown[])
          .map((s) => str(asObject(s)?.scope))
          .filter((s): s is string => s !== null)
      : [];
    return {
      clientName: str(client?.name),
      scopes,
      expiresAt: str(client?.expires_at),
    };
  }

  private ensureConfigured(): void {
    if (!this.isConfigured()) {
      throw new EmployeeRegistryError(
        'La integración con RR.HH. (Flow) no está configurada: defina FLOW_API_BASE_URL y FLOW_API_TOKEN.',
      );
    }
  }

  private async getJson(path: string): Promise<unknown> {
    const url = `${this.baseUrl}${path}`;
    for (let attempt = 0; ; attempt++) {
      const res = await this.fetchWithTimeout(url);
      if (res.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
        const retryAfter = Number(res.headers.get('Retry-After'));
        const waitMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter, 60) * 1000
            : 5_000;
        this.logger.warn(`Flow rate limit hit; retrying in ${waitMs}ms`);
        await sleep(waitMs);
        continue;
      }
      const text = await res.text();
      let body: unknown = null;
      if (text.trim()) {
        try {
          body = JSON.parse(text) as unknown;
        } catch {
          throw new EmployeeRegistryError(
            `Flow respondió un contenido que no es JSON (HTTP ${res.status}). Revise FLOW_API_BASE_URL.`,
          );
        }
      }
      if (!res.ok) throw new EmployeeRegistryError(describeError(res, body));
      return body;
    }
  }

  private async fetchWithTimeout(url: string): Promise<Response> {
    try {
      return await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      const name = (err as Error).name;
      const reason =
        name === 'TimeoutError' || name === 'AbortError'
          ? `tiempo de espera agotado (${this.timeoutMs} ms)`
          : (err as Error).message;
      this.logger.warn(`Flow request to ${url} failed: ${reason}`);
      throw new EmployeeRegistryError(
        `No se pudo conectar con Flow: ${reason}`,
      );
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  return s.length ? s : null;
}

function describeError(res: Response, body: unknown): string {
  const error = asObject(asObject(body)?.error);
  const code = str(error?.code);
  const message = str(error?.message);
  const hint: Record<number, string> = {
    401: 'credencial inválida, vencida o revocada (FLOW_API_TOKEN)',
    403: 'IP no autorizada o la credencial no tiene el alcance employees.read',
    404: 'ruta no encontrada (revise FLOW_API_BASE_URL)',
    429: 'límite de solicitudes por minuto superado',
  };
  const detail = message ?? hint[res.status] ?? 'error inesperado';
  return `Flow respondió HTTP ${res.status}${code ? ` (${code})` : ''}: ${detail}`;
}

export function parseEmployeePage(body: unknown): {
  data: unknown[];
  pagination: { page: number; lastPage: number; total: number } | null;
} {
  const root = asObject(body);
  if (!root || !Array.isArray(root.data)) {
    throw new EmployeeRegistryError(
      'Flow devolvió una respuesta sin la lista `data` de colaboradores',
    );
  }
  const p = asObject(asObject(root.meta)?.pagination);
  const page = Number(p?.page);
  const lastPage = Number(p?.last_page);
  const total = Number(p?.total);
  return {
    data: root.data as unknown[],
    pagination:
      p && Number.isFinite(lastPage)
        ? {
            page: Number.isFinite(page) ? page : 1,
            lastPage,
            total: Number.isFinite(total) ? total : 0,
          }
        : null,
  };
}

/** Maps one Flow `IntegrationEmployee::toArray()` item. */
export function normalizeEmployee(raw: unknown): ExternalEmployeeRecord | null {
  const r = asObject(raw);
  if (!r) return null;
  const employeeNumber = str(r.employee_number);
  if (!employeeNumber) return null;
  const position = asObject(r.position);
  const organization = Array.isArray(r.organization)
    ? (r.organization as unknown[])
        .map((o) => asObject(o))
        .filter((o): o is Record<string, unknown> => o !== null)
        .map((o) => ({
          level: Number(o.level) || 0,
          label: str(o.label) ?? '',
          code: str(o.code) ?? '',
          name: str(o.name) ?? '',
        }))
        .sort((a, b) => a.level - b.level)
    : [];
  return {
    employeeNumber,
    document: str(r.document) ?? '',
    firstName: str(r.first_name) ?? '',
    lastName: str(r.last_name) ?? '',
    fullName: str(r.full_name) ?? '',
    active: (str(r.status) ?? '').toLowerCase() === 'active',
    statusLabel: str(r.status_label),
    hireDate: str(r.hire_date),
    terminationDate: str(r.termination_date),
    position:
      position && (str(position.name) || str(position.code))
        ? { code: str(position.code) ?? '', name: str(position.name) ?? '' }
        : null,
    organization,
  };
}
