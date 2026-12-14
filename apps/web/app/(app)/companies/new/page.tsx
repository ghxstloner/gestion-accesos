"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  RiArrowLeftLine as ArrowLeft,
  RiDownloadLine as Download,
  RiEyeLine as Eye,
  RiSaveLine as Save,
  RiSearchLine as Search,
} from "@remixicon/react";
import { PageHeader, FormSection } from "@/components/shared/PageHeader";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Input } from "@/components/ui/input";
import {
  Field as UiField,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/hooks/use-toast";
import {
  useCreateCompanyMutation,
  useImportAitsaCompanyMutation,
  useSearchAitsaCompaniesMutation,
  type AitsaCompany,
} from "@/hooks/api-hooks";

const schema = z.object({
  legalName: z.string().min(1, "Razón social obligatoria"),
  tradeName: z.string(),
  taxId: z.string(),
  email: z.string().email("Correo inválido").or(z.literal("")),
  phone: z.string(),
  address: z.string(),
  primaryContact: z.string(),
  logoUrl: z.string().url("Ingresa una URL válida").or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

export default function NewCompanyPage() {
  const router = useRouter();
  const createMutation = useCreateCompanyMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      legalName: "",
      tradeName: "",
      taxId: "",
      email: "",
      phone: "",
      address: "",
      primaryContact: "",
      logoUrl: "",
    },
  });

  const onSubmit = (data: FormData) => {
    createMutation.mutate(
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
        onSuccess: (created) => {
          toast({
            title: "Empresa creada",
            description: created.tradeName ?? created.legalName,
          });
          router.push(`/companies/${created.id}`);
        },
        onError: (err) =>
          toast({
            title: "No se pudo crear la empresa",
            description: err instanceof Error ? err.message : undefined,
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Crear empresa"
        description="Registro de una nueva empresa"
        actions={
          <Button variant="secondary" leadingIcon={ArrowLeft} onClick={() => router.back()}>
            Volver
          </Button>
        }
      />

      <AitsaSearchPanel />

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <section className="flex flex-col gap-8 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6">
          <FormSection
            title="Información general"
            description="Datos básicos de la empresa"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Razón social"
                required
                error={errors.legalName?.message}
              >
                <Input {...register("legalName")} placeholder="Empresa S.A." />
              </Field>
              <Field label="Nombre comercial" error={errors.tradeName?.message}>
                <Input
                  {...register("tradeName")}
                  placeholder="Nombre comercial"
                />
              </Field>
              <Field label="Identificador fiscal" error={errors.taxId?.message}>
                <Input {...register("taxId")} placeholder="RUC / ID fiscal" />
              </Field>
              <Field
                label="Contacto principal"
                error={errors.primaryContact?.message}
              >
                <Input
                  {...register("primaryContact")}
                  placeholder="Nombre del contacto"
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            title="Contacto"
            description="Datos de comunicación"
            className="border-t border-separator-border pt-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Correo" error={errors.email?.message}>
                <Input
                  type="email"
                  {...register("email")}
                  placeholder="correo@empresa.com"
                />
              </Field>
              <Field label="Teléfono" error={errors.phone?.message}>
                <Input {...register("phone")} placeholder="+507 000-0000" />
              </Field>
              <Field
                label="Dirección"
                error={errors.address?.message}
                className="sm:col-span-2"
              >
                <Input
                  {...register("address")}
                  placeholder="Dirección física"
                />
              </Field>
              <Field
                label="Logo de la empresa (URL)"
                error={errors.logoUrl?.message}
                hint="Opcional. SVG o PNG transparente ofrece el mejor resultado."
                className="sm:col-span-2"
              >
                <Input
                  {...register("logoUrl")}
                  placeholder="https://empresa.com/logo.svg"
                />
              </Field>
            </div>
          </FormSection>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-separator-border pt-4">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              Cancelar
            </Button>
            <Button type="submit" leadingIcon={Save} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Guardando…" : "Guardar empresa"}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}

/**
 * Busca la empresa en el padrón de AITSA (get-consulta-empresas) e importa el
 * registro tal cual; las empresas importadas quedan enlazadas por cliente_Id y
 * se mantienen al día con la sincronización.
 */
function AitsaSearchPanel() {
  const router = useRouter();
  const [mode, setMode] = useState<"ruc" | "nombre">("ruc");
  const [term, setTerm] = useState("");
  const searchMutation = useSearchAitsaCompaniesMutation();
  const importMutation = useImportAitsaCompanyMutation();
  const results = searchMutation.data;

  const runSearch = () => {
    const value = term.trim();
    if (!value) return;
    searchMutation.mutate(mode === "ruc" ? { ruc: value } : { nombre: value }, {
      onError: (err) =>
        toast({
          title: "No se pudo consultar AITSA",
          description: err instanceof Error ? err.message : undefined,
          variant: "destructive",
        }),
    });
  };

  const importCompany = (row: AitsaCompany) => {
    importMutation.mutate(row.clienteId, {
      onSuccess: (company) => {
        toast({
          title: row.importedCompanyId
            ? "Empresa actualizada desde AITSA"
            : "Empresa importada desde AITSA",
          description: company.legalName,
        });
        router.push(`/companies/${company.id}`);
      },
      onError: (err) =>
        toast({
          title: "No se pudo importar la empresa",
          description: err instanceof Error ? err.message : undefined,
          variant: "destructive",
        }),
    });
  };

  return (
    <section className="flex flex-col rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6">
      <FormSection
        title="Buscar en AITSA"
        description="Importe la empresa desde el padrón de clientes de AITSA para evitar capturarla a mano"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SegmentedControl
            aria-label="Buscar por"
            className="shrink-0 self-start sm:self-auto"
            selectedKeys={[mode]}
            onSelectionChange={(keys) => {
              const [next] = Array.from(keys);
              if (next === "ruc" || next === "nombre") setMode(next);
            }}
          >
            <SegmentedControlItem id="ruc">RUC</SegmentedControlItem>
            <SegmentedControlItem id="nombre">Razón social</SegmentedControlItem>
          </SegmentedControl>
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                runSearch();
              }
            }}
            placeholder={mode === "ruc" ? "28726-117-524" : "AMERICAN AIRLINES"}
            aria-label={mode === "ruc" ? "RUC" : "Razón social"}
            className="flex-1"
          />
          <Button
            type="button"
            variant="secondary"
            leadingIcon={Search}
            onClick={runSearch}
            disabled={searchMutation.isPending || !term.trim()}
          >
            {searchMutation.isPending ? "Buscando…" : "Buscar"}
          </Button>
        </div>

        {results && results.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border-button-default p-4 text-body-2-regular text-text-tertiary">
            No se encontraron empresas en AITSA con ese criterio.
          </p>
        )}
        {results && results.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {results.map((row) => (
              <li
                key={row.clienteId}
                className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-body-medium text-text-primary">
                    <span className="truncate">{row.nombre}</span>
                    {row.nombreComercial && (
                      <span className="text-body-2-regular text-text-tertiary">
                        {row.nombreComercial}
                      </span>
                    )}
                  </p>
                  <p className="flex min-w-0 flex-wrap items-center gap-x-1 text-body-2-regular text-text-tertiary">
                    <span className="truncate">
                      {row.clienteId}
                      {row.ruc && ` · RUC ${row.ruc}`}
                      {row.dv && ` DV ${row.dv}`}
                      {row.contacto && ` · ${row.contacto}`}
                    </span>
                    {row.estado && (
                      <Chip variant="caption" color="soft">
                        {row.estado}
                      </Chip>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {row.importedCompanyId && (
                    <Button
                      type="button"
                      size="small"
                      variant="ghost"
                      leadingIcon={Eye}
                      onClick={() =>
                        router.push(`/companies/${row.importedCompanyId}`)
                      }
                    >
                      Ver
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="small"
                    variant={row.importedCompanyId ? "secondary" : "primary"}
                    leadingIcon={Download}
                    disabled={importMutation.isPending}
                    onClick={() => importCompany(row)}
                  >
                    {row.importedCompanyId ? "Actualizar" : "Importar"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </FormSection>
    </section>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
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
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        hint && <FieldDescription>{hint}</FieldDescription>
      )}
    </UiField>
  );
}
