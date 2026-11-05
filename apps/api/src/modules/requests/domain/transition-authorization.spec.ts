import { ROLE_PERMISSIONS } from '../../identity/domain/permissions';
import { assertTransitionAllowed } from './transition-authorization';
import type { RequestTransition } from './request-state.policy';

const DELTA = 'company-delta';
const AITSA = 'company-aitsa';

const actor = (role: string, companyId: string, userId = `${role}-user`) => ({
  userId,
  companyId,
  roles: [role],
  permissions: [...ROLE_PERMISSIONS[role]],
});

const req = { companyId: DELTA, createdByUserId: 'APPLICANT-user' };

const allowed = (a: ReturnType<typeof actor>, t: RequestTransition) =>
  expect(() => assertTransitionAllowed(a, t, req)).not.toThrow();
const denied = (a: ReturnType<typeof actor>, t: RequestTransition) =>
  expect(() => assertTransitionAllowed(a, t, req)).toThrow();

describe('assertTransitionAllowed (segregation of duties)', () => {
  it('lets the creator submit, resubmit and cancel', () => {
    const applicant = actor('APPLICANT', DELTA);
    allowed(applicant, 'submit');
    allowed(applicant, 'resubmit');
    allowed(applicant, 'cancel');
  });

  it('blocks a non-creator applicant of the same company', () => {
    denied(actor('APPLICANT', DELTA, 'someone-else'), 'submit');
  });

  it('lets the company admin submit on behalf of its company only', () => {
    allowed(actor('COMPANY_ADMIN', DELTA), 'submit');
    denied(actor('COMPANY_ADMIN', 'company-other'), 'submit');
  });

  it('never lets a company admin review or approve its own requests', () => {
    const admin = actor('COMPANY_ADMIN', DELTA);
    denied(admin, 'advance_to_document_review');
    denied(admin, 'approve_documents');
    denied(admin, 'return');
    denied(admin, 'advance_to_final');
    denied(admin, 'approve_final');
    denied(admin, 'reject');
  });

  it('lets airport document receivers review requests of any company', () => {
    const receiver = actor('DOCUMENT_RECEIVER', AITSA);
    allowed(receiver, 'advance_to_document_review');
    allowed(receiver, 'approve_documents');
    allowed(receiver, 'return');
    denied(receiver, 'approve_final');
    denied(receiver, 'reject');
    denied(receiver, 'submit');
  });

  it('lets the access documents manager approve, return and reject', () => {
    const manager = actor('ACCESS_DOCUMENTS_MANAGER', AITSA);
    allowed(manager, 'advance_to_final');
    allowed(manager, 'approve_final');
    allowed(manager, 'return');
    allowed(manager, 'reject');
  });

  it('keeps card issuers out of review decisions', () => {
    const issuer = actor('CARD_ISSUER', AITSA);
    denied(issuer, 'approve_documents');
    denied(issuer, 'approve_final');
  });

  it('lets the system admin apply any transition', () => {
    allowed(actor('SYSTEM_ADMIN', AITSA), 'approve_final');
  });
});
