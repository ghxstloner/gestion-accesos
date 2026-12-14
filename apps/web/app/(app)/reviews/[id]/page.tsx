"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  RiArrowLeftLine,
  RiFileTextLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiArrowGoBackLine,
  RiCheckLine,
  RiCloseLine,
  RiBuilding2Line,
  RiTimeLine,
  RiShieldCheckLine,
  RiMapPinLine,
  RiCalendarLine,
} from "@remixicon/react";
import { useSgaStore } from "@/lib/store";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { RequestFlowPanel } from "@/components/flows/RequestFlowPanel";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { StatusBadge, Badge } from "@/components/shared/StatusBadge";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { OfficialFormPdfButton } from "@/components/shared/OfficialFormPdfButton";
import { Button } from "@/components/base/buttons/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { ProgressTrack } from "@/components/base/progress/progress";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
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
import { formatDate, formatDateTime, ZONE_COLOR_META } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";
import { cx } from "@/utils/cx";
import {
  useAuthorizedSignersQuery,
  useCompaniesQuery,
  useUsersQuery,
} from "@/hooks/api-hooks";
import {
  useDocumentsByRequestQuery,
  useRequestEventsQuery,
  useRequestQuery,
  useReviewDocumentMutation,
  useRequestTransitionMutation,
} from "@/hooks/api-workflow-hooks";
import {
  useActiveAccessAreas,
  useActiveAccessPoints,
  useActiveDocumentTypes,
  useActiveRejectionReasons,
} from "@/lib/catalog-hooks";
import { toAccessRequest } from "@/lib/request-mapping";

export default function ReviewDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { data: requestRow, isLoading } = useRequestQuery(id);
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const { data: signers = [] } = useAuthorizedSignersQuery();
  const { data: documents = [] } = useDocumentsByRequestQuery(id);
  const { data: events = [] } = useRequestEventsQuery(id);
  const accessPoints = useActiveAccessPoints();
  const accessAreas = useActiveAccessAreas();
  const documentTypes = useActiveDocumentTypes();
  const rejectionReasons = useActiveRejectionReasons();
  const request = requestRow
    ? toAccessRequest(requestRow, {
        accessPoints,
        accessAreas,
        documentTypes,
        documents,
        events,
        users,
      })
    : undefined;
  const role = useSgaStore((s) => s.currentUser?.role);
  const reviewDocument = useReviewDocumentMutation();
  const transition = useRequestTransitionMutation(id);

  const [returnDialog, setReturnDialog] = useState(false);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [returnForm, setReturnForm] = useState({ reason: "", comment: "" });
  const [rejectForm, setRejectForm] = useState({ reason: "", comment: "" });
  const [rejectDocId, setRejectDocId] = useState<string | null>(null);
  const [rejectDocObs, setRejectDocObs] = useState("");

  if (isLoading) return <PageSkeleton variant="detail" />;

  if (!request) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Button
            variant="secondary"
            leadingIcon={RiArrowLeftLine}
            onClick={() => router.push("/reviews")}
          >
            Volver
          </Button>
        </div>
        <EmptyState
          icon={RiFileTextLine}
          title="Solicitud no encontrada."
          description="Puede que haya sido eliminada o que no tenga acceso a ella."
        />
      </div>
    );
  }

  const company = companies.find((c) => c.id === request.companyId);
  const signer = signers.find((s) => s.id === request.signerId);
  const signerUser = signer
    ? users.find((u) => u.id === signer.signerUserId)
    : null;
  const reqPeople = request.participants;
  // Stage → allowed actor. Mirrors the API segregation of duties
  // (RequestService.assertCanTransition): receivers run the documentary stage,
  // the access-documents manager runs the final stage.
  const isReviewer =
    role === "REVISOR" ||
    role === "JEFE_DOCUMENTOS" ||
    role === "ADMIN_GENERAL";
  const isJefe = role === "JEFE_DOCUMENTOS" || role === "ADMIN_GENERAL";
  const canStartReview = request.status === "ENVIADA" && isReviewer;
  const canReviewDocs =
    request.status === "EN_REVISION_DOCUMENTAL" && isReviewer;
  const canSendToFinal = request.status === "DOCUMENTOS_APROBADOS" && isJefe;
  const canApprove = request.status === "PENDIENTE_APROBACION" && isJefe;
  const canReject = (canReviewDocs || canApprove) && isJefe;

  const docProgress =
    request.documents.length > 0
      ? Math.round(
          (request.documents.filter((d) => d.status === "APROBADO").length /
            request.documents.length) *
            100,
        )
      : 0;

  const run = (
    name: string,
    successTitle: string,
    extra: { reasonCode?: string | null; comment?: string | null } = {},
  ) =>
    transition.mutate(
      { transition: name, ...extra },
      {
        onSuccess: () => toast({ title: successTitle }),
        onError: (e) =>
          toast({
            title: "No se pudo completar la acción",
            description: e instanceof Error ? e.message : undefined,
            variant: "destructive",
          }),
      },
    );

  const handleStartReview = () =>
    run("advance_to_document_review", "Revisión documental iniciada");
  const handleApproveStage = () =>
    run("approve_documents", "Etapa documental aprobada");
  const handleSendToFinal = () =>
    run("advance_to_final", "Enviada a aprobación final");
  const handleApprove = () => run("approve_final", "Solicitud aprobada");

  const handleReturn = () => {
    if (!returnForm.comment) {
      toast({ title: "El comentario es obligatorio", variant: "destructive" });
      return;
    }
    const reasonCode = rejectionReasons.find(
      (reason) => reason.id === returnForm.reason,
    )?.code;
    run("return", "Solicitud devuelta", {
      reasonCode,
      comment: returnForm.comment,
    });
    setReturnDialog(false);
    setReturnForm({ reason: "", comment: "" });
  };

  const handleReject = () => {
    if (!rejectForm.comment) {
      toast({ title: "El comentario es obligatorio", variant: "destructive" });
      return;
    }
    const reasonCode = rejectionReasons.find(
      (reason) => reason.id === rejectForm.reason,
    )?.code;
    run("reject", "Solicitud rechazada", {
      reasonCode,
      comment: rejectForm.comment,
    });
    setRejectDialog(false);
    setRejectForm({ reason: "", comment: "" });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={request.number}
        description={request.reason}
        actions={
          <>
            <OfficialFormPdfButton
              requestId={request.id}
              requestNumber={requestRow?.requestNumber}
            />
            <Button
              variant="secondary"
              leadingIcon={RiArrowLeftLine}
              onClick={() => router.push("/reviews")}
            >
              Volver
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <RequestTypeBadge type={request.type} />
        <StatusBadge status={request.status} />
        {company?.tradeName && (
          <span className="text-body-2-medium text-text-tertiary">
            {company.tradeName}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {requestRow ? (
            <RequestFlowPanel requestId={id} status={requestRow.status} />
          ) : null}
          <DetailSection title="Información general">
            <dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <InfoRow
                icon={RiBuilding2Line}
                label="Empresa"
                value={company?.legalName ?? "—"}
              />
              <InfoRow
                icon={RiShieldCheckLine}
                label="Firmante"
                value={
                  signerUser
                    ? `${signerUser.firstName} ${signerUser.lastName} — ${signer?.position}`
                    : "—"
                }
              />
              <InfoRow
                icon={RiFileTextLine}
                label="Motivo"
                value={request.reason}
                wide
              />
              <InfoRow
                icon={RiCalendarLine}
                label="Vigencia"
                value={`${formatDate(request.startDate)} — ${formatDate(request.endDate)}`}
              />
              <InfoRow
                icon={RiTimeLine}
                label="Horario"
                value={`${request.startTime} — ${request.endTime}`}
              />
              {request.observations && (
                <InfoRow
                  icon={RiFileTextLine}
                  label="Observaciones"
                  value={request.observations}
                  wide
                />
              )}
            </dl>
          </DetailSection>

          <DetailSection title="Beneficiarios">
            {reqPeople.length === 0 ? (
              <p className="text-body-regular text-text-tertiary">
                Sin beneficiarios.
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {reqPeople.map((p) => {
                  const initials = p.fullName
                    ? p.fullName
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((s) => s[0] ?? "")
                        .join("")
                        .toUpperCase()
                    : "?";
                  const subtitleParts = [p.identification, p.position].filter(
                    Boolean,
                  );
                  return (
                    <li
                      key={p.id}
                      className="flex items-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-3"
                    >
                      <UserAvatar size="md" name={p.fullName || "?"} initials={initials} />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="flex flex-wrap items-center gap-2 text-body-medium text-text-primary">
                          {p.fullName || "—"}
                          {request.primaryPersonId === p.participantUserId && (
                            <Badge tone="brand">Principal</Badge>
                          )}
                        </p>
                        {subtitleParts.length > 0 && (
                          <p className="truncate text-body-2-regular text-text-tertiary">
                            {subtitleParts.join(" · ")}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </DetailSection>

          {request.accessPoints.length > 0 && (
            <DetailSection title="Puntos de acceso">
              <div className="flex flex-wrap gap-2">
                {request.accessPoints.map((ap) => (
                  <span
                    key={ap}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-background-secondary-default px-3 py-1.5 text-body-2-medium text-text-secondary"
                  >
                    <RiMapPinLine
                      className="size-4 text-foreground-icon-tertiary"
                      aria-hidden
                    />
                    {ap}
                  </span>
                ))}
              </div>
            </DetailSection>
          )}

          {request.zones.length > 0 && (
            <DetailSection title="Zonas de seguridad">
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {request.zones.map((z) => {
                  const meta = ZONE_COLOR_META[z.zoneColor];
                  return (
                    <li
                      key={`${z.zoneColor}-${z.areaCode}`}
                      className="flex flex-col gap-1 rounded-2xl bg-background-secondary-default px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          aria-hidden
                          className="size-3 shrink-0 rounded-full ring-1 ring-separator-border"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <span className="text-body-medium text-text-primary">
                          Zona {meta.label} — {z.areaCode}
                        </span>
                        <span className="text-body-regular text-text-tertiary">
                          {z.areaName}
                        </span>
                      </div>
                      {z.justification && (
                        <p className="text-body-2-regular text-text-secondary">
                          {z.justification}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </DetailSection>
          )}

          {/* Actions */}
          {(canStartReview ||
            canReviewDocs ||
            canSendToFinal ||
            canApprove) && (
            <DetailSection title="Acciones de revisión">
              <div className="flex flex-wrap gap-2">
                {canStartReview && (
                  <Button
                    leadingIcon={RiCheckboxCircleLine}
                    onClick={handleStartReview}
                    disabled={transition.isPending}
                  >
                    Iniciar revisión documental
                  </Button>
                )}
                {canSendToFinal && (
                  <Button
                    leadingIcon={RiCheckboxCircleLine}
                    onClick={handleSendToFinal}
                    disabled={transition.isPending}
                  >
                    Enviar a aprobación final
                  </Button>
                )}
                {canReviewDocs && (
                  <>
                    <Button
                      leadingIcon={RiCheckboxCircleLine}
                      onClick={handleApproveStage}
                      disabled={request.documents.some(
                        (d) =>
                          d.status === "PENDIENTE" || d.status === "RECHAZADO",
                      )}
                    >
                      Aprobar etapa
                    </Button>
                    <Button
                      variant="secondary"
                      leadingIcon={RiArrowGoBackLine}
                      onClick={() => setReturnDialog(true)}
                    >
                      Devolver para corrección
                    </Button>
                    {canReject && (
                      <Button
                        variant="secondary"
                        leadingIcon={RiCloseCircleLine}
                        className="text-text-error-primary"
                        onClick={() => setRejectDialog(true)}
                      >
                        Rechazar solicitud
                      </Button>
                    )}
                  </>
                )}
                {canApprove && (
                  <>
                    <Button
                      leadingIcon={RiCheckboxCircleLine}
                      onClick={handleApprove}
                    >
                      Aprobar solicitud
                    </Button>
                    <Button
                      variant="secondary"
                      leadingIcon={RiArrowGoBackLine}
                      onClick={() => setReturnDialog(true)}
                    >
                      Devolver
                    </Button>
                    <Button
                      variant="secondary"
                      leadingIcon={RiCloseCircleLine}
                      className="text-text-error-primary"
                      onClick={() => setRejectDialog(true)}
                    >
                      Rechazar
                    </Button>
                  </>
                )}
              </div>
            </DetailSection>
          )}
        </div>

        {/* Right panel: documents */}
        <div className="flex min-w-0 flex-col gap-6">
          <DetailSection title="Documentos">
            <div className="flex flex-col gap-4">
              {/* Progress */}
              <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-body-2-medium text-text-secondary">
                    Progreso documental
                  </span>
                  <span className="text-body-2-semibold text-text-primary tabular-nums">
                    {docProgress}%
                  </span>
                </div>
                <ProgressTrack
                  percentage={docProgress}
                  className={
                    docProgress === 100 ? "text-status-lime-text" : undefined
                  }
                />
              </div>

              {request.documents.length === 0 ? (
                <EmptyState icon={RiFileTextLine} title="Sin documentos" />
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {request.documents.map((d) => (
                    <li
                      key={d.id}
                      className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default px-4 py-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <RiFileTextLine
                          className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"
                          aria-hidden
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="truncate text-body-medium text-text-primary">
                            {d.name}
                          </p>
                          <p className="text-body-2-regular text-text-tertiary">
                            {d.type}
                          </p>
                        </div>
                        {d.status === "APROBADO" && (
                          <Badge tone="success">
                            <RiCheckboxCircleLine className="size-3.5" aria-hidden />
                            <span className="sr-only">Aprobado</span>
                          </Badge>
                        )}
                        {d.status === "RECHAZADO" && (
                          <Badge tone="danger">
                            <RiCloseCircleLine className="size-3.5" aria-hidden />
                            <span className="sr-only">Rechazado</span>
                          </Badge>
                        )}
                        {d.status === "PENDIENTE" && (
                          <Badge tone="warning">Pendiente</Badge>
                        )}
                      </div>
                      {d.observation && (
                        <p className="rounded-xl bg-status-rose-background px-3 py-2 text-body-2-regular text-status-rose-text">
                          {d.observation}
                        </p>
                      )}
                      {canReviewDocs && (
                        <div className="flex gap-1.5">
                          <Button
                            size="xs"
                            variant="secondary"
                            leadingIcon={RiCheckLine}
                            className="text-status-lime-text"
                            onClick={() =>
                              reviewDocument.mutate(
                                {
                                  documentId: d.id,
                                  requestId: request.id,
                                  decision: "APPROVED",
                                },
                                {
                                  onSuccess: () =>
                                    toast({ title: "Documento aprobado" }),
                                },
                              )
                            }
                          >
                            Aprobar
                          </Button>
                          <Button
                            size="xs"
                            variant="secondary"
                            leadingIcon={RiCloseLine}
                            className="text-text-error-primary"
                            onClick={() => {
                              setRejectDocId(d.id);
                              setRejectDocObs("");
                            }}
                          >
                            Rechazar
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </DetailSection>

          <DetailSection title="Historial reciente">
            <ol className="m-0 flex list-none flex-col p-0">
              {request.history
                .slice(-5)
                .reverse()
                .map((ev, i, list) => (
                  <li key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < list.length - 1 && (
                      <span
                        aria-hidden
                        className="absolute start-[5px] top-4 bottom-0 w-px bg-separator-border"
                      />
                    )}
                    <span
                      aria-hidden
                      className="mt-1.5 size-2.5 shrink-0 rounded-full bg-accent-500 ring-2 ring-background-primary-default"
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-body-2-medium text-text-primary">
                        {ev.action}
                      </p>
                      <p className="text-caption-1-medium text-text-tertiary">
                        {ev.actor} · {formatDateTime(ev.timestamp)}
                      </p>
                    </div>
                  </li>
                ))}
            </ol>
          </DetailSection>
        </div>
      </div>

      {/* Return dialog */}
      <Dialog open={returnDialog} onOpenChange={setReturnDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Devolver solicitud para corrección</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel>Motivo</FieldLabel>
              <Select
                value={returnForm.reason}
                onValueChange={(v) =>
                  setReturnForm({ ...returnForm, reason: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione motivo" />
                </SelectTrigger>
                <SelectContent>
                  {rejectionReasons.map((reason) => (
                    <SelectItem key={reason.id} value={reason.id}>
                      {reason.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>
                Comentario <span className="text-text-error-primary">*</span>
              </FieldLabel>
              <Textarea
                value={returnForm.comment}
                onChange={(e) =>
                  setReturnForm({ ...returnForm, comment: e.target.value })
                }
                rows={4}
                placeholder="Indique las correcciones necesarias"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setReturnDialog(false)}>
              Cancelar
            </Button>
            <Button leadingIcon={RiArrowGoBackLine} onClick={handleReturn}>
              Devolver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rechazar solicitud</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel>Motivo</FieldLabel>
              <Select
                value={rejectForm.reason}
                onValueChange={(v) =>
                  setRejectForm({ ...rejectForm, reason: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione motivo" />
                </SelectTrigger>
                <SelectContent>
                  {rejectionReasons.map((reason) => (
                    <SelectItem key={reason.id} value={reason.id}>
                      {reason.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>
                Comentario <span className="text-text-error-primary">*</span>
              </FieldLabel>
              <Textarea
                value={rejectForm.comment}
                onChange={(e) =>
                  setRejectForm({ ...rejectForm, comment: e.target.value })
                }
                rows={4}
                placeholder="Justifique el rechazo"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejectDialog(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              leadingIcon={RiCloseCircleLine}
              onClick={handleReject}
            >
              Rechazar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document rejection dialog */}
      <Dialog
        open={!!rejectDocId}
        onOpenChange={(o) => !o && setRejectDocId(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rechazar documento</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel>
              Observación <span className="text-text-error-primary">*</span>
            </FieldLabel>
            <Textarea
              value={rejectDocObs}
              onChange={(e) => setRejectDocObs(e.target.value)}
              rows={4}
              placeholder="Indique el motivo del rechazo del documento"
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejectDocId(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              leadingIcon={RiCloseCircleLine}
              disabled={!rejectDocObs.trim()}
              onClick={() => {
                if (!rejectDocId) return;
                reviewDocument.mutate(
                  {
                    documentId: rejectDocId,
                    requestId: request.id,
                    decision: "REJECTED",
                    comment: rejectDocObs.trim(),
                  },
                  { onSuccess: () => toast({ title: "Documento rechazado" }) },
                );
                setRejectDocId(null);
                setRejectDocObs("");
              }}
            >
              Rechazar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  wide,
}: {
  icon: ComponentType<{
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }>;
  label: string;
  value: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cx(
        "flex items-start gap-3 rounded-2xl bg-background-secondary-default px-4 py-3",
        wide && "sm:col-span-2",
      )}
    >
      <Icon
        className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"
        aria-hidden
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-body-2-medium text-text-tertiary">{label}</dt>
        <dd className="m-0 text-body-regular break-words text-text-primary">
          {value}
        </dd>
      </div>
    </div>
  );
}
