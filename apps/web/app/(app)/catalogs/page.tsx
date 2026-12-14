"use client";

import { useState } from "react";
import {
  RiAddLine as Plus,
  RiPencilLine as Pencil,
  RiShutDownLine as Power,
  RiNodeTree as ListTree,
  RiArrowRightSLine as ChevronRight,
} from "@remixicon/react";
import {
  useCatalogsQuery,
  useCatalogUpsertMutation,
  useToggleCatalogMutation,
  useUpdateCatalogMutation,
} from "@/hooks/api-hooks";
import { PageHeader } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select } from "@/components/workspace/select";
import { cx } from "@/utils/cx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { CatalogEntry } from "@/lib/types";

type CatalogKey =
  | "requestTypes"
  | "idTypes"
  | "documentTypes"
  | "accessPoints"
  | "securityZones"
  | "accessAreas"
  | "rejectionReasons"
  | "genders"
  | "maritalStatuses"
  | "bloodTypes"
  | "nationalities";

const tabConfig: { key: CatalogKey; label: string }[] = [
  { key: "requestTypes", label: "Tipos de solicitud" },
  { key: "idTypes", label: "Tipos de identificación" },
  { key: "documentTypes", label: "Tipos de documentos" },
  { key: "accessPoints", label: "Puntos de acceso" },
  { key: "securityZones", label: "Zonas de seguridad" },
  { key: "accessAreas", label: "Áreas de acceso" },
  { key: "rejectionReasons", label: "Motivos de rechazo" },
  { key: "genders", label: "Géneros" },
  { key: "maritalStatuses", label: "Estados civiles" },
  { key: "bloodTypes", label: "Tipos de sangre" },
  { key: "nationalities", label: "Nacionalidades" },
];
const catalogKinds: Record<CatalogKey, string> = {
  requestTypes: "REQUEST_TYPE",
  idTypes: "IDENTIFICATION_TYPE",
  documentTypes: "DOCUMENT_TYPE",
  accessPoints: "ACCESS_POINT",
  securityZones: "SECURITY_ZONE",
  accessAreas: "ACCESS_AREA",
  rejectionReasons: "REJECTION_REASON",
  genders: "GENDER",
  maritalStatuses: "MARITAL_STATUS",
  bloodTypes: "BLOOD_TYPE",
  nationalities: "NATIONALITY",
};

const entrySchema = z.object({
  label: z.string().min(1, "Nombre obligatorio"),
  code: z.string().min(1, "Código obligatorio"),
  description: z.string().optional().default(""),
  active: z.boolean().default(true),
});
type EntryFormInput = z.input<typeof entrySchema>;
type EntryForm = z.output<typeof entrySchema>;

export default function CatalogsPage() {
  const [activeTab, setActiveTab] = useState<CatalogKey>("requestTypes");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogEntry | null>(null);
  const kind = catalogKinds[activeTab];
  const { data: catalogRows = [], isLoading } = useCatalogsQuery(kind);
  const createEntry = useCatalogUpsertMutation();
  const updateEntry = useUpdateCatalogMutation();
  const toggleEntry = useToggleCatalogMutation();
  const entries: CatalogEntry[] = catalogRows.map((row) => ({
    id: row.id,
    label: row.name,
    code: row.code,
    description: row.description ?? undefined,
    active: row.isActive,
  }));

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EntryFormInput, unknown, EntryForm>({
    resolver: zodResolver(entrySchema),
  });

  const openCreate = () => {
    setEditing(null);
    reset({ label: "", code: "", description: "", active: true });
    setDialogOpen(true);
  };

  const openEdit = (entry: CatalogEntry) => {
    setEditing(entry);
    reset({
      label: entry.label,
      code: entry.code,
      description: entry.description ?? "",
      active: entry.active,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (data: EntryForm) => {
    if (editing) {
      await updateEntry.mutateAsync({
        kind,
        id: editing.id,
        name: data.label,
        code: data.code,
        description: data.description,
      });
      toast({ title: "Catálogo actualizado" });
    } else {
      await createEntry.mutateAsync({
        kind,
        name: data.label,
        code: data.code,
        description: data.description,
      });
      toast({ title: "Entrada creada" });
    }
    setDialogOpen(false);
  };

  const columns: Column<CatalogEntry>[] = [
    {
      key: "code",
      header: "Código",
      sortable: true,
      sortValue: (r) => r.code,
      cell: (r) => (
        <span dir="ltr" className="font-mono text-body-2-medium text-text-secondary">
          {r.code}
        </span>
      ),
    },
    {
      key: "description",
      header: "Descripción",
      cell: (r) => (
        <span className="text-body-regular text-text-tertiary">{r.description ?? "—"}</span>
      ),
    },
    {
      key: "active",
      header: "Estado",
      sortable: true,
      sortValue: (r) => (r.active ? "1" : "0"),
      cell: (r) =>
        r.active ? (
          <Badge tone="success">Activo</Badge>
        ) : (
          <Badge tone="neutral">Inactivo</Badge>
        ),
    },
  ];

  if (isLoading) return <PageSkeleton variant="table" />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Catálogos"
        description="Administración de catálogos del sistema"
      />

      <Field className="lg:hidden">
        <FieldLabel htmlFor="catalog-kind">Catálogo activo</FieldLabel>
        <Select
          id="catalog-kind"
          aria-label="Catálogo activo"
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value as CatalogKey)}
        >
          {tabConfig.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden self-start overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs lg:block">
          <div className="flex items-start gap-3 px-5 pt-5 pb-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
              <ListTree className="size-5 text-foreground-icon-secondary" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="m-0 text-headline-semibold text-text-primary">Tipos de catálogo</h2>
              <p className="text-body-2-regular text-text-tertiary">
                Selecciona una categoría para administrarla.
              </p>
            </div>
          </div>
          <nav
            aria-label="Tipos de catálogo"
            className="flex flex-col gap-0.5 border-t border-separator-border p-2"
          >
            {tabConfig.map((item) => {
              const selected = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => setActiveTab(item.key)}
                  className={cx(
                    "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                    selected
                      ? "bg-background-secondary-default text-body-medium text-text-primary"
                      : "text-body-regular text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary",
                  )}
                >
                  <span
                    aria-hidden
                    className={cx(
                      "size-1.5 shrink-0 rounded-full",
                      selected ? "bg-accent-500" : "bg-foreground-icon-quaternary",
                    )}
                  />
                  <span className="min-w-0 flex-1">{item.label}</span>
                  <ChevronRight
                    className={cx(
                      "size-4 shrink-0 rtl:-scale-x-100",
                      selected ? "text-foreground-icon-secondary" : "text-foreground-icon-quaternary",
                    )}
                    aria-hidden
                  />
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
                Catálogo
              </p>
              <h2 className="m-0 text-title-3-semibold text-text-primary">
                {tabConfig.find((item) => item.key === activeTab)?.label}
              </h2>
            </div>
            <Button leadingIcon={Plus} onClick={openCreate}>
              Agregar entrada
            </Button>
          </div>
          <DataTable
            columns={columns}
            data={entries}
            label={tabConfig.find((item) => item.key === activeTab)?.label}
            emptyTitle="Sin entradas"
            rowActions={(r) => (
              <div className="flex items-center gap-0.5">
                <IconButton
                  icon={Pencil}
                  size="small"
                  title="Editar"
                  aria-label="Editar"
                  onClick={() => openEdit(r)}
                />
                <ConfirmDialog
                  trigger={
                    <IconButton
                      icon={Power}
                      size="small"
                      title={r.active ? "Desactivar" : "Activar"}
                      aria-label={r.active ? "Desactivar" : "Activar"}
                      className={
                        r.active
                          ? "hover:text-text-error-primary"
                          : "hover:text-status-lime-text"
                      }
                    />
                  }
                  title={r.active ? "Desactivar entrada" : "Activar entrada"}
                  description={`¿Confirmar acción sobre "${r.label}"?`}
                  destructive={r.active}
                  confirmLabel={r.active ? "Desactivar" : "Activar"}
                  onConfirm={async () => {
                    await toggleEntry.mutateAsync({
                      kind,
                      id: r.id,
                      activate: !r.active,
                    });
                    toast({
                      title: r.active
                        ? "Entrada desactivada"
                        : "Entrada activada",
                    });
                  }}
                />
              </div>
            )}
          />
        </section>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar entrada" : "Nueva entrada"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField label="Nombre" required error={errors.label?.message}>
              <Input {...register("label")} placeholder="Nombre" />
            </FormField>
            <FormField label="Código" required error={errors.code?.message}>
              <Input {...register("code")} placeholder="Código" />
            </FormField>
            <FormField label="Descripción">
              <Textarea
                {...register("description")}
                rows={2}
                placeholder="Descripción opcional"
              />
            </FormField>
            <label className="flex w-fit cursor-pointer items-center gap-2 text-body-regular text-text-primary">
              <input
                type="checkbox"
                {...register("active")}
                className="size-4 cursor-pointer rounded accent-accent-500 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              />
              Activo
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">{editing ? "Guardar" : "Crear"}</Button>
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
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel>
        {label}
        {required && <span className="text-text-error-primary">*</span>}
      </FieldLabel>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
