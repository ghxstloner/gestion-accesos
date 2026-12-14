"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  RiAddLine,
  RiMoreLine,
  RiEyeLine,
} from "@remixicon/react";
import { useSgaStore, useCurrentUserData } from "@/lib/store";
import {
  useCompaniesQuery,
  useUsersQuery,
} from "@/hooks/api-hooks";
import { useRequestsQuery } from "@/hooks/api-workflow-hooks";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Tabs, TabList, Tab } from "@/components/base/tabs/tabs";
import { Select } from "@/components/workspace/select";
import { SearchInput } from "@/components/workspace/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AccessRequest } from "@/lib/types";
import { formatDate } from "@/lib/constants";
import { useActiveRequestTypes } from "@/lib/catalog-hooks";
import {
  toAccessRequestSummary,
  toBackendRequestStatus,
  toFrontendRequestType,
} from "@/lib/request-mapping";

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "BORRADOR", label: "Borradores" },
  { value: "ENVIADA", label: "Enviadas" },
  { value: "EN_REVISION_DOCUMENTAL", label: "En revisión" },
  { value: "DEVUELTA_PARA_CORRECCION", label: "Devueltas" },
  { value: "PENDIENTE_APROBACION", label: "Pendientes de aprobación" },
  { value: "APROBADA", label: "Aprobadas" },
  { value: "EN_CONFECCION", label: "En confección" },
  { value: "LISTA_PARA_ENTREGA", label: "Listas para entrega" },
  { value: "ENTREGADA", label: "Entregadas" },
  { value: "RECHAZADA", label: "Rechazadas" },
];

export default function RequestsPage() {
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const router = useRouter();
  const searchParams = useSearchParams();
  const querySearch = searchParams.get("search") ?? "";
  const [search, setSearch] = useState(querySearch);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const { data: requestPage, isLoading } = useRequestsQuery({
    search: search || undefined,
    status:
      statusFilter === "ALL"
        ? undefined
        : toBackendRequestStatus(statusFilter as AccessRequest["status"]),
    companyId: companyFilter === "ALL" ? undefined : companyFilter,
    createdByUserId: role === "SOLICITANTE" ? userData?.id : undefined,
    pageSize: 200,
  });
  const requestTypes = useActiveRequestTypes();
  const requests: AccessRequest[] = (requestPage?.items ?? []).map(
    toAccessRequestSummary,
  );
  const canCreate = role === "ADMIN_EMPRESA" || role === "SOLICITANTE";

  // Reflect ?search= changes (e.g. browser back/forward) into local state
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearch(querySearch);
  }, [querySearch]);

  const companyName = (cid: string) =>
    companies.find((c) => c.id === cid)?.tradeName ?? "—";
  /** Primary beneficiary name for a request, read from the request's snapshot participants list. */
  const primaryName = (request: AccessRequest) => {
    const primary = request.participants.find((p) => p.role === "PRIMARY");
    if (primary?.fullName) return primary.fullName;
    // List rows only carry the primary participant id; resolve it locally.
    const u = request.primaryPersonId
      ? users.find((x) => x.id === request.primaryPersonId)
      : undefined;
    return u ? `${u.firstName} ${u.lastName}` : "—";
  };
  const assignedName = (uid?: string) => {
    if (!uid) return "—";
    const u = users.find((x) => x.id === uid);
    return u ? `${u.firstName} ${u.lastName}` : "—";
  };

  // Scope by role
  const scopedRequests = useMemo(() => {
    if (role === "ADMIN_EMPRESA" && userData) {
      return requests.filter((r) => r.companyId === userData.companyId);
    }
    if (role === "SOLICITANTE" && userData) {
      return requests.filter((r) => r.createdBy === userData.id);
    }
    return requests;
  }, [requests, role, userData]);

  const filtered = useMemo(() => {
    return scopedRequests.filter((r) => {
      const matchesSearch =
        !search ||
        r.number.toLowerCase().includes(search.toLowerCase()) ||
        r.reason.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchesType = typeFilter === "ALL" || r.type === typeFilter;
      const matchesCompany =
        companyFilter === "ALL" || r.companyId === companyFilter;
      return matchesSearch && matchesStatus && matchesType && matchesCompany;
    });
  }, [scopedRequests, search, statusFilter, typeFilter, companyFilter]);

  if (isLoading) {
    return <PageSkeleton variant="table" />;
  }

  const columns: Column<AccessRequest>[] = [
    {
      key: "number",
      header: "Número",
      sortable: true,
      sortValue: (r) => r.number,
      cell: (r) => (
        <span className="text-body-medium text-text-primary tabular-nums">
          {r.number}
        </span>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      sortable: true,
      sortValue: (r) => r.type,
      cell: (r) => <RequestTypeBadge type={r.type} />,
    },
    {
      key: "company",
      header: "Empresa",
      sortable: true,
      sortValue: (r) => companyName(r.companyId),
      cell: (r) => (
        <span className="text-body-regular text-text-secondary">
          {companyName(r.companyId)}
        </span>
      ),
    },
    {
      key: "person",
      header: "Persona principal",
      cell: (r) => (
        <span className="text-body-regular text-text-secondary">
          {primaryName(r)}
        </span>
      ),
    },
    {
      key: "date",
      header: "Fecha",
      sortable: true,
      sortValue: (r) => r.createdAt,
      cell: (r) => (
        <span className="text-body-regular whitespace-nowrap text-text-tertiary tabular-nums">
          {formatDate(r.createdAt)}
        </span>
      ),
    },
    {
      key: "validity",
      header: "Vigencia",
      cell: (r) => (
        <span className="text-body-regular whitespace-nowrap text-text-tertiary tabular-nums">
          {formatDate(r.startDate)} — {formatDate(r.endDate)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Estado",
      sortable: true,
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "assigned",
      header: "Responsable",
      cell: (r) => (
        <span className="text-body-regular text-text-tertiary">
          {assignedName(r.assignedTo)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Solicitudes"
        description="Listado de solicitudes de acceso"
        actions={
          <>
            <ExportExcelButton
              resource="requests"
              filename="solicitudes.xlsx"
              params={{
                search,
                status:
                  statusFilter === "ALL"
                    ? undefined
                    : toBackendRequestStatus(
                        statusFilter as AccessRequest["status"],
                      ),
                companyId: companyFilter,
                createdByUserId:
                  role === "SOLICITANTE" ? userData?.id : undefined,
                requestTypeId: requestTypes.find(
                  (t) => toFrontendRequestType(t.code) === typeFilter,
                )?.id,
              }}
            />
            {canCreate && (
              <Button asChild>
                <Link href="/requests/new">
                  <RiAddLine className="size-5" aria-hidden />
                  Nueva solicitud
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <Tabs
          selectedKey={statusFilter}
          onSelectionChange={(key) => setStatusFilter(String(key))}
          className="overflow-x-auto"
        >
          <TabList aria-label="Estado de la solicitud">
            {STATUS_FILTERS.map((sf) => (
              <Tab
                key={sf.value}
                id={sf.value}
                count={
                  sf.value === "ALL"
                    ? scopedRequests.length
                    : scopedRequests.filter((r) => r.status === sf.value).length
                }
              >
                {sf.label}
              </Tab>
            ))}
          </TabList>
        </Tabs>

        <DataTable
          columns={columns}
          data={filtered}
          label="Solicitudes"
          onRowClick={(r) => router.push(`/requests/${r.id}`)}
          emptyTitle="Sin solicitudes"
          emptyDescription="No hay solicitudes que coincidan con los filtros."
          toolbar={
            <>
              <div className="w-full sm:w-auto sm:min-w-72">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Buscar por número o motivo…"
                />
              </div>
              <Select
                aria-label="Filtrar por tipo"
                appearance="button"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="min-w-44"
              >
                <option value="ALL">Todos los tipos</option>
                {requestTypes.map((type) => (
                  <option key={type.id} value={toFrontendRequestType(type.code)}>
                    {type.label}
                  </option>
                ))}
              </Select>
              {role === "ADMIN_GENERAL" && (
                <Select
                  aria-label="Filtrar por empresa"
                  appearance="button"
                  value={companyFilter}
                  onChange={(e) => setCompanyFilter(e.target.value)}
                  className="min-w-44"
                >
                  <option value="ALL">Todas las empresas</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tradeName}
                    </option>
                  ))}
                </Select>
              )}
            </>
          }
          rowActions={(r) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  icon={RiMoreLine}
                  size="small"
                  aria-label="Opciones"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => router.push(`/requests/${r.id}`)}
                >
                  <RiEyeLine className="size-4" aria-hidden />
                  Ver detalle
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </div>
    </div>
  );
}
