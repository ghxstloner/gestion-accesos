"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  RiArrowLeftLine as ArrowLeft,
  RiSaveLine as Save,
  RiBuilding2Line as Building2,
  RiMailLine as Mail,
  RiPhoneLine as Phone,
  RiMapPinLine as MapPin,
  RiUserLine as User,
  RiShutDownLine as Power,
  RiPencilLine as Pencil,
  RiRefreshLine as RefreshCw,
} from "@remixicon/react";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { EmptyState } from "@/components/shared/EmptyState";
import { EntityStatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { toast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/constants";
import {
  useCompanyQuery,
  useUpdateCompanyMutation,
  useToggleCompanyStatusMutation,
} from "@/hooks/api-hooks";

const schema = z.object({
  legalName: z.string().min(1, "Obligatorio"),
  tradeName: z.string(),
  taxId: z.string(),
  email: z.string().email("Correo inválido").or(z.literal("")),
  phone: z.string(),
  address: z.string(),
  primaryContact: z.string(),
  logoUrl: z.string().url("Ingresa una URL válida").or(z.literal("")),
});
type FormData = z.infer<typeof schema>;

export default function CompanyDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: company, isLoading } = useCompanyQuery(id);
  const updateMutation = useUpdateCompanyMutation(id);
  const toggleMutation = useToggleCompanyStatusMutation();
  const [editing, setEditing] = useState(searchParams.get("edit") === "1");

  useEffect(() => {
    // La misma página puede recibir ?edit=1 sin desmontarse.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (searchParams.get("edit") === "1") setEditing(true);
  }, [id, searchParams]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (company) {
      reset({
        legalName: company.legalName,
        tradeName: company.tradeName,
        taxId: company.taxId,
        email: company.email,
        phone: company.phone,
        address: company.address,
        primaryContact: company.primaryContact,
        logoUrl: company.logoUrl ?? "",
      });
    }
  }, [company, reset]);

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!company) {
    return (
      <div className="flex flex-col items-start gap-6">
        <Button
          variant="secondary"
          leadingIcon={ArrowLeft}
          onClick={() => router.push("/companies")}
        >
          Volver
        </Button>
        <EmptyState
          icon={Building2}
          title="Empresa no encontrada."
          description="Puede que haya sido eliminada o que el enlace no sea válido."
          className="w-full"
        />
      </div>
    );
  }

  const onSave = (data: FormData) => {
    updateMutation.mutate(
      {
        legalName: data.legalName,
        tradeName: data.tradeName,
        taxIdentifier: data.taxId,
        email: data.email,
        phone: data.phone,
        address: data.address,
        mainContactName: data.primaryContact,
        logoUrl: data.logoUrl || undefined,
      },
      {
        onSuccess: () => {
          setEditing(false);
          toast({ title: "Empresa actualizada" });
        },
        onError: (err) =>
          toast({
            title: "No se pudo actualizar",
            description: err instanceof Error ? err.message : undefined,
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={company.tradeName}
        description={company.legalName}
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={ArrowLeft}
              onClick={() => router.push("/companies")}
            >
              Volver
            </Button>
            {editing ? (
              <Button leadingIcon={Save} onClick={handleSubmit(onSave)}>
                Guardar
              </Button>
            ) : (
              <Button variant="secondary" leadingIcon={Pencil} onClick={() => setEditing(true)}>
                Editar
              </Button>
            )}
            <ConfirmDialog
              trigger={
                <Button
                  variant={company.status === "ACTIVE" ? "danger" : "secondary"}
                  leadingIcon={Power}
                  disabled={toggleMutation.isPending}
                >
                  {company.status === "ACTIVE" ? "Desactivar" : "Activar"}
                </Button>
              }
              title={
                company.status === "ACTIVE"
                  ? "Desactivar empresa"
                  : "Activar empresa"
              }
              description={`¿Confirmar acción sobre "${company.tradeName}"?`}
              destructive={company.status === "ACTIVE"}
              onConfirm={() => {
                toggleMutation.mutate(
                  { id, activate: company.status !== "ACTIVE" },
                  {
                    onSuccess: () => toast({ title: "Estado actualizado" }),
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
          </>
        }
      />

      <div className="flex items-center gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default p-2 shadow-xs">
          {company.logoUrl ? (
            <Image
              src={company.logoUrl}
              alt={`Logo de ${company.tradeName}`}
              width={64}
              height={64}
              className="size-full object-contain"
              unoptimized
            />
          ) : (
            <Building2 className="size-7 text-foreground-icon-secondary" aria-hidden />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <EntityStatusBadge status={company.status} />
            {company.externalClientId && (
              <Chip variant="caption" color="blue" className="gap-1">
                <RefreshCw className="size-3.5" aria-hidden />
                Sincronizada con AITSA
              </Chip>
            )}
          </div>
          <p className="text-body-2-regular text-text-tertiary">
            Creada el {formatDate(company.createdAt)}
            {company.externalSyncedAt &&
              ` · Última sincronización ${formatDate(company.externalSyncedAt)}`}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <DetailSection title="Información general" className="lg:col-span-2">
          {editing ? (
            <form
              onSubmit={handleSubmit(onSave)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <FormField
                label="Razón social"
                required
                error={errors.legalName?.message}
              >
                <Input {...register("legalName")} />
              </FormField>
              <FormField
                label="Nombre comercial"
                error={errors.tradeName?.message}
              >
                <Input {...register("tradeName")} />
              </FormField>
              <FormField
                label="Identificador fiscal"
                error={errors.taxId?.message}
              >
                <Input {...register("taxId")} />
              </FormField>
              <FormField
                label="Contacto principal"
                error={errors.primaryContact?.message}
              >
                <Input {...register("primaryContact")} />
              </FormField>
              <FormField label="Correo" error={errors.email?.message}>
                <Input type="email" {...register("email")} />
              </FormField>
              <FormField label="Teléfono" error={errors.phone?.message}>
                <Input {...register("phone")} />
              </FormField>
              <FormField
                label="Dirección"
                error={errors.address?.message}
                className="sm:col-span-2"
              >
                <Input {...register("address")} />
              </FormField>
              <FormField
                label="Logo de la empresa (URL)"
                error={errors.logoUrl?.message}
                className="sm:col-span-2"
              >
                <Input
                  {...register("logoUrl")}
                  placeholder="https://empresa.com/logo.svg"
                />
              </FormField>
              <div className="flex flex-wrap justify-end gap-2 border-t border-separator-border pt-4 sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" leadingIcon={Save} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Guardando…" : "Guardar"}
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoItem
                icon={Building2}
                label="Razón social"
                value={company.legalName}
              />
              <InfoItem
                icon={Building2}
                label="Nombre comercial"
                value={company.tradeName}
              />
              <InfoItem
                icon={Building2}
                label="Identificador fiscal"
                value={company.dv ? `${company.taxId} DV ${company.dv}` : company.taxId}
              />
              {company.externalClientId && (
                <InfoItem
                  icon={RefreshCw}
                  label="Cliente Intelisis (AITSA)"
                  value={company.externalClientId}
                />
              )}
              <InfoItem
                icon={User}
                label="Contacto principal"
                value={company.primaryContact}
              />
              <InfoItem icon={Mail} label="Correo" value={company.email} />
              <InfoItem icon={Phone} label="Teléfono" value={company.phone} />
              <InfoItem
                icon={MapPin}
                label="Dirección"
                value={company.address}
                className="sm:col-span-2"
              />
            </dl>
          )}
        </DetailSection>

        <div className="flex flex-col gap-6">
          <DetailSection title="Resumen">
            <div className="flex flex-col gap-2">
              {/* TODO: conectar a los endpoints de usuarios/personas/solicitudes
                  cuando migremos esos módulos. */}
              <Stat label="Usuarios" value={"-"} />
              <Stat label="Personas" value={"-"} />
              <Stat label="Solicitudes" value={"-"} />
            </div>
          </DetailSection>
        </div>
      </div>
    </div>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 text-body-2-medium text-text-tertiary">
        <Icon className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-body-regular text-text-primary">{value || "—"}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-background-secondary-default px-4 py-3">
      <span className="text-body-2-regular text-text-secondary">{label}</span>
      <span className="text-headline-semibold text-text-primary tabular-nums">{value}</span>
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
