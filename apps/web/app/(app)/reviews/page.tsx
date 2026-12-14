"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RiMoreLine, RiEyeLine } from "@remixicon/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge, Badge } from "@/components/shared/StatusBadge";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Select } from "@/components/workspace/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AccessRequest } from "@/lib/types";
import { formatDate } from "@/lib/constants";
import { useCompaniesQuery, useUsersQuery } from "@/hooks/api-hooks";
import {
  useRequestsQuery,
  useReviewTasksQuery,
} from "@/hooks/api-workflow-hooks";
import {
  toAccessRequestSummary,
  toBackendRequestStatus,
  toFrontendRequestType,
} from "@/lib/request-mapping";
import { useActiveRequestTypes } from "@/lib/catalog-hooks";

/** Module-scoped constant — statuses that appear in the review inbox. */
const REVIEWABLE_STATUSES = [
  // Submitted (and resubmitted) requests must reach the document receiver,
  // who starts the review from the detail screen ("Iniciar revisión").
  "ENVIADA",
  "EN_REVISION_DOCUMENTAL",
  "PENDIENTE_APROBACION",
  "DOCUMENTOS_APROBADOS",
  "DEVUELTA_PARA_CORRECCION",
  "RECHAZADA",
];

export default function ReviewsPage() {
  const { data: requestPage, isLoading } = useRequestsQuery({ pageSize: 200 });
  const { data: taskPage } = useReviewTasksQuery();
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const requestTypes = useActiveRequestTypes();
  const tasks = taskPage?.items ?? [];
  const requests = (requestPage?.items ?? []).map((row) => ({
    ...toAccessRequestSummary(row),
    assignedTo:
      tasks.find(
        (task) => task.requestId === row.id && task.status !== "COMPLETED",
      )?.assignedToUserId ?? undefined,
  }));
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const companyName = (cid: string) =>
    companies.find((c) => c.id === cid)?.tradeName ?? "—";
  const assignedName = (uid?: string) => {
    if (!uid) return "—";
    const u = users.find((x) => x.id === uid);
    return u ? `${u.firstName} ${u.lastName}` : "—";
  };

  // Filter to reviewable statuses (constant hoisted to module scope).
  const reviewable = useMemo(() => {
    return requests.filter((r) => REVIEWABLE_STATUSES.includes(r.status));
  }, [requests]);

  const filtered = useMemo(() => {
    return reviewable.filter((r) => {
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchesType = typeFilter === "ALL" || r.type === typeFilter;
      return matchesStatus && matchesType;
    });
  }, [reviewable, statusFilter, typeFilter]);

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
        <span className="text-body-medium text-text-primary">{r.number}</span>
      ),
    },
    {
      key: "type",
      header: "Tipo",
      cell: (r) => <RequestTypeBadge type={r.type} />,
    },
    {
      key: "company",
      header: "Empresa",
      sortable: true,
      sortValue: (r) => companyName(r.companyId),
      cell: (r) => (
        <span className="text-text-secondary">{companyName(r.companyId)}</span>
      ),
    },
    {
      key: "date",
      header: "Fecha",
      sortable: true,
      sortValue: (r) => r.createdAt,
      cell: (r) => (
        <span className="text-text-tertiary tabular-nums">
          {formatDate(r.createdAt)}
        </span>
      ),
    },
    {
      key: "priority",
      header: "Prioridad",
      cell: (r) =>
        r.type === "CARNE_PERMANENTE" ? (
          <Badge tone="brand">Alta</Badge>
        ) : (
          <Badge tone="neutral">Normal</Badge>
        ),
    },
    {
      key: "assigned",
      header: "Responsable",
      cell: (r) => (
        <span className="text-text-tertiary">{assignedName(r.assignedTo)}</span>
      ),
    },
    {
      key: "status",
      header: "Estado",
      sortable: true,
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Bandeja de revisión"
        description="Solicitudes pendientes de revisión y aprobación"
        actions={
          <ExportExcelButton
            resource="reviews"
            filename="revisiones.xlsx"
            params={{
              requestStatus:
                statusFilter === "ALL"
                  ? undefined
                  : toBackendRequestStatus(
                      statusFilter as AccessRequest["status"],
                    ),
              requestTypeId: requestTypes.find(
                (t) => toFrontendRequestType(t.code) === typeFilter,
              )?.id,
            }}
          />
        }
      />

      <DataTable
        label="Bandeja de revisión"
        columns={columns}
        data={filtered}
        search={(r) => `${r.number} ${r.reason}`}
        searchPlaceholder="Buscar solicitud…"
        toolbar={
          <>
            <Select
              aria-label="Estado"
              appearance="button"
              className="min-w-52"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Todos los estados</option>
              <option value="EN_REVISION_DOCUMENTAL">En revisión documental</option>
              <option value="PENDIENTE_APROBACION">Pendiente de aprobación</option>
              <option value="DEVUELTA_PARA_CORRECCION">Devuelta</option>
              <option value="RECHAZADA">Rechazada</option>
            </Select>
            <Select
              aria-label="Tipo"
              appearance="button"
              className="min-w-44"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="ALL">Todos los tipos</option>
              {requestTypes.map((type) => (
                <option key={type.id} value={toFrontendRequestType(type.code)}>
                  {type.label}
                </option>
              ))}
            </Select>
          </>
        }
        onRowClick={(r) => router.push(`/reviews/${r.id}`)}
        emptyTitle="Sin solicitudes pendientes"
        rowActions={(r) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton icon={RiMoreLine} size="small" aria-label="Opciones" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/reviews/${r.id}`)}>
                <RiEyeLine className="size-4" aria-hidden />
                Revisar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />
    </div>
  );
}
