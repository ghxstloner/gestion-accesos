/**
 * Flujos de carnés y permisos (Especificación Técnica SGA v3.1, sección 7,
 * y diagramas docs/references/carnet1-4).
 *
 *  A — Carné permanente con captura de foto (solicitud desde el portal).
 *  B — Carné permanente sin nueva captura de foto (reutiliza la foto vigente).
 *  C — Carné permanente recibido por la Mesa de Servicios, con examen.
 *  D — Permiso temporal con escolta interno y custodia del documento.
 *
 * Reglas comunes a A/B/C: el Receptor revisa documentos Y exámenes; sin
 * examen aprobado la solicitud no puede pasar al Jefe de Documentos.
 * Regla de D: el escolta interno es obligatorio antes de enviar y, en la
 * entrega, el proveedor deposita su cédula o pasaporte (custodia).
 */
import type { RequestTypeCode } from './entities/request.entity';
import type { RequestTransition } from './request-state.policy';

export const INTAKE_CHANNELS = ['PORTAL', 'SERVICE_DESK'] as const;
export type IntakeChannel = (typeof INTAKE_CHANNELS)[number];

export const EXAM_STATUSES = ['PENDING', 'PASSED', 'FAILED'] as const;
export type ExamStatus = (typeof EXAM_STATUSES)[number];

export type FlowCode = 'A' | 'B' | 'C' | 'D';

export interface FlowDetailsSnapshot {
  intakeChannel: IntakeChannel;
  examStatus: ExamStatus | null;
  escortName: string | null;
  escortIdentification: string | null;
}

export interface FlowRequestSnapshot {
  requestTypeCode: RequestTypeCode | null;
  /** true when the primary participant asked to reuse the previous photo */
  reusesPreviousPhoto: boolean;
}

export const FLOW_LABELS: Record<FlowCode, string> = {
  A: 'Flujo A · Carné permanente con captura de foto',
  B: 'Flujo B · Carné permanente sin nueva captura de foto',
  C: 'Flujo C · Carné permanente vía Mesa de Servicios',
  D: 'Flujo D · Permiso temporal con escolta y custodia',
};

export function isPermanent(type: RequestTypeCode | null): boolean {
  return type === 'PERMANENT_CARD';
}

export function isTemporaryPerson(type: RequestTypeCode | null): boolean {
  return type === 'TEMPORARY_PERSON';
}

export function resolveFlow(
  req: FlowRequestSnapshot,
  details: Pick<FlowDetailsSnapshot, 'intakeChannel'>,
): FlowCode {
  if (!isPermanent(req.requestTypeCode)) return 'D';
  if (req.reusesPreviousPhoto) return 'B';
  if (details.intakeChannel === 'SERVICE_DESK') return 'C';
  return 'A';
}

export interface FlowStep {
  key: string;
  label: string;
  role: string;
}

/** Ordered stages of each flow, as drawn in the reference diagrams. */
export function flowSteps(flow: FlowCode): FlowStep[] {
  const intake: FlowStep =
    flow === 'C'
      ? {
          key: 'INTAKE',
          label: 'Mesa de Servicios recibe y registra la documentación',
          role: 'DOCUMENT_RECEIVER',
        }
      : flow === 'D'
        ? {
            key: 'INTAKE',
            label: 'El escolta interno completa la solicitud del proveedor',
            role: 'APPLICANT',
          }
        : {
            key: 'INTAKE',
            label: 'El solicitante completa los formularios en el SGA',
            role: 'APPLICANT',
          };
  const steps: FlowStep[] = [intake];
  steps.push(
    flow === 'D'
      ? {
          key: 'DOCUMENT_REVIEW',
          label: 'Receptor revisa la documentación',
          role: 'DOCUMENT_RECEIVER',
        }
      : {
          key: 'DOCUMENT_REVIEW',
          label: 'Receptor revisa documentos y exámenes',
          role: 'DOCUMENT_RECEIVER',
        },
  );
  steps.push({
    key: 'FINAL_APPROVAL',
    label: 'Jefe de Documentos de Acceso aprueba o rechaza',
    role: 'ACCESS_DOCUMENTS_MANAGER',
  });
  if (flow === 'D') {
    steps.push(
      {
        key: 'ESCORT_NOTICE',
        label: 'Se notifica la aprobación al escolta',
        role: 'SYSTEM',
      },
      {
        key: 'CUSTODY',
        label: 'Ventanilla 1 o 2: el proveedor deposita cédula o pasaporte',
        role: 'CARD_ISSUER',
      },
      {
        key: 'DELIVERY',
        label: 'Entrega del permiso y acompañamiento del escolta',
        role: 'CARD_ISSUER',
      },
      {
        key: 'RETURN',
        label: 'Devolución del permiso y del documento en ventanilla',
        role: 'CARD_ISSUER',
      },
    );
  } else {
    steps.push(
      {
        key: 'PHOTO',
        label:
          flow === 'B'
            ? 'Emisor reutiliza la foto vigente (sin nueva captura)'
            : 'Emisor captura la foto',
        role: 'CARD_ISSUER',
      },
      {
        key: 'PRODUCTION',
        label: 'Confección del carné',
        role: 'CARD_ISSUER',
      },
      {
        key: 'DELIVERY',
        label: 'Entrega del carné',
        role: 'CARD_ISSUER',
      },
    );
  }
  return steps;
}

/**
 * Business rule violations for a request transition, given its flow data.
 * Returns a Spanish message, or null when the transition is allowed.
 */
export function flowTransitionViolation(
  transition: RequestTransition,
  req: FlowRequestSnapshot,
  details: FlowDetailsSnapshot,
): string | null {
  if (
    (transition === 'submit' || transition === 'resubmit') &&
    isTemporaryPerson(req.requestTypeCode)
  ) {
    if (!details.escortName?.trim() || !details.escortIdentification?.trim()) {
      return 'Los permisos temporales de persona requieren un escolta interno (nombre e identificación) antes de enviarse.';
    }
  }
  // The Receptor's decision is the gate: requests already past document
  // review when this rule was introduced are not blocked at final approval.
  if (
    transition === 'approve_documents' &&
    isPermanent(req.requestTypeCode) &&
    details.examStatus !== 'PASSED'
  ) {
    return details.examStatus === 'FAILED'
      ? 'El solicitante no aprobó los exámenes: la solicitud debe devolverse o rechazarse.'
      : 'Registre el resultado de los exámenes antes de aprobar los documentos.';
  }
  return null;
}
