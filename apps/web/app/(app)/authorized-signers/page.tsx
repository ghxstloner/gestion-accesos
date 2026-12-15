"use client";

import { useState, useMemo } from "react";
import {
  RiAddLine as Plus,
  RiShieldCheckLine as ShieldCheck,
  RiMoreLine as MoreHorizontal,
  RiPencilLine as Pencil,
  RiShutDownLine as Power,
} from "@remixicon/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSgaStore, useCurrentUserData } from "@/lib/store";
import {
  useAuthorizedSignersQuery,
  useCompaniesQuery,
  useCreateAuthorizedSignerMutation,
  useUsersQuery,
  useToggleAuthorizedSignerMutation,
  useUpdateAuthorizedSignerMutation,
} from "@/hooks/api-hooks";
import { PageHeader } from "@/components/shared/PageHeader";
import { DatePicker } from "@/components/shared/DatePicker";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { EntityStatusBadge, Badge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AuthorizedSigner } from "@/lib/types";
import { formatDate } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";

const signerSchema = z
  .object({
    companyId: z.string().min(1, "Empresa obligatoria"),
    signerUserId: z.string().min(1, "Usuario obligatorio"),
    position: z.string().min(1, "Cargo obligatorio"),
    startDate: z.string().min(1, "Fecha de inicio obligatoria"),
    endDate: z.string(),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "El vencimiento debe ser posterior al inicio",
  });
type SignerForm = z.infer<typeof signerSchema>;

export default function AuthorizedSignersPage() {
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const scopedCompanyId =
    role === "ADMIN_EMPRESA" ? userData?.companyId : undefined;
  const { data: signers = [] } = useAuthorizedSignersQuery(
    scopedCompanyId || undefined,
  );
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery(scopedCompanyId || undefined);
  const createSigner = useCreateAuthorizedSignerMutation();
  const updateSigner = useUpdateAuthorizedSignerMutation();
  const toggleSignerStatus = useToggleAuthorizedSignerMutation();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SignerForm>({
    resolver: zodResolver(signerSchema),
    defaultValues: {
      companyId: "",
      signerUserId: "",
      position: "",
      startDate: "",
      endDate: "",
    },
  });

  const companyName = (cid: string) =>
    companies.find((c) => c.id === cid)?.tradeName ?? "—";
  const userName = (uid: string) => {
    const u = users.find((x) => x.id === uid);
    return u ? `${u.firstName} ${u.lastName}` : "—";
  };

  const scopedSigners = useMemo(() => {
    if (role === "ADMIN_EMPRESA" && userData) {
      return signers.filter((s) => s.companyId === userData.companyId);
    }
    return signers;
  }, [signers, role, userData]);

  const today = new Date().toISOString().slice(0, 10);

  const openCreate = () => {
    setEditingId(null);
    reset({
      companyId: role === "ADMIN_EMPRESA" && userData ? userData.companyId : "",
      signerUserId: "",
      position: "",
      startDate: "",
      endDate: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (s: AuthorizedSigner) => {
    setEditingId(s.id);
    reset({
      companyId: s.companyId,
      signerUserId: s.signerUserId,
      position: s.position,
      startDate: s.startDate,
      endDate: s.endDate,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (data: SignerForm) => {
    if (editingId) {
      await updateSigner.mutateAsync({
        id: editingId,
        position: data.position,
        validFrom: data.startDate,
        validUntil: data.endDate,
      });
      toast({ title: "Firmante actualizado" });
    } else {
      await createSigner.mutateAsync({
        signerUserId: data.signerUserId,
        position: data.position,
        validFrom: data.startDate,
        validUntil: data.endDate,
      });
      toast({ title: "Firmante registrado" });
    }
    setDialogOpen(false);
  };

  const watchCompanyId = watch("companyId");

  const columns: Column<AuthorizedSigner>[] = [
    {
      key: "person",
      header: "Firmante",
      sortable: true,
      sortValue: (r) => userName(r.signerUserId),
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-status-blue-background text-status-blue-text">
            <ShieldCheck className="size-[18px]" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-body-medium text-text-primary">
              {userName(r.signerUserId)}
            </span>
            <span className="truncate text-body-2-regular text-text-tertiary">{r.position}</span>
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
      key: "start",
      header: "Inicio",
      sortable: true,
      sortValue: (r) => r.startDate,
      cell: (r) => (
        <span className="text-body-regular text-text-tertiary tabular-nums">
          {formatDate(r.startDate)}
        </span>
      ),
    },
    {
      key: "end",
      header: "Vencimiento",
      sortable: true,
      sortValue: (r) => r.endDate,
      cell: (r) => {
        const expired = r.status === "ACTIVE" && r.endDate < today;
        return (
          <span className="flex items-center gap-1.5">
            <span
              className={
                expired
                  ? "text-body-medium text-text-error-primary tabular-nums"
                  : "text-body-regular text-text-tertiary tabular-nums"
              }
            >
              {formatDate(r.endDate)}
            </span>
            {expired && <Badge tone="danger">Vencido</Badge>}
          </span>
        );
      },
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
        title="Firmantes autorizados"
        description="Gestión de firmantes autorizados por empresa"
        actions={
          <Button leadingIcon={Plus} onClick={openCreate}>
            Nuevo firmante
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={scopedSigners}
        label="Firmantes autorizados"
        search={(r) => `${userName(r.signerUserId)} ${companyName(r.companyId)}`}
        searchPlaceholder="Buscar firmante…"
        emptyTitle="Sin firmantes registrados"
        rowActions={(r) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton icon={MoreHorizontal} size="small" aria-label="Opciones" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openEdit(r)}>
                <Pencil aria-hidden />
                Editar
              </DropdownMenuItem>
              <ConfirmDialog
                trigger={
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-2lg p-2 text-start text-body-medium text-text-error-primary outline-none transition-colors hover:bg-dropdown-item-hover-background focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <Power className="size-4.5 shrink-0" aria-hidden />
                    {r.status === "ACTIVE" ? "Revocar" : "Activar"}
                  </button>
                }
                title={
                  r.status === "ACTIVE"
                    ? "Revocar firmante"
                    : "Activar firmante"
                }
                description="¿Confirmar acción?"
                destructive={r.status === "ACTIVE"}
                onConfirm={async () => {
                  await toggleSignerStatus.mutateAsync({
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Editar firmante" : "Nuevo firmante"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <FormField
              label="Empresa"
              required
              error={errors.companyId?.message}
            >
              <Select
                value={watchCompanyId}
                onValueChange={(v) => setValue("companyId", v)}
                disabled={role === "ADMIN_EMPRESA"}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Empresa" />
                </SelectTrigger>
                <SelectContent>
                  {(role === "ADMIN_EMPRESA"
                    ? companies.filter((c) => c.id === userData?.companyId)
                    : companies
                  ).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.tradeName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label="Usuario firmante"
              required
              error={errors.signerUserId?.message}
            >
              <Select
                value={watch("signerUserId")}
                onValueChange={(v) => setValue("signerUserId", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Usuario" />
                </SelectTrigger>
                <SelectContent>
                  {users
                    .filter(
                      (u) =>
                        !watchCompanyId || u.companyId === watchCompanyId,
                    )
                    .map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.firstName} {u.lastName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label="Cargo"
              required
              error={errors.position?.message}
              className="sm:col-span-2"
            >
              <Input
                {...register("position")}
                placeholder="Cargo del firmante"
              />
            </FormField>
            <FormField
              label="Fecha de inicio"
              required
              error={errors.startDate?.message}
            >
              <DatePicker
                initialView="year"
                value={watch("startDate")}
                onChange={(value) =>
                  setValue("startDate", value, { shouldValidate: true })
                }
              />
            </FormField>
            <FormField
              label="Fecha de vencimiento"
              error={errors.endDate?.message}
            >
              <DatePicker
                value={watch("endDate")}
                onChange={(value) =>
                  setValue("endDate", value, { shouldValidate: true })
                }
              />
            </FormField>
            <DialogFooter className="sm:col-span-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {editingId ? "Guardar" : "Registrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormField({
  label,
  required,
  error,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel>
        {label}
        {required && <span className="text-text-error-primary">*</span>}
      </FieldLabel>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
