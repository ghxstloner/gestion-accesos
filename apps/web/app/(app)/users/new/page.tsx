"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  RiArrowLeftLine as ArrowLeft,
  RiSaveLine as Save,
  RiCameraLine as Camera,
} from "@remixicon/react";
import { useSgaStore, useCurrentUserData } from "@/lib/store";
import {
  useCompaniesQuery,
  useCreateUserMutation,
  useUploadUserPhotoMutation,
  useUsersQuery,
} from "@/hooks/api-hooks";
import { PageHeader, FormSection } from "@/components/shared/PageHeader";
import { Button } from "@/components/base/buttons/button";
import { Notification } from "@/components/base/notification/notification";
import { Input } from "@/components/ui/input";
import {
  Field as UiField,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { toast } from "@/hooks/use-toast";
import {
  PermissionMatrix,
  ROLE_PERMISSION_CODES,
} from "@/components/shared/PermissionMatrix";

export default function NewUserPage() {
  const router = useRouter();
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const createUser = useCreateUserMutation();
  const uploadPhoto = useUploadUserPhotoMutation();
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const [submitting, setSubmitting] = useState(false);
  const [additionalPermissions, setAdditionalPermissions] = useState<string[]>(
    [],
  );
  const [photo, setPhoto] = useState<File | null>(null);

  const isCompanyAdmin = role === "ADMIN_EMPRESA" && userData;
  // Roles a company admin can assign (no global escalate)
  const allowedRoles = isCompanyAdmin
    ? Object.entries(ROLES).filter(([k]) => k !== "ADMIN_GENERAL")
    : Object.entries(ROLES);
  const initialCompany = isCompanyAdmin ? userData!.companyId : "";
  const initialRole = "SOLICITANTE";

  // Zod schema built per-render so it can read fresh `users` from the store
  // and enforce email uniqueness inline.
  const schema = z.object({
    firstName: z.string().min(1, "Nombre obligatorio"),
    lastName: z.string().min(1, "Apellido obligatorio"),
    email: z
      .string()
      .email("Correo inválido")
      .refine(
        (v) =>
          !users.some(
            (u) => u.email.trim().toLowerCase() === v.trim().toLowerCase(),
          ),
        { message: "Ya existe un usuario con ese correo." },
      ),
    companyId: z.string().min(1, "Empresa obligatoria"),
    role: z.string().min(1, "Rol obligatorio"),
  });
  type FormData = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      companyId: initialCompany,
      role: initialRole,
    },
  });

  const companyId = watch("companyId");
  const selectedRole = watch("role");

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const inherited = new Set(ROLE_PERMISSION_CODES[data.role as Role]);
      const user = await createUser.mutateAsync({
        ...data,
        role: data.role as Role,
        additionalPermissions: additionalPermissions.filter(
          (permission) => !inherited.has(permission),
        ),
      });
      if (photo) await uploadPhoto.mutateAsync({ id: user.id, file: photo });
      toast({
        title: "Usuario creado",
        description: `Contraseña temporal: ${user.temporaryPassword}. Deberá cambiarla al ingresar.`,
      });
      router.push(`/users/${user.id}`);
    } catch (err) {
      toast({
        title: "No se pudo crear el usuario",
        description: err instanceof Error ? err.message : "Error inesperado",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Crear usuario"
        description="Registro de un nuevo usuario del sistema"
        actions={
          <Button variant="secondary" leadingIcon={ArrowLeft} onClick={() => router.back()}>
            Volver
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <section className="flex flex-col gap-8 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6">
          <FormSection
            title="Información personal"
            description="Datos del usuario"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nombre" required error={errors.firstName?.message}>
                <Input {...register("firstName")} placeholder="Nombre" />
              </Field>
              <Field label="Apellido" required error={errors.lastName?.message}>
                <Input {...register("lastName")} placeholder="Apellido" />
              </Field>
              <Field
                label="Correo"
                required
                error={errors.email?.message}
                className="sm:col-span-2"
              >
                <Input
                  type="email"
                  {...register("email")}
                  placeholder="correo@empresa.com"
                />
              </Field>
              <Notification
                status="information"
                dismissible={false}
                title="Contraseña temporal automática"
                description="El sistema generará una contraseña segura. El usuario deberá cambiarla en su primer ingreso."
                className="w-full max-w-none sm:col-span-2"
              />
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-border-button-default px-4 py-3 transition-colors hover:bg-background-secondary-hover focus-within:ring-2 focus-within:ring-border-focus-ring sm:col-span-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
                  <Camera className="size-5 text-foreground-icon-secondary" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-body-medium text-text-primary">
                    Foto del usuario
                  </span>
                  <span className="truncate text-body-2-regular text-text-tertiary">
                    {photo?.name ?? "PNG, JPG o WEBP · máximo 3 MB"}
                  </span>
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(event) =>
                    setPhoto(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>
          </FormSection>

          <FormSection
              title="Asignación"
              description="Empresa y rol del usuario"
              className="border-t border-separator-border pt-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Empresa"
                  required
                  error={errors.companyId?.message}
                >
                  <Select
                    value={companyId}
                    onValueChange={(v) => setValue("companyId", v)}
                    disabled={!!isCompanyAdmin}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione empresa" />
                    </SelectTrigger>
                    <SelectContent>
                      {(isCompanyAdmin
                        ? companies.filter((c) => c.id === userData!.companyId)
                        : companies
                      ).map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.tradeName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Rol" required error={errors.role?.message}>
                  <Select
                    value={selectedRole}
                    onValueChange={(v) => setValue("role", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione rol" />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedRoles.map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    Los nuevos usuarios reciben Solicitante por defecto.
                  </FieldDescription>
                </Field>
              </div>
              <PermissionMatrix
                role={selectedRole as Role}
                additional={additionalPermissions}
                onChange={setAdditionalPermissions}
              />
            </FormSection>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-separator-border pt-4">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              Cancelar
            </Button>
            <Button type="submit" leadingIcon={Save} disabled={submitting}>
              {submitting ? "Guardando…" : "Guardar usuario"}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}

function Field({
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
    <UiField data-invalid={Boolean(error)} className={className}>
      <FieldLabel>
        {label}
        {required && <span className="text-text-error-primary">*</span>}
      </FieldLabel>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </UiField>
  );
}
