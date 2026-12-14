/**
 * Human-readable labels for audit actions (`aggregate.verb`). Unknown actions
 * fall back to a readable version of the raw code so the UI never shows
 * internal identifiers to operators or auditors.
 */
const ACTION_LABELS: Record<string, string> = {
  "user.login_success": "inició sesión",
  "user.login_failed": "intento de inicio de sesión fallido",
  "user.logout": "cerró sesión",
  "request.created": "creó una solicitud",
  "request.submit": "envió una solicitud",
  "request.resubmit": "reenvió una solicitud corregida",
  "request.cancel": "canceló una solicitud",
  "request.advance_to_document_review": "inició la revisión documental",
  "request.approve_documents": "aprobó la documentación",
  "request.advance_to_final": "envió a aprobación final",
  "request.approve_final": "aprobó una solicitud",
  "request.return": "devolvió una solicitud para corrección",
  "request.reject": "rechazó una solicitud",
  "credential.issue": "creó una credencial",
  "credential.deliver": "entregó una credencial",
  "credential.transition": "cambió el estado de una credencial",
  "credential.photo": "registró la fotografía de una credencial",
  "credential.photo.attach": "adjuntó la fotografía de una credencial",
  "credential.photo.reuse": "reutilizó la fotografía de una credencial",
  "credential.start_production": "inició la confección de una credencial",
  "credential.mark_ready": "marcó una credencial lista para entrega",
  "credential.pickup_scheduled": "asignó la fecha de retiro de una credencial",
  "credential.suspend": "suspendió una credencial",
  "credential.reactivate": "reactivó una credencial",
  "credential.revoke": "revocó una credencial",
  "credential.cancel": "canceló una credencial",
  "credential.replace": "repuso una credencial",
  "credential.update": "actualizó una credencial",
  "credential.expired": "registró el vencimiento de una credencial",
  "credential.near_expiry": "alertó una credencial próxima a vencer",
  "user.password_changed": "cambió su contraseña",
  "user.password_recovery_requested": "solicitó recuperar su contraseña",
  "user.password_recovery_code_generated": "generó un código de recuperación",
  "user.password_reset_success": "restableció su contraseña",
  "settings.manage": "actualizó la configuración",
  "workflow.sla_overdue": "registró una tarea con SLA vencido",
  "request.flow.intake_channel": "registró el canal de recepción",
  "request.flow.escort": "asignó el escolta de un permiso temporal",
  "request.flow.exam": "registró el resultado de los exámenes",
  "users.hr_sync_completed": "sincronizó colaboradores desde RR.HH.",
  "users.hr_sync_failed": "falló la sincronización con RR.HH.",
  "user.created_by_hr_sync": "creó un usuario desde RR.HH.",
  "user.deactivated_by_hr_sync": "inactivó un usuario según RR.HH.",
  "user.linked_to_hr_record": "vinculó un usuario con su ficha de RR.HH.",
  "user.updated_by_hr_sync": "actualizó un usuario desde RR.HH.",
};

const EXPORT_LABELS: Record<string, string> = {
  requests: "solicitudes",
  credentials: "carnés",
  custody: "custodia",
  companies: "empresas",
  users: "usuarios",
  audit: "auditoría",
  alerts: "alertas",
  reviews: "bandeja de revisión",
};

export function auditActionLabel(action: string): string {
  const known = ACTION_LABELS[action];
  if (known) return known;
  const exportMatch = /^export\.(\w+)\.xlsx$/.exec(action);
  if (exportMatch) {
    return `exportó a Excel: ${EXPORT_LABELS[exportMatch[1]] ?? exportMatch[1]}`;
  }
  const verb = action.split(".").slice(1).join(" ") || action;
  return verb.replace(/_/g, " ").toLowerCase();
}

export function userDisplayName(
  users: ReadonlyArray<{ id: string; firstName: string; lastName: string }>,
  userId: string | null | undefined,
): string {
  if (!userId) return "Sistema";
  const u = users.find((x) => x.id === userId);
  return u ? `${u.firstName} ${u.lastName}` : `Usuario ${userId.slice(0, 8)}`;
}
