import { ForbiddenError } from '../../../common/domain/errors/domain-error';
import {
  APPLICANT_TRANSITIONS,
  TRANSITION_PERMISSION,
  type RequestTransition,
} from './request-state.policy';

export interface TransitionActor {
  userId: string;
  companyId: string | null;
  roles: string[];
  permissions: string[];
}

export interface TransitionTarget {
  companyId: string;
  createdByUserId: string;
}

/**
 * Authorize a request state transition (segregation of duties).
 *
 * - SYSTEM_ADMIN may apply any transition.
 * - Every transition requires its own permission (TRANSITION_PERMISSION).
 * - Applicant transitions (submit / resubmit / cancel) are company-scoped and
 *   reserved to the creator or a COMPANY_ADMIN of the same company.
 * - Review, approval and issuance transitions are institutional acts by
 *   airport staff over requests of ANY company; they also require the
 *   cross-company `requests.read.all` scope, which company-scoped roles never
 *   hold — so a company can never review or approve its own requests.
 */
export function assertTransitionAllowed(
  actor: TransitionActor,
  transition: RequestTransition,
  req: TransitionTarget,
): void {
  if (actor.roles.includes('SYSTEM_ADMIN')) return;

  const required = TRANSITION_PERMISSION[transition];
  if (!actor.permissions.includes(required)) {
    throw new ForbiddenError(
      `Your role cannot perform the ${transition} transition`,
    );
  }

  if (APPLICANT_TRANSITIONS.includes(transition)) {
    if (req.companyId !== actor.companyId) {
      throw new ForbiddenError(
        'Cannot transition request from another company',
      );
    }
    if (
      !actor.roles.includes('COMPANY_ADMIN') &&
      req.createdByUserId !== actor.userId
    ) {
      throw new ForbiddenError(
        `Only the creator can ${transition} this request`,
      );
    }
    return;
  }

  if (!actor.permissions.includes('requests.read.all')) {
    throw new ForbiddenError(
      `The ${transition} transition is reserved to airport review staff`,
    );
  }
}
