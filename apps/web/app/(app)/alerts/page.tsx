"use client";

import { useState, useMemo } from "react";
import {
  RiCheckboxCircleLine,
  RiMoreLine,
  RiShieldCheckLine,
  RiAlarmWarningLine,
  RiEyeLine,
  RiErrorWarningLine,
} from "@remixicon/react";
import { PageHeader, StatCard } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/shared/StatusBadge";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Notification } from "@/components/base/notification/notification";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Select } from "@/components/workspace/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/constants";
import {
  useAlertsQuery,
  useAcknowledgeAlertMutation,
  useResolveAlertMutation,
  type OperationalAlertResponse,
  type AlertSeverity,
  type AlertStatus,
  type AlertRuleScope,
} from "@/hooks/api-hooks";

const SEVERITY_FILTERS: AlertSeverity[] = ["INFO", "WARN", "CRITICAL"];
const STATUS_FILTERS: AlertStatus[] = ["OPEN", "ACKNOWLEDGED", "RESOLVED"];
const SCOPE_FILTERS: AlertRuleScope[] = [
  "CREDENTIAL",
  "CUSTODY",
  "WORKFLOW",
  "REVIEW",
  "JOB",
];

function severityTone(s: AlertSeverity) {
  if (s === "CRITICAL") return "danger";
  if (s === "WARN") return "warning";
  return "neutral";
}

function statusTone(s: AlertStatus) {
  if (s === "RESOLVED") return "success";
  if (s === "ACKNOWLEDGED") return "neutral";
  return "warning";
}

function scopeLabel(s: string): string {
  const m: Record<string, string> = {
    credential: "Credencial",
    custody: "Custodia",
    workflow_task: "Tarea de flujo",
    review_task: "Tarea de revisión",
    scheduled_job: "Job del sistema",
  };
  return m[s] ?? s;
}

export default function AlertsPage() {
  const [severity, setSeverity] = useState<AlertSeverity | "ALL">("ALL");
  const [status, setStatus] = useState<AlertStatus | "ALL">("ALL");
  const [scope, setScope] = useState<AlertRuleScope | "ALL">("ALL");

  const { data, isLoading, error } = useAlertsQuery({
    severity: severity === "ALL" ? undefined : severity,
    status: status === "ALL" ? undefined : status,
    scope: scope === "ALL" ? undefined : scope,
    page: 1,
    limit: 200,
  });
  const ack = useAcknowledgeAlertMutation();
  const resolve = useResolveAlertMutation();

  const columns: Column<OperationalAlertResponse>[] = useMemo(
    () => [
      {
        key: "severity",
        header: "Severidad",
        cell: (a: OperationalAlertResponse) => (
          <Badge tone={severityTone(a.severity)}>{a.severity}</Badge>
        ),
      },
      {
        key: "title",
        header: "Alerta",
        cell: (a: OperationalAlertResponse) => (
          <div className="flex max-w-md flex-col gap-0.5">
            <p className="text-body-medium text-text-primary">{a.title}</p>
            <p className="line-clamp-2 text-body-2-regular text-text-tertiary">
              {a.message}
            </p>
          </div>
        ),
      },
      {
        key: "entityType",
        header: "Tipo",
        cell: (a: OperationalAlertResponse) => (
          <span className="text-body-2-medium text-text-secondary">
            {scopeLabel(a.entityType)}
          </span>
        ),
      },
      {
        key: "observedAt",
        header: "Observada",
        cell: (a: OperationalAlertResponse) => (
          <span className="text-body-2-regular text-text-tertiary tabular-nums">
            {formatDate(a.observedAt)}
          </span>
        ),
      },
      {
        key: "status",
        header: "Estado",
        cell: (a: OperationalAlertResponse) => (
          <Badge tone={statusTone(a.status)}>{a.status}</Badge>
        ),
      },
    ],
    [],
  );

  const items = useMemo(() => data?.items ?? [], [data]);
  const counts = useMemo(() => {
    const open = items.filter((a) => a.status === "OPEN").length;
    const ackd = items.filter((a) => a.status === "ACKNOWLEDGED").length;
    const resolved = items.filter((a) => a.status === "RESOLVED").length;
    const critical = items.filter((a) => a.severity === "CRITICAL").length;
    return { open, ackd, resolved, critical };
  }, [items]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Alertas operativas"
        description="Observaciones generadas por las reglas programadas: credenciales por vencer, vencidas, custodia en atraso, tareas fuera de SLA, jobs fallidos."
        actions={
          <ExportExcelButton
            resource="alerts"
            filename="alertas.xlsx"
            params={{ severity, status, scope }}
          />
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Abiertas"
          value={counts.open}
          icon={RiAlarmWarningLine}
          tone="warning"
        />
        <StatCard
          label="Reconocidas"
          value={counts.ackd}
          icon={RiEyeLine}
          tone="neutral"
        />
        <StatCard
          label="Resueltas"
          value={counts.resolved}
          icon={RiCheckboxCircleLine}
          tone="success"
        />
        <StatCard
          label="Críticas"
          value={counts.critical}
          icon={RiErrorWarningLine}
          tone="danger"
        />
      </div>

      {/* Filters — kept outside the table so they stay mounted while a new
          filter combination is loading. */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Alcance"
          appearance="button"
          className="min-w-48"
          value={scope}
          onChange={(e) => setScope(e.target.value as AlertRuleScope | "ALL")}
        >
          <option value="ALL">Todos los alcances</option>
          {SCOPE_FILTERS.map((s) => (
            <option key={s} value={s}>
              {scopeLabel(s.toLowerCase())}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Severidad"
          appearance="button"
          className="min-w-40"
          value={severity}
          onChange={(e) => setSeverity(e.target.value as AlertSeverity | "ALL")}
        >
          <option value="ALL">Todas</option>
          {SEVERITY_FILTERS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Estado"
          appearance="button"
          className="min-w-48"
          value={status}
          onChange={(e) => setStatus(e.target.value as AlertStatus | "ALL")}
        >
          <option value="ALL">Todos</option>
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Cargando alertas" className="flex flex-col gap-2">
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      ) : error ? (
        <Notification
          role="alert"
          status="error"
          dismissible={false}
          title="Error al cargar alertas"
          description={(error as Error).message}
          className="w-full max-w-none"
        />
      ) : (
        <DataTable
          label="Alertas operativas"
          columns={columns}
          data={items}
          emptyTitle="Sin alertas"
          emptyDescription="No hay alertas activas para los filtros seleccionados."
          rowActions={(a) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  icon={RiMoreLine}
                  size="small"
                  aria-label="Acciones de la alerta"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  disabled={a.status !== "OPEN" || ack.isPending}
                  onSelect={() => ack.mutate(a.id)}
                >
                  <RiShieldCheckLine className="size-4" aria-hidden />
                  Reconocer
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={a.status === "RESOLVED" || resolve.isPending}
                  onSelect={() => resolve.mutate(a.id)}
                >
                  <RiCheckboxCircleLine className="size-4" aria-hidden />
                  Resolver
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      )}
    </div>
  );
}
