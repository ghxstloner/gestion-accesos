"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  RiAddLine as Plus,
  RiBuilding2Line as Building2,
  RiMoreLine as MoreHorizontal,
  RiEyeLine as Eye,
  RiPencilLine as Pencil,
  RiShutDownLine as Power,
  RiRefreshLine as RefreshCw,
} from "@remixicon/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { EntityStatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Button as BoardButton } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Chip } from "@/components/base/badges/chip";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { SearchInput } from "@/components/workspace/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Company } from "@/lib/types";
import { formatDate } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";
import { cx } from "@/utils/cx";
import {
  useCompaniesQuery,
  useSyncAitsaCompaniesMutation,
  useToggleCompanyStatusMutation,
} from "@/hooks/api-hooks";

export default function CompaniesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const { data: companies, isLoading } = useCompaniesQuery({
    search: search.trim() || undefined,
    status: statusFilter === "ALL" ? undefined : statusFilter,
  });
  const toggleMutation = useToggleCompanyStatusMutation();
  const syncMutation = useSyncAitsaCompaniesMutation();

  const handleSync = () => {
    syncMutation.mutate(undefined, {
      onSuccess: (s) =>
        toast({
          title: "Sincronización con AITSA completada",
          description:
            `${s.fetched} consultadas · ${s.created} nuevas · ${s.updated} actualizadas · ${s.skipped} sin cambios` +
            (s.errors.length ? ` · ${s.errors.length} con error` : ""),
          variant: s.errors.length ? "destructive" : undefined,
        }),
      onError: (err) =>
        toast({
          title: "No se pudo sincronizar con AITSA",
          description: err instanceof Error ? err.message : undefined,
          variant: "destructive",
        }),
    });
  };

  if (isLoading) {
    return <PageSkeleton variant="table" />;
  }

  const filtered = companies ?? [];

  const columns: Column<Company>[] = [
    {
      key: "name",
      header: "Empresa",
      sortable: true,
      sortValue: (r) => r.legalName,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-button-default bg-background-primary-default p-1 shadow-xs">
            {r.logoUrl ? (
              <Image
                src={r.logoUrl}
                alt={`Logo de ${r.tradeName}`}
                width={40}
                height={40}
                className="size-full object-contain"
                unoptimized
              />
            ) : (
              <Building2 className="size-5 text-foreground-icon-secondary" aria-hidden />
            )}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-body-medium text-text-primary">
              {r.legalName}
            </span>
            <span className="flex min-w-0 items-center gap-2 text-body-2-regular text-text-tertiary">
              <span className="truncate">{r.tradeName}</span>
              {r.externalClientId && (
                <Chip variant="caption" color="blue" className="shrink-0">
                  AITSA · {r.externalClientId}
                </Chip>
              )}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "taxId",
      header: "Identificador fiscal",
      sortable: true,
      sortValue: (r) => r.taxId,
      cell: (r) => (
        <span className="text-body-regular text-text-secondary tabular-nums">{r.taxId}</span>
      ),
    },
    {
      key: "contact",
      header: "Contacto principal",
      cell: (r) => (
        <span className="text-body-regular text-text-secondary">{r.primaryContact}</span>
      ),
    },
    {
      key: "email",
      header: "Correo",
      cell: (r) => (
        <span dir="ltr" className="text-body-regular text-text-secondary">
          {r.email}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Creada",
      sortable: true,
      sortValue: (r) => r.createdAt,
      cell: (r) => (
        <span className="text-body-regular text-text-tertiary tabular-nums">
          {formatDate(r.createdAt)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Estado",
      sortable: true,
      sortValue: (r) => r.status,
      cell: (r) => <EntityStatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Empresas"
        description="Administración de empresas registradas"
        actions={
          <>
            <BoardButton
              variant="secondary"
              onClick={handleSync}
              disabled={syncMutation.isPending}
              leadingIcon={(props) => (
                <RefreshCw
                  {...props}
                  className={cx(props.className, syncMutation.isPending && "animate-spin")}
                />
              )}
            >
              {syncMutation.isPending ? "Sincronizando…" : "Sincronizar con AITSA"}
            </BoardButton>
            <ExportExcelButton
              resource="companies"
              filename="empresas.xlsx"
              params={{ search, status: statusFilter }}
            />
            <Button asChild>
              <Link href="/companies/new">
                <Plus aria-hidden />
                Crear empresa
              </Link>
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        label="Empresas"
        onRowClick={(r) => router.push(`/companies/${r.id}`)}
        emptyTitle="Sin empresas"
        toolbar={
          <>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar por nombre o identificador…"
            />
            <SegmentedControl
              aria-label="Filtrar por estado"
              selectedKeys={[statusFilter]}
              onSelectionChange={(keys) => {
                const [next] = Array.from(keys);
                if (next) setStatusFilter(String(next));
              }}
            >
              {["ALL", "ACTIVE", "INACTIVE"].map((s) => (
                <SegmentedControlItem key={s} id={s}>
                  {s === "ALL" ? "Todas" : s === "ACTIVE" ? "Activas" : "Inactivas"}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </>
        }
        rowActions={(r) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton icon={MoreHorizontal} size="small" aria-label="Opciones" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => router.push(`/companies/${r.id}?edit=1`)}
              >
                <Eye aria-hidden /> Ver detalle
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/companies/${r.id}`)}
              >
                <Pencil aria-hidden /> Editar
              </DropdownMenuItem>
              <ConfirmDialog
                trigger={
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-2lg p-2 text-start text-body-medium text-text-error-primary outline-none transition-colors hover:bg-dropdown-item-hover-background focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <Power className="size-4.5 shrink-0" aria-hidden />
                    {r.status === "ACTIVE" ? "Desactivar" : "Activar"}
                  </button>
                }
                title={
                  r.status === "ACTIVE"
                    ? "Desactivar empresa"
                    : "Activar empresa"
                }
                description={`¿Desea ${r.status === "ACTIVE" ? "desactivar" : "activar"} la empresa "${r.tradeName}"?`}
                confirmLabel={r.status === "ACTIVE" ? "Desactivar" : "Activar"}
                destructive={r.status === "ACTIVE"}
                onConfirm={() => {
                  toggleMutation.mutate(
                    { id: r.id, activate: r.status !== "ACTIVE" },
                    {
                      onSuccess: () =>
                        toast({
                          title:
                            r.status === "ACTIVE"
                              ? "Empresa desactivada"
                              : "Empresa activada",
                        }),
                      onError: (err) =>
                        toast({
                          title: "No se pudo actualizar",
                          description:
                            err instanceof Error ? err.message : undefined,
                          variant: "destructive",
                        }),
                    },
                  );
                }}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />
    </div>
  );
}
