"use client";

import { useState } from "react";
import {
  RiCheckboxCircleFill,
  RiCloseCircleFill,
  RiCustomerService2Line,
  RiGlobalLine,
  RiRouteLine,
  RiShieldUserLine,
  RiTestTubeLine,
  RiTimeLine,
} from "@remixicon/react";
import { DetailSection } from "@/components/shared/PageHeader";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useCurrentUser } from "@/lib/store";
import { cx } from "@/utils/cx";
import {
  useRecordExam,
  useRequestFlow,
  useSetEscort,
  useSetIntakeChannel,
  type ExamStatus,
  type IntakeChannel,
  type RequestFlowView,
} from "@/hooks/flow-hooks";

const EDITABLE = new Set(["DRAFT", "RETURNED_FOR_CORRECTION"]);
const EXAM_STAGES = new Set(["SUBMITTED", "UNDER_DOCUMENT_REVIEW"]);

const STATUS_STEP: Record<string, number> = {
  DRAFT: 0,
  RETURNED_FOR_CORRECTION: 0,
  SUBMITTED: 1,
  UNDER_DOCUMENT_REVIEW: 1,
  DOCUMENTS_APPROVED: 2,
  PENDING_FINAL_APPROVAL: 2,
  APPROVED: 3,
  IN_PRODUCTION: 4,
  READY_FOR_DELIVERY: 5,
  DELIVERED: 99,
};

const ROLE_LABEL: Record<string, string> = {
  APPLICANT: "Solicitante",
  DOCUMENT_RECEIVER: "Receptor",
  ACCESS_DOCUMENTS_MANAGER: "Jefe de Documentos",
  CARD_ISSUER: "Emisor / Ventanilla",
  SYSTEM: "Sistema",
};

const EXAM_LABEL: Record<ExamStatus, string> = {
  PENDING: "Pendiente",
  PASSED: "Aprobado",
  FAILED: "No aprobado",
};

function errorText(e: unknown) {
  return e instanceof Error ? e.message.replace(/^API \d+: /, "") : undefined;
}

/**
 * Flujos A–D de la Especificación Técnica v3.1: muestra qué flujo sigue la
 * solicitud, sus etapas, y permite registrar los datos propios del flujo
 * (canal de recepción, exámenes y escolta interno).
 */
export function RequestFlowPanel({
  requestId,
  status,
}: {
  requestId: string;
  status: string;
}) {
  const { data: flow } = useRequestFlow(requestId);
  if (!flow) return null;
  // Remount the body when the saved flow data changes, so the local form
  // state starts from the latest server values.
  const version = [flow.escortName, flow.escortIdentification, flow.escortPhone, flow.examNotes, flow.examStatus].join('|');
  return <FlowPanelBody key={version} flow={flow} requestId={requestId} status={status} />;
}

function FlowPanelBody({
  flow,
  requestId,
  status,
}: {
  flow: RequestFlowView;
  requestId: string;
  status: string;
}) {
  const currentUser = useCurrentUser();
  const permissions = currentUser?.profile?.permissions ?? [];
  const isStaff = permissions.includes("requests.review");

  const setChannel = useSetIntakeChannel(requestId);
  const setEscort = useSetEscort(requestId);
  const recordExam = useRecordExam(requestId);

  const [escort, setEscortForm] = useState({
    escortName: flow.escortName ?? "",
    escortIdentification: flow.escortIdentification ?? "",
    escortPhone: flow.escortPhone ?? "",
  });
  const [examNotes, setExamNotes] = useState(flow.examNotes ?? "");

  const reached = STATUS_STEP[status] ?? 0;
  const canEditApplicantData = EDITABLE.has(status) || isStaff;
  const canRecordExam = isStaff && flow.examRequired && EXAM_STAGES.has(status);

  const onError = (e: unknown) =>
    toast({
      title: "No se pudo guardar",
      description: errorText(e),
      variant: "destructive",
    });

  const changeChannel = (channel: IntakeChannel) =>
    setChannel.mutate(
      { intakeChannel: channel },
      {
        onSuccess: () => toast({ title: "Canal de recepción actualizado" }),
        onError,
      },
    );

  const saveEscort = () =>
    setEscort.mutate(
      {
        escortName: escort.escortName,
        escortIdentification: escort.escortIdentification,
        escortPhone: escort.escortPhone || null,
      },
      { onSuccess: () => toast({ title: "Escolta guardado" }), onError },
    );

  const saveExam = (result: ExamStatus) =>
    recordExam.mutate(
      { result, notes: examNotes || null },
      {
        onSuccess: () =>
          toast({ title: `Exámenes: ${EXAM_LABEL[result].toLowerCase()}` }),
        onError,
      },
    );

  return (
    <DetailSection
      title="Flujo de la solicitud"
      className="lg:col-span-2"
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-3 py-1 text-caption-1-semibold text-accent-700 dark:bg-accent-950 dark:text-accent-300">
          <RiRouteLine className="size-4" aria-hidden />
          Flujo {flow.flow}
        </span>
      }
    >
      <p className="m-0 mb-4 text-body-regular text-text-secondary">
        {flow.flowLabel}
      </p>

      <ol className="m-0 mb-5 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {flow.steps.map((step, index) => {
          const done = status === "DELIVERED" || index < reached;
          const current = !done && index === reached;
          return (
            <li
              key={step.key}
              className={cx(
                "flex items-start gap-3 rounded-2xl border px-3 py-2.5 transition-colors",
                done &&
                  "border-transparent bg-status-lime-background/60 text-text-primary",
                current &&
                  "border-accent-300 bg-accent-50 text-text-primary dark:border-accent-700 dark:bg-accent-950",
                !done && !current && "border-border-button-default text-text-secondary",
              )}
            >
              <span
                className={cx(
                  "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-caption-1-semibold",
                  done && "bg-status-lime-text text-white",
                  current && "bg-accent-600 text-white",
                  !done && !current && "bg-background-secondary-default text-text-secondary",
                )}
              >
                {index + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-body-medium">{step.label}</span>
                <span className="text-caption-1-regular text-text-placeholder">
                  {ROLE_LABEL[step.role] ?? step.role}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Canal de recepción */}
        {flow.examRequired && (
          <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-4">
            <span className="text-body-semibold text-text-primary">
              Canal de recepción
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["PORTAL", "Portal SGA", RiGlobalLine],
                  ["SERVICE_DESK", "Mesa de Servicios", RiCustomerService2Line],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  disabled={
                    setChannel.isPending ||
                    (!isStaff && (value === "SERVICE_DESK" || !EDITABLE.has(status)))
                  }
                  onClick={() => changeChannel(value)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-caption-1-semibold transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50",
                    flow.intakeChannel === value
                      ? "border-accent-500 bg-accent-600 text-white"
                      : "border-border-button-default bg-background-primary-default text-text-secondary hover:border-accent-300",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Exámenes */}
        {flow.examRequired && (
          <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-4">
            <span className="flex items-center gap-2 text-body-semibold text-text-primary">
              <RiTestTubeLine className="size-4 text-accent-600" aria-hidden />
              Exámenes
              <span
                className={cx(
                  "ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption-1-semibold",
                  flow.examStatus === "PASSED" &&
                    "bg-status-lime-background text-status-lime-text",
                  flow.examStatus === "FAILED" &&
                    "bg-status-rose-background text-status-rose-text",
                  (!flow.examStatus || flow.examStatus === "PENDING") &&
                    "bg-status-yellow-background text-status-yellow-text",
                )}
              >
                {flow.examStatus === "PASSED" ? (
                  <RiCheckboxCircleFill className="size-3.5" aria-hidden />
                ) : flow.examStatus === "FAILED" ? (
                  <RiCloseCircleFill className="size-3.5" aria-hidden />
                ) : (
                  <RiTimeLine className="size-3.5" aria-hidden />
                )}
                {EXAM_LABEL[flow.examStatus ?? "PENDING"]}
              </span>
            </span>
            {flow.examNotes && !canRecordExam && (
              <p className="m-0 text-caption-1-regular text-text-secondary">
                {flow.examNotes}
              </p>
            )}
            {canRecordExam ? (
              <>
                <Input
                  value={examNotes}
                  onChange={(e) => setExamNotes(e.target.value)}
                  placeholder="Observaciones (obligatorias si no aprueba)"
                  aria-label="Observaciones de los exámenes"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="small"
                    leadingIcon={RiCheckboxCircleFill}
                    disabled={recordExam.isPending}
                    onClick={() => saveExam("PASSED")}
                  >
                    Aprobó los exámenes
                  </Button>
                  <Button
                    size="small"
                    variant="danger"
                    leadingIcon={RiCloseCircleFill}
                    disabled={recordExam.isPending}
                    onClick={() => saveExam("FAILED")}
                  >
                    No aprobó
                  </Button>
                </div>
              </>
            ) : (
              !flow.examStatus && (
                <p className="m-0 text-caption-1-regular text-text-placeholder">
                  El Receptor registra el resultado durante la revisión documental.
                </p>
              )
            )}
          </div>
        )}

        {/* Escolta interno (Flujo D) */}
        {flow.escortRequired && (
          <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-4 md:col-span-2">
            <span className="flex items-center gap-2 text-body-semibold text-text-primary">
              <RiShieldUserLine className="size-4 text-accent-600" aria-hidden />
              Escolta interno
              {!flow.escortName && (
                <span className="rounded-full bg-status-yellow-background px-2 py-0.5 text-caption-1-semibold text-status-yellow-text">
                  Obligatorio para enviar
                </span>
              )}
              {flow.escortNotifiedAt && (
                <span className="ml-auto text-caption-1-regular text-text-placeholder">
                  Notificado de la aprobación
                </span>
              )}
            </span>
            {canEditApplicantData ? (
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  value={escort.escortName}
                  onChange={(e) =>
                    setEscortForm({ ...escort, escortName: e.target.value })
                  }
                  placeholder="Nombre completo"
                  aria-label="Nombre del escolta"
                />
                <Input
                  value={escort.escortIdentification}
                  onChange={(e) =>
                    setEscortForm({
                      ...escort,
                      escortIdentification: e.target.value,
                    })
                  }
                  placeholder="Cédula o identificación"
                  aria-label="Identificación del escolta"
                />
                <Input
                  value={escort.escortPhone}
                  onChange={(e) =>
                    setEscortForm({ ...escort, escortPhone: e.target.value })
                  }
                  placeholder="Teléfono (opcional)"
                  aria-label="Teléfono del escolta"
                />
                <div className="sm:col-span-3">
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={
                      setEscort.isPending ||
                      !escort.escortName.trim() ||
                      !escort.escortIdentification.trim()
                    }
                    onClick={saveEscort}
                  >
                    Guardar escolta
                  </Button>
                </div>
              </div>
            ) : (
              <p className="m-0 text-body-regular text-text-secondary">
                {flow.escortName
                  ? `${flow.escortName} · ${flow.escortIdentification}${flow.escortPhone ? ` · ${flow.escortPhone}` : ""}`
                  : "Sin escolta registrado"}
              </p>
            )}
            <p className="m-0 text-caption-1-regular text-text-placeholder">
              En la entrega, el proveedor deposita su cédula o pasaporte en la
              Ventanilla 1 o 2; se devuelve al regresar el permiso.
            </p>
          </div>
        )}
      </div>
    </DetailSection>
  );
}
