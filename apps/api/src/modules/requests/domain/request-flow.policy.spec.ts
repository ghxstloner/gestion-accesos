import {
  flowSteps,
  flowTransitionViolation,
  resolveFlow,
  type FlowDetailsSnapshot,
} from './request-flow.policy';

const details = (
  over: Partial<FlowDetailsSnapshot> = {},
): FlowDetailsSnapshot => ({
  intakeChannel: 'PORTAL',
  examStatus: null,
  escortName: null,
  escortIdentification: null,
  ...over,
});

describe('request-flow.policy', () => {
  describe('resolveFlow', () => {
    it('A: permanent card from the portal with photo capture', () => {
      expect(
        resolveFlow(
          { requestTypeCode: 'PERMANENT_CARD', reusesPreviousPhoto: false },
          details(),
        ),
      ).toBe('A');
    });
    it('B: permanent card reusing the previous photo', () => {
      expect(
        resolveFlow(
          { requestTypeCode: 'PERMANENT_CARD', reusesPreviousPhoto: true },
          details({ intakeChannel: 'SERVICE_DESK' }),
        ),
      ).toBe('B');
    });
    it('C: permanent card received by the Mesa de Servicios', () => {
      expect(
        resolveFlow(
          { requestTypeCode: 'PERMANENT_CARD', reusesPreviousPhoto: false },
          details({ intakeChannel: 'SERVICE_DESK' }),
        ),
      ).toBe('C');
    });
    it.each(['TEMPORARY_PERSON', 'TEMPORARY_VEHICLE', 'TEMPORARY_EQUIPMENT'])(
      'D: %s',
      (type) => {
        expect(
          resolveFlow(
            { requestTypeCode: type, reusesPreviousPhoto: false },
            details(),
          ),
        ).toBe('D');
      },
    );
  });

  describe('flowSteps', () => {
    it('B says the photo is reused, A says it is captured', () => {
      expect(flowSteps('B').some((s) => /reutiliza/.test(s.label))).toBe(true);
      expect(flowSteps('A').some((s) => /captura la foto/.test(s.label))).toBe(
        true,
      );
    });
    it('D includes custody and return at the window', () => {
      const keys = flowSteps('D').map((s) => s.key);
      expect(keys).toEqual(
        expect.arrayContaining(['ESCORT_NOTICE', 'CUSTODY', 'RETURN']),
      );
    });
  });

  describe('flowTransitionViolation', () => {
    const permanent = {
      requestTypeCode: 'PERMANENT_CARD',
      reusesPreviousPhoto: false,
    };
    const temporary = {
      requestTypeCode: 'TEMPORARY_PERSON',
      reusesPreviousPhoto: false,
    };

    it('blocks document approval of a permanent card without exam', () => {
      expect(
        flowTransitionViolation('approve_documents', permanent, details()),
      ).toMatch(/exámenes/);
    });
    it('blocks approval when the exam failed', () => {
      expect(
        flowTransitionViolation(
          'approve_documents',
          permanent,
          details({ examStatus: 'FAILED' }),
        ),
      ).toMatch(/no aprobó/);
    });
    it('does not block final approval of requests reviewed before the rule', () => {
      expect(
        flowTransitionViolation('approve_final', permanent, details()),
      ).toBeNull();
    });
    it('allows approval once the exam passed', () => {
      expect(
        flowTransitionViolation(
          'approve_documents',
          permanent,
          details({ examStatus: 'PASSED' }),
        ),
      ).toBeNull();
    });
    it('still allows returning or rejecting without exam', () => {
      expect(
        flowTransitionViolation('return', permanent, details()),
      ).toBeNull();
      expect(
        flowTransitionViolation('reject', permanent, details()),
      ).toBeNull();
    });
    it('requires an escort to submit a temporary person pass', () => {
      expect(flowTransitionViolation('submit', temporary, details())).toMatch(
        /escolta/,
      );
      expect(
        flowTransitionViolation(
          'resubmit',
          temporary,
          details({ escortName: 'Ana', escortIdentification: '8-1-1' }),
        ),
      ).toBeNull();
    });
    it('temporary passes need no exam', () => {
      expect(
        flowTransitionViolation('approve_documents', temporary, details()),
      ).toBeNull();
    });
  });
});
