"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  RiArrowLeftLine as ArrowLeft,
  RiEditLine as Edit3,
  RiShutDownLine as Power,
  RiDeleteBin6Line as Trash2,
  RiGitBranchLine as GitBranch,
  RiAddLine as Plus,
} from "@remixicon/react";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/shared/StatusBadge";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/hooks/use-toast";
import {
  useWorkflowDefinitionQuery,
  useWorkflowVersionsQuery,
  useLatestDraftVersionQuery,
  usePublishedVersionQuery,
  useCreateDraftVersionMutation,
  useRetireWorkflowDefinitionMutation,
  useDeleteWorkflowDefinitionMutation,
} from "@/hooks/workflow-hooks";
import { createSkeletonGraph } from "@/lib/workflow-mapping";
import { useSgaStore } from "@/lib/store";
import { formatDate, formatDateTime } from "@/lib/constants";
import type { WorkflowStatus } from "@/lib/workflow-types";

const STATUS_LABEL: Record<WorkflowStatus, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  RETIRED: "Retirado",
};

const STATUS_TONE: Record<
  WorkflowStatus,
  "neutral" | "info" | "warning" | "success" | "danger" | "brand"
> = {
  DRAFT: "warning",
  PUBLISHED: "success",
  RETIRED: "neutral",
};

export default function WorkflowDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const currentUser = useSgaStore((s) => s.currentUser);
  const canManage =
    currentUser?.profile?.permissions?.includes("workflows.manage") ?? false;
  const canPublish =
    currentUser?.profile?.permissions?.includes("workflows.publish") ?? false;
  const canDelete = canManage; // el backend exige workflows.manage

  const defQuery = useWorkflowDefinitionQuery(id);
  const draftQuery = useLatestDraftVersionQuery(id);
  const publishedQuery = usePublishedVersionQuery(id);
  const versionsQuery = useWorkflowVersionsQuery(id, {
    page: 1,
    pageSize: 50,
  });

  const createDraft = useCreateDraftVersionMutation(id);
  const retire = useRetireWorkflowDefinitionMutation(id);
  const remove = useDeleteWorkflowDefinitionMutation(id);

  if (defQuery.isLoading) return <PageSkeleton />;
  if (defQuery.isError || !defQuery.data) {
    return (
      <EmptyState
        title="Flujo no encontrado"
        description="Es posible que haya sido eliminado o que no tengas acceso."
        action={
          <Button asChild variant="outline">
            <Link href="/workflows">Volver</Link>
          </Button>
        }
      />
    );
  }

  const def = defQuery.data;
  const draft = draftQuery.data;
  const published = publishedQuery.data;
  const versions = versionsQuery.data?.items ?? [];
  const isRetired = def.status === "RETIRED";
  const isDraftDef = def.status === "DRAFT";

  async function handleCreateDraftFromPublished() {
    if (!published) return;
    try {
      await createDraft.mutateAsync({ graph: published.definitionJson });
      router.push(`/workflows/${id}/editor`);
    } catch (e) {
      toast({
        title: "No se pudo crear el borrador",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  }

  async function handleCreateBlankDraft() {
    try {
      await createDraft.mutateAsync({ graph: createSkeletonGraph() });
      router.push(`/workflows/${id}/editor`);
    } catch (e) {
      toast({
        title: "No se pudo crear el borrador",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  }

  async function handleRetire() {
    try {
      await retire.mutateAsync();
    } catch (e) {
      toast({
        title: "No se pudo retirar",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  }

  async function handleDelete() {
    try {
      await remove.mutateAsync();
      router.push("/workflows");
    } catch (e) {
      toast({
        title: "No se pudo eliminar",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => router.push("/workflows")}
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a flujos
      </Button>

      <PageHeader
        title={def.name}
        description={def.description ?? undefined}
        actions={
          <>
            {canManage && !isRetired && (draft || published) && (
              <Button asChild>
                <Link href={`/workflows/${id}/editor`}>
                  <Edit3 className="size-4" aria-hidden />
                  {draft ? "Editar borrador" : "Abrir editor"}
                </Link>
              </Button>
            )}
            {canPublish && def.status === "PUBLISHED" && (
              <ConfirmDialog
                trigger={
                  <Button variant="secondary">
                    <Power className="size-4" aria-hidden />
                    Retirar flujo
                  </Button>
                }
                title="¿Retirar este flujo?"
                description="Las solicitudes en curso continuarán con la versión que tenían asignada. Las nuevas solicitudes no podrán usarlo hasta que lo vuelvas a publicar."
                confirmLabel="Retirar"
                destructive
                onConfirm={handleRetire}
              />
            )}
            {canDelete && isDraftDef && (
              <ConfirmDialog
                trigger={
                  <Button variant="destructive">
                    <Trash2 className="size-4" aria-hidden />
                    Eliminar
                  </Button>
                }
                title="¿Eliminar este flujo?"
                description="Acción irreversible. Solo se permite eliminar flujos en estado borrador."
                confirmLabel="Eliminar"
                destructive
                onConfirm={handleDelete}
              />
            )}
          </>
        }
      />

      {/* Metadata + estado */}
      <DetailSection title="Información general">
        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetaItem label="Código">
            <Chip variant="caption" color="soft" className="font-mono">
              {def.key}
            </Chip>
          </MetaItem>
          <MetaItem label="Tipo de solicitud">{def.requestType ?? "—"}</MetaItem>
          <MetaItem label="Estado">
            <Badge tone={STATUS_TONE[def.status]}>
              {STATUS_LABEL[def.status]}
            </Badge>
          </MetaItem>
          <MetaItem label="Última actualización">
            {formatDateTime(def.updatedAt)}
          </MetaItem>
          <MetaItem label="Creado">{formatDate(def.createdAt)}</MetaItem>
        </dl>
      </DetailSection>

      {/* Versiones activas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailSection title="Versión publicada">
          {published ? (
            <div className="flex flex-col items-start gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">v{published.versionNumber}</Badge>
                <span className="text-body-2-regular text-text-tertiary">
                  Publicada el {formatDateTime(published.publishedAt)}
                </span>
              </div>
              <p className="text-body-2-regular text-text-tertiary">
                Suma de verificación:{" "}
                <code className="font-mono text-text-secondary">
                  {published.checksum.slice(0, 12)}…
                </code>
              </p>
              {canManage && !isRetired && draft && !draftQuery.data && null}
              {canManage && !isRetired && !draft && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCreateDraftFromPublished}
                >
                  <GitBranch className="size-4" aria-hidden />
                  Crear borrador a partir de aquí
                </Button>
              )}
            </div>
          ) : (
            <p className="text-body-regular text-text-tertiary">
              Aún no hay versión publicada. Crea un borrador y publícalo para
              activar el flujo.
            </p>
          )}
        </DetailSection>

        <DetailSection title="Borrador en curso">
          {draft ? (
            <div className="flex flex-col items-start gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="warning">v{draft.versionNumber} (borrador)</Badge>
                {canManage && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/workflows/${id}/editor`}>
                      <Edit3 className="size-4" aria-hidden />
                      Editar
                    </Link>
                  </Button>
                )}
              </div>
              <p className="text-body-2-regular text-text-tertiary">
                Última modificación: {formatDateTime(draft.createdAt)}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-body-regular text-text-tertiary">No hay borrador activo.</p>
              {canManage && !isRetired && (
                <div className="flex flex-wrap gap-2">
                  {published && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCreateDraftFromPublished}
                    >
                      <GitBranch className="size-4" aria-hidden />
                      Desde versión publicada
                    </Button>
                  )}
                  <Button size="sm" onClick={handleCreateBlankDraft}>
                    <Plus className="size-4" aria-hidden />
                    Nuevo borrador vacío
                  </Button>
                </div>
              )}
            </div>
          )}
        </DetailSection>
      </div>

      {/* Histórico */}
      {versions.length > 0 && (
        <DetailSection title="Historial de versiones">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {versions.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-4 py-3"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <Badge tone={STATUS_TONE[v.status]}>
                    v{v.versionNumber} — {STATUS_LABEL[v.status]}
                  </Badge>
                  <span className="text-body-2-regular text-text-tertiary">
                    {v.publishedAt
                      ? `Publicada ${formatDate(v.publishedAt)}`
                      : `Creada ${formatDate(v.createdAt)}`}
                  </span>
                </div>
                <code className="font-mono text-caption-1-regular text-text-tertiary">
                  {v.checksum.slice(0, 12)}…
                </code>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}
    </div>
  );
}

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <dt className="text-body-2-medium text-text-tertiary">{label}</dt>
      <dd className="m-0 text-body-regular text-text-primary">{children}</dd>
    </div>
  );
}
