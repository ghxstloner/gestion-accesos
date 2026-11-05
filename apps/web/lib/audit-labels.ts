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
};

export function auditActionLabel(action: string): string {
  const known = ACTION_LABELS[action];
  if (known) return known;
  const [, verb = action] = action.split(".");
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
