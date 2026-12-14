import type { RequestType } from '@prisma/client';
import {
  WORKFLOW_SCHEMA_VERSION,
  type WorkflowGraphDefinition,
} from './workflow-definition.types';

/**
 * Workflow graphs that implement the approval part of Flujos A–D
 * (Especificación Técnica v3.1 §7, docs/references/carnet1-4).
 *
 * The approval chain is the same in all four flows (Receptor → Jefe de
 * Documentos de Acceso); what changes is what each stage checks and where
 * the approved request goes next. Those checks are enforced by
 * RequestFlowService (exams, escort) and CredentialService (photo, custody).
 */
export interface StandardFlowDefinition {
  key: string;
  requestType: RequestType;
  name: string;
  description: string;
  graph: WorkflowGraphDefinition;
}

function approvalGraph(opts: {
  intakeName: string;
  intakeDescription: string;
  approvedName: string;
  approvedDescription: string;
}): WorkflowGraphDefinition {
  const decide = {
    outcomes: ['APPROVE', 'RETURN_FOR_CORRECTION', 'REJECT'],
  } as const;
  return {
    schemaVersion: WORKFLOW_SCHEMA_VERSION,
    nodes: [
      { key: 'START', type: 'START', name: 'Inicio' },
      {
        key: 'SUBMIT_REQUEST',
        type: 'SYSTEM',
        name: 'Registrar solicitud',
        description: 'La solicitud queda enviada y numerada',
        config: {
          systemAction: 'UPDATE_REQUEST_STATUS',
          targetRequestStatus: 'SUBMITTED',
        },
      },
      {
        key: 'INTAKE_DOCS',
        type: 'HUMAN_TASK',
        name: opts.intakeName,
        description: opts.intakeDescription,
        assignment: {
          type: 'ROLE',
          roleCode: 'DOCUMENT_RECEIVER',
          companyScoped: false,
        },
        config: { outcomes: [...decide.outcomes] },
      },
      {
        key: 'MANAGER_REVIEW',
        type: 'HUMAN_TASK',
        name: 'Jefe de Documentos de Acceso',
        description:
          'Verifica que todo esté correcto y aprueba, devuelve o rechaza',
        assignment: {
          type: 'ROLE',
          roleCode: 'ACCESS_DOCUMENTS_MANAGER',
          companyScoped: false,
        },
        config: { outcomes: [...decide.outcomes] },
      },
      {
        key: 'FINALIZE_APPROVED',
        type: 'SYSTEM',
        name: opts.approvedName,
        description: opts.approvedDescription,
        config: {
          systemAction: 'UPDATE_REQUEST_STATUS',
          targetRequestStatus: 'APPROVED',
        },
      },
      {
        key: 'FINALIZE_REJECTED',
        type: 'SYSTEM',
        name: 'Rechazar',
        description: 'Se notifica el rechazo al solicitante',
        config: {
          systemAction: 'UPDATE_REQUEST_STATUS',
          targetRequestStatus: 'REJECTED',
        },
      },
      {
        key: 'FINALIZE_RETURNED',
        type: 'SYSTEM',
        name: 'Devolver para corrección',
        description: 'Se devuelve al solicitante para completar o corregir',
        config: {
          systemAction: 'UPDATE_REQUEST_STATUS',
          targetRequestStatus: 'RETURNED_FOR_CORRECTION',
        },
      },
      { key: 'END', type: 'END', name: 'Fin' },
    ],
    edges: [
      { from: 'START', to: 'SUBMIT_REQUEST', action: 'BEGIN' },
      { from: 'SUBMIT_REQUEST', to: 'INTAKE_DOCS', action: 'COMPLETE' },
      { from: 'INTAKE_DOCS', to: 'MANAGER_REVIEW', action: 'APPROVE' },
      {
        from: 'INTAKE_DOCS',
        to: 'FINALIZE_RETURNED',
        action: 'RETURN_FOR_CORRECTION',
      },
      { from: 'INTAKE_DOCS', to: 'FINALIZE_REJECTED', action: 'REJECT' },
      { from: 'MANAGER_REVIEW', to: 'FINALIZE_APPROVED', action: 'APPROVE' },
      { from: 'MANAGER_REVIEW', to: 'FINALIZE_REJECTED', action: 'REJECT' },
      {
        from: 'MANAGER_REVIEW',
        to: 'FINALIZE_RETURNED',
        action: 'RETURN_FOR_CORRECTION',
      },
      { from: 'FINALIZE_APPROVED', to: 'END', action: 'COMPLETE' },
      { from: 'FINALIZE_REJECTED', to: 'END', action: 'COMPLETE' },
      { from: 'FINALIZE_RETURNED', to: 'END', action: 'COMPLETE' },
    ],
  };
}

const temporaryGraph = approvalGraph({
  intakeName: 'Receptor de documentos',
  intakeDescription:
    'Revisa la información enviada por el escolta interno; si está incompleta la devuelve al escolta',
  approvedName: 'Aprobada: aviso al escolta y Ventanillas 1 y 2',
  approvedDescription:
    'Se notifica al escolta; en ventanilla el proveedor deposita su documento y retira el permiso',
});

export const STANDARD_FLOWS: StandardFlowDefinition[] = [
  {
    key: 'flujo_carne_permanente',
    requestType: 'PERMANENT_CARD',
    name: 'Carné permanente (Flujos A, B y C)',
    description:
      'A: con captura de foto · B: reutiliza la foto vigente · C: recibido por la Mesa de Servicios. El Receptor revisa documentos y exámenes; sin examen aprobado no pasa al Jefe.',
    graph: approvalGraph({
      intakeName: 'Receptor: documentos y exámenes',
      intakeDescription:
        'Revisa que la documentación esté completa y registra el resultado de los exámenes',
      approvedName: 'Aprobada: pasa a Ventanilla 4 (emisión)',
      approvedDescription:
        'El Emisor captura o reutiliza la foto, confecciona y entrega el carné',
    }),
  },
  {
    key: 'flujo_temporal_persona',
    requestType: 'TEMPORARY_PERSON',
    name: 'Permiso temporal de persona (Flujo D)',
    description:
      'Proveedor con escolta interno. Custodia de cédula o pasaporte en Ventanillas 1 y 2 y alerta si el permiso no se devuelve.',
    graph: temporaryGraph,
  },
  {
    key: 'flujo_temporal_vehiculo',
    requestType: 'TEMPORARY_VEHICLE',
    name: 'Permiso temporal de vehículo (Flujo D)',
    description: 'Vehículos de proveedores escoltados.',
    graph: temporaryGraph,
  },
  {
    key: 'flujo_temporal_equipo',
    requestType: 'TEMPORARY_EQUIPMENT',
    name: 'Permiso temporal de herramientas y equipos (Flujo D)',
    description: 'Herramientas y equipos de proveedores escoltados.',
    graph: temporaryGraph,
  },
];
