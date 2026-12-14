"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  RiDownloadLine as Download,
  RiEyeLine as Eye,
  RiFilter3Line as Filter,
  RiArrowGoBackLine as RotateCcw,
} from "@remixicon/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/shared/StatusBadge";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Select } from "@/components/workspace/select";
import { Pagination } from "@/components/workspace/primitives";
import { Input } from "@/components/ui/input";
import { Field as UiField, FieldLabel } from "@/components/ui/field";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/constants";
import {
  useAuditAdvancedQueryQuery,
  useAuditEventDetailQuery,
  useAuditExportCsvMutation,
  type AuditEventDetailResponse,
  type AuditQueryFilters,
  useUsersQuery,
} from "@/hooks/api-hooks";
import { auditActionLabel, userDisplayName } from "@/lib/audit-labels";

/**
 * Operational audit page: filtered table, paginated, with side-by-side
 * previous/new payload diff drawer and CSV export. No synthetic data —
 * every row comes from the read-only /audit/query endpoint.
 */
/** UI sentinel for "no filter"; the query receives `undefined`, as before. */
const ALL = "ALL";
const fromOption = (v: string) => (v === ALL || !v ? undefined : v);

const ACTION_OPTIONS = [
  { value: ALL, label: "Todas las acciones" },
  { value: "create", label: "Crear" },
  { value: "update", label: "Actualizar" },
  { value: "delete", label: "Eliminar" },
  { value: "export", label: "Exportar" },
];
const AGG_OPTIONS = [
  { value: ALL, label: "Todos los tipos" },
  { value: "request", label: "Solicitudes" },
  { value: "credential", label: "Credenciales" },
  { value: "custody", label: "Custodia" },
  { value: "user", label: "Usuarios" },
  { value: "company", label: "Empresas" },
  { value: "workflow", label: "Flujos" },
];
const RESULT_OPTIONS = [
  { value: ALL, label: "Todos los resultados" },
  { value: "SUCCESS", label: "Éxito" },
  { value: "FAILURE", label: "Fallo" },
];

const PAGE_SIZE = 20;

function aggTypeTone(s: string) {
  if (s === "credential" || s === "custody") return "info" as const;
  if (s === "request" || s === "workflow") return "brand" as const;
  return "neutral" as const;
}

function aggTypeLabel(s: string): string {
  const m: Record<string, string> = {
    request: "Solicitud",
    credential: "Credencial",
    custody: "Custodia",
    user: "Usuario",
    company: "Empresa",
    workflow: "Flujo",
    audit: "Auditoría",
  };
  return m[s] ?? s;
}

function relatedLink(a: AuditEventDetailResponse) {
  if (!a.aggregateId) return null;
  const id = a.aggregateId;
  switch (a.aggregateType) {
    case "request":
      return `/requests/${id}`;
    case "credential":
      return `/credentials/${id}`;
    case "user":
      return `/users/${id}`;
    case "company":
      return `/companies/${id}`;
    case "workflow":
      return `/workflows/${id}`;
    default:
      return null;
  }
}

export default function AuditPage() {
  const [filters, setFilters] = useState<AuditQueryFilters>({
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { data, isLoading, isError, refetch } =
    useAuditAdvancedQueryQuery(filters);
  const { data: users = [] } = useUsersQuery();
  const exportMutation = useAuditExportCsvMutation();
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const page = filters.page ?? 1;
  const pageCount = Math.max(
    1,
    Math.ceil(total / (filters.pageSize ?? PAGE_SIZE)),
  );

  const update = (patch: Partial<AuditQueryFilters>) =>
    setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const columns: Column<AuditEventDetailResponse>[] = useMemo(
    () => [
      {
        key: "occurredAt",
        header: "Fecha",
        cell: (a) => (
          <span className="text-body-2-regular text-text-tertiary tabular-nums">
            {formatDateTime(a.occurredAt)}
          </span>
        ),
      },
      {
        key: "actorUserId",
        header: "Actor",
        cell: (a) => (
          <span className="text-body-2-medium text-text-primary">
            {a.actorUserId ? (
              <Link
                href={`/users/${a.actorUserId}`}
                className="text-accent-600 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                {userDisplayName(users, a.actorUserId)}
              </Link>
            ) : (
              "Sistema"
            )}
          </span>
        ),
      },
      {
        key: "action",
        header: "Acción",
        cell: (a) => (
          <Badge tone={a.action.endsWith(".failure") ? "danger" : "neutral"}>
            {auditActionLabel(a.action)}
          </Badge>
        ),
      },
      {
        key: "aggregateType",
        header: "Tipo",
        cell: (a) => (
          <Badge tone={aggTypeTone(a.aggregateType)}>
            {aggTypeLabel(a.aggregateType)}
          </Badge>
        ),
      },
      {
        key: "aggregateId",
        header: "Entity ID",
        cell: (a) => {
          const link = relatedLink(a);
          return a.aggregateId && link ? (
            <Link
              href={link}
              dir="ltr"
              className="font-mono text-body-2-medium text-accent-600 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              {a.aggregateId.slice(0, 8)}…
            </Link>
          ) : a.aggregateId ? (
            <span dir="ltr" className="font-mono text-body-2-regular text-text-tertiary">
              {a.aggregateId.slice(0, 8)}…
            </span>
          ) : (
            <span className="text-body-2-regular text-text-tertiary">—</span>
          );
        },
      },
      {
        key: "correlationId",
        header: "Correlación",
        cell: (a) => (
          <span dir="ltr" className="font-mono text-caption-1-regular text-text-tertiary">
            {a.correlationId ? a.correlationId.slice(0, 8) : "—"}
          </span>
        ),
      },
      {
        key: "actions",
        header: "",
        cell: (a) => (
          <IconButton
            icon={Eye}
            size="small"
            onClick={() => setDetailId(a.id)}
            aria-label="Ver detalle"
          />
        ),
      },
    ],
    [users],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Auditoría"
        description="Registro inmutable de eventos: filtros avanzados, detalle con diff y exportación CSV."
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={RotateCcw}
              onClick={() => refetch()}
              disabled={isLoading}
            >
              Refrescar
            </Button>
            <Button
              variant="secondary"
              leadingIcon={Filter}
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              Filtros avanzados
            </Button>
            <Button
              variant="primary"
              leadingIcon={Download}
              onClick={() =>
                exportMutation.mutate(filters, {
                  onSuccess: (blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `audit-${new Date()
                      .toISOString()
                      .slice(0, 19)}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  },
                })
              }
              disabled={exportMutation.isPending}
            >
              Exportar CSV
            </Button>
            <ExportExcelButton
              resource="audit"
              filename="auditoria.xlsx"
              params={{
                from: filters.from,
                to: filters.to,
                actorUserId: filters.actorUserId,
                actorCompanyId: filters.actorCompanyId,
                action: filters.action,
                aggregateType: filters.aggregateType,
                aggregateId: filters.aggregateId,
                correlationId: filters.correlationId,
                result: filters.result,
              }}
            />
          </>
        }
      />

      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <FilterField label="Acción">
            <Select
              aria-label="Acción"
              value={filters.action ?? ALL}
              onChange={(e) => update({ action: fromOption(e.target.value) })}
            >
              {ACTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="Tipo de entidad">
            <Select
              aria-label="Tipo de entidad"
              value={filters.aggregateType ?? ALL}
              onChange={(e) => update({ aggregateType: fromOption(e.target.value) })}
            >
              {AGG_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="Resultado">
            <Select
              aria-label="Resultado"
              value={filters.result ?? ALL}
              onChange={(e) =>
                update({
                  result: fromOption(e.target.value) as AuditQueryFilters["result"],
                })
              }
            >
              {RESULT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="Usuario (id)" htmlFor="audit-actor">
            <Input
              id="audit-actor"
              placeholder="Usuario (id)"
              value={filters.actorUserId ?? ""}
              onChange={(e) => update({ actorUserId: e.target.value || undefined })}
            />
          </FilterField>
          <FilterField label="Correlation ID" htmlFor="audit-correlation">
            <Input
              id="audit-correlation"
              placeholder="Correlation ID"
              value={filters.correlationId ?? ""}
              onChange={(e) =>
                update({ correlationId: e.target.value || undefined })
              }
            />
          </FilterField>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-4 rounded-2xl bg-background-secondary-default p-4 md:grid-cols-2">
            <FilterField label="Desde" htmlFor="audit-from">
              <Input
                id="audit-from"
                type="datetime-local"
                placeholder="Desde"
                value={filters.from ? filters.from.slice(0, 16) : ""}
                onChange={(e) =>
                  update({
                    from: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : undefined,
                  })
                }
              />
            </FilterField>
            <FilterField label="Hasta" htmlFor="audit-to">
              <Input
                id="audit-to"
                type="datetime-local"
                placeholder="Hasta"
                value={filters.to ? filters.to.slice(0, 16) : ""}
                onChange={(e) =>
                  update({
                    to: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : undefined,
                  })
                }
              />
            </FilterField>
            <FilterField label="Entity ID" htmlFor="audit-entity">
              <Input
                id="audit-entity"
                placeholder="Entity ID"
                value={filters.aggregateId ?? ""}
                onChange={(e) =>
                  update({ aggregateId: e.target.value || undefined })
                }
              />
            </FilterField>
            <FilterField label="Empresa (id)" htmlFor="audit-company">
              <Input
                id="audit-company"
                placeholder="Empresa (id)"
                value={filters.actorCompanyId ?? ""}
                onChange={(e) =>
                  update({ actorCompanyId: e.target.value || undefined })
                }
              />
            </FilterField>
          </div>
        )}
      </section>

      {isError ? (
        <EmptyState
          icon={Filter}
          title="Error al cargar auditoría"
          description="Reintenta o ajusta los filtros."
        />
      ) : isLoading ? (
        <PageSkeleton variant="table" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="Sin eventos"
          description="No hay eventos que coincidan con los filtros seleccionados."
        />
      ) : (
        <div className="flex flex-col gap-3">
          <DataTable
            columns={columns}
            data={items}
            label="Eventos de auditoría"
            pageSize={filters.pageSize ?? PAGE_SIZE}
            hidePagination
          />
          <div className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs [&>footer]:border-t-0">
            <Pagination
              page={page}
              pageSize={filters.pageSize ?? PAGE_SIZE}
              total={total}
              onPage={(next) =>
                setFilters((f) => ({
                  ...f,
                  page: Math.min(Math.max(1, next), pageCount),
                }))
              }
            />
          </div>
        </div>
      )}

      <AuditDetailDrawer id={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <UiField>
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      {children}
    </UiField>
  );
}

function AuditDetailDrawer({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const { data, isLoading } = useAuditEventDetailQuery(id);
  return (
    <Sheet open={Boolean(id)} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Detalle de evento de auditoría</SheetTitle>
        </SheetHeader>
        {!id || isLoading ? (
          <div className="flex flex-col gap-3 px-4 py-4" role="status" aria-label="Cargando…">
            <div className="grid grid-cols-2 gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-14 rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : data ? (
          <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6">
            <div className="grid grid-cols-2 gap-2">
              <Field label="Acción" value={data.action} />
              <Field label="Tipo" value={aggTypeLabel(data.aggregateType)} />
              <Field label="Entity ID" value={data.aggregateId ?? "—"} />
              <Field label="Fecha" value={formatDateTime(data.occurredAt)} />
              <Field label="IP" value={data.ipAddress ?? "—"} />
              <Field label="Correlación" value={data.correlationId ?? "—"} />
            </div>
            <PayloadDiff title="Estado anterior" payload={data.previousData} />
            <PayloadDiff title="Estado nuevo" payload={data.newData} />
            <PayloadDiff title="Metadatos" payload={data.metadata} />
          </div>
        ) : (
          <div className="px-4 py-4">
            <EmptyState icon={Filter} title="Evento no encontrado." />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-background-secondary-default px-3 py-2.5">
      <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
        {label}
      </p>
      <p className="break-all text-body-2-medium text-text-primary">{value}</p>
    </div>
  );
}

function PayloadDiff({
  title,
  payload,
}: {
  title: string;
  payload: Record<string, unknown> | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
        {title}
      </p>
      <pre
        dir="ltr"
        className="m-0 max-h-48 overflow-auto rounded-2xl border border-separator-border bg-background-secondary-default p-3 font-mono text-caption-1-regular text-text-secondary"
      >
        {payload ? JSON.stringify(payload, null, 2) : "—"}
      </pre>
    </div>
  );
}
