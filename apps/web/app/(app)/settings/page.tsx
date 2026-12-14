"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  RiBuilding2Line as Building2,
  RiCheckboxCircleLine as CheckCircle2,
  RiEyeLine as Eye,
  RiEyeOffLine as EyeOff,
  RiKey2Line as KeyRound,
  RiMailLine as Mail,
  RiSaveLine as Save,
  RiServerLine as Server,
  RiShieldCheckLine as ShieldCheck,
  RiUploadCloud2Line as UploadCloud,
  RiLoader4Line as Loader2,
} from "@remixicon/react";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { Input } from "@/components/ui/input";
import { Field as UiField, FieldLabel } from "@/components/ui/field";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Chip } from "@/components/base/badges/chip";
import { Select } from "@/components/workspace/select";
import {
  useSettingsQuery,
  useUpdateSettingsMutation,
  useUploadSettingsLogoMutation,
} from "@/hooks/api-hooks";
import { toast } from "@/hooks/use-toast";
import { resolveApiAsset } from "@/lib/api-config";
import { AiSettingsSection } from "@/components/ai/AiSettingsSection";

type SettingsForm = {
  companyName: string;
  logoUrl: string;
  smtpHost: string;
  smtpPort: number | "";
  smtpSecurity: "NONE" | "SSL" | "TLS";
  smtpUsername: string;
  smtpPassword: string;
  fromEmail: string;
  fromName: string;
  replyToEmail: string;
};
const EMPTY: SettingsForm = {
  companyName: "",
  logoUrl: "",
  smtpHost: "",
  smtpPort: 587,
  smtpSecurity: "TLS",
  smtpUsername: "",
  smtpPassword: "",
  fromEmail: "",
  fromName: "",
  replyToEmail: "",
};

export default function SettingsPage() {
  const { data, isLoading } = useSettingsQuery();
  const update = useUpdateSettingsMutation();
  const uploadLogo = useUploadSettingsLogoMutation();
  const [form, setForm] = useState(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    // La consulta remota es la fuente externa que hidrata el borrador editable.
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        companyName: data.companyName,
        logoUrl: data.logoUrl ?? "",
        smtpHost: data.smtpHost ?? "",
        smtpPort: data.smtpPort,
        smtpSecurity: data.smtpSecurity,
        smtpUsername: data.smtpUsername ?? "",
        smtpPassword: "",
        fromEmail: data.fromEmail ?? "",
        fromName: data.fromName ?? "",
        replyToEmail: data.replyToEmail ?? "",
      });
    }
  }, [data]);
  const field = (key: keyof typeof form, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    try {
      await update.mutateAsync({
        ...form,
        smtpPort: form.smtpPort === "" ? undefined : form.smtpPort,
        logoUrl: form.logoUrl || undefined,
        smtpPassword: form.smtpPassword || undefined,
      });
      toast({
        title: "Configuración guardada",
        description: "La identidad y los parámetros de correo se actualizaron.",
      });
      setForm((current) => ({ ...current, smtpPassword: "" }));
    } catch (error) {
      toast({
        title: "No se pudo guardar",
        description:
          error instanceof Error ? error.message : "Verifica los datos.",
        variant: "destructive",
      });
    }
  };
  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    try {
      const settings = await uploadLogo.mutateAsync(file);
      field("logoUrl", settings.logoUrl ?? "");
      toast({
        title: "Logo actualizado",
        description: "La nueva imagen ya aparece en el sidebar.",
      });
    } catch (error) {
      toast({
        title: "No se pudo subir el logo",
        description:
          error instanceof Error
            ? error.message
            : "Usa PNG, JPG o WEBP de hasta 2 MB.",
        variant: "destructive",
      });
    }
  };
  if (isLoading) return <PageSkeleton variant="settings" />;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Configuración"
        description="Identidad corporativa, entrega de correo e inteligencia artificial"
        actions={
          <Button leadingIcon={Save} onClick={save} disabled={update.isPending}>
            {update.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <DetailSection title="Identidad del sistema">
            <div className="grid gap-5 sm:grid-cols-[112px_1fr]">
              <div className="flex size-28 items-center justify-center overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
                {form.logoUrl ? (
                  <Image
                    src={resolveApiAsset(form.logoUrl)}
                    alt="Vista previa del logo"
                    width={100}
                    height={100}
                    className="size-full object-contain"
                    unoptimized
                  />
                ) : (
                  <Building2 className="size-10 text-foreground-icon-tertiary" aria-hidden />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <Field label="Nombre de la empresa">
                  <Input
                    value={form.companyName}
                    onChange={(e) => field("companyName", e.target.value)}
                    placeholder="Nombre legal o comercial"
                  />
                </Field>
                <Field label="Logo del SGA">
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-border-button-default px-4 py-3 transition-colors hover:border-border-button-hover hover:bg-background-secondary-hover focus-within:ring-2 focus-within:ring-border-focus-ring">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploadLogo.isPending}
                      onChange={(event) =>
                        void handleLogoUpload(event.target.files?.[0])
                      }
                    />
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default text-foreground-icon-secondary">
                      {uploadLogo.isPending ? (
                        <Loader2 className="size-5 animate-spin" aria-hidden />
                      ) : (
                        <UploadCloud className="size-5" aria-hidden />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body-medium text-text-primary">
                        {uploadLogo.isPending
                          ? "Subiendo imagen…"
                          : "Seleccionar imagen"}
                      </span>
                      <span className="text-body-2-regular text-text-tertiary">
                        PNG, JPG o WEBP · máximo 2 MB
                      </span>
                    </span>
                  </label>
                </Field>
              </div>
            </div>
          </DetailSection>
          <DetailSection title="Servidor de correo">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Servidor SMTP">
                <Input
                  value={form.smtpHost}
                  onChange={(e) => field("smtpHost", e.target.value)}
                  placeholder="smtp.empresa.com"
                />
              </Field>
              <Field label="Puerto">
                <Input
                  type="number"
                  min={1}
                  max={65535}
                  value={form.smtpPort}
                  onChange={(e) =>
                    field(
                      "smtpPort",
                      e.target.value === "" ? "" : Number(e.target.value),
                    )
                  }
                />
              </Field>
              <Field label="Seguridad">
                <Select
                  aria-label="Seguridad"
                  value={form.smtpSecurity}
                  onChange={(e) => field("smtpSecurity", e.target.value)}
                >
                  <option value="TLS">TLS (recomendado)</option>
                  <option value="SSL">SSL</option>
                  <option value="NONE">Sin cifrado</option>
                </Select>
              </Field>
              <Field label="Usuario SMTP">
                <Input
                  value={form.smtpUsername}
                  onChange={(e) => field("smtpUsername", e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field label="Contraseña SMTP" className="sm:col-span-2">
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={form.smtpPassword}
                    onChange={(e) => field("smtpPassword", e.target.value)}
                    placeholder={
                      data?.smtpPasswordConfigured
                        ? "•••••••• (configurada)"
                        : "Contraseña o token de aplicación"
                    }
                    className="pe-11"
                    autoComplete="new-password"
                  />
                  <IconButton
                    type="button"
                    icon={showPassword ? EyeOff : Eye}
                    size="small"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute end-1.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              </Field>
            </div>
          </DetailSection>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <DetailSection title="Identidad del remitente">
            <div className="flex flex-col gap-4">
              <Field label="Nombre visible">
                <Input
                  value={form.fromName}
                  onChange={(e) => field("fromName", e.target.value)}
                  placeholder="Equipo de Accesos"
                />
              </Field>
              <Field label="Correo remitente">
                <Input
                  type="email"
                  value={form.fromEmail}
                  onChange={(e) => field("fromEmail", e.target.value)}
                  placeholder="accesos@empresa.com"
                />
              </Field>
              <Field label="Responder a">
                <Input
                  type="email"
                  value={form.replyToEmail}
                  onChange={(e) => field("replyToEmail", e.target.value)}
                  placeholder="soporte@empresa.com"
                />
              </Field>
            </div>
          </DetailSection>
          <section className="flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
            <header className="flex items-start gap-3 px-5 pt-5 pb-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
                <ShieldCheck className="size-5 text-foreground-icon-secondary" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <h3 className="m-0 text-headline-semibold text-text-primary">
                  Estado de configuración
                </h3>
                <p className="text-body-2-regular text-text-tertiary">
                  Resumen de disponibilidad
                </p>
              </div>
            </header>
            <ul className="m-0 flex list-none flex-col gap-2 px-5 pb-5">
              {[
                [Server, "Servidor SMTP", Boolean(form.smtpHost)],
                [
                  KeyRound,
                  "Credencial segura",
                  Boolean(data?.smtpPasswordConfigured || form.smtpPassword),
                ],
                [Mail, "Remitente", Boolean(form.fromEmail)],
              ].map(([Icon, label, ready]) => {
                const C = Icon as typeof Server;
                return (
                  <li
                    key={String(label)}
                    className="flex items-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-3"
                  >
                    <C className="size-4.5 shrink-0 text-foreground-icon-secondary" aria-hidden />
                    <span className="min-w-0 flex-1 text-body-medium text-text-primary">
                      {String(label)}
                    </span>
                    {ready ? (
                      <Chip variant="caption" color="lime" className="gap-1">
                        <CheckCircle2 className="size-3.5" aria-hidden />
                        Listo
                      </Chip>
                    ) : (
                      <Chip variant="caption" color="neutral">
                        Pendiente
                      </Chip>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
      {data && <AiSettingsSection data={data} />}
    </div>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <UiField className={className}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </UiField>
  );
}
