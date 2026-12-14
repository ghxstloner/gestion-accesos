"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  RiAddLine as Plus,
  RiMoreLine as MoreHorizontal,
  RiEyeLine as Eye,
  RiPencilLine as Pencil,
  RiShutDownLine as Power,
  RiKey2Line as KeyRound,
  RiRefreshLine as RefreshCw,
} from "@remixicon/react";
import { useSgaStore, useCurrentUserData } from "@/lib/store";
import {
  useCompaniesQuery,
  useToggleUserStatusMutation,
  useUsersQuery,
} from "@/hooks/api-hooks";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { EntityStatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { SearchInput } from "@/components/workspace/primitives";
import { Select } from "@/components/workspace/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@/lib/types";
import { ROLES, formatDate, formatDateTime } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";
import { Button as BoardButton } from "@/components/base/buttons/button";
import {
  describeEmployeeSync,
  employeeSyncErrorMessage,
  useSyncEmployeesMutation,
} from "@/hooks/employee-sync-hooks";
import { cx } from "@/utils/cx";

/** Frontend role filter → backend role code accepted by /exports/users.xlsx. */
const ROLE_TO_BACKEND: Record<string, string> = {
  ADMIN_GENERAL: "SYSTEM_ADMIN",
  ADMIN_EMPRESA: "COMPANY_ADMIN",
  SOLICITANTE: "APPLICANT",
  REVISOR: "DOCUMENT_RECEIVER",
  JEFE_DOCUMENTOS: "ACCESS_DOCUMENTS_MANAGER",
  EMISOR_CARNE: "CARD_ISSUER",
};

export default function UsersPage() {
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const scopedCompanyId =
    role === "ADMIN_EMPRESA" ? userData?.companyId : undefined;
  const { data: allUsers = [], isLoading: usersLoading } = useUsersQuery(
    scopedCompanyId || undefined,
  );
  const { data: companies = [], isLoading: companiesLoading } =
    useCompaniesQuery();
  const toggleUserStatus = useToggleUserStatusMutation();
  const isSystemAdmin = role === "ADMIN_GENERAL";
  const syncEmployees = useSyncEmployeesMutation();

  const handleSyncEmployees = () => {
    syncEmployees.mutate(undefined, {
      onSuccess: (s) =>
        toast({
          title: "Colaboradores sincronizados con RR.HH.",
          description: describeEmployeeSync(s),
          variant: s.errors.length ? "destructive" : undefined,
        }),
      onError: (err) =>
        toast({
          title: "No se pudo sincronizar con RR.HH.",
          description: employeeSyncErrorMessage(err),
          variant: "destructive",
        }),
    });
  };

  // Company admins are scoped to their own company
  const isCompanyAdmin = role === "ADMIN_EMPRESA" && userData;
  const users = useMemo(
    () =>
      isCompanyAdmin
        ? allUsers.filter((u) => u.companyId === userData!.companyId)
        : allUsers,
    [allUsers, isCompanyAdmin, userData],
  );

  const companyName = (cid: string) =>
    companies.find((c) => c.id === cid)?.tradeName ?? "—";

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        !search ||
        `${u.firstName} ${u.lastName} ${u.email}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchesCompany =
        companyFilter === "ALL" || u.companyId === companyFilter;
      const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
      const matchesStatus = statusFilter === "ALL" || u.status === statusFilter;
      return matchesSearch && matchesCompany && matchesRole && matchesStatus;
    });
  }, [users, search, companyFilter, roleFilter, statusFilter]);

  if (usersLoading || companiesLoading) {
    return <PageSkeleton variant="table" />;
  }

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Usuario",
      sortable: true,
      sortValue: (r) => `${r.firstName} ${r.lastName}`,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar
            size="md"
            name={`${r.firstName} ${r.lastName}`}
            seed={r.id}
            className={r.status === "ACTIVE" ? undefined : "opacity-60 grayscale"}
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-body-medium text-text-primary">
              {r.firstName} {r.lastName}
            </span>
            <span dir="ltr" className="truncate text-body-2-regular text-text-tertiary">
              {r.email}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "company",
      header: "Empresa",
      sortable: true,
      sortValue: (r) => companyName(r.companyId),
      cell: (r) => (
        <span className="text-body-regular text-text-secondary">{companyName(r.companyId)}</span>
      ),
    },
    {
      key: "role",
      header: "Rol",
      sortable: true,
      sortValue: (r) => r.role,
      cell: (r) => (
        <span className="text-body-regular text-text-secondary">{ROLES[r.role].label}</span>
      ),
    },
    {
      key: "lastAccess",
      header: "Último acceso",
      sortable: true,
      sortValue: (r) => r.lastAccess ?? "",
      cell: (r) => (
        <span className="text-body-regular text-text-tertiary tabular-nums">
          {formatDateTime(r.lastAccess)}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Creado",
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
        title="Usuarios"
        description="Administración de usuarios del sistema"
        actions={
          <>
            <ExportExcelButton
              resource="users"
              filename="usuarios.xlsx"
              params={{
                search,
                companyId: scopedCompanyId || companyFilter,
                role: ROLE_TO_BACKEND[roleFilter],
                status: statusFilter,
              }}
            />
            {isSystemAdmin && (
              <BoardButton
                variant="secondary"
                onClick={handleSyncEmployees}
                disabled={syncEmployees.isPending}
                leadingIcon={(props) => (
                  <RefreshCw
                    {...props}
                    className={cx(
                      props.className,
                      syncEmployees.isPending && "animate-spin",
                    )}
                  />
                )}
              >
                {syncEmployees.isPending
                  ? "Sincronizando…"
                  : "Sincronizar colaboradores (RR.HH.)"}
              </BoardButton>
            )}
            <Button asChild>
              <Link href="/users/new">
                <Plus aria-hidden />
                Crear usuario
              </Link>
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        label="Usuarios"
        onRowClick={(r) => router.push(`/users/${r.id}`)}
        emptyTitle="Sin usuarios"
        toolbar={
          <>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar usuario…"
            />
            {!isCompanyAdmin && (
              <Select
                aria-label="Filtrar por empresa"
                appearance="button"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="min-w-48"
              >
                <option value="ALL">Todas las empresas</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.tradeName}
                  </option>
                ))}
              </Select>
            )}
            <Select
              aria-label="Filtrar por rol"
              appearance="button"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="min-w-44"
            >
              <option value="ALL">Todos los roles</option>
              {Object.entries(ROLES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filtrar por estado"
              appearance="button"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-w-36"
            >
              <option value="ALL">Todos los estados</option>
              <option value="ACTIVE">Activo</option>
              <option value="BLOCKED">Bloqueado</option>
              <option value="INACTIVE">Inactivo</option>
            </Select>
          </>
        }
        rowActions={(r) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton icon={MoreHorizontal} size="small" aria-label="Opciones" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/users/${r.id}`)}>
                <Eye aria-hidden />
                Ver detalle
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/users/${r.id}?edit=1`)}
              >
                <Pencil aria-hidden />
                Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/users/${r.id}?resetPassword=1`)}
              >
                <KeyRound aria-hidden />
                Restablecer contraseña
              </DropdownMenuItem>
              <ConfirmDialog
                trigger={
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-2lg p-2 text-start text-body-medium text-text-error-primary outline-none transition-colors hover:bg-dropdown-item-hover-background focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <Power className="size-4.5 shrink-0" aria-hidden />
                    {r.status === "ACTIVE" ? "Bloquear" : "Activar"}
                  </button>
                }
                title={
                  r.status === "ACTIVE" ? "Bloquear usuario" : "Activar usuario"
                }
                description={`¿Confirmar acción sobre ${r.firstName} ${r.lastName}?`}
                destructive={r.status === "ACTIVE"}
                onConfirm={async () => {
                  await toggleUserStatus.mutateAsync({
                    id: r.id,
                    activate: r.status !== "ACTIVE",
                  });
                  toast({ title: "Estado actualizado" });
                }}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />
    </div>
  );
}
