"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  RiBuilding2Line as Building2,
  RiFileList3Line as ClipboardList,
  RiFileShield2Line as FileCheck2,
  RiIdCardLine as IdCard,
  RiAddLine as Plus,
  RiArrowRightUpLine,
  RiCheckboxCircleLine,
  RiDraftLine,
  RiArrowGoBackLine,
  RiGroupLine as Users,
} from "@remixicon/react";
import { useSgaStore, useCurrentUserData, useStoreHydrated } from "@/lib/store";
import { useRequestsQuery } from "@/hooks/api-workflow-hooks";
import { toAccessRequestSummary } from "@/lib/request-mapping";
import { PageHeader, StatCard } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/constants";
import { cx } from "@/utils/cx";
import { OperationDashboard } from "@/components/dashboard/OperationDashboard";

export default function DashboardPage() {
  const hydrated = useStoreHydrated();
  const role = useSgaStore((s) => s.currentUser?.role);
  const userData = useCurrentUserData();

  if (!hydrated) return <PageSkeleton variant="dashboard" />;
  if (!role || !userData) return null;

  switch (role) {
    case "ADMIN_GENERAL":
      return (
        <OperationDashboard
          title="Dashboard"
          description="Vista general del Sistema de Gestión de Accesos"
          quickAccess={[
            { label: "Empresas", href: "/companies", icon: Building2 },
            { label: "Usuarios", href: "/users", icon: Users },
            { label: "Solicitudes", href: "/requests", icon: ClipboardList },
            { label: "Revisión", href: "/reviews", icon: FileCheck2 },
            { label: "Emisión", href: "/issuance", icon: IdCard },
          ]}
        />
      );
    case "ADMIN_EMPRESA":
      return (
        <OperationDashboard
          title={`Panel — ${userData.firstName} ${userData.lastName}`}
          description="Los datos están acotados a su empresa por el backend."
          actions={
            <Button asChild>
              <Link href="/requests/new">
                <Plus className="size-5" aria-hidden />
                Nueva solicitud
              </Link>
            </Button>
          }
          quickAccess={[
            { label: "Mis solicitudes", href: "/requests", icon: ClipboardList },
            { label: "Nueva solicitud", href: "/requests/new", icon: Plus },
          ]}
        />
      );
    case "SOLICITANTE":
      return <SolicitanteDashboard />;
    case "REVISOR":
      return <RoleBandDashboard title="Bandeja de revisión" />;
    case "JEFE_DOCUMENTOS":
      return <RoleBandDashboard title="Aprobación de solicitudes" />;
    case "EMISOR_CARNE":
      return <RoleBandDashboard title="Emisión de carnés" />;
    default:
      return (
        <OperationDashboard
          title="Dashboard"
          description="Vista general del Sistema de Gestión de Accesos"
        />
      );
  }
}

function SolicitanteDashboard() {
  const userData = useCurrentUserData();
  const { data: requestPage } = useRequestsQuery({
    createdByUserId: userData?.id,
    pageSize: 200,
  });
  const requests = (requestPage?.items ?? []).map(toAccessRequestSummary);
  const myReqs = requests.filter((r) => r.createdBy === userData?.id);
  const recent = [...myReqs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const counts = useMemo(
    () => ({
      draft: myReqs.filter((r) => r.status === "BORRADOR").length,
      returned: myReqs.filter(
        (r) => r.status === "DEVUELTA_PARA_CORRECCION",
      ).length,
      approved: myReqs.filter((r) =>
        [
          "APROBADA",
          "EN_CONFECCION",
          "LISTA_PARA_ENTREGA",
          "ENTREGADA",
        ].includes(r.status),
      ).length,
    }),
    [myReqs],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Mis solicitudes"
        description={`${userData?.firstName} ${userData?.lastName}`}
        actions={
          <Button asChild>
            <Link href="/requests/new">
              <Plus className="size-5" aria-hidden />
              Crear solicitud
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} label="Total" value={myReqs.length} icon={ClipboardList} tone="brand" />
        <StatCard index={1} label="Borradores" value={counts.draft} icon={RiDraftLine} tone="neutral" />
        <StatCard index={2} label="Devueltas" value={counts.returned} icon={RiArrowGoBackLine} tone="warning" />
        <StatCard index={3} label="Aprobadas" value={counts.approved} icon={RiCheckboxCircleLine} tone="success" />
      </div>
      <RecentRequestsList requests={recent} emptyHint="Cree su primera solicitud." />
    </div>
  );
}

function RoleBandDashboard({ title }: { title: string }) {
  const { data: requestPage } = useRequestsQuery({ pageSize: 200 });
  const requests = (requestPage?.items ?? []).map(toAccessRequestSummary);
  const recent = [...requests]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  return (
    <div className="flex flex-col gap-6">
      <OperationDashboard title={title} nearExpiryDays={30} />
      <RecentRequestsList
        title="Solicitudes recientes"
        requests={recent}
        emptyHint="Sin solicitudes en su ámbito."
      />
    </div>
  );
}

function RecentRequestsList({
  title = "Solicitudes recientes",
  requests,
  emptyHint,
}: {
  title?: string;
  requests: ReturnType<typeof toAccessRequestSummary>[];
  emptyHint: string;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-4">
        <h2 className="m-0 text-headline-semibold text-text-primary">{title}</h2>
        {requests.length > 0 && (
          <Link
            href="/requests"
            className="group inline-flex items-center gap-1 rounded-md text-body-medium text-accent-600 outline-none hover:underline dark:text-accent-400 focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          >
            Ver todas
            <RiArrowRightUpLine className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </Link>
        )}
      </header>
      <div className="px-5 pb-5">
      {requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin solicitudes"
          description={emptyHint}
          action={
            <Button asChild>
              <Link href="/requests/new">
                <Plus className="size-5" aria-hidden />
                Crear solicitud
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {requests.map((r) => (
            <li key={r.id}>
              <Link
                href={`/requests/${r.id}`}
                className={cx(
                  "row-hover flex items-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-3 outline-none",
                  "hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                )}
              >
                <RequestTypeBadge type={r.type} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body-medium text-text-primary tabular-nums">
                    {r.number}
                  </span>
                  <span className="truncate text-body-2-regular text-text-tertiary">
                    {r.reason}
                  </span>
                </div>
                <span className="hidden text-body-2-regular text-text-tertiary tabular-nums sm:block">
                  {formatDate(r.createdAt)}
                </span>
                <StatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      </div>
    </section>
  );
}
