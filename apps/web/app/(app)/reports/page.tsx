"use client";

import { useState } from "react";
import {
  RiPulseLine as Activity,
  RiAlertLine as AlertTriangle,
  RiBarChartBoxLine as BarChart3,
  RiCalendarLine as Calendar,
  RiTimeLine as Clock,
  RiFileTextLine as FileText,
  RiLineChartLine as TrendingUp,
  RiGroupLine as Users,
  RiCloseLine as X,
} from "@remixicon/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/shared/StatusBadge";
import { DatePicker } from "@/components/shared/DatePicker";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import {
  useCredentialsByStatusReport,
  useCredentialsExpiringReport,
  useCustodyStatusReport,
  useAlertsBreakdownReport,
  useProductivityReport,
  useRequestsByCompanyReport,
  useRequestsByStatusReport,
  useRequestsByTypeReport,
  useReturnedRejectedReport,
  useSlaComplianceReport,
  useStageAverageTimeReport,
  type CompanyCount,
  type CredentialsExpiringReport,
  type CustodyStatusReport,
  type ProductivityRow,
  type ReportRange,
  type StageTimeRow,
  type StatusCount,
  type TypeCount,
  type AlertsBreakdownReport,
  type SlaReport,
  type ReasonOutcome,
} from "@/hooks/api-hooks";
import {
  CREDENTIAL_STATUS_LABELS,
  REQUEST_STATUS_META,
  formatDate,
  formatDateTime,
} from "@/lib/constants";
import { toFrontendRequestStatus } from "@/lib/request-mapping";

const requestStatusLabel = (code: string) =>
  REQUEST_STATUS_META[toFrontendRequestStatus(code)]?.label ?? code;
const OUTCOME_LABELS: Record<string, string> = {
  RETURNED: "Devuelta",
  REJECTED: "Rechazada",
};

/**
 * Operational reports landing — each aggregate report is rendered by its
 * own component, so React Hook rules are respected (hooks at the top of
 * the component, never inside callbacks).
 */
export default function ReportsPage() {
  const [range, setRange] = useState<ReportRange>({});
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reportes operativos"
        description="Agregados por solicitudes, credenciales, custodia, alertas, SLA y productividad."
      />

      <RangeFilter value={range} onChange={setRange} />

      <div className="grid gap-6 lg:grid-cols-2">
        <RequestsByStatusCard range={range} />
        <RequestsByTypeCard range={range} />
        <RequestsByCompanyCard range={range} />
        <StageAverageCard range={range} />
        <ReturnedRejectedCard range={range} />
        <CredentialsByStatusCard range={range} />
        <CredentialsExpiringCard range={range} />
        <CustodyCard />
        <AlertsCard />
        <SlaCard />
        <ProductivityCard range={range} />
      </div>
    </div>
  );
}

function RangeFilter({
  value,
  onChange,
}: {
  value: ReportRange;
  onChange: (next: ReportRange) => void;
}) {
  const hasDates = Boolean(value.from || value.to);
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_1fr_1fr_auto]">
        <Field>
          <FieldLabel>Desde</FieldLabel>
          <DatePicker
            initialView="year"
            placeholder="Desde"
            value={value.from ?? ""}
            onChange={(from) => onChange({ ...value, from })}
          />
        </Field>
        <Field>
          <FieldLabel>Hasta</FieldLabel>
          <DatePicker
            placeholder="Hasta"
            value={value.to ?? ""}
            onChange={(to) => onChange({ ...value, to })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="report-days">Días para expiración</FieldLabel>
          <Input
            id="report-days"
            type="number"
            placeholder="Días para expiración"
            value={value.days ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                days: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </Field>
        <Button
          variant="ghost"
          leadingIcon={X}
          disabled={!hasDates}
          onClick={() => onChange({ ...value, from: "", to: "" })}
        >
          Limpiar fechas
        </Button>
      </div>
    </section>
  );
}

interface ShellProps {
  title: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
}

function CardShell({
  title,
  icon: Icon,
  children,
}: ShellProps & { children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
      <header className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
          <Icon className="size-5 text-foreground-icon-secondary" aria-hidden />
        </span>
        <h2 className="m-0 min-w-0 text-headline-semibold text-text-primary">{title}</h2>
      </header>
      <div className="flex min-w-0 flex-1 flex-col px-5 pb-5">{children}</div>
    </section>
  );
}

function ReportState<T>({
  state,
  data,
  render,
}: {
  state: { isLoading: boolean; isError: boolean };
  data: T | undefined;
  render: (data: T) => React.ReactNode;
}) {
  if (state.isError) {
    return (
      <EmptyState icon={AlertTriangle} title="Error" description="No se pudo cargar el reporte." />
    );
  }
  if (state.isLoading || data === undefined) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label="Cargando reporte">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-9 rounded-xl" />
        ))}
      </div>
    );
  }
  return <>{render(data)}</>;
}

function NoData({ children = "Sin datos." }: { children?: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-border-button-default p-4 text-center text-body-2-regular text-text-tertiary">
      {children}
    </p>
  );
}

function CountList({ items }: { items: { label: string; count: number }[] }) {
  if (items.length === 0) return <NoData />;
  const shown = items.slice(0, 20);
  const max = Math.max(...shown.map((item) => item.count), 0);
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {shown.map((item, i) => (
        <li
          key={`${item.label}-${i}`}
          className="flex flex-col gap-1.5 border-b border-separator-border py-2.5 first:pt-0 last:border-b-0 last:pb-0"
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-start text-body-2-regular text-text-secondary">
              {item.label}
            </span>
            <span className="shrink-0 text-body-2-semibold text-text-primary tabular-nums">
              {item.count}
            </span>
          </div>
          <span
            aria-hidden
            className="h-1 overflow-hidden rounded-full bg-background-tertiary-default"
          >
            <span
              className="block h-full rounded-full bg-chart-1"
              style={{ width: `${max > 0 ? Math.max(2, (item.count / max) * 100) : 0}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

function BreakdownList({
  title,
  rows,
}: {
  title: string;
  rows: { scope?: string; severity?: string; status?: string; count: number }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
        {title}
      </p>
      <ul className="m-0 flex list-none flex-col gap-1 rounded-2xl bg-background-secondary-default p-0 px-4 py-2.5">
        {rows.length === 0 ? (
          <li className="text-body-2-regular text-text-tertiary">—</li>
        ) : (
          rows.map((r, i) => (
            <li key={i} className="flex justify-between gap-3 text-body-2-regular text-text-secondary">
              <span className="min-w-0 truncate">{r.scope ?? r.severity ?? r.status}</span>
              <strong className="text-body-2-semibold text-text-primary tabular-nums">
                {r.count}
              </strong>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

function RequestsByStatusCard({ range }: { range: ReportRange }) {
  const state = useRequestsByStatusReport(range);
  return (
    <CardShell title="Solicitudes por estado" icon={BarChart3}>
      <ReportState<StatusCount[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({ label: requestStatusLabel(x.status), count: x.count }))}
          />
        )}
      />
    </CardShell>
  );
}

function RequestsByTypeCard({ range }: { range: ReportRange }) {
  const state = useRequestsByTypeReport(range);
  return (
    <CardShell title="Solicitudes por tipo" icon={FileText}>
      <ReportState<TypeCount[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({
              label: x.name,
              count: x.count,
            }))}
          />
        )}
      />
    </CardShell>
  );
}

function RequestsByCompanyCard({ range }: { range: ReportRange }) {
  const state = useRequestsByCompanyReport(range);
  return (
    <CardShell title="Solicitudes por empresa (top 20)" icon={TrendingUp}>
      <ReportState<CompanyCount[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({ label: x.name, count: x.count }))}
          />
        )}
      />
    </CardShell>
  );
}

function StageAverageCard({ range }: { range: ReportRange }) {
  const state = useStageAverageTimeReport(range);
  return (
    <CardShell title="Tiempo medio por etapa" icon={Clock}>
      <ReportState<StageTimeRow[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({
              label: `${x.taskType} (${x.count})`,
              count: Number((x.avgMs / 86_400_000).toFixed(2)),
            }))}
          />
        )}
      />
    </CardShell>
  );
}

function ReturnedRejectedCard({ range }: { range: ReportRange }) {
  const state = useReturnedRejectedReport(range);
  return (
    <CardShell title="Devoluciones / Rechazos por motivo" icon={Activity}>
      <ReportState<ReasonOutcome[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({
              label: `${OUTCOME_LABELS[x.outcome] ?? x.outcome}: ${x.reason.name}`,
              count: x.count,
            }))}
          />
        )}
      />
    </CardShell>
  );
}

function CredentialsByStatusCard({ range }: { range: ReportRange }) {
  const state = useCredentialsByStatusReport(range);
  return (
    <CardShell title="Credenciales por estado" icon={BarChart3}>
      <ReportState<StatusCount[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({
              label: CREDENTIAL_STATUS_LABELS[x.status] ?? x.status,
              count: x.count,
            }))}
          />
        )}
      />
    </CardShell>
  );
}

function CredentialsExpiringCard({ range }: { range: ReportRange }) {
  const state = useCredentialsExpiringReport(range);
  return (
    <CardShell title="Credenciales próximas a expirar" icon={Calendar}>
      <ReportState<CredentialsExpiringReport>
        state={state}
        data={state.data}
        render={(d) => (
          <div className="flex flex-col gap-3">
            <p className="text-body-2-regular text-text-tertiary">
              Total:{" "}
              <strong className="text-body-2-semibold text-text-primary tabular-nums">
                {d.total}
              </strong>{" "}
              · Horizonte: {formatDateTime(d.horizon)}
            </p>
            {d.items.length === 0 ? (
              <NoData>Sin credenciales próximas a expirar.</NoData>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {d.items.slice(0, 10).map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-4 py-2.5"
                  >
                    <span className="min-w-0 truncate text-body-2-regular text-text-secondary">
                      <strong className="text-body-2-semibold text-text-primary">
                        {c.credentialNumber}
                      </strong>{" "}
                      · {c.holderName ?? "—"}
                    </span>
                    <span className="shrink-0 text-body-2-regular text-text-tertiary tabular-nums">
                      {formatDate(c.expiresAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      />
    </CardShell>
  );
}

function CustodyCard() {
  const state = useCustodyStatusReport();
  return (
    <CardShell title="Custodia activa / atrasada" icon={Clock}>
      <ReportState<CustodyStatusReport>
        state={state}
        data={state.data}
        render={(d) => (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1 rounded-2xl bg-background-secondary-default p-4">
              <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
                Activas
              </p>
              <p className="text-title-2-semibold text-text-primary tabular-nums">
                {d.active.total}
              </p>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-status-rose-background p-4">
              <p className="text-caption-1-semibold tracking-wide text-status-rose-text uppercase">
                Atrasadas
              </p>
              <p className="text-title-2-semibold text-status-rose-text tabular-nums">
                {d.overdue.total}
              </p>
            </div>
          </div>
        )}
      />
    </CardShell>
  );
}

function AlertsCard() {
  const state = useAlertsBreakdownReport();
  return (
    <CardShell title="Alertas por dimensión" icon={AlertTriangle}>
      <ReportState<AlertsBreakdownReport>
        state={state}
        data={state.data}
        render={(d) => (
          <div className="flex flex-col gap-4">
            <BreakdownList title="Scope" rows={d.byScope} />
            <BreakdownList title="Severidad" rows={d.bySeverity} />
            <BreakdownList title="Estado" rows={d.byStatus} />
          </div>
        )}
      />
    </CardShell>
  );
}

function SlaCard() {
  const state = useSlaComplianceReport();
  return (
    <CardShell title="Cumplimiento de SLA" icon={Clock}>
      <ReportState<SlaReport>
        state={state}
        data={state.data}
        render={(d) => (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between rounded-2xl bg-background-secondary-default px-4 py-3">
              <span className="text-body-2-regular text-text-secondary">Tareas abiertas:</span>
              <strong className="text-body-semibold text-text-primary tabular-nums">
                {d.totalOpen}
              </strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-background-secondary-default px-4 py-3">
              <span className="text-body-2-regular text-text-secondary">Atrasadas:</span>
              <strong className="text-body-semibold text-text-error-primary tabular-nums">
                {d.overdue}
              </strong>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Badge
                tone={
                  d.compliancePct >= 80
                    ? "success"
                    : d.compliancePct >= 50
                      ? "warning"
                      : "danger"
                }
              >
                {d.compliancePct}% cumplimiento
              </Badge>
            </div>
          </div>
        )}
      />
    </CardShell>
  );
}

function ProductivityCard({ range }: { range: ReportRange }) {
  const state = useProductivityReport(range);
  return (
    <CardShell title="Productividad por emisor" icon={Users}>
      <ReportState<ProductivityRow[]>
        state={state}
        data={state.data}
        render={(items) => (
          <CountList
            items={items.map((x) => ({
              label: `${x.name} (producidas ${x.produced} / entregadas ${x.delivered})`,
              count: x.produced,
            }))}
          />
        )}
      />
    </CardShell>
  );
}
