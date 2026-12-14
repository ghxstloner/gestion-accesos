import type { DocumentType } from '@prisma/client';
import type { UserStatus } from '../entities/user.entity';

/** User fields read and written by the HR employee sync. */
export interface SyncedUserRow {
  id: string;
  documentType: DocumentType;
  documentNumber: string;
  normalizedDocumentNumber: string;
  firstName: string;
  lastName: string;
  companyId: string | null;
  employeeNumber: string | null;
  position: string | null;
  department: string | null;
  status: UserStatus;
  externalSource: string | null;
  externalEmployeeId: string | null;
}

/** Fields the sync may change on an existing user. */
export type SyncedUserPatch = Partial<
  Pick<
    SyncedUserRow,
    | 'documentType'
    | 'documentNumber'
    | 'normalizedDocumentNumber'
    | 'firstName'
    | 'lastName'
    | 'companyId'
    | 'employeeNumber'
    | 'position'
    | 'department'
    | 'externalSource'
    | 'externalEmployeeId'
  >
>;

export interface NewSyncedUser {
  documentType: DocumentType;
  documentNumber: string;
  normalizedDocumentNumber: string;
  firstName: string;
  lastName: string;
  companyId: string;
  employeeNumber: string;
  position: string | null;
  department: string | null;
  externalSource: string;
  externalEmployeeId: string;
  createdBy: string | null;
  /** Role granted on creation (least-privileged). */
  roleCode: 'APPLICANT';
}

export interface SyncAuditEntry {
  actorUserId: string | null;
  action: string;
  aggregateType: string;
  aggregateId: string | null;
  previousData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
}

export interface EmployeeUserStorePort {
  findCompanyById(
    id: string,
  ): Promise<{ id: string; legalName: string } | null>;
  findCompanyByTaxIdentifier(
    taxIdentifier: string,
  ): Promise<{ id: string; legalName: string } | null>;
  findByExternalId(
    source: string,
    externalEmployeeId: string,
  ): Promise<SyncedUserRow | null>;
  /** Users whose normalised document matches, for any of the given types. */
  findByDocument(
    normalizedDocumentNumber: string,
    documentTypes: DocumentType[],
  ): Promise<SyncedUserRow[]>;
  /** Creates the user (no AuthIdentity => no usable password) + its role. */
  create(input: NewSyncedUser, syncedAt: Date): Promise<SyncedUserRow>;
  update(id: string, patch: SyncedUserPatch, syncedAt: Date): Promise<void>;
  /** Sets status INACTIVE and revokes the user's refresh sessions. */
  deactivate(id: string, syncedAt: Date): Promise<void>;
  recordAudit(entry: SyncAuditEntry): Promise<void>;
  /** Latest audit event with one of these actions (to report the last run). */
  findLatestAudit(
    actions: string[],
  ): Promise<{ action: string; occurredAt: Date; metadata: unknown } | null>;
}

export const EMPLOYEE_USER_STORE = Symbol('EMPLOYEE_USER_STORE');
