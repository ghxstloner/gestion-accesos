"use client";

import {
  RiAlertLine as AlertTriangle,
  RiCheckboxCircleLine as CheckCircle2,
} from "@remixicon/react";

/**
 * Lista de errores de validación del GraphValidator. Visible arriba del canvas
 * cuando hay problemas. Cuando el grafo es válido muestra un aviso verde.
 */
export function ValidationSummary({
  errors,
  valid,
  saving,
}: {
  errors: string[];
  valid: boolean;
  saving?: boolean;
}) {
  if (saving) return null;
  if (valid) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl bg-status-lime-background px-3 py-2 text-body-2-medium text-status-lime-text"
      >
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
        Grafo válido para guardar / publicar.
      </div>
    );
  }
  return (
    <div
      role="alert"
      className="flex flex-col gap-1.5 rounded-xl border border-border-error-default bg-background-tertiary-error px-3 py-2.5"
    >
      <div className="flex items-center gap-2 text-body-2-semibold text-text-error-primary">
        <AlertTriangle className="size-4 shrink-0" aria-hidden />
        {errors.length} problema{errors.length === 1 ? "" : "s"} de validación
      </div>
      <ul className="m-0 flex list-disc flex-col gap-0.5 ps-8 text-caption-1-regular text-text-secondary">
        {errors.slice(0, 8).map((e, i) => (
          <li key={i}>{e}</li>
        ))}
        {errors.length > 8 && (
          <li className="text-text-tertiary">… y {errors.length - 8} más</li>
        )}
      </ul>
    </div>
  );
}
