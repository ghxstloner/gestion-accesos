"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  RiArrowLeftLine as ArrowLeft,
  RiSaveLine as Save,
  RiMailLine as Mail,
  RiBuilding2Line as Building2,
  RiShieldCheckLine as ShieldCheck,
  RiShutDownLine as Power,
  RiPencilLine as Pencil,
  RiCalendarLine as Calendar,
  RiCameraLine as Camera,
  RiLockLine as Lock,
  RiUserLine as UserIcon,
} from "@remixicon/react";
import { useSgaStore, useCurrentUserData } from "@/lib/store";
import {
  useCompaniesQuery,
  useToggleUserStatusMutation,
  useUpdateUserMutation,
  useUserQuery,
  useUsersQuery,
  useUploadUserPhotoMutation,
} from "@/hooks/api-hooks";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { EntityStatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/base/buttons/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES, formatDate, formatDateTime } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { toast } from "@/hooks/use-toast";
import {
  PermissionMatrix,
  ROLE_PERMISSION_CODES,
} from "@/components/shared/PermissionMatrix";
import { ResetPasswordDialog } from "@/components/shared/ResetPasswordDialog";
import { resolveApiAsset } from "@/lib/api-config";

export default function UserDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: user, isLoading } = useUserQuery(id);
  const { data: companies = [] } = useCompaniesQuery();
  const { data: allUsers = [] } = useUsersQuery();
  const updateUser = useUpdateUserMutation(id);
  const toggleUserStatus = useToggleUserStatusMutation();
  const uploadPhoto = useUploadUserPhotoMutation();
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const [editing, setEditing] = useState(searchParams.get("edit") === "1");
  const [additionalPermissions, setAdditionalPermissions] = useState<string[]>(
    [],
  );

  useEffect(() => {
    // La navegación desde el menú contextual conserva el componente montado.
    if (searchParams.get("edit") === "1") setEditing(true);
  }, [id, searchParams]);

  // Schema reads fresh `allUsers` so the email uniqueness check excludes the
  // user being edited.
  const schema = z.object({
    firstName: z.string().min(1, "Obligatorio"),
    lastName: z.string().min(1, "Obligatorio"),
    email: z
      .string()
      .email("Correo inválido")
      .refine(
        (v) =>
          !allUsers.some(
            (u) =>
              u.id !== id &&
              u.email.trim().toLowerCase() === v.trim().toLowerCase(),
          ),
        { message: "Ya existe un usuario con ese correo." },
      ),
    companyId: z.string().min(1, "Obligatorio"),
    role: z.string().min(1, "Obligatorio"),
  });
  type FormData = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (user) {
      reset({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        companyId: user.companyId,
        role: user.role,
      });
      setAdditionalPermissions(user.additionalPermissions ?? []);
    }
  }, [user, reset]);

  if (isLoading) return <PageSkeleton variant="detail" />;

  // Company admins can only view/edit users of their own company
  const isCompanyAdminScoped =
    role === "ADMIN_EMPRESA" &&
    (!userData || user?.companyId !== userData.companyId);
  if (isCompanyAdminScoped) {
    return (
      <div className="flex flex-col items-start gap-6">
        <Button
          variant="secondary"
          leadingIcon={ArrowLeft}
          onClick={() => router.push("/users")}
        >
          Volver
        </Button>
        <EmptyState
          icon={Lock}
          title="No tiene permiso para ver este usuario."
          className="w-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-start gap-6">
        <Button
          variant="secondary"
          leadingIcon={ArrowLeft}
          onClick={() => router.push("/users")}
        >
          Volver
        </Button>
        <EmptyState icon={UserIcon} title="Usuario no encontrado." className="w-full" />
      </div>
    );
  }

  const company = companies.find((c) => c.id === user.companyId);
  const onSave = async (data: FormData) => {
    try {
      const inherited = new Set(ROLE_PERMISSION_CODES[data.role as Role]);
      await updateUser.mutateAsync({
        ...data,
        role: data.role as Role,
        additionalPermissions: additionalPermissions.filter(
          (permission) => !inherited.has(permission),
        ),
      });
      setEditing(false);
      toast({ title: "Usuario actualizado" });
    } catch (err) {
      toast({
        title: "No se pudo actualizar",
        description: err instanceof Error ? err.message : "Error inesperado",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${user.firstName} ${user.lastName}`}
        description={user.email}
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={ArrowLeft}
              onClick={() => router.push("/users")}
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
            <ResetPasswordDialog
              userId={id}
              userName={`${user.firstName} ${user.lastName}`}
              defaultOpen={searchParams.get("resetPassword") === "1"}
              trigger={
                <Button variant="secondary">Restablecer contraseña</Button>
              }
            />
            <ConfirmDialog
              trigger={
                <Button
                  variant={user.status === "ACTIVE" ? "danger" : "secondary"}
                  leadingIcon={Power}
                >
                  {user.status === "ACTIVE" ? "Bloquear" : "Activar"}
                </Button>
              }
              title={
                user.status === "ACTIVE"
                  ? "Bloquear usuario"
                  : "Activar usuario"
              }
              description={`¿Confirmar acción sobre ${user.firstName} ${user.lastName}?`}
              destructive={user.status === "ACTIVE"}
              onConfirm={async () => {
                await toggleUserStatus.mutateAsync({
                  id,
                  activate: user.status !== "ACTIVE",
                });
                toast({ title: "Estado actualizado" });
              }}
            />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
        {user.photoUrl ? (
          <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-border-button-default shadow-xs">
            <Image
              src={resolveApiAsset(user.photoUrl)}
              alt={`Foto de ${user.firstName}`}
              fill
              sizes="64px"
              className="object-cover"
              unoptimized
            />
          </div>
        ) : (
          <UserAvatar size="xl" name={`${user.firstName} ${user.lastName}`} seed={user.id} />
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <EntityStatusBadge status={user.status} />
          <p className="text-body-2-regular text-text-tertiary">
            Creado el {formatDate(user.createdAt)}
          </p>
        </div>
        <label className="ms-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-medium text-text-primary shadow-xs transition-colors hover:border-border-button-hover hover:bg-background-primary-hover focus-within:ring-2 focus-within:ring-border-focus-ring">
          <Camera className="size-4.5 text-foreground-icon-secondary" aria-hidden />
          {uploadPhoto.isPending ? "Subiendo…" : "Cambiar foto"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploadPhoto.isPending}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) await uploadPhoto.mutateAsync({ id, file });
            }}
          />
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <DetailSection
          title="Información del usuario"
          className="lg:col-span-2"
        >
          {editing ? (
            <form
              onSubmit={handleSubmit(onSave)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <FormField
                label="Nombre"
                required
                error={errors.firstName?.message}
              >
                <Input {...register("firstName")} />
              </FormField>
              <FormField
                label="Apellido"
                required
                error={errors.lastName?.message}
              >
                <Input {...register("lastName")} />
              </FormField>
              <FormField
                label="Correo"
                required
                error={errors.email?.message}
                className="sm:col-span-2"
              >
                <Input type="email" {...register("email")} />
              </FormField>
              <FormField
                label="Empresa"
                required
                error={errors.companyId?.message}
              >
                <Select
                  value={watch("companyId")}
                  onValueChange={(v) => setValue("companyId", v)}
                  disabled={role === "ADMIN_EMPRESA"}
                >
                  <SelectTrigger>
                    <SelectValue />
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
              <FormField label="Rol" required error={errors.role?.message}>
                <Select
                  value={watch("role")}
                  onValueChange={(v) => setValue("role", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(role === "ADMIN_EMPRESA"
                      ? Object.entries(ROLES).filter(
                          ([k]) => k !== "ADMIN_GENERAL",
                        )
                      : Object.entries(ROLES)
                    ).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="sm:col-span-2">
                <PermissionMatrix
                  role={watch("role") as Role}
                  additional={additionalPermissions}
                  onChange={setAdditionalPermissions}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-separator-border pt-4 sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" leadingIcon={Save}>
                  Guardar
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoItem icon={Mail} label="Correo" value={user.email} />
              <InfoItem
                icon={Building2}
                label="Empresa"
                value={company?.tradeName ?? "—"}
              />
              <InfoItem
                icon={ShieldCheck}
                label="Rol"
                value={ROLES[user.role].label}
              />
              <InfoItem
                icon={Calendar}
                label="Último acceso"
                value={formatDateTime(user.lastAccess)}
              />
            </dl>
          )}
        </DetailSection>

        <DetailSection title="Resumen">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between rounded-2xl bg-background-secondary-default px-4 py-3">
              <span className="text-body-2-regular text-text-secondary">Estado</span>
              <EntityStatusBadge status={user.status} />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-background-secondary-default px-4 py-3">
              <span className="text-body-2-regular text-text-secondary">Creado</span>
              <span className="text-body-medium text-text-primary tabular-nums">
                {formatDate(user.createdAt)}
              </span>
            </div>
          </div>
        </DetailSection>
      </div>
    </div>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-body-2-medium text-text-tertiary">
        <Icon className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-body-regular text-text-primary">{value}</dd>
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
