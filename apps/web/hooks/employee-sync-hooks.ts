"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

/** Resumen de `POST /users/sync-employees` (RR.HH. / Flow). */
export interface EmployeeSyncSummary {
  source: string;
  trigger: "manual" | "scheduled";
  company: { id: string; legalName: string };
  fetched: number;
  created: number;
  updated: number;
  linked: number;
  deactivated: number;
  unchanged: number;
  skipped: number;
  errors: Array<{ employeeNumber: string; message: string }>;
  startedAt: string;
  finishedAt: string;
}

/** Respuesta de `GET /users/sync-employees/status`. */
export interface EmployeeSyncStatus {
  source: string;
  configured: boolean;
  companyConfigured: boolean;
  scheduleEnabled: boolean;
  cron: string;
  running: boolean;
  message: string | null;
  lastRun: {
    trigger: "manual" | "scheduled" | null;
    ok: boolean;
    startedAt: string | null;
    finishedAt: string;
    summary: EmployeeSyncSummary | null;
    error: string | null;
  } | null;
}

export function useEmployeeSyncStatusQuery(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["employee-sync-status"],
    queryFn: () => apiFetch<EmployeeSyncStatus>("/users/sync-employees/status"),
    staleTime: 60_000,
  });
}

export function useSyncEmployeesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<EmployeeSyncSummary>("/users/sync-employees", {
        method: "POST",
        json: {},
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["users"] });
      void qc.invalidateQueries({ queryKey: ["employee-sync-status"] });
    },
  });
}

/** Texto del resumen para el toast. */
export function describeEmployeeSync(s: EmployeeSyncSummary): string {
  const parts = [
    `${s.fetched} en RR.HH.`,
    `${s.created} nuevos`,
    `${s.updated} actualizados`,
  ];
  if (s.linked) parts.push(`${s.linked} vinculados`);
  parts.push(`${s.deactivated} desactivados`, `${s.unchanged} sin cambios`);
  if (s.errors.length) parts.push(`${s.errors.length} con error`);
  return parts.join(" · ");
}

/**
 * El API responde errores como ProblemDetail (`detail`); `apiFetch` solo
 * conserva `message`, así que se toma `detail` del payload cuando existe.
 */
export function employeeSyncErrorMessage(err: unknown): string | undefined {
  if (!(err instanceof Error)) return undefined;
  const payload = (err as Error & { payload?: unknown }).payload;
  if (payload && typeof payload === "object") {
    const detail = (payload as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
  }
  return err.message;
}
