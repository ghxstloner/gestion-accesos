"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  RiArrowLeftLine,
  RiUserLine,
  RiBuilding2Line,
  RiCarLine,
  RiToolsLine,
  RiMapPinLine,
  RiFileTextLine,
  RiShieldCheckLine,
  RiTimeLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiArrowGoBackLine,
  RiSendPlaneLine,
  RiIdCardLine,
  RiInboxArchiveLine,
  RiCalendarCheckLine,
  RiHistoryLine,
  RiTeamLine,
  RiInformationLine,
  RiMailLine,
  RiCalendarLine,
} from "@remixicon/react";
import { useSgaStore } from "@/lib/store";
import { PageHeader, DetailSection } from "@/components/shared/PageHeader";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { StatusBadge, Badge } from "@/components/shared/StatusBadge";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CredentialView } from "@/components/shared/CredentialView";
import { OfficialFormPdfButton } from "@/components/shared/OfficialFormPdfButton";
import { RequestFlowPanel } from "@/components/flows/RequestFlowPanel";
import { Button } from "@/components/base/buttons/button";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Chip } from "@/components/base/badges/chip";
import { Tabs, TabList, Tab, TabPanel } from "@/components/base/tabs/tabs";
import {
  ZONE_COLOR_META,
  formatDate,
  formatDateTime,
  ROLES,
  REQUEST_STATUS_META,
  APPLICANT_CATEGORY_LABELS,
} from "@/lib/constants";
import { toast } from "@/hooks/use-toast";
import {
  useCompaniesQuery,
  useAuthorizedSignersQuery,
  useUsersQuery,
} from "@/hooks/api-hooks";
import {
  useCredentialByRequestQuery,
  useDocumentsByRequestQuery,
  useRequestEventsQuery,
  useRequestQuery,
  useRequestTransitionMutation,
  useReviewTasksByRequestQuery,
} from "@/hooks/api-workflow-hooks";
import {
  useActiveAccessAreas,
  useActiveAccessPoints,
  useActiveDocumentTypes,
} from "@/lib/catalog-hooks";
import { toAccessRequest } from "@/lib/request-mapping";
import { cx } from "@/utils/cx";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

/** Timeline dot tint per request-status tone (reference TimelineItem recipe). */
const TONE_CLASS: Record<string, string> = {
  neutral: "bg-background-tertiary-default text-text-secondary",
  info: "bg-status-blue-background text-status-blue-text",
  warning: "bg-status-yellow-background text-status-yellow-text",
  success: "bg-status-lime-background text-status-lime-text",
  danger: "bg-status-rose-background text-status-rose-text",
  brand: "bg-status-purple-background text-status-purple-text",
};

export default function RequestDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const [credentialOpen, setCredentialOpen] = useState(false);
  const { data: requestRow, isLoading } = useRequestQuery(id);
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const { data: signers = [] } = useAuthorizedSignersQuery();
  const { data: documents = [] } = useDocumentsByRequestQuery(id);
  const { data: events = [] } = useRequestEventsQuery(id);
  const { data: reviewTasks = [] } = useReviewTasksByRequestQuery(id);
  const { data: credential } = useCredentialByRequestQuery(id);
  const accessPoints = useActiveAccessPoints();
  const accessAreas = useActiveAccessAreas();
  const documentTypes = useActiveDocumentTypes();
  const request = requestRow
    ? {
        ...toAccessRequest(requestRow, {
          accessPoints,
          accessAreas,
          documentTypes,
          documents,
          events,
          credentials: credential ? [credential] : [],
          users,
        }),
        assignedTo:
          reviewTasks.find((task) => task.status !== "COMPLETED")
            ?.assignedToUserId ?? undefined,
      }
    : undefined;
  const role = useSgaStore((s) => s.currentUser?.role);
  const transitionRequest = useRequestTransitionMutation(id);

  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!request) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Button
            variant="ghost"
            size="small"
            leadingIcon={RiArrowLeftLine}
            onClick={() => router.push("/requests")}
          >
            Volver
          </Button>
        </div>
        <EmptyState
          icon={RiFileTextLine}
          title="Solicitud no encontrada"
          description="Puede que haya sido eliminada o que no tengas acceso a ella."
        />
      </div>
    );
  }

  const company = companies.find((c) => c.id === request.companyId);
  const signer = signers.find((s) => s.id === request.signerId);
  const signerUser = signer
    ? users.find((u) => u.id === signer.signerUserId)
    : null;
  const createdBy = users.find((u) => u.id === request.createdBy);
  const assignedTo = users.find((u) => u.id === request.assignedTo);
  const reqPeople = request.participants;

  const canSubmit =
    request.status === "BORRADOR" &&
    (role === "ADMIN_EMPRESA" || role === "SOLICITANTE");
  const canEdit =
    request.status === "BORRADOR" ||
    request.status === "DEVUELTA_PARA_CORRECCION";
  const primaryPersonId =
    request.participants.find((p) => p.role === "PRIMARY")?.participantUserId ??
    request.primaryPersonId;
  const primaryPerson = request.participants.find(
    (p) => p.participantUserId === (primaryPersonId ?? request.personIds[0]),
  );
  const canViewCredential =
    !!request.issuance &&
    (request.status === "EN_CONFECCION" ||
      request.status === "LISTA_PARA_ENTREGA" ||
      request.status === "ENTREGADA" ||
      !!request.issuance.cardNumber);

  const showIssuance =
    request.status === "ENTREGADA" ||
    request.status === "EN_CONFECCION" ||
    request.status === "LISTA_PARA_ENTREGA";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          variant="ghost"
          size="small"
          leadingIcon={RiArrowLeftLine}
          onClick={() => router.push("/requests")}
        >
          Volver
        </Button>
      </div>

      <PageHeader
        title={request.number}
        description={request.reason}
        actions={
          <>
            <OfficialFormPdfButton
              requestId={request.id}
              requestNumber={requestRow?.requestNumber}
            />
            {canEdit && (
              <Button
                variant="secondary"
                leadingIcon={RiArrowGoBackLine}
                onClick={() => router.push(`/requests/new?edit=${request.id}`)}
              >
                Editar
              </Button>
            )}
            {canViewCredential && (
              <Button
                variant="secondary"
                leadingIcon={RiIdCardLine}
                onClick={() => setCredentialOpen(true)}
              >
                Ver credencial
              </Button>
            )}
            {canSubmit && (
              <ConfirmDialog
                trigger={
                  <Button leadingIcon={RiSendPlaneLine}>Enviar solicitud</Button>
                }
                title="Enviar solicitud"
                description="¿Confirma el envío de la solicitud para su revisión?"
                confirmLabel="Enviar"
                onConfirm={() => {
                  transitionRequest.mutate(
                    { transition: "submit" },
                    { onSuccess: () => toast({ title: "Solicitud enviada" }) },
                  );
                }}
              />
            )}
          </>
        }
      />

      {/* Summary card */}
      <section
        aria-label="Resumen de la solicitud"
        className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <RequestTypeBadge type={request.type} />
          <StatusBadge status={request.status} />
          <span className="text-body-2-regular text-text-tertiary">
            Creada el {formatDate(request.createdAt)}
          </span>
        </div>
        <dl className="m-0 flex flex-wrap items-center gap-6">
          <div className="flex flex-col gap-0.5">
            <dt className="text-caption-1-medium text-text-tertiary">Solicitante</dt>
            <dd className="m-0 text-body-medium text-text-primary">
              {createdBy ? `${createdBy.firstName} ${createdBy.lastName}` : "—"}
            </dd>
          </div>
          {assignedTo && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-caption-1-medium text-text-tertiary">Responsable</dt>
              <dd className="m-0 text-body-medium text-text-primary">
                {assignedTo.firstName} {assignedTo.lastName}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <Tabs defaultSelectedKey="info" className="gap-5">
        <div className="overflow-x-auto">
          <TabList aria-label="Secciones de la solicitud">
            <Tab id="info" icon={RiInformationLine}>
              Información
            </Tab>
            <Tab id="beneficiaries" icon={RiTeamLine}>
              Beneficiarios
            </Tab>
            <Tab id="access" icon={RiMapPinLine}>
              Accesos
            </Tab>
            <Tab id="documents" icon={RiFileTextLine}>
              Documentos
            </Tab>
            <Tab id="history" icon={RiHistoryLine}>
              Historial
            </Tab>
            {showIssuance ? (
              <Tab id="issuance" icon={RiIdCardLine}>
                Emisión
              </Tab>
            ) : null}
          </TabList>
        </div>

        {/* Info tab */}
        <TabPanel id="info">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {requestRow ? (
              <RequestFlowPanel requestId={id} status={requestRow.status} />
            ) : null}
            <DetailSection title="Información general">
              <dl className="m-0 flex flex-col gap-2">
                <InfoRow
                  icon={RiBuilding2Line}
                  label="Empresa"
                  value={company?.tradeName ?? "—"}
                />
                <InfoRow
                  icon={RiShieldCheckLine}
                  label="Firmante autorizado"
                  value={
                    signerUser
                      ? `${signerUser.firstName} ${signerUser.lastName} — ${signer?.position}`
                      : "—"
                  }
                />
                {request.applicantCategory && (
                  <InfoRow
                    icon={RiUserLine}
                    label="Categoría del solicitante"
                    value={
                      APPLICANT_CATEGORY_LABELS[request.applicantCategory] ??
                      request.applicantCategory
                    }
                  />
                )}
                <InfoRow
                  icon={RiFileTextLine}
                  label="Motivo"
                  value={request.reason}
                />
                {request.serviceCompany && (
                  <InfoRow
                    icon={RiBuilding2Line}
                    label="Empresa de asistencia"
                    value={request.serviceCompany}
                  />
                )}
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
                  />
                )}
              </dl>
            </DetailSection>

            <DetailSection title="Solicitante">
              <dl className="m-0 flex flex-col gap-2">
                <InfoRow
                  icon={RiUserLine}
                  label="Creado por"
                  value={
                    createdBy
                      ? `${createdBy.firstName} ${createdBy.lastName}`
                      : "—"
                  }
                />
                <InfoRow
                  icon={RiMailLine}
                  label="Correo"
                  value={createdBy?.email ?? "—"}
                />
                <InfoRow
                  icon={RiBuilding2Line}
                  label="Empresa"
                  value={company?.legalName ?? "—"}
                />
                <InfoRow
                  icon={RiTimeLine}
                  label="Fecha de creación"
                  value={formatDateTime(request.createdAt)}
                />
                <InfoRow
                  icon={RiTimeLine}
                  label="Última actualización"
                  value={formatDateTime(request.updatedAt)}
                />
              </dl>
            </DetailSection>
          </div>
        </TabPanel>

        {/* Beneficiaries tab */}
        <TabPanel id="beneficiaries" className="flex flex-col gap-6">
          <DetailSection title="Beneficiarios">
            {reqPeople.length === 0 ? (
              <EmptyState icon={RiUserLine} title="Sin beneficiarios" />
            ) : (
              <RowList>
                {reqPeople.map((p) => {
                  const initials = p.fullName
                    ? p.fullName
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((s) => s[0] ?? "")
                        .join("")
                        .toUpperCase()
                    : ((p.participantUserId?.[0] ?? "?").toUpperCase());
                  const subtitleParts = [
                    p.identification,
                    p.position,
                  ].filter(Boolean);
                  return (
                    <ListRow
                      key={p.id}
                      leading={
                        <UserAvatar size="md" name={p.fullName || "?"} initials={initials} />
                      }
                      title={
                        <span className="inline-flex flex-wrap items-center gap-2">
                          {p.fullName || "—"}
                          {request.primaryPersonId === p.participantUserId && (
                            <Badge tone="brand">Principal</Badge>
                          )}
                        </span>
                      }
                      meta={subtitleParts.join(" · ")}
                      trailing={
                        p.department || p.personalEmergency ? (
                          <div className="hidden flex-col items-end gap-1 text-end sm:flex">
                            {p.department && (
                              <span className="text-body-2-regular text-text-tertiary">
                                {p.department}
                              </span>
                            )}
                            {p.personalEmergency && (
                              <Chip variant="caption" color="orange">
                                Personal de emergencia
                              </Chip>
                            )}
                          </div>
                        ) : undefined
                      }
                    />
                  );
                })}
              </RowList>
            )}
          </DetailSection>

          {request.vehicles.length > 0 && (
            <DetailSection title="Vehículos">
              <RowList>
                {request.vehicles.map((v) => (
                  <ListRow
                    key={v.id}
                    leading={<IconTile icon={RiCarLine} />}
                    title={`${v.make} ${v.model}`}
                    meta={`${v.plate} · ${v.color} · ${v.year}`}
                    trailing={
                      v.description ? (
                        <span className="text-body-2-regular text-text-tertiary">
                          {v.description}
                        </span>
                      ) : undefined
                    }
                  />
                ))}
              </RowList>
            </DetailSection>
          )}

          {request.tools.length > 0 && (
            <DetailSection title="Herramientas / Equipos">
              <RowList>
                {request.tools.map((t) => (
                  <ListRow
                    key={t.id}
                    leading={<IconTile icon={RiToolsLine} />}
                    title={`${t.make} ${t.type}`}
                    meta={`S/N: ${t.serialNumber} · Cantidad: ${t.quantity}`}
                    trailing={
                      t.description ? (
                        <span className="text-body-2-regular text-text-tertiary">
                          {t.description}
                        </span>
                      ) : undefined
                    }
                  />
                ))}
              </RowList>
            </DetailSection>
          )}
        </TabPanel>

        {/* Access tab */}
        <TabPanel id="access">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <DetailSection title="Puntos de acceso">
              {request.accessPoints.length === 0 ? (
                <p className="text-body-regular text-text-tertiary">
                  Sin puntos de acceso.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {request.accessPoints.map((ap) => (
                    <Chip key={ap} variant="caption" color="gray" className="gap-1">
                      <RiMapPinLine className="size-3.5" aria-hidden />
                      {ap}
                    </Chip>
                  ))}
                </div>
              )}
            </DetailSection>

            <DetailSection title="Zonas de seguridad">
              {request.zones.length === 0 ? (
                <p className="text-body-regular text-text-tertiary">
                  Sin zonas seleccionadas.
                </p>
              ) : (
                <RowList>
                  {request.zones.map((z) => {
                    const meta = ZONE_COLOR_META[z.zoneColor];
                    return (
                      <ListRow
                        key={`${z.zoneColor}-${z.areaCode}`}
                        leading={
                          <span
                            aria-hidden
                            className="size-3 shrink-0 rounded-full ring-2 ring-background-primary-default"
                            style={{ backgroundColor: meta?.hex ?? "#667085" }}
                          />
                        }
                        title={
                          <>
                            Zona {meta?.label ?? z.zoneColor} — {z.areaCode}{" "}
                            <span className="text-body-regular text-text-tertiary">
                              {z.areaName}
                            </span>
                          </>
                        }
                        meta={z.justification || undefined}
                        wrapMeta
                      />
                    );
                  })}
                </RowList>
              )}
            </DetailSection>
          </div>
        </TabPanel>

        {/* Documents tab */}
        <TabPanel id="documents">
          <DetailSection title="Documentos adjuntos">
            {request.documents.length === 0 ? (
              <EmptyState icon={RiFileTextLine} title="Sin documentos" />
            ) : (
              <RowList>
                {request.documents.map((d) => (
                  <ListRow
                    key={d.id}
                    leading={<IconTile icon={RiFileTextLine} />}
                    title={d.name}
                    meta={`${d.type} · Subido el ${formatDate(d.uploadedAt)}`}
                    trailing={
                      <>
                        {d.observation && (
                          <span className="max-w-60 text-body-2-regular text-text-error-primary">
                            {d.observation}
                          </span>
                        )}
                        {d.status === "APROBADO" && (
                          <Badge tone="success">
                            <RiCheckboxCircleLine className="size-3.5" aria-hidden />
                            Aprobado
                          </Badge>
                        )}
                        {d.status === "RECHAZADO" && (
                          <Badge tone="danger">
                            <RiCloseCircleLine className="size-3.5" aria-hidden />
                            Rechazado
                          </Badge>
                        )}
                        {d.status === "PENDIENTE" && (
                          <Badge tone="warning">Pendiente</Badge>
                        )}
                      </>
                    }
                  />
                ))}
              </RowList>
            )}
          </DetailSection>
        </TabPanel>

        {/* History tab */}
        <TabPanel id="history">
          <DetailSection title="Historial de la solicitud">
            {request.history.length === 0 ? (
              <p className="text-body-regular text-text-tertiary">Sin eventos.</p>
            ) : (
              <ol className="m-0 flex list-none flex-col p-0">
                {request.history.map((ev, i) => {
                  const meta = REQUEST_STATUS_META[ev.status];
                  const last = i === request.history.length - 1;
                  return (
                    <li key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                      {!last && (
                        <span
                          aria-hidden
                          className="absolute start-3.5 top-8 bottom-0 w-px bg-separator-border"
                        />
                      )}
                      <span
                        className={cx(
                          "flex size-7 shrink-0 items-center justify-center rounded-full",
                          TONE_CLASS[meta?.tone ?? "neutral"],
                        )}
                      >
                        <RiHistoryLine className="size-4" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2 pt-1">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <p className="text-body-medium text-text-primary">
                            {ev.action}
                          </p>
                          <p className="text-body-2-regular text-text-tertiary">
                            {ev.actor} · {ROLES[ev.actorRole].label}
                          </p>
                          {ev.comment && (
                            <p className="text-body-2-regular text-text-secondary">
                              {ev.comment}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-caption-1-medium text-text-tertiary tabular-nums">
                          {formatDateTime(ev.timestamp)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </DetailSection>
        </TabPanel>

        {/* Issuance tab */}
        {showIssuance && (
          <TabPanel id="issuance">
            <DetailSection title="Información de emisión">
              <dl className="m-0 flex flex-col gap-2">
                {request.issuance?.startedAt && (
                  <InfoRow
                    icon={RiIdCardLine}
                    label="Confección iniciada"
                    value={formatDateTime(request.issuance.startedAt)}
                  />
                )}
                {request.issuance?.cardNumber && (
                  <InfoRow
                    icon={RiIdCardLine}
                    label="Número de credencial"
                    value={request.issuance.cardNumber}
                  />
                )}
                {request.issuance?.readyAt && (
                  <InfoRow
                    icon={RiInboxArchiveLine}
                    label="Lista para entrega"
                    value={formatDateTime(request.issuance.readyAt)}
                  />
                )}
                {request.issuance?.pickupScheduledAt && (
                  <InfoRow
                    icon={RiCalendarCheckLine}
                    label="Retiro asignado"
                    value={`${formatDate(request.issuance.pickupScheduledAt)} — ${request.issuance.pickupLocation ?? "Ventanilla 3"}`}
                  />
                )}
                {request.issuance?.deliveredAt && (
                  <InfoRow
                    icon={RiCheckboxCircleLine}
                    label="Entregada"
                    value={formatDateTime(request.issuance.deliveredAt)}
                  />
                )}
                {request.issuance?.receivedBy && (
                  <InfoRow
                    icon={RiUserLine}
                    label="Recibido por"
                    value={request.issuance.receivedBy}
                  />
                )}
                {request.issuance?.deliveryObservation && (
                  <InfoRow
                    icon={RiFileTextLine}
                    label="Observación"
                    value={request.issuance.deliveryObservation}
                  />
                )}
              </dl>
            </DetailSection>
          </TabPanel>
        )}
      </Tabs>

      {canViewCredential && (
        <CredentialView
          request={request}
          person={primaryPerson}
          companyName={company?.tradeName}
          open={credentialOpen}
          onOpenChange={setCredentialOpen}
        />
      )}
    </div>
  );
}

/** Label/value row (reference InfoRow recipe); long values wrap instead of truncating. */
function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: IconComponent;
  label: string;
  value: string;
}) {
  return (
    <div className="flex w-full items-start justify-between gap-4 rounded-2lg bg-background-inner-default px-3 py-2.5 shadow-card">
      <dt className="flex shrink-0 items-center gap-2 text-body-regular text-text-secondary">
        <Icon className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
        {label}
      </dt>
      <dd className="m-0 min-w-0 text-end text-body-medium break-words text-text-primary">
        {value}
      </dd>
    </div>
  );
}

function RowList({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul>;
}

/** Inner-well list row (reference ListRow recipe). */
function ListRow({
  leading,
  title,
  meta,
  trailing,
  wrapMeta,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  wrapMeta?: boolean;
}) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-3">
      {leading}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body-medium text-text-primary">{title}</span>
        {meta && (
          <span
            className={cx(
              "text-body-2-regular text-text-tertiary",
              !wrapMeta && "truncate",
            )}
          >
            {meta}
          </span>
        )}
      </div>
      {trailing && <div className="flex shrink-0 items-center gap-2">{trailing}</div>}
    </li>
  );
}

function IconTile({ icon: Icon }: { icon: IconComponent }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-primary-default text-foreground-icon-secondary shadow-xs">
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}
