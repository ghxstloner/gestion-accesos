"use client";

import Link from "next/link";
import {
  RiAlarmWarningLine,
  RiArrowGoBackLine,
  RiArrowRightUpLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiFileList3Line,
  RiHistoryLine,
  RiIdCardLine,
  RiLockLine,
  RiRefreshLine,
  RiTimeLine,
  RiTimerLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import {
  PageHeader,
  StatCard,
  DetailSection,
} from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { formatDateTime } from "@/lib/constants";
import { useDashboardSummaryQuery, useUsersQuery } from "@/hooks/api-hooks";
import { auditActionLabel, userDisplayName } from "@/lib/audit-labels";

/**
 * Operation dashboard driven by the single aggregated endpoint
 * `GET /dashboard/summary`. The server enforces the actor's scope
 * (GLOBAL/COMPANY/OWN); this component only renders what the backend
 * returns — no client-side filtering of operational numbers.
 */
export interface OperationDashboardProps {
  /** Title shown in the page header. */
  title: string;
  /** Subtitle shown under the title. */
  description?: string;
  /** Optional header actions (e.g. "new request" CTA for admins). */
  actions?: React.ReactNode;
  /** Near-expiry window in days (default = server default). */
  nearExpiryDays?: number;
  /** Brief call-to-action cards in the bottom quick-access row. */
  quickAccess?: {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

export function OperationDashboard({
  title,
  description,
  actions,
  nearExpiryDays,
  quickAccess,
}: OperationDashboardProps) {
  const { data, isLoading, isError, refetch } =
    useDashboardSummaryQuery(nearExpiryDays);
  const { data: users = [] } = useUsersQuery();

  if (isLoading) return <PageSkeleton variant="dashboard" />;
  if (isError || !data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={title} description={description} actions={actions} />
        <EmptyState
          icon={RiErrorWarningLine}
          title="No se pudo cargar el dashboard"
          description="Reintente en unos segundos."
          action={
            <Button variant="secondary" leadingIcon={RiRefreshLine} onClick={() => refetch()}>
              Reintentar
            </Button>
          }
        />
      </div>
    );
  }

  const isGlobal = data.scope === "GLOBAL";
  const empty =
    data.pendingRequests === 0 &&
    data.pendingIssuance === 0 &&
    data.nearExpiryCredentials === 0 &&
    data.overdueCustody === 0 &&
    data.criticalAlerts === 0 &&
    data.overdueSlaTasks === 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <ScopeBadge scope={data.scope} />
            {actions}
          </>
        }
      />

      {empty && (
        <EmptyState
          icon={RiCheckboxCircleLine}
          title="Sin pendientes operativos"
          description="No hay solicitudes, emisiones, custodia, alertas ni tareas atrasadas en su scope."
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Solicitudes pendientes"
          index={0}
          value={data.pendingRequests}
          icon={RiFileList3Line}
          tone="warning"
          caption="En revisión documental o pendientes de aprobación"
        />
        <StatCard
          label="Credenciales en emisión"
          index={1}
          value={data.pendingIssuance}
          icon={RiIdCardLine}
          tone="brand"
          caption="En confección o listas para entrega"
        />
        <StatCard
          label={`Vencen en ${data.nearExpiryDays} días`}
          index={2}
          value={data.nearExpiryCredentials}
          icon={RiTimeLine}
          tone="info"
          caption="Credenciales vigentes próximas a vencer"
        />
        <StatCard
          label="Custodia atrasada"
          index={3}
          value={data.overdueCustody}
          icon={RiArrowGoBackLine}
          tone="danger"
          caption="Carnés con devolución fuera de plazo"
        />
        <StatCard
          label="Tareas SLA atrasadas"
          index={4}
          value={data.overdueSlaTasks}
          icon={RiTimerLine}
          tone="danger"
          caption="Tareas del flujo fuera del tiempo comprometido"
        />
        <StatCard
          label="Alertas críticas abiertas"
          index={5}
          value={data.criticalAlerts}
          icon={RiAlarmWarningLine}
          tone={data.criticalAlerts > 0 ? "danger" : "success"}
          caption={
            data.criticalAlerts > 0
              ? "Requieren atención inmediata"
              : "Sin alertas críticas pendientes"
          }
        />
      </div>

      <DetailSection title="Actividad operativa reciente">
        {data.recentActivity.length === 0 ? (
          <EmptyState icon={RiHistoryLine} title="Sin actividad reciente" />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {data.recentActivity.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/audit?aggregateType=${encodeURIComponent(
                    a.aggregateType,
                  )}&aggregateId=${encodeURIComponent(a.aggregateId ?? "")}`}
                  className="row-hover group flex items-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-3 outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <span className="sga-icon-pop flex size-8 shrink-0 items-center justify-center rounded-full bg-background-primary-default text-accent-600 shadow-xs dark:text-accent-400">
                    <RiHistoryLine className="size-4" aria-hidden />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-body-regular text-text-secondary">
                    <span className="text-body-medium text-text-primary">
                      {userDisplayName(users, a.actorUserId)}
                    </span>{" "}
                    {auditActionLabel(a.action)}
                  </p>
                  <span className="shrink-0 text-body-2-regular text-text-tertiary tabular-nums">
                    {formatDateTime(a.occurredAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DetailSection>

      {quickAccess && quickAccess.length > 0 && (
        <DetailSection title="Accesos rápidos">
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {quickAccess.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="card-lift group flex items-center gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <span className="sga-icon-pop flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-b from-accent-400 to-accent-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_6px_14px_-6px_var(--color-accent-500)]">
                  <q.icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">
                  {q.label}
                </span>
                <RiArrowRightUpLine
                  className="size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground-icon-primary"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </DetailSection>
      )}

      {!isGlobal && (
        <p className="flex items-center gap-1.5 text-body-2-regular text-text-tertiary">
          <RiLockLine className="size-3.5 shrink-0" aria-hidden />
          Los datos están acotados a su empresa por el backend.
        </p>
      )}
    </div>
  );
}

/**
 * Visible company-scope indicator. Reflects the server-side scope returned
 * by `/dashboard/summary`. Used to make auth-scoping transparent in the UI.
 */
export function ScopeBadge({ scope }: { scope: "GLOBAL" | "COMPANY" | "OWN" }) {
  const color: ChipColor =
    scope === "GLOBAL" ? "blue" : scope === "COMPANY" ? "purple" : "neutral";
  const label =
    scope === "GLOBAL"
      ? "Scope: Global"
      : scope === "COMPANY"
        ? "Scope: Empresa"
        : "Scope: Personal";
  return (
    <Chip variant="caption" color={color} className="hidden sm:inline-flex">
      {label}
    </Chip>
  );
}
