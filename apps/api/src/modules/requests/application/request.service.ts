import { Injectable, Inject, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../common/domain/errors/domain-error';
import { canReadAcrossCompanies } from '../../../common/domain/access-scope';
import { AuthenticatedUser } from '../../../common/presentation/decorators/authenticated-user';
import { AuthorizedSignerService } from '../../authorized-signers/application/authorized-signer.service';
import { CatalogService } from '../../catalogs/application/catalog.service';
import { AuditService } from '../../audit/application/audit.service';
import { UserService } from '../../identity/application/user.service';
import { NotificationService } from '../../notifications/application/notification.service';
import { Request } from '../domain/entities/request.entity';
import type {
  RequestParticipantLink,
  RequestVehicleLink,
  RequestEquipmentLink,
  RequestAccessPointLink,
  RequestAccessAreaLink,
  RequestParticipantRole,
} from '../domain/entities/request.entity';
import { RequestEvent } from '../domain/entities/request-event.entity';
import {
  PREREQUISITE_DOCUMENT_LABELS,
  missingRequiredDocuments,
  requiredDocumentCodes,
  requiresApplicantPrerequisites,
  type ApplicantCategory,
} from '../domain/access-prerequisites';
import {
  RequestStatePolicy,
  REQUEST_TRANSITIONS,
} from '../domain/request-state.policy';
import type { RequestTransition } from '../domain/request-state.policy';
import { assertTransitionAllowed } from '../domain/transition-authorization';
import { RequestFlowService } from './request-flow.service';
import {
  REQUEST_REPOSITORY,
  type RequestRepositoryPort,
  type RequestListFilters,
  type RequestTransactionClient,
} from '../domain/repositories/request.repository.port';
import {
  REQUEST_EVENT_REPOSITORY,
  type RequestEventRepositoryPort,
} from '../domain/repositories/request-event.repository.port';
import {
  REQUEST_SUBMISSION_REPOSITORY,
  type RequestSubmissionRepositoryPort,
} from '../domain/repositories/request-submission.repository.port';

export interface CreateRequestInput {
  requestTypeId: string;
  authorizedSignerId?: string | null;
  reason: string;
  serviceCompanyName?: string | null;
  validFrom?: string | null;
  validUntil?: string | null;
  scheduleFrom?: string | null;
  scheduleUntil?: string | null;
  observations?: string | null;
  applicantCategory?: ApplicantCategory | null;
  participants?: Array<{
    /** Optional User reference. Manual participants omit it. */
    participantUserId?: string | null;
    role: RequestParticipantRole;
    personalEmergency?: boolean;
    usePreviousPhoto?: boolean;
    /** Snapshot fields filled in manually OR copied from the optional User. */
    fullNameSnapshot?: string;
    identificationSnapshot?: string;
    identificationTypeCode?: string | null;
    positionSnapshot?: string;
    departmentSnapshot?: string;
    companyNameSnapshot?: string;
    /** When participantUserId is present, fill missing snapshots from User. */
    autocompleteFromUser?: boolean;
  }>;
  vehicles?: Array<{
    brand: string;
    model: string;
    plateNumber: string;
    color?: string | null;
    year?: number | null;
    description?: string | null;
  }>;
  equipment?: Array<{
    brand?: string | null;
    equipmentType: string;
    serialNumber?: string | null;
    description?: string | null;
    quantity?: number;
  }>;
  accessPoints?: Array<{ accessPointId: string }>;
  accessAreas?: Array<{ accessAreaId: string; justification?: string | null }>;
}

export type UpdateRequestInput = Partial<CreateRequestInput>;

export interface TransitionInput {
  requestId: string;
  transition: RequestTransition;
  reasonCode?: string | null;
  comment?: string | null;
}

export interface ScopedRequestList {
  companyId?: string;
  createdByUserId?: string;
  status?: string;
  requestTypeId?: string;
  search?: string;
  page: number;
  pageSize: number;
}

/**
 * Result of {@link RequestService.prepareTransition}: a pre-computed
 * transition with the mutated Request entity and the side-effect payloads
 * (event + snapshot + notification hint), WITHOUT any persistence having
 * occurred. The caller decides whether to apply it via the legacy path
 * ({@link RequestService.transition}) or atomically through
 * `RequestWorkflowOrchestrator`.
 */
export interface TransitionPlan {
  /** Mutated Request entity (status updated; requestNumber assigned if submit). */
  req: Request;
  /** Domain event to record once the transition commits. */
  event: RequestEvent;
  /** Original transition input that produced this plan. */
  input: TransitionInput;
  /** Actor performing the transition. */
  actor: AuthenticatedUser;
  /** Whether a submission snapshot should be captured on commit. */
  shouldCaptureSnapshot: boolean;
}

@Injectable()
export class RequestService {
  constructor(
    @Inject(REQUEST_REPOSITORY)
    private readonly requests: RequestRepositoryPort,
    @Inject(REQUEST_EVENT_REPOSITORY)
    private readonly events: RequestEventRepositoryPort,
    @Inject(REQUEST_SUBMISSION_REPOSITORY)
    private readonly submissions: RequestSubmissionRepositoryPort,
    private readonly catalogService: CatalogService,
    private readonly userService: UserService,
    private readonly authorizedSignerService: AuthorizedSignerService,
    private readonly notificationService: NotificationService,
    private readonly auditService: AuditService,
    @Optional() private readonly flowService?: RequestFlowService,
  ) {}

  /* ── reads ── */

  async getById(actor: AuthenticatedUser, id: string): Promise<Request> {
    const req = await this.requests.findById(id);
    if (!req) throw new NotFoundError('Request', id);
    this.assertCanRead(actor, req);
    return req;
  }

  async listEvents(actor: AuthenticatedUser, requestId: string) {
    const req = await this.getById(actor, requestId);
    return this.events.listByRequest(req.id);
  }

  async list(actor: AuthenticatedUser, query: ScopedRequestList) {
    // System admin can list everything (no implicit company scope); everyone else is scoped.
    if (!canReadAcrossCompanies(actor.roles)) {
      if (query.companyId && query.companyId !== actor.companyId) {
        throw new ForbiddenError('Cannot list requests for another company');
      }
      query.companyId = actor.companyId ?? undefined;
    }
    const filters: RequestListFilters = {
      companyId: query.companyId,
      createdByUserId: query.createdByUserId,
      status: query.status as RequestListFilters['status'],
      requestTypeId: query.requestTypeId,
      search: query.search,
    };
    return this.requests.findMany(filters, query.page, query.pageSize);
  }

  /* ── writes ── */

  async create(
    actor: AuthenticatedUser,
    input: CreateRequestInput,
  ): Promise<Request> {
    if (actor.roles.includes('SYSTEM_ADMIN')) {
      throw new ForbiddenError(
        'System admins cannot create requests on behalf of a company',
      );
    }
    if (!actor.companyId) {
      throw new ForbiddenError('User is not associated with a company');
    }

    // Validate requestType catalog item exists and is of kind REQUEST_TYPE
    const catalogItem = await this.catalogService.findById(input.requestTypeId);
    if (!catalogItem) {
      throw new ValidationError(
        `Request type ${input.requestTypeId} does not exist`,
      );
    }
    if (catalogItem.kind !== 'REQUEST_TYPE') {
      throw new ValidationError(
        `${input.requestTypeId} is not a REQUEST_TYPE catalog`,
      );
    }

    // Validate referenced participants satisfy the snapshot rule:
    //   - Each participant MUST have either a participantUserId OR a manual
    //     fullName+identification snapshot.
    //   - When participantUserId is present and autocompleteFromUser=true,
    //     the application layer later fills empty snapshots from that User.
    if (input.participants?.length) {
      for (const link of input.participants) {
        if (
          !link.participantUserId &&
          (!link.fullNameSnapshot || !link.identificationSnapshot)
        ) {
          throw new ValidationError(
            'Participant requires either participantUserId or both fullNameSnapshot and identificationSnapshot',
          );
        }
        if (link.participantUserId) {
          // Belongs-to-company check ensures cross-tenant participants are rejected.
          const user = await this.userService.findById(
            link.participantUserId,
            actor,
          );
          if (!user) throw new NotFoundError('User', link.participantUserId);
        }
      }
    }
    if (input.accessPoints?.length) {
      await this.assertCatalogItemsOfKind(
        input.accessPoints.map((p) => p.accessPointId),
        'ACCESS_POINT',
      );
    }
    if (input.accessAreas?.length) {
      await this.assertCatalogItemsOfKind(
        input.accessAreas.map((a) => a.accessAreaId),
        'ACCESS_AREA',
      );
    }
    if (input.authorizedSignerId) {
      await this.authorizedSignerService.getActiveSignerForRequest(
        input.authorizedSignerId,
        actor.companyId,
      );
    }

    const id = randomUUID();
    const req = Request.create(
      {
        companyId: actor.companyId,
        requestTypeId: input.requestTypeId,
        requestTypeCode: catalogItem.code,
        createdByUserId: actor.userId,
        createdByCompanyId: actor.companyId,
        reason: input.reason,
        serviceCompanyName: input.serviceCompanyName ?? null,
        validFrom: input.validFrom ? new Date(input.validFrom) : null,
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
        scheduleFrom: input.scheduleFrom ?? null,
        scheduleUntil: input.scheduleUntil ?? null,
        observations: input.observations ?? null,
        applicantCategory: requiresApplicantPrerequisites(catalogItem.code)
          ? (input.applicantCategory ?? null)
          : null,
      },
      id,
    );

    if (input.authorizedSignerId) {
      req.assignAuthorizedSigner(input.authorizedSignerId);
    }

    if (input.participants) {
      for (const link of input.participants) {
        const participantLink = await this.makeParticipantLink(id, link, actor);
        req.addParticipant(participantLink);
      }
    }
    if (input.vehicles) {
      for (const v of input.vehicles)
        req.addVehicle(this.makeVehicleLink(id, v));
    }
    if (input.equipment) {
      for (const e of input.equipment)
        req.addEquipment(this.makeEquipmentLink(id, e));
    }
    if (input.accessPoints) {
      for (const ap of input.accessPoints)
        req.addAccessPoint(this.makeAccessPointLink(id, ap));
    }
    if (input.accessAreas) {
      for (const aa of input.accessAreas)
        req.addAccessArea(this.makeAccessAreaLink(id, aa));
    }

    await this.requests.save(req);
    await this.recordEvent(req, 'CREATED', null, req.status, actor, null);
    await this.auditService.record({
      actorUserId: actor.userId,
      actorCompanyId: actor.companyId ?? null,
      action: 'request.created',
      aggregateType: 'request',
      aggregateId: req.id,
      newData: { status: req.status, companyId: req.companyId },
      correlationId: actor.correlationId ?? null,
    });
    return req;
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    patch: UpdateRequestInput,
  ): Promise<Request> {
    const req = await this.getById(actor, id);
    this.assertCanEdit(actor, req);
    if (!RequestStatePolicy.isEditable(req.status)) {
      throw new BusinessRuleError(
        `Request is not editable in status ${req.status}`,
      );
    }

    req.updateDetails({
      reason: patch.reason,
      serviceCompanyName: patch.serviceCompanyName,
      validFrom: patch.validFrom ? new Date(patch.validFrom) : undefined,
      validUntil: patch.validUntil ? new Date(patch.validUntil) : undefined,
      scheduleFrom: patch.scheduleFrom,
      scheduleUntil: patch.scheduleUntil,
      observations: patch.observations,
      applicantCategory: patch.applicantCategory,
    });

    if (patch.authorizedSignerId) {
      await this.authorizedSignerService.getActiveSignerForRequest(
        patch.authorizedSignerId,
        req.companyId,
      );
      req.assignAuthorizedSigner(patch.authorizedSignerId);
    }

    if (patch.participants) {
      for (const link of req.participants) req.removeParticipant(link.id);
      for (const link of patch.participants) {
        const participantLink = await this.makeParticipantLink(id, link, actor);
        req.addParticipant(participantLink);
      }
    }
    if (patch.vehicles) {
      for (const v of req.vehicles) req.removeVehicle(v.id);
      for (const v of patch.vehicles)
        req.addVehicle(this.makeVehicleLink(id, v));
    }
    if (patch.equipment) {
      for (const e of req.equipment) req.removeEquipment(e.id);
      for (const e of patch.equipment)
        req.addEquipment(this.makeEquipmentLink(id, e));
    }
    if (patch.accessPoints) {
      for (const ap of req.accessPoints) req.removeAccessPoint(ap.id);
      for (const ap of patch.accessPoints)
        req.addAccessPoint(this.makeAccessPointLink(id, ap));
    }
    if (patch.accessAreas) {
      for (const aa of req.accessAreas) req.removeAccessArea(aa.id);
      for (const aa of patch.accessAreas)
        req.addAccessArea(this.makeAccessAreaLink(id, aa));
    }

    req.markEdited();
    await this.requests.save(req);
    return req;
  }

  async delete(actor: AuthenticatedUser, id: string): Promise<void> {
    const req = await this.getById(actor, id);
    this.assertCanEdit(actor, req);
    await this.requests.delete(id);
  }

  /* ── state transitions ── */

  /**
   * Compute the side effects of a transition (mutated request, event, snapshot
   * recipe, notification recipe) WITHOUT persisting anything. The returned
   * object can be applied either as legacy (own transactions) via
   * {@link transition} or wrapped into an outer transaction by
   * {@link RequestWorkflowOrchestrator}.
   *
   * Validation still runs eagerly (state policy, business rules) so any
   * violation surfaces before any state change is observed by the caller.
   */
  async prepareTransition(
    actor: AuthenticatedUser,
    input: TransitionInput,
  ): Promise<TransitionPlan> {
    const req = await this.getById(actor, input.requestId);
    const fromStatus = req.status;
    const toStatus = RequestStatePolicy.assertTransition(
      fromStatus,
      input.transition,
    );
    this.assertCanTransition(actor, input.transition, req);
    await this.flowService?.assertTransitionAllowed(req, input.transition);

    if (input.transition === 'submit' || input.transition === 'resubmit') {
      if (req.participants.length === 0) {
        throw new BusinessRuleError(
          'Cannot submit a request with no participants',
        );
      }
      await this.assertPrerequisitesMet(req);
      if (!req.requestNumber) {
        const year = new Date().getFullYear();
        const seq =
          (await this.requests.countForNumber('SGA', year, req.companyId)) + 1;
        req.setRequestNumber(`SGA-${year}-${String(seq).padStart(6, '0')}`);
      }
    }
    if (input.transition === 'reject') {
      if (!input.reasonCode && !input.comment) {
        throw new ValidationError(
          'Either reasonCode or comment is required to reject a request',
        );
      }
    }

    req.applyTransition(toStatus);
    const eventType = REQUEST_TRANSITIONS[input.transition].eventType;
    const event = RequestEvent.create(
      {
        requestId: req.id,
        eventType,
        fromStatus,
        toStatus,
        actorUserId: actor.userId,
        actorRoleCode: actor.roles[0] ?? null,
        actorCompanyId: actor.companyId ?? null,
        reasonCode: input.reasonCode ?? null,
        comment: input.comment ?? null,
      },
      randomUUID(),
    );

    return {
      req,
      event,
      input,
      actor,
      shouldCaptureSnapshot:
        input.transition === 'submit' || input.transition === 'resubmit',
    };
  }

  async transition(
    actor: AuthenticatedUser,
    input: TransitionInput,
  ): Promise<Request> {
    const plan = await this.prepareTransition(actor, input);

    // Persist request + event + snapshot in their own transactions (legacy path).
    await this.requests.save(plan.req);
    if (plan.shouldCaptureSnapshot) {
      await this.captureSubmissionSnapshot(plan.req, actor.userId);
    }
    await this.events.create(plan.event);
    await this.auditTransition(plan);
    await this.afterTransitionNotify(plan.req, input, actor);

    return plan.req;
  }

  /**
   * Apply the post-persist side effects of a transition plan (snapshot + event
   * + notification). Used by {@link RequestWorkflowOrchestrator} once the
   * outer atomic commit (Request save + WorkflowInstance save) has succeeded.
   *
   * These writes are best-effort logs: they happen AFTER the critical atomic
   * commit so a failure here cannot roll back the workflow state. They mirror
   * exactly the legacy side effects performed by {@link transition}.
   */
  async commitTransitionSideEffects(plan: TransitionPlan): Promise<void> {
    if (plan.shouldCaptureSnapshot) {
      await this.captureSubmissionSnapshot(plan.req, plan.actor.userId);
    }
    await this.events.create(plan.event);
    await this.auditTransition(plan);
    await this.afterTransitionNotify(plan.req, plan.input, plan.actor);
    await this.flowService?.afterTransition(
      plan.req,
      plan.input.transition,
      plan.actor,
    );
  }

  /**
   * Central audit trail for every request state change (RF-033). Request
   * events keep the per-request history; the audit log makes approvals,
   * returns and rejections queryable and exportable across the system.
   */
  private async auditTransition(plan: TransitionPlan): Promise<void> {
    await this.auditService.record({
      actorUserId: plan.actor.userId,
      actorCompanyId: plan.actor.companyId ?? null,
      action: `request.${plan.input.transition}`,
      aggregateType: 'request',
      aggregateId: plan.req.id,
      previousData: { status: plan.event.fromStatus },
      newData: {
        status: plan.event.toStatus,
        requestNumber: plan.req.requestNumber,
      },
      metadata: {
        actorRoles: plan.actor.roles,
        reasonCode: plan.input.reasonCode ?? null,
        comment: plan.input.comment ?? null,
      },
      correlationId: plan.actor.correlationId ?? null,
    });
  }

  /**
   * Persist the Request aggregate (own transaction) and then apply the
   * transition side effects (snapshot + event + notification).
   *
   * Used by {@link RequestWorkflowOrchestrator} in its fallback and idempotent
   * branches where the request is mutated WITHOUT a coordinated workflow
   * commit (no published workflow, or an ACTIVE workflow already exists). This
   * mirrors exactly the legacy {@link transition} persistence behaviour.
   */
  async saveInTxWithSideEffects(plan: TransitionPlan): Promise<void> {
    await this.requests.save(plan.req);
    await this.commitTransitionSideEffects(plan);
  }

  /**
   * Persist a prepared transition's Request aggregate inside a caller-supplied
   * transaction. Used by {@link RequestWorkflowOrchestrator} to commit the
   * Request mutation together with the WorkflowInstance mutation atomically.
   *
   * The transaction client is the opaque {@link RequestTransactionClient}
   * brand; the repository layer casts it to the real Prisma tx. Side effects
   * (snapshot/event/notification) are NOT applied here — the orchestrator
   * calls {@link commitTransitionSideEffects} after the atomic commit.
   */
  async saveInTx(req: Request, tx: RequestTransactionClient): Promise<void> {
    await this.requests.saveInTx(req, tx);
  }

  private async afterTransitionNotify(
    req: Request,
    input: TransitionInput,
    actor: AuthenticatedUser,
  ): Promise<void> {
    // Notify the applicant on key transitions (best-effort).
    if (req.createdByUserId && req.createdByUserId !== actor.userId) {
      const props = req.toProps();
      const messages: Record<
        'return' | 'reject' | 'approve_final',
        { type: string; title: string; message: string }
      > = {
        return: {
          type: 'request.returned',
          title: `Solicitud ${props.requestNumber ?? req.id} devuelta`,
          message: 'Su solicitud fue devuelta para corrección.',
        },
        reject: {
          type: 'request.rejected',
          title: `Solicitud ${props.requestNumber ?? req.id} rechazada`,
          message: input.comment ?? 'Su solicitud fue rechazada.',
        },
        approve_final: {
          type: 'request.approved',
          title: `Solicitud ${props.requestNumber ?? req.id} aprobada`,
          message: 'Su solicitud fue aprobada.',
        },
      };
      const msg = messages[input.transition as keyof typeof messages];
      if (msg) {
        await this.notificationService.send({
          userId: req.createdByUserId,
          type: msg.type,
          title: msg.title,
          message: msg.message,
          entityType: 'Request',
          entityId: req.id,
        });
      }
    }
  }

  /* ── helpers ── */

  /**
   * DOCUMENT_TYPE catalog items that are mandatory for a request type and
   * applicant category. Lets the wizard flag required uploads before submit.
   */
  async listRequiredDocuments(
    requestTypeId: string,
    category: ApplicantCategory | null,
  ): Promise<{
    requiresApplicantCategory: boolean;
    documents: Array<{ documentTypeId: string; code: string; name: string }>;
  }> {
    const requestType = await this.catalogService.findById(requestTypeId);
    if (requestType.kind !== 'REQUEST_TYPE') {
      throw new ValidationError(
        `${requestTypeId} is not a REQUEST_TYPE catalog`,
      );
    }
    const codes = requiredDocumentCodes(requestType.code, category);
    const documentTypes = codes.length
      ? await this.catalogService.findByKind('DOCUMENT_TYPE', true)
      : [];
    const byCode = new Map(documentTypes.map((item) => [item.code, item]));
    return {
      requiresApplicantCategory: requiresApplicantPrerequisites(
        requestType.code,
      ),
      documents: codes.flatMap((code) => {
        const item = byCode.get(code);
        return item
          ? [{ documentTypeId: item.id, code: item.code, name: item.name }]
          : [];
      }),
    };
  }

  /**
   * Carné prerequisites: the applicant category must be chosen and the SMS /
   * AVSEC certificates (plus category-specific documents) uploaded before the
   * request can be submitted or resubmitted.
   */
  private async assertPrerequisitesMet(req: Request): Promise<void> {
    const context = await this.requests.findPrerequisiteContext(req.id);
    if (!requiresApplicantPrerequisites(context.requestTypeCode)) return;
    if (!req.applicantCategory) {
      throw new BusinessRuleError(
        'Debe indicar la categoría del solicitante (renovación, primer ingreso o proveedor)',
      );
    }
    const missing = missingRequiredDocuments(
      context.requestTypeCode,
      req.applicantCategory,
      context.uploadedDocumentCodes,
    );
    if (missing.length > 0) {
      const names = missing.map(
        (code) => PREREQUISITE_DOCUMENT_LABELS[code] ?? code,
      );
      throw new BusinessRuleError(
        `Faltan documentos obligatorios: ${names.join(', ')}`,
      );
    }
  }

  private async assertCatalogItemsOfKind(
    ids: string[],
    kind: string,
  ): Promise<void> {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const item = await this.catalogService.findById(id);
      if (!item) throw new NotFoundError('CatalogItem', id);
      if (item.kind !== kind) {
        throw new ValidationError(`Catalog item ${id} is not of kind ${kind}`);
      }
    }
  }

  /**
   * Build a {@link RequestParticipantLink} from input DTO. Performs optional
   * autocompletion of empty snapshot fields when both `participantUserId` is
   * present and `autocompleteFromUser` is true.
   *
   * Invariant enforced by callers: at least one of (`participantUserId` +
   * manual data, OR `fullNameSnapshot` + `identificationSnapshot`) must be
   * provided. The check itself lives in {@link RequestService.create}.
   */
  private async makeParticipantLink(
    requestId: string,
    input: NonNullable<CreateRequestInput['participants']>[number],
    actor: AuthenticatedUser,
  ): Promise<RequestParticipantLink> {
    let fullName = input.fullNameSnapshot?.trim() || null;
    let identification = input.identificationSnapshot?.trim() || null;
    let identificationType = input.identificationTypeCode?.trim() || null;

    if (
      input.participantUserId &&
      (input.autocompleteFromUser ?? false) &&
      (!fullName || !identification)
    ) {
      const userDto = await this.userService.findById(
        input.participantUserId,
        actor,
      );
      if (!userDto) throw new NotFoundError('User', input.participantUserId);
      if (!fullName)
        fullName = `${userDto.firstName} ${userDto.lastName}`.trim();
      if (!identification) identification = userDto.documentNumber;
      if (!identificationType) {
        identificationType = userDto.documentType;
      }
    }

    const trimmed = (input.fullNameSnapshot ?? '').trim();
    if (
      !input.participantUserId &&
      (!trimmed || !input.identificationSnapshot)
    ) {
      // Defensive: redundant with create(), but keeps the helper self-contained.
      throw new ValidationError(
        'Participant requires either participantUserId or both fullNameSnapshot and identificationSnapshot',
      );
    }

    return {
      id: randomUUID(),
      requestId,
      participantUserId: input.participantUserId ?? null,
      role: input.role,
      personalEmergency: input.personalEmergency ?? false,
      usePreviousPhoto: input.usePreviousPhoto ?? false,
      identificationTypeCode: identificationType,
      departmentSnapshot: input.departmentSnapshot ?? null,
      positionSnapshot: input.positionSnapshot ?? null,
      companyNameSnapshot: input.companyNameSnapshot ?? null,
      identificationSnapshot: identification,
      fullNameSnapshot: fullName,
      createdAt: new Date(),
    };
  }

  private makeVehicleLink(
    requestId: string,
    input: NonNullable<CreateRequestInput['vehicles']>[number],
  ): RequestVehicleLink {
    return {
      id: randomUUID(),
      requestId,
      brand: input.brand,
      model: input.model,
      plateNumber: input.plateNumber,
      color: input.color ?? null,
      year: input.year ?? null,
      description: input.description ?? null,
      createdAt: new Date(),
    };
  }

  private makeEquipmentLink(
    requestId: string,
    input: NonNullable<CreateRequestInput['equipment']>[number],
  ): RequestEquipmentLink {
    return {
      id: randomUUID(),
      requestId,
      brand: input.brand ?? null,
      equipmentType: input.equipmentType,
      serialNumber: input.serialNumber ?? null,
      description: input.description ?? null,
      quantity: input.quantity ?? 1,
      createdAt: new Date(),
    };
  }

  private makeAccessPointLink(
    requestId: string,
    input: NonNullable<CreateRequestInput['accessPoints']>[number],
  ): RequestAccessPointLink {
    return {
      id: randomUUID(),
      requestId,
      accessPointId: input.accessPointId,
      createdAt: new Date(),
    };
  }

  private makeAccessAreaLink(
    requestId: string,
    input: NonNullable<CreateRequestInput['accessAreas']>[number],
  ): RequestAccessAreaLink {
    return {
      id: randomUUID(),
      requestId,
      accessAreaId: input.accessAreaId,
      justification: input.justification ?? null,
      reviewStatus: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      createdAt: new Date(),
    };
  }

  private async recordEvent(
    req: Request,
    eventType: string,
    fromStatus: Request['status'] | null,
    toStatus: Request['status'],
    actor: AuthenticatedUser,
    extra: { reasonCode?: string | null; comment?: string | null } | null,
  ): Promise<void> {
    const event = RequestEvent.create(
      {
        requestId: req.id,
        eventType,
        fromStatus,
        toStatus,
        actorUserId: actor.userId,
        actorRoleCode: actor.roles[0] ?? null,
        actorCompanyId: actor.companyId ?? null,
        reasonCode: extra?.reasonCode ?? null,
        comment: extra?.comment ?? null,
      },
      randomUUID(),
    );
    await this.events.create(event);
  }

  private async captureSubmissionSnapshot(
    req: Request,
    actorUserId: string,
  ): Promise<void> {
    const props = req.toProps();
    const previous = await this.submissions.listByRequest(req.id);
    const last = previous[previous.length - 1] ?? null;
    const payload = {
      requestNumber: props.requestNumber,
      status: props.status,
      reason: props.reason,
      serviceCompanyName: props.serviceCompanyName,
      validFrom: props.validFrom ? props.validFrom.toISOString() : null,
      validUntil: props.validUntil ? props.validUntil.toISOString() : null,
      scheduleFrom: props.scheduleFrom,
      scheduleUntil: props.scheduleUntil,
      observations: props.observations,
      applicantCategory: props.applicantCategory ?? null,
      participants: props.participants.map((p) => ({
        participantUserId: p.participantUserId,
        role: p.role,
      })),
      vehicles: props.vehicles.map((v) => ({
        plateNumber: v.plateNumber,
        brand: v.brand,
        model: v.model,
      })),
      equipment: props.equipment.map((e) => ({
        equipmentType: e.equipmentType,
        quantity: e.quantity,
      })),
      accessPoints: props.accessPoints.map((a) => ({
        accessPointId: a.accessPointId,
      })),
      accessAreas: props.accessAreas.map((a) => ({
        accessAreaId: a.accessAreaId,
        justification: a.justification,
      })),
    };
    // Local hash function to avoid importing the persistence layer from application.
    const json = JSON.stringify(payload, Object.keys(payload).sort());
    const crypto = await import('node:crypto');
    const snapshotHash = crypto.createHash('sha256').update(json).digest('hex');
    await this.submissions.create({
      requestId: req.id,
      submittedBy: actorUserId,
      snapshotJson: payload,
      snapshotHash,
      previousSubmissionId: last ? last.id : null,
    });
  }

  /* ── authorization helpers ── */

  private assertCanRead(actor: AuthenticatedUser, req: Request): void {
    if (canReadAcrossCompanies(actor.roles)) return;
    if (req.companyId !== actor.companyId) {
      throw new ForbiddenError('Cannot access request from another company');
    }
  }

  private assertCanEdit(actor: AuthenticatedUser, req: Request): void {
    if (actor.roles.includes('SYSTEM_ADMIN')) return;
    if (req.companyId !== actor.companyId) {
      throw new ForbiddenError('Cannot modify request from another company');
    }
    const isCreator = req.createdByUserId === actor.userId;
    const isCompanyAdmin = actor.roles.includes('COMPANY_ADMIN');
    if (!isCreator && !isCompanyAdmin) {
      throw new ForbiddenError(
        'Only the creator or a company admin can modify this request',
      );
    }
  }

  private assertCanTransition(
    actor: AuthenticatedUser,
    transition: RequestTransition,
    req: Request,
  ): void {
    assertTransitionAllowed(actor, transition, {
      companyId: req.companyId,
      createdByUserId: req.createdByUserId,
    });
  }
}
