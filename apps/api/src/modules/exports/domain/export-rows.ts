/**
 * Pure entity → row mappers and column definitions for every Excel export.
 * The source shapes are structural (a subset of the Prisma payloads loaded by
 * ExportDataService) so the mappers can be unit-tested without a database.
 */
import {
  ALERT_SCOPE_LABELS,
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  APPLICANT_CATEGORY_LABELS,
  COMPANY_STATUS_LABELS,
  CREDENTIAL_STATUS_LABELS,
  CREDENTIAL_TYPE_LABELS,
  CUSTODY_STATUS_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  EVENT_TYPE_LABELS,
  PARTICIPANT_ROLE_LABELS,
  PHOTO_SOURCE_LABELS,
  REQUEST_STATUS_LABELS,
  REQUEST_TYPE_LABELS,
  REVIEW_STATUS_LABELS,
  ROLE_LABELS,
  SIGNER_STATUS_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  USER_STATUS_LABELS,
  label,
} from './export-labels';
import type { ExportColumn } from './export-sheet.types';

/* ───────────────────────────── helpers ───────────────────────────── */

export interface PersonName {
  firstName: string;
  lastName: string;
  middleName?: string | null;
  secondLastName?: string | null;
}

export function fullName(p: PersonName | null | undefined): string {
  if (!p) return '';
  return [p.firstName, p.middleName, p.lastName, p.secondLastName]
    .filter((part) => part && String(part).trim())
    .join(' ');
}

export interface CompanyRef {
  legalName: string;
  tradeName?: string | null;
}

export function companyName(c: CompanyRef | null | undefined): string {
  if (!c) return '';
  return c.tradeName?.trim() ? c.tradeName : c.legalName;
}

function yesNo(value: boolean | null | undefined): string {
  return value ? 'Sí' : 'No';
}

function schedule(from: string | null, until: string | null): string {
  if (!from && !until) return '';
  return `${from ?? ''} – ${until ?? ''}`.trim();
}

/** Excel rejects cells longer than 32 767 chars. */
const MAX_CELL_CHARS = 32_000;

export function jsonCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > MAX_CELL_CHARS
    ? `${text.slice(0, MAX_CELL_CHARS)}…`
    : text;
}

/** Credential `authorizedZones` is JSON: usually string[], tolerate objects. */
export function formatZones(value: unknown): string {
  if (!Array.isArray(value)) return typeof value === 'string' ? value : '';
  return value
    .map((z: unknown) => {
      if (typeof z === 'string') return z;
      if (z && typeof z === 'object') {
        const o = z as Record<string, unknown>;
        const v = o.name ?? o.code ?? o.label;
        return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
      }
      return '';
    })
    .filter(Boolean)
    .join(', ');
}

/** Lookup map of user id → display name used for actor columns. */
export type UserNameMap = ReadonlyMap<string, string>;

function nameOf(map: UserNameMap, id: string | null | undefined): string {
  if (!id) return '';
  return map.get(id) ?? id;
}

/* ───────────────────────────── requests ───────────────────────────── */

export interface RequestSource {
  id: string;
  requestNumber: string | null;
  status: string;
  reason: string;
  serviceCompanyName: string | null;
  applicantCategory: string | null;
  validFrom: Date | null;
  validUntil: Date | null;
  scheduleFrom: string | null;
  scheduleUntil: string | null;
  observations: string | null;
  submittedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  company: CompanyRef & { taxIdentifier?: string | null };
  requestType: { code: string; name: string };
  createdByUser: PersonName & { email?: string | null };
  rejectionReason?: { name: string } | null;
  /** Active workflow stage (node key) and the role currently assigned, if any. */
  currentStage?: string | null;
  currentAssignedRole?: string | null;
  participantsCount: number;
}

export interface RequestRow {
  number: string;
  type: string;
  status: string;
  company: string;
  companyRuc: string;
  applicantCategory: string;
  reason: string;
  serviceCompany: string;
  validFrom: Date | null;
  validUntil: Date | null;
  schedule: string;
  observations: string;
  rejectionReason: string;
  createdBy: string;
  createdByEmail: string;
  submittedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  currentStage: string;
  assignedRole: string;
  participants: number;
}

export const DRAFT_LABEL = 'Borrador';

export function requestNumberOf(r: { requestNumber: string | null }): string {
  return r.requestNumber ?? DRAFT_LABEL;
}

export function toRequestRow(r: RequestSource): RequestRow {
  return {
    number: requestNumberOf(r),
    type: REQUEST_TYPE_LABELS[r.requestType.code] ?? r.requestType.name,
    status: label(REQUEST_STATUS_LABELS, r.status),
    company: companyName(r.company),
    companyRuc: r.company.taxIdentifier ?? '',
    applicantCategory: label(APPLICANT_CATEGORY_LABELS, r.applicantCategory),
    reason: r.reason,
    serviceCompany: r.serviceCompanyName ?? '',
    validFrom: r.validFrom,
    validUntil: r.validUntil,
    schedule: schedule(r.scheduleFrom, r.scheduleUntil),
    observations: r.observations ?? '',
    rejectionReason: r.rejectionReason?.name ?? '',
    createdBy: fullName(r.createdByUser),
    createdByEmail: r.createdByUser.email ?? '',
    submittedAt: r.submittedAt,
    cancelledAt: r.cancelledAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    currentStage: r.currentStage ?? '',
    assignedRole: label(ROLE_LABELS, r.currentAssignedRole),
    participants: r.participantsCount,
  };
}

export const REQUEST_COLUMNS: ExportColumn<RequestRow>[] = [
  { header: 'Número', key: 'number', width: 18 },
  { header: 'Tipo', key: 'type', width: 32 },
  { header: 'Estado', key: 'status', width: 24 },
  { header: 'Empresa', key: 'company', width: 30 },
  { header: 'RUC empresa', key: 'companyRuc', width: 18 },
  { header: 'Categoría del solicitante', key: 'applicantCategory', width: 20 },
  { header: 'Motivo', key: 'reason', width: 40 },
  { header: 'Empresa de servicio', key: 'serviceCompany', width: 26 },
  { header: 'Vigencia desde', key: 'validFrom', type: 'date' },
  { header: 'Vigencia hasta', key: 'validUntil', type: 'date' },
  { header: 'Horario', key: 'schedule', width: 16 },
  { header: 'Observaciones', key: 'observations', width: 36 },
  { header: 'Motivo de rechazo', key: 'rejectionReason', width: 26 },
  { header: 'Creada por', key: 'createdBy', width: 26 },
  { header: 'Correo del creador', key: 'createdByEmail', width: 28 },
  { header: 'Enviada el', key: 'submittedAt', type: 'date' },
  { header: 'Cancelada el', key: 'cancelledAt', type: 'date' },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
  { header: 'Actualizada el', key: 'updatedAt', type: 'date' },
  { header: 'Etapa actual', key: 'currentStage', width: 22 },
  { header: 'Rol asignado', key: 'assignedRole', width: 26 },
  { header: 'Participantes', key: 'participants', type: 'number', width: 14 },
];

/* participants */

export interface ParticipantSource {
  role: string;
  usePreviousPhoto: boolean;
  personalEmergency: boolean;
  identificationTypeCode: string | null;
  identificationSnapshot: string | null;
  fullNameSnapshot: string | null;
  companyNameSnapshot: string | null;
  departmentSnapshot: string | null;
  positionSnapshot: string | null;
  participantUser?:
    | (PersonName & {
        documentType?: string | null;
        documentNumber?: string | null;
        department?: string | null;
        position?: string | null;
        email?: string | null;
      })
    | null;
}

export interface ParticipantRow {
  requestNumber: string;
  name: string;
  identificationType: string;
  identification: string;
  company: string;
  department: string;
  position: string;
  email: string;
  role: string;
  usePreviousPhoto: string;
  personalEmergency: string;
}

export function toParticipantRow(
  requestNumber: string,
  p: ParticipantSource,
  fallbackCompany: string,
): ParticipantRow {
  const u = p.participantUser ?? null;
  return {
    requestNumber,
    name: p.fullNameSnapshot ?? fullName(u),
    identificationType:
      p.identificationTypeCode ?? label(DOCUMENT_TYPE_LABELS, u?.documentType),
    identification: p.identificationSnapshot ?? u?.documentNumber ?? '',
    company: p.companyNameSnapshot ?? fallbackCompany,
    department: p.departmentSnapshot ?? u?.department ?? '',
    position: p.positionSnapshot ?? u?.position ?? '',
    email: u?.email ?? '',
    role: label(PARTICIPANT_ROLE_LABELS, p.role),
    usePreviousPhoto: yesNo(p.usePreviousPhoto),
    personalEmergency: yesNo(p.personalEmergency),
  };
}

export const PARTICIPANT_COLUMNS: ExportColumn<ParticipantRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Nombre', key: 'name', width: 30 },
  { header: 'Tipo de identificación', key: 'identificationType', width: 20 },
  { header: 'Identificación', key: 'identification', width: 20 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Departamento', key: 'department', width: 22 },
  { header: 'Cargo', key: 'position', width: 22 },
  { header: 'Correo', key: 'email', width: 28 },
  { header: 'Rol en la solicitud', key: 'role', width: 16 },
  { header: 'Usa foto anterior', key: 'usePreviousPhoto', width: 16 },
  { header: 'Emergencia personal', key: 'personalEmergency', width: 18 },
];

/* vehicles */

export interface VehicleSource {
  brand: string;
  model: string;
  plateNumber: string;
  color: string | null;
  year: number | null;
  description: string | null;
}

export interface VehicleRow {
  requestNumber: string;
  plateNumber: string;
  brand: string;
  model: string;
  color: string;
  year: number | null;
  description: string;
}

export function toVehicleRow(
  requestNumber: string,
  v: VehicleSource,
): VehicleRow {
  return {
    requestNumber,
    plateNumber: v.plateNumber,
    brand: v.brand,
    model: v.model,
    color: v.color ?? '',
    year: v.year,
    description: v.description ?? '',
  };
}

export const VEHICLE_COLUMNS: ExportColumn<VehicleRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Placa', key: 'plateNumber', width: 14 },
  { header: 'Marca', key: 'brand', width: 18 },
  { header: 'Modelo', key: 'model', width: 18 },
  { header: 'Color', key: 'color', width: 14 },
  { header: 'Año', key: 'year', type: 'number', width: 10 },
  { header: 'Descripción', key: 'description', width: 36 },
];

/* equipment */

export interface EquipmentSource {
  equipmentType: string;
  brand: string | null;
  serialNumber: string | null;
  quantity: number;
  description: string | null;
}

export interface EquipmentRow {
  requestNumber: string;
  equipmentType: string;
  brand: string;
  serialNumber: string;
  quantity: number;
  description: string;
}

export function toEquipmentRow(
  requestNumber: string,
  e: EquipmentSource,
): EquipmentRow {
  return {
    requestNumber,
    equipmentType: e.equipmentType,
    brand: e.brand ?? '',
    serialNumber: e.serialNumber ?? '',
    quantity: e.quantity,
    description: e.description ?? '',
  };
}

export const EQUIPMENT_COLUMNS: ExportColumn<EquipmentRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Tipo de equipo', key: 'equipmentType', width: 24 },
  { header: 'Marca', key: 'brand', width: 18 },
  { header: 'Serie', key: 'serialNumber', width: 20 },
  { header: 'Cantidad', key: 'quantity', type: 'number', width: 10 },
  { header: 'Descripción', key: 'description', width: 36 },
];

/* access points */

export interface AccessPointRow {
  requestNumber: string;
  code: string;
  name: string;
}

export function toAccessPointRow(
  requestNumber: string,
  ap: { accessPoint: { code: string; name: string } },
): AccessPointRow {
  return {
    requestNumber,
    code: ap.accessPoint.code,
    name: ap.accessPoint.name,
  };
}

export const ACCESS_POINT_COLUMNS: ExportColumn<AccessPointRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Código', key: 'code', width: 16 },
  { header: 'Punto de acceso', key: 'name', width: 36 },
];

/* access areas / zones */

export interface AccessAreaSource {
  justification: string | null;
  reviewStatus: string;
  reviewedAt: Date | null;
  reviewComment: string | null;
  accessArea: { code: string; name: string; parentZoneCode: string | null };
}

export interface AccessAreaRow {
  requestNumber: string;
  zone: string;
  code: string;
  name: string;
  justification: string;
  reviewStatus: string;
  reviewedAt: Date | null;
  reviewComment: string;
}

export function toAccessAreaRow(
  requestNumber: string,
  a: AccessAreaSource,
): AccessAreaRow {
  return {
    requestNumber,
    zone: a.accessArea.parentZoneCode ?? '',
    code: a.accessArea.code,
    name: a.accessArea.name,
    justification: a.justification ?? '',
    reviewStatus: label(REVIEW_STATUS_LABELS, a.reviewStatus),
    reviewedAt: a.reviewedAt,
    reviewComment: a.reviewComment ?? '',
  };
}

export const ACCESS_AREA_COLUMNS: ExportColumn<AccessAreaRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Zona', key: 'zone', width: 14 },
  { header: 'Código', key: 'code', width: 16 },
  { header: 'Área', key: 'name', width: 32 },
  { header: 'Justificación', key: 'justification', width: 36 },
  { header: 'Estado de revisión', key: 'reviewStatus', width: 18 },
  { header: 'Revisada el', key: 'reviewedAt', type: 'date' },
  { header: 'Comentario de revisión', key: 'reviewComment', width: 36 },
];

/* documents */

export interface DocumentSource {
  status: string;
  subjectType: string;
  createdAt: Date;
  documentType: { name: string };
  latestVersion?: {
    originalFilename: string;
    uploadedAt: Date;
    versionNumber: number;
    mimeType?: string | null;
  } | null;
}

export interface DocumentRow {
  requestNumber: string;
  documentType: string;
  subject: string;
  status: string;
  fileName: string;
  version: number | null;
  uploadedAt: Date | null;
}

export function toDocumentRow(
  requestNumber: string,
  d: DocumentSource,
): DocumentRow {
  return {
    requestNumber,
    documentType: d.documentType.name,
    subject: d.subjectType === 'USER' ? 'Persona' : 'Solicitud',
    status: label(DOCUMENT_STATUS_LABELS, d.status),
    fileName: d.latestVersion?.originalFilename ?? '',
    version: d.latestVersion?.versionNumber ?? null,
    uploadedAt: d.latestVersion?.uploadedAt ?? null,
  };
}

export const DOCUMENT_COLUMNS: ExportColumn<DocumentRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Tipo de documento', key: 'documentType', width: 32 },
  { header: 'Sujeto', key: 'subject', width: 12 },
  { header: 'Estado', key: 'status', width: 14 },
  { header: 'Archivo', key: 'fileName', width: 36 },
  { header: 'Versión', key: 'version', type: 'number', width: 10 },
  { header: 'Cargado el', key: 'uploadedAt', type: 'date' },
];

/* events / history */

export interface RequestEventSource {
  eventType: string;
  fromStatus: string | null;
  toStatus: string;
  actorUserId: string | null;
  actorRoleCode: string | null;
  reasonCode: string | null;
  comment: string | null;
  occurredAt: Date;
}

export interface RequestEventRow {
  requestNumber: string;
  eventType: string;
  fromStatus: string;
  toStatus: string;
  actor: string;
  actorRole: string;
  reasonCode: string;
  comment: string;
  occurredAt: Date;
}

export function toRequestEventRow(
  requestNumber: string,
  e: RequestEventSource,
  users: UserNameMap,
): RequestEventRow {
  return {
    requestNumber,
    eventType: label(EVENT_TYPE_LABELS, e.eventType),
    fromStatus: label(REQUEST_STATUS_LABELS, e.fromStatus),
    toStatus: label(REQUEST_STATUS_LABELS, e.toStatus),
    actor: nameOf(users, e.actorUserId),
    actorRole: label(ROLE_LABELS, e.actorRoleCode),
    reasonCode: e.reasonCode ?? '',
    comment: e.comment ?? '',
    occurredAt: e.occurredAt,
  };
}

export const REQUEST_EVENT_COLUMNS: ExportColumn<RequestEventRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Evento', key: 'eventType', width: 22 },
  { header: 'Estado anterior', key: 'fromStatus', width: 24 },
  { header: 'Estado nuevo', key: 'toStatus', width: 24 },
  { header: 'Actor', key: 'actor', width: 26 },
  { header: 'Rol del actor', key: 'actorRole', width: 26 },
  { header: 'Código de motivo', key: 'reasonCode', width: 18 },
  { header: 'Comentario', key: 'comment', width: 40 },
  { header: 'Fecha', key: 'occurredAt', type: 'date' },
];

/* ───────────────────────────── credentials ───────────────────────────── */

export interface CredentialSource {
  credentialNumber: string;
  cardCode: string | null;
  credentialType: string;
  status: string;
  holderName: string | null;
  authorizedZones: unknown;
  issuedAt: Date | null;
  expiresAt: Date | null;
  producedAt: Date | null;
  readyAt: Date | null;
  deliveredAt: Date | null;
  pickupScheduledAt: Date | null;
  pickupLocation: string | null;
  photoSource: string | null;
  observations: string | null;
  createdAt: Date;
  subjectUser?: PersonName | null;
  request: { requestNumber: string | null; company: CompanyRef };
  deliveryRecord?: {
    receivedByName: string;
    receivedByIdentification: string;
  } | null;
}

export interface CredentialRow {
  credentialNumber: string;
  cardCode: string;
  type: string;
  holder: string;
  company: string;
  requestNumber: string;
  status: string;
  zones: string;
  issuedAt: Date | null;
  expiresAt: Date | null;
  producedAt: Date | null;
  readyAt: Date | null;
  deliveredAt: Date | null;
  receivedBy: string;
  pickupScheduledAt: Date | null;
  pickupLocation: string;
  photoSource: string;
  observations: string;
  createdAt: Date;
}

export function toCredentialRow(c: CredentialSource): CredentialRow {
  return {
    credentialNumber: c.credentialNumber,
    cardCode: c.cardCode ?? '',
    type: label(CREDENTIAL_TYPE_LABELS, c.credentialType),
    holder: c.holderName ?? fullName(c.subjectUser),
    company: companyName(c.request.company),
    requestNumber: requestNumberOf(c.request),
    status: label(CREDENTIAL_STATUS_LABELS, c.status),
    zones: formatZones(c.authorizedZones),
    issuedAt: c.issuedAt,
    expiresAt: c.expiresAt,
    producedAt: c.producedAt,
    readyAt: c.readyAt,
    deliveredAt: c.deliveredAt,
    receivedBy: c.deliveryRecord
      ? `${c.deliveryRecord.receivedByName} (${c.deliveryRecord.receivedByIdentification})`
      : '',
    pickupScheduledAt: c.pickupScheduledAt,
    pickupLocation: c.pickupLocation ?? '',
    photoSource: label(PHOTO_SOURCE_LABELS, c.photoSource),
    observations: c.observations ?? '',
    createdAt: c.createdAt,
  };
}

export const CREDENTIAL_COLUMNS: ExportColumn<CredentialRow>[] = [
  { header: 'Número', key: 'credentialNumber', width: 18 },
  { header: 'Código de tarjeta', key: 'cardCode', width: 18 },
  { header: 'Tipo', key: 'type', width: 26 },
  { header: 'Titular', key: 'holder', width: 30 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Estado', key: 'status', width: 22 },
  { header: 'Zonas autorizadas', key: 'zones', width: 30 },
  { header: 'Emitida el', key: 'issuedAt', type: 'date' },
  { header: 'Vence el', key: 'expiresAt', type: 'date' },
  { header: 'Confeccionada el', key: 'producedAt', type: 'date' },
  { header: 'Lista el', key: 'readyAt', type: 'date' },
  { header: 'Entregada el', key: 'deliveredAt', type: 'date' },
  { header: 'Recibida por', key: 'receivedBy', width: 30 },
  { header: 'Retiro programado', key: 'pickupScheduledAt', type: 'date' },
  { header: 'Lugar de retiro', key: 'pickupLocation', width: 22 },
  { header: 'Origen de la foto', key: 'photoSource', width: 16 },
  { header: 'Observaciones', key: 'observations', width: 36 },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
];

/* ───────────────────────────── custody ───────────────────────────── */

export interface CustodySource {
  holderName: string | null;
  documentType: string;
  documentIdentifier: string;
  temporaryPermitRef: string | null;
  receivedByUserId: string;
  depositTime: Date;
  expectedReturnAt: Date | null;
  depositNotes: string | null;
  returnTime: Date | null;
  returnedByUserId: string | null;
  returnReceivedBy: string | null;
  returnCondition: string | null;
  returnNotes: string | null;
  status: 'ACTIVE' | 'RETURNED' | 'OVERDUE';
  credentialNumber: string;
  company: string;
}

export interface CustodyRow {
  credentialNumber: string;
  holder: string;
  company: string;
  documentType: string;
  documentIdentifier: string;
  temporaryPermitRef: string;
  status: string;
  overdue: string;
  receivedBy: string;
  depositTime: Date;
  expectedReturnAt: Date | null;
  depositNotes: string;
  returnTime: Date | null;
  returnedBy: string;
  returnReceivedBy: string;
  returnCondition: string;
  returnNotes: string;
}

export function toCustodyRow(c: CustodySource, users: UserNameMap): CustodyRow {
  return {
    credentialNumber: c.credentialNumber,
    holder: c.holderName ?? '',
    company: c.company,
    documentType: label(DOCUMENT_TYPE_LABELS, c.documentType),
    documentIdentifier: c.documentIdentifier,
    temporaryPermitRef: c.temporaryPermitRef ?? '',
    status: label(CUSTODY_STATUS_LABELS, c.status),
    overdue: yesNo(c.status === 'OVERDUE'),
    receivedBy: nameOf(users, c.receivedByUserId),
    depositTime: c.depositTime,
    expectedReturnAt: c.expectedReturnAt,
    depositNotes: c.depositNotes ?? '',
    returnTime: c.returnTime,
    returnedBy: nameOf(users, c.returnedByUserId),
    returnReceivedBy: c.returnReceivedBy ?? '',
    returnCondition: c.returnCondition ?? '',
    returnNotes: c.returnNotes ?? '',
  };
}

export const CUSTODY_COLUMNS: ExportColumn<CustodyRow>[] = [
  { header: 'Credencial', key: 'credentialNumber', width: 18 },
  { header: 'Titular', key: 'holder', width: 30 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Tipo de documento', key: 'documentType', width: 18 },
  { header: 'Identificación', key: 'documentIdentifier', width: 20 },
  { header: 'Permiso temporal', key: 'temporaryPermitRef', width: 18 },
  { header: 'Estado', key: 'status', width: 14 },
  { header: 'Vencido', key: 'overdue', width: 10 },
  { header: 'Recibido por', key: 'receivedBy', width: 26 },
  { header: 'Depositado el', key: 'depositTime', type: 'date' },
  { header: 'Devolución esperada', key: 'expectedReturnAt', type: 'date' },
  { header: 'Notas de depósito', key: 'depositNotes', width: 30 },
  { header: 'Devuelto el', key: 'returnTime', type: 'date' },
  { header: 'Devuelto por', key: 'returnedBy', width: 26 },
  { header: 'Entregado a', key: 'returnReceivedBy', width: 26 },
  { header: 'Condición', key: 'returnCondition', width: 16 },
  { header: 'Notas de devolución', key: 'returnNotes', width: 30 },
];

/* ───────────────────────────── companies ───────────────────────────── */

export interface CompanySource {
  legalName: string;
  tradeName: string | null;
  taxIdentifier: string | null;
  dv: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  mainContactName: string | null;
  status: string;
  externalClientId: string | null;
  externalSource: string | null;
  externalSyncedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyRow {
  legalName: string;
  tradeName: string;
  ruc: string;
  dv: string;
  status: string;
  email: string;
  phone: string;
  address: string;
  mainContact: string;
  externalClientId: string;
  externalSource: string;
  externalSyncedAt: Date | null;
  usersCount: number | null;
  requestsCount: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toCompanyRow(
  c: CompanySource,
  counts?: { users: number; requests: number },
): CompanyRow {
  return {
    legalName: c.legalName,
    tradeName: c.tradeName ?? '',
    ruc: c.taxIdentifier ?? '',
    dv: c.dv ?? '',
    status: label(COMPANY_STATUS_LABELS, c.status),
    email: c.email ?? '',
    phone: c.phone ?? '',
    address: c.address ?? '',
    mainContact: c.mainContactName ?? '',
    externalClientId: c.externalClientId ?? '',
    externalSource: c.externalSource ?? 'Manual',
    externalSyncedAt: c.externalSyncedAt,
    usersCount: counts?.users ?? null,
    requestsCount: counts?.requests ?? null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export const COMPANY_COLUMNS: ExportColumn<CompanyRow>[] = [
  { header: 'Razón social', key: 'legalName', width: 36 },
  { header: 'Nombre comercial', key: 'tradeName', width: 30 },
  { header: 'RUC', key: 'ruc', width: 20 },
  { header: 'DV', key: 'dv', width: 8 },
  { header: 'Estado', key: 'status', width: 12 },
  { header: 'Correo', key: 'email', width: 28 },
  { header: 'Teléfono', key: 'phone', width: 16 },
  { header: 'Dirección', key: 'address', width: 36 },
  { header: 'Contacto principal', key: 'mainContact', width: 26 },
  { header: 'Id cliente AITSA', key: 'externalClientId', width: 18 },
  { header: 'Origen', key: 'externalSource', width: 12 },
  { header: 'Sincronizada el', key: 'externalSyncedAt', type: 'date' },
  { header: 'Usuarios', key: 'usersCount', type: 'number', width: 10 },
  { header: 'Solicitudes', key: 'requestsCount', type: 'number', width: 12 },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
  { header: 'Actualizada el', key: 'updatedAt', type: 'date' },
];

export interface SignerSource {
  position: string;
  status: string;
  validFrom: Date;
  validUntil: Date | null;
  revokedAt: Date | null;
  revocationReason: string | null;
  createdAt: Date;
  company: CompanyRef;
  signerUser: PersonName & {
    email?: string | null;
    documentNumber?: string | null;
  };
}

export interface SignerRow {
  company: string;
  signer: string;
  identification: string;
  email: string;
  position: string;
  status: string;
  validFrom: Date;
  validUntil: Date | null;
  revokedAt: Date | null;
  revocationReason: string;
  createdAt: Date;
}

export function toSignerRow(s: SignerSource): SignerRow {
  return {
    company: companyName(s.company),
    signer: fullName(s.signerUser),
    identification: s.signerUser.documentNumber ?? '',
    email: s.signerUser.email ?? '',
    position: s.position,
    status: label(SIGNER_STATUS_LABELS, s.status),
    validFrom: s.validFrom,
    validUntil: s.validUntil,
    revokedAt: s.revokedAt,
    revocationReason: s.revocationReason ?? '',
    createdAt: s.createdAt,
  };
}

export const SIGNER_COLUMNS: ExportColumn<SignerRow>[] = [
  { header: 'Empresa', key: 'company', width: 30 },
  { header: 'Firmante', key: 'signer', width: 30 },
  { header: 'Identificación', key: 'identification', width: 18 },
  { header: 'Correo', key: 'email', width: 28 },
  { header: 'Cargo', key: 'position', width: 24 },
  { header: 'Estado', key: 'status', width: 12 },
  { header: 'Vigente desde', key: 'validFrom', type: 'date' },
  { header: 'Vigente hasta', key: 'validUntil', type: 'date' },
  { header: 'Revocado el', key: 'revokedAt', type: 'date' },
  { header: 'Motivo de revocación', key: 'revocationReason', width: 30 },
  { header: 'Registrado el', key: 'createdAt', type: 'date' },
];

/* ───────────────────────────── users ───────────────────────────── */

/**
 * Deliberately narrow: no password hash, tokens, recovery codes or
 * refresh sessions are part of the user export shape.
 */
export interface UserSource extends PersonName {
  documentType: string;
  documentNumber: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  department: string | null;
  position: string | null;
  employeeNumber: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  company?: CompanyRef | null;
  roles: string[];
  lastLoginAt: Date | null;
  mustChangePassword: boolean | null;
}

export interface UserRow {
  name: string;
  documentType: string;
  documentNumber: string;
  email: string;
  phone: string;
  mobile: string;
  company: string;
  department: string;
  position: string;
  employeeNumber: string;
  roles: string;
  status: string;
  mustChangePassword: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toUserRow(u: UserSource): UserRow {
  return {
    name: fullName(u),
    documentType: label(DOCUMENT_TYPE_LABELS, u.documentType),
    documentNumber: u.documentNumber,
    email: u.email ?? '',
    phone: u.phone ?? '',
    mobile: u.mobile ?? '',
    company: companyName(u.company),
    department: u.department ?? '',
    position: u.position ?? '',
    employeeNumber: u.employeeNumber ?? '',
    roles: u.roles.map((r) => label(ROLE_LABELS, r)).join(', '),
    status: label(USER_STATUS_LABELS, u.status),
    mustChangePassword:
      u.mustChangePassword === null ? '' : yesNo(u.mustChangePassword),
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export const USER_COLUMNS: ExportColumn<UserRow>[] = [
  { header: 'Nombre', key: 'name', width: 32 },
  { header: 'Tipo de documento', key: 'documentType', width: 18 },
  { header: 'Número de documento', key: 'documentNumber', width: 20 },
  { header: 'Correo', key: 'email', width: 30 },
  { header: 'Teléfono', key: 'phone', width: 16 },
  { header: 'Celular', key: 'mobile', width: 16 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Departamento', key: 'department', width: 22 },
  { header: 'Cargo', key: 'position', width: 22 },
  { header: 'Nº de empleado', key: 'employeeNumber', width: 16 },
  { header: 'Roles', key: 'roles', width: 36 },
  { header: 'Estado', key: 'status', width: 18 },
  { header: 'Debe cambiar contraseña', key: 'mustChangePassword', width: 14 },
  { header: 'Último acceso', key: 'lastLoginAt', type: 'date' },
  { header: 'Creado el', key: 'createdAt', type: 'date' },
  { header: 'Actualizado el', key: 'updatedAt', type: 'date' },
];

/* ───────────────────────────── audit ───────────────────────────── */

export interface AuditSource {
  actorUserId: string | null;
  actorCompanyId: string | null;
  action: string;
  aggregateType: string;
  aggregateId: string | null;
  previousData: unknown;
  newData: unknown;
  metadata: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  correlationId: string | null;
  occurredAt: Date;
}

export interface AuditRow {
  occurredAt: Date;
  actor: string;
  actorCompany: string;
  action: string;
  aggregateType: string;
  aggregateId: string;
  ipAddress: string;
  userAgent: string;
  correlationId: string;
  previousData: string;
  newData: string;
  metadata: string;
}

export function toAuditRow(
  a: AuditSource,
  users: UserNameMap,
  companies: ReadonlyMap<string, string>,
): AuditRow {
  return {
    occurredAt: a.occurredAt,
    actor: a.actorUserId ? nameOf(users, a.actorUserId) : 'Sistema',
    actorCompany: a.actorCompanyId
      ? (companies.get(a.actorCompanyId) ?? a.actorCompanyId)
      : '',
    action: a.action,
    aggregateType: a.aggregateType,
    aggregateId: a.aggregateId ?? '',
    ipAddress: a.ipAddress ?? '',
    userAgent: a.userAgent ?? '',
    correlationId: a.correlationId ?? '',
    previousData: jsonCell(a.previousData),
    newData: jsonCell(a.newData),
    metadata: jsonCell(a.metadata),
  };
}

export const AUDIT_COLUMNS: ExportColumn<AuditRow>[] = [
  { header: 'Fecha', key: 'occurredAt', type: 'date' },
  { header: 'Actor', key: 'actor', width: 28 },
  { header: 'Empresa del actor', key: 'actorCompany', width: 28 },
  { header: 'Acción', key: 'action', width: 30 },
  { header: 'Entidad', key: 'aggregateType', width: 18 },
  { header: 'Id de entidad', key: 'aggregateId', width: 38 },
  { header: 'IP', key: 'ipAddress', width: 16 },
  { header: 'Agente de usuario', key: 'userAgent', width: 30 },
  { header: 'Correlación', key: 'correlationId', width: 38 },
  { header: 'Datos anteriores', key: 'previousData', width: 40 },
  { header: 'Datos nuevos', key: 'newData', width: 40 },
  { header: 'Metadatos', key: 'metadata', width: 40 },
];

/* ───────────────────────────── alerts ───────────────────────────── */

export interface AlertSource {
  ruleCode: string;
  severity: string;
  entityType: string;
  entityId: string;
  title: string;
  message: string;
  status: string;
  observedAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
  rule?: { name: string; scope: string } | null;
  company?: CompanyRef | null;
  acknowledger?: PersonName | null;
}

export interface AlertRow {
  title: string;
  message: string;
  severity: string;
  status: string;
  scope: string;
  rule: string;
  entityType: string;
  entityId: string;
  company: string;
  observedAt: Date;
  acknowledgedBy: string;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

export function toAlertRow(a: AlertSource): AlertRow {
  return {
    title: a.title,
    message: a.message,
    severity: label(ALERT_SEVERITY_LABELS, a.severity),
    status: label(ALERT_STATUS_LABELS, a.status),
    scope: label(ALERT_SCOPE_LABELS, a.rule?.scope),
    rule: a.rule?.name ?? a.ruleCode,
    entityType: a.entityType,
    entityId: a.entityId,
    company: a.company ? companyName(a.company) : 'Global',
    observedAt: a.observedAt,
    acknowledgedBy: fullName(a.acknowledger),
    acknowledgedAt: a.acknowledgedAt,
    resolvedAt: a.resolvedAt,
    createdAt: a.createdAt,
  };
}

export const ALERT_COLUMNS: ExportColumn<AlertRow>[] = [
  { header: 'Título', key: 'title', width: 36 },
  { header: 'Mensaje', key: 'message', width: 50 },
  { header: 'Severidad', key: 'severity', width: 14 },
  { header: 'Estado', key: 'status', width: 14 },
  { header: 'Ámbito', key: 'scope', width: 18 },
  { header: 'Regla', key: 'rule', width: 30 },
  { header: 'Entidad', key: 'entityType', width: 16 },
  { header: 'Id de entidad', key: 'entityId', width: 38 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Observada el', key: 'observedAt', type: 'date' },
  { header: 'Reconocida por', key: 'acknowledgedBy', width: 26 },
  { header: 'Reconocida el', key: 'acknowledgedAt', type: 'date' },
  { header: 'Resuelta el', key: 'resolvedAt', type: 'date' },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
];

/* ───────────────────────────── review tasks ───────────────────────────── */

export interface ReviewTaskSource {
  taskType: string;
  status: string;
  assignedToUserId: string | null;
  assignedRoleCode: string | null;
  createdAt: Date;
  assignedAt: Date | null;
  completedAt: Date | null;
  dueAt: Date | null;
  request: {
    requestNumber: string | null;
    status: string;
    company: CompanyRef;
    requestType: { code: string; name: string };
  };
}

export interface ReviewTaskRow {
  requestNumber: string;
  requestType: string;
  company: string;
  requestStatus: string;
  taskType: string;
  taskStatus: string;
  assignedRole: string;
  assignedTo: string;
  createdAt: Date;
  assignedAt: Date | null;
  dueAt: Date | null;
  completedAt: Date | null;
  overdue: string;
}

export function toReviewTaskRow(
  t: ReviewTaskSource,
  users: UserNameMap,
  now: Date = new Date(),
): ReviewTaskRow {
  const open = t.status !== 'COMPLETED' && t.status !== 'CANCELLED';
  return {
    requestNumber: requestNumberOf(t.request),
    requestType:
      REQUEST_TYPE_LABELS[t.request.requestType.code] ??
      t.request.requestType.name,
    company: companyName(t.request.company),
    requestStatus: label(REQUEST_STATUS_LABELS, t.request.status),
    taskType: label(TASK_TYPE_LABELS, t.taskType),
    taskStatus: label(TASK_STATUS_LABELS, t.status),
    assignedRole: label(ROLE_LABELS, t.assignedRoleCode),
    assignedTo: nameOf(users, t.assignedToUserId),
    createdAt: t.createdAt,
    assignedAt: t.assignedAt,
    dueAt: t.dueAt,
    completedAt: t.completedAt,
    overdue: yesNo(open && !!t.dueAt && t.dueAt < now),
  };
}

export const REVIEW_TASK_COLUMNS: ExportColumn<ReviewTaskRow>[] = [
  { header: 'Solicitud', key: 'requestNumber', width: 18 },
  { header: 'Tipo de solicitud', key: 'requestType', width: 30 },
  { header: 'Empresa', key: 'company', width: 28 },
  { header: 'Estado de la solicitud', key: 'requestStatus', width: 24 },
  { header: 'Tipo de tarea', key: 'taskType', width: 20 },
  { header: 'Estado de la tarea', key: 'taskStatus', width: 16 },
  { header: 'Rol asignado', key: 'assignedRole', width: 26 },
  { header: 'Asignada a', key: 'assignedTo', width: 26 },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
  { header: 'Asignada el', key: 'assignedAt', type: 'date' },
  { header: 'Vence el', key: 'dueAt', type: 'date' },
  { header: 'Completada el', key: 'completedAt', type: 'date' },
  { header: 'Vencida', key: 'overdue', width: 10 },
];
