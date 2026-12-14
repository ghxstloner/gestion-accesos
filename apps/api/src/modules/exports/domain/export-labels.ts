/**
 * Spanish labels used by the Excel exports. Kept API-side so the generated
 * workbooks read the same as the web UI (see apps/web/lib/constants.ts) without
 * depending on the frontend bundle.
 */

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Borrador',
  SUBMITTED: 'Enviada',
  UNDER_DOCUMENT_REVIEW: 'En revisión documental',
  RETURNED_FOR_CORRECTION: 'Devuelta para corrección',
  DOCUMENTS_APPROVED: 'Documentos aprobados',
  PENDING_FINAL_APPROVAL: 'Pendiente de aprobación',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
  IN_PRODUCTION: 'En confección',
  READY_FOR_DELIVERY: 'Lista para entrega',
  DELIVERED: 'Entregada',
  CANCELLED: 'Cancelada',
};

export const REQUEST_TYPE_LABELS: Record<string, string> = {
  PERMANENT_CARD: 'Carné permanente',
  TEMPORARY_PERSON: 'Permiso temporal para persona',
  TEMPORARY_VEHICLE: 'Permiso temporal para vehículo',
  TEMPORARY_EQUIPMENT: 'Permiso temporal para herramienta o equipo',
};

export const APPLICANT_CATEGORY_LABELS: Record<string, string> = {
  RENEWAL: 'Renovación',
  FIRST_ENTRY: 'Primer ingreso',
  SUPPLIER: 'Proveedor',
};

export const PARTICIPANT_ROLE_LABELS: Record<string, string> = {
  PRIMARY: 'Principal',
  BENEFICIARY: 'Beneficiario',
};

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  REPLACED: 'Reemplazado',
};

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  CREATED: 'Creada',
  SUBMITTED: 'Enviada',
  RESUBMITTED: 'Reenviada',
  ASSIGNED: 'Asignada',
  DOCUMENT_APPROVED: 'Documento aprobado',
  DOCUMENT_REJECTED: 'Documento rechazado',
  STAGE_APPROVED: 'Etapa aprobada',
  RETURNED: 'Devuelta',
  REJECTED: 'Rechazada',
  APPROVED: 'Aprobada',
  STARTED_PRODUCTION: 'Inicio de confección',
  MARKED_READY: 'Lista para entrega',
  DELIVERED: 'Entregada',
  REVERTED_PRODUCTION: 'Confección revertida',
  RETURNED_TO_PRODUCTION: 'Devuelta a confección',
  CORRECTED_DELIVERY: 'Entrega corregida',
  CANCELLED: 'Cancelada',
  REVOKED_SIGNER: 'Firmante revocado',
  DEACTIVATED: 'Desactivada',
  SUSPENDED: 'Suspendida',
  ACTIVATED: 'Activada',
  EXPIRED: 'Vencida',
  REVOKED: 'Revocada',
  REPLACED: 'Reemplazada',
  REACTIVATED: 'Reactivada',
  PHOTO_CAPTURED: 'Foto capturada',
  PHOTO_UPLOADED: 'Foto cargada',
  PHOTO_REUSED: 'Foto reutilizada',
  CUSTODY_DEPOSITED: 'Documento en custodia',
  CUSTODY_RETURNED: 'Custodia devuelta',
};

export const CREDENTIAL_TYPE_LABELS: Record<string, string> = {
  PERMANENT_CARD: 'Carné permanente',
  TEMPORARY_PERSON_PASS: 'Pase temporal de persona',
  TEMPORARY_VEHICLE_PASS: 'Pase temporal de vehículo',
  TEMPORARY_EQUIPMENT_PASS: 'Pase temporal de equipo',
};

export const CREDENTIAL_STATUS_LABELS: Record<string, string> = {
  PENDING_PRODUCTION: 'Pendiente de confección',
  IN_PRODUCTION: 'En confección',
  READY_FOR_DELIVERY: 'Lista para entrega',
  DELIVERED: 'Entregada',
  SUSPENDED: 'Suspendida',
  REVOKED: 'Revocada',
  EXPIRED: 'Vencida',
  CANCELLED: 'Cancelada',
};

export const PHOTO_SOURCE_LABELS: Record<string, string> = {
  CAPTURED: 'Capturada',
  UPLOADED: 'Cargada',
  REUSED: 'Reutilizada',
};

export const CUSTODY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'En custodia',
  RETURNED: 'Devuelto',
  OVERDUE: 'Vencido',
};

export const COMPANY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activa',
  INACTIVE: 'Inactiva',
  SUSPENDED: 'Suspendida',
};

export const USER_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
  BLOCKED: 'Bloqueado',
  PENDING_ACTIVATION: 'Pendiente de activación',
};

export const SIGNER_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
  REVOKED: 'Revocado',
};

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  NATIONAL_ID: 'Cédula',
  PASSPORT: 'Pasaporte',
  RESIDENCE_ID: 'Carné de residente',
  OTHER: 'Otro',
};

export const ROLE_LABELS: Record<string, string> = {
  SYSTEM_ADMIN: 'Administrador general',
  COMPANY_ADMIN: 'Administrador de empresa',
  APPLICANT: 'Solicitante / Colaborador',
  DOCUMENT_RECEIVER: 'Receptor de documentos',
  ACCESS_DOCUMENTS_MANAGER: 'Jefe de documentos de acceso',
  CARD_ISSUER: 'Emisor de carné',
};

export const ALERT_SEVERITY_LABELS: Record<string, string> = {
  INFO: 'Informativa',
  WARN: 'Advertencia',
  CRITICAL: 'Crítica',
};

export const ALERT_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Abierta',
  ACKNOWLEDGED: 'Reconocida',
  RESOLVED: 'Resuelta',
};

export const ALERT_SCOPE_LABELS: Record<string, string> = {
  CREDENTIAL: 'Credenciales',
  CUSTODY: 'Custodia',
  WORKFLOW: 'Flujo de trabajo',
  REVIEW: 'Revisión',
  JOB: 'Tareas programadas',
};

export const TASK_TYPE_LABELS: Record<string, string> = {
  DOCUMENT_REVIEW: 'Revisión documental',
  FINAL_APPROVAL: 'Aprobación final',
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  ASSIGNED: 'Asignada',
  CLAIMED: 'Tomada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  EXPIRED: 'Vencida',
};

/** Label lookup that falls back to the raw code (or empty for nullish). */
export function label(
  map: Record<string, string>,
  code: string | null | undefined,
): string {
  if (code === null || code === undefined || code === '') return '';
  return map[code] ?? code;
}

/** Spanish labels for filter keys shown on the "Resumen" sheet. */
export const FILTER_LABELS: Record<string, string> = {
  companyId: 'Empresa',
  createdByUserId: 'Creada por',
  status: 'Estado',
  requestTypeId: 'Tipo de solicitud',
  search: 'Búsqueda',
  credentialType: 'Tipo de credencial',
  requestId: 'Solicitud',
  subjectUserId: 'Titular',
  cardCode: 'Código de tarjeta',
  credentialNumber: 'Número de credencial',
  role: 'Rol',
  from: 'Desde',
  to: 'Hasta',
  actorUserId: 'Usuario',
  actorCompanyId: 'Empresa del actor',
  action: 'Acción',
  aggregateType: 'Entidad',
  aggregateId: 'Id de entidad',
  correlationId: 'Correlación',
  result: 'Resultado',
  scope: 'Ámbito',
  severity: 'Severidad',
  requestStatus: 'Estado de la solicitud',
  taskStatus: 'Estado de la tarea',
  taskType: 'Tipo de tarea',
  assignedRoleCode: 'Rol asignado',
  assignedToUserId: 'Asignada a',
};
