import { DomainError } from '../../../common/domain/errors/domain-error';

/**
 * Collaborator record as published by the HR system "Flow"
 * (`GET /api/v1/integration/employees`, see Flow
 * `App\Domain\Integration\Data\IntegrationEmployee::toArray()`).
 */
export interface ExternalEmployeeRecord {
  /** Flow `employee_number` (nompersonal.ficha). Stable match key. */
  employeeNumber: string;
  /** Cédula as stored in Flow (nompersonal.cedula). */
  document: string;
  firstName: string;
  lastName: string;
  fullName: string;
  /** Flow `status` = 'active' | 'inactive' ('Egresado' / 'De Baja'). */
  active: boolean;
  statusLabel: string | null;
  hireDate: string | null;
  terminationDate: string | null;
  position: { code: string; name: string } | null;
  /** Organisation levels, ordered from the top level down. */
  organization: Array<{
    level: number;
    label: string;
    code: string;
    name: string;
  }>;
}

export interface EmployeeRegistryPort {
  /** Value stored in `users.external_source` for records from this registry. */
  readonly source: string;
  /** False when base URL / token are missing; callers should fail fast. */
  isConfigured(): boolean;
  /** Full pass over every employee (active and inactive), all pages. */
  listAll(): Promise<ExternalEmployeeRecord[]>;
  /** Lightweight connection test (credential, IP allowlist, scopes). */
  ping(): Promise<EmployeeRegistryConnectionInfo>;
}

export interface EmployeeRegistryConnectionInfo {
  clientName: string | null;
  scopes: string[];
  expiresAt: string | null;
}

export const EMPLOYEE_REGISTRY = Symbol('EMPLOYEE_REGISTRY');

/** The HR registry is unreachable, misconfigured or rejected the call. */
export class EmployeeRegistryError extends DomainError {
  readonly code = 'EXTERNAL_SERVICE_ERROR';
  readonly statusCode = 502;
}
