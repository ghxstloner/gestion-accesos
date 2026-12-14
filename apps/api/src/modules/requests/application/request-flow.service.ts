import { Injectable, Logger } from '@nestjs/common';
import type { RequestFlowDetails } from '@prisma/client';
import type { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { PrismaService } from '../../../common/infrastructure/prisma/prisma.service';
import {
  BusinessRuleError,
  ForbiddenError,
  ValidationError,
} from '../../../common/domain/errors/domain-error';
import { NotificationService } from '../../notifications/application/notification.service';
import { AuditService } from '../../audit/application/audit.service';
import type { Request } from '../domain/entities/request.entity';
import type { RequestTransition } from '../domain/request-state.policy';
import {
  EXAM_STATUSES,
  FLOW_LABELS,
  INTAKE_CHANNELS,
  flowSteps,
  flowTransitionViolation,
  isPermanent,
  isTemporaryPerson,
  resolveFlow,
  type ExamStatus,
  type FlowCode,
  type FlowDetailsSnapshot,
  type FlowRequestSnapshot,
  type FlowStep,
  type IntakeChannel,
} from '../domain/request-flow.policy';

export interface RequestFlowView {
  requestId: string;
  flow: FlowCode;
  flowLabel: string;
  steps: FlowStep[];
  intakeChannel: IntakeChannel;
  examRequired: boolean;
  examStatus: ExamStatus | null;
  examCheckedAt: Date | null;
  examCheckedByUserId: string | null;
  examNotes: string | null;
  escortRequired: boolean;
  escortUserId: string | null;
  escortName: string | null;
  escortIdentification: string | null;
  escortPhone: string | null;
  escortNotifiedAt: Date | null;
  custodyRequired: boolean;
}

const EDITABLE_BY_APPLICANT = new Set(['DRAFT', 'RETURNED_FOR_CORRECTION']);
const EXAM_STAGES = new Set(['SUBMITTED', 'UNDER_DOCUMENT_REVIEW']);

/**
 * Flow-specific data of a request (Flujos A–D) and the business rules that
 * depend on it. The rules are enforced from {@link RequestService} on every
 * transition, so they hold whether the transition comes from the request
 * endpoint, the review queue or the workflow engine.
 */
@Injectable()
export class RequestFlowService {
  private readonly logger = new Logger(RequestFlowService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  /* ── reads ── */

  async getDetails(
    requestId: string,
  ): Promise<FlowDetailsSnapshot & Partial<RequestFlowDetails>> {
    const row = await this.prisma.requestFlowDetails.findUnique({
      where: { requestId },
    });
    return {
      ...(row ?? {}),
      intakeChannel: (row?.intakeChannel as IntakeChannel) ?? 'PORTAL',
      examStatus: (row?.examStatus as ExamStatus | null) ?? null,
      escortName: row?.escortName ?? null,
      escortIdentification: row?.escortIdentification ?? null,
    };
  }

  snapshotOf(req: Request): FlowRequestSnapshot {
    const primary =
      req.participants.find((p) => p.role === 'PRIMARY') ?? req.participants[0];
    return {
      requestTypeCode: req.requestTypeCode,
      reusesPreviousPhoto: !!primary?.usePreviousPhoto,
    };
  }

  async view(req: Request): Promise<RequestFlowView> {
    const d = await this.getDetails(req.id);
    const flow = resolveFlow(this.snapshotOf(req), d);
    return {
      requestId: req.id,
      flow,
      flowLabel: FLOW_LABELS[flow],
      steps: flowSteps(flow),
      intakeChannel: d.intakeChannel,
      examRequired: isPermanent(req.requestTypeCode),
      examStatus: d.examStatus,
      examCheckedAt: d.examCheckedAt ?? null,
      examCheckedByUserId: d.examCheckedByUserId ?? null,
      examNotes: d.examNotes ?? null,
      escortRequired: isTemporaryPerson(req.requestTypeCode),
      escortUserId: d.escortUserId ?? null,
      escortName: d.escortName,
      escortIdentification: d.escortIdentification,
      escortPhone: d.escortPhone ?? null,
      escortNotifiedAt: d.escortNotifiedAt ?? null,
      custodyRequired: isTemporaryPerson(req.requestTypeCode),
    };
  }

  /* ── rules ── */

  async assertTransitionAllowed(
    req: Request,
    transition: RequestTransition,
  ): Promise<void> {
    const details = await this.getDetails(req.id);
    const violation = flowTransitionViolation(
      transition,
      this.snapshotOf(req),
      details,
    );
    if (violation) throw new BusinessRuleError(violation);
  }

  /** Post-commit effects: notify the escort when a temporary pass is approved. */
  async afterTransition(
    req: Request,
    transition: RequestTransition,
    actor: AuthenticatedUser,
  ): Promise<void> {
    if (
      transition !== 'approve_final' ||
      !isTemporaryPerson(req.requestTypeCode)
    )
      return;
    try {
      const d = await this.getDetails(req.id);
      if (!d.escortUserId) return;
      await this.notifications.send({
        userId: d.escortUserId,
        type: 'request.escort_approved',
        title: `Permiso temporal ${req.requestNumber ?? ''} aprobado`.trim(),
        message:
          'La solicitud que usted escolta fue aprobada. Acompañe al proveedor a la Ventanilla 1 o 2 para retirar el permiso; deberá depositar su cédula o pasaporte.',
        priority: 'URGENT',
        entityType: 'Request',
        entityId: req.id,
      });
      await this.prisma.requestFlowDetails.update({
        where: { requestId: req.id },
        data: { escortNotifiedAt: new Date() },
      });
      void actor;
    } catch (err) {
      this.logger.warn(
        `Escort notification failed for request ${req.id}: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }
  }

  /* ── writes ── */

  async setIntakeChannel(
    actor: AuthenticatedUser,
    req: Request,
    channel: string,
  ): Promise<void> {
    if (!(INTAKE_CHANNELS as readonly string[]).includes(channel)) {
      throw new ValidationError('Canal de recepción inválido');
    }
    const isStaff = actor.permissions.includes('requests.review');
    if (channel === 'SERVICE_DESK' && !isStaff) {
      throw new ForbiddenError(
        'Solo el personal de recepción puede registrar solicitudes de la Mesa de Servicios',
      );
    }
    if (!isStaff && !EDITABLE_BY_APPLICANT.has(req.status)) {
      throw new BusinessRuleError(
        'El canal solo puede cambiarse mientras la solicitud está en borrador o devuelta',
      );
    }
    await this.upsert(req.id, { intakeChannel: channel });
    await this.audit.record({
      actorUserId: actor.userId,
      actorCompanyId: actor.companyId ?? null,
      action: 'request.flow.intake_channel',
      aggregateType: 'request',
      aggregateId: req.id,
      newData: { intakeChannel: channel },
    });
  }

  async setEscort(
    actor: AuthenticatedUser,
    req: Request,
    input: {
      escortUserId?: string | null;
      escortName: string;
      escortIdentification: string;
      escortPhone?: string | null;
    },
  ): Promise<void> {
    if (!isTemporaryPerson(req.requestTypeCode)) {
      throw new BusinessRuleError(
        'El escolta solo aplica a permisos temporales de persona',
      );
    }
    const isStaff = actor.permissions.includes('requests.review');
    if (!isStaff && !EDITABLE_BY_APPLICANT.has(req.status)) {
      throw new BusinessRuleError(
        'El escolta solo puede cambiarse mientras la solicitud está en borrador o devuelta',
      );
    }
    const name = input.escortName?.trim();
    const identification = input.escortIdentification?.trim();
    if (!name || !identification) {
      throw new ValidationError(
        'Nombre e identificación del escolta son obligatorios',
      );
    }
    let escortUserId: string | null = input.escortUserId ?? null;
    if (escortUserId) {
      const user = await this.prisma.user.findUnique({
        where: { id: escortUserId },
        select: { id: true, status: true },
      });
      if (!user) throw new ValidationError('El usuario escolta no existe');
      if (user.status !== 'ACTIVE') {
        throw new ValidationError('El usuario escolta no está activo');
      }
      escortUserId = user.id;
    }
    await this.upsert(req.id, {
      escortUserId,
      escortName: name,
      escortIdentification: identification,
      escortPhone: input.escortPhone?.trim() || null,
    });
    await this.audit.record({
      actorUserId: actor.userId,
      actorCompanyId: actor.companyId ?? null,
      action: 'request.flow.escort',
      aggregateType: 'request',
      aggregateId: req.id,
      newData: { escortUserId, escortName: name },
    });
  }

  async recordExam(
    actor: AuthenticatedUser,
    req: Request,
    input: { result: string; notes?: string | null },
  ): Promise<void> {
    if (!actor.permissions.includes('requests.review')) {
      throw new ForbiddenError(
        'Solo el Receptor de documentos puede registrar el resultado de los exámenes',
      );
    }
    if (!isPermanent(req.requestTypeCode)) {
      throw new BusinessRuleError(
        'La verificación de exámenes aplica a los carnés permanentes',
      );
    }
    if (!(EXAM_STATUSES as readonly string[]).includes(input.result)) {
      throw new ValidationError('Resultado de examen inválido');
    }
    if (!EXAM_STAGES.has(req.status)) {
      throw new BusinessRuleError(
        'Los exámenes se registran durante la revisión de documentos',
      );
    }
    if (input.result === 'FAILED' && !input.notes?.trim()) {
      throw new ValidationError(
        'Indique el motivo cuando el solicitante no aprueba los exámenes',
      );
    }
    await this.upsert(req.id, {
      examStatus: input.result,
      examCheckedAt: new Date(),
      examCheckedByUserId: actor.userId,
      examNotes: input.notes?.trim() || null,
    });
    await this.audit.record({
      actorUserId: actor.userId,
      actorCompanyId: actor.companyId ?? null,
      action: 'request.flow.exam',
      aggregateType: 'request',
      aggregateId: req.id,
      newData: { examStatus: input.result },
    });
  }

  private async upsert(
    requestId: string,
    data: Partial<
      Omit<RequestFlowDetails, 'requestId' | 'createdAt' | 'updatedAt'>
    >,
  ): Promise<void> {
    await this.prisma.requestFlowDetails.upsert({
      where: { requestId },
      create: { requestId, ...data },
      update: data,
    });
  }
}
