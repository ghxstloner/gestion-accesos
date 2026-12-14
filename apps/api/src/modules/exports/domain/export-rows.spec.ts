import {
  formatZones,
  fullName,
  jsonCell,
  toAlertRow,
  toAuditRow,
  toCompanyRow,
  toCredentialRow,
  toCustodyRow,
  toDocumentRow,
  toParticipantRow,
  toRequestEventRow,
  toRequestRow,
  toReviewTaskRow,
  toUserRow,
  USER_COLUMNS,
  type RequestSource,
} from './export-rows';

const d = (iso: string) => new Date(iso);

describe('export row mappers', () => {
  const baseRequest: RequestSource = {
    id: 'r1',
    requestNumber: 'SGA-2026-0001',
    status: 'UNDER_DOCUMENT_REVIEW',
    reason: 'Mantenimiento de pista',
    serviceCompanyName: 'Servicios XYZ',
    applicantCategory: 'FIRST_ENTRY',
    validFrom: d('2026-12-01T13:00:00Z'),
    validUntil: d('2026-12-31T13:00:00Z'),
    scheduleFrom: '06:00',
    scheduleUntil: '18:00',
    observations: null,
    submittedAt: d('2026-11-30T15:00:00Z'),
    cancelledAt: null,
    createdAt: d('2026-11-29T15:00:00Z'),
    updatedAt: d('2026-11-30T15:00:00Z'),
    company: {
      legalName: 'Aerolínea S.A.',
      tradeName: 'AeroPA',
      taxIdentifier: '155-1-2026',
    },
    requestType: { code: 'PERMANENT_CARD', name: 'Carné' },
    createdByUser: {
      firstName: 'Ana',
      lastName: 'Pérez',
      middleName: null,
      email: 'ana@aero.pa',
    },
    rejectionReason: null,
    currentStage: 'document_review',
    currentAssignedRole: 'DOCUMENT_RECEIVER',
    participantsCount: 2,
  };

  it('maps a request with Spanish labels and keeps dates as Date', () => {
    const row = toRequestRow(baseRequest);
    expect(row).toMatchObject({
      number: 'SGA-2026-0001',
      type: 'Carné permanente',
      status: 'En revisión documental',
      company: 'AeroPA',
      companyRuc: '155-1-2026',
      applicantCategory: 'Primer ingreso',
      schedule: '06:00 – 18:00',
      createdBy: 'Ana Pérez',
      createdByEmail: 'ana@aero.pa',
      currentStage: 'document_review',
      assignedRole: 'Receptor de documentos',
      participants: 2,
    });
    expect(row.validFrom).toBeInstanceOf(Date);
  });

  it('labels drafts without a number as "Borrador"', () => {
    expect(toRequestRow({ ...baseRequest, requestNumber: null }).number).toBe(
      'Borrador',
    );
  });

  it('prefers participant snapshots and falls back to the linked user', () => {
    const row = toParticipantRow(
      'SGA-1',
      {
        role: 'BENEFICIARY',
        usePreviousPhoto: true,
        personalEmergency: false,
        identificationTypeCode: null,
        identificationSnapshot: null,
        fullNameSnapshot: null,
        companyNameSnapshot: null,
        departmentSnapshot: null,
        positionSnapshot: 'Técnico',
        participantUser: {
          firstName: 'Luis',
          lastName: 'Gómez',
          documentType: 'PASSPORT',
          documentNumber: 'P123',
          department: 'Rampa',
          position: 'Supervisor',
        },
      },
      'AeroPA',
    );
    expect(row).toMatchObject({
      name: 'Luis Gómez',
      identificationType: 'Pasaporte',
      identification: 'P123',
      company: 'AeroPA',
      department: 'Rampa',
      position: 'Técnico',
      role: 'Beneficiario',
      usePreviousPhoto: 'Sí',
      personalEmergency: 'No',
    });
  });

  it('maps documents using the latest version', () => {
    const row = toDocumentRow('SGA-1', {
      status: 'APPROVED',
      subjectType: 'REQUEST',
      createdAt: d('2026-11-01T00:00:00Z'),
      documentType: { name: 'Certificado SMS/AVSEC' },
      latestVersion: {
        originalFilename: 'avsec.pdf',
        uploadedAt: d('2026-11-02T00:00:00Z'),
        versionNumber: 2,
      },
    });
    expect(row).toMatchObject({
      documentType: 'Certificado SMS/AVSEC',
      status: 'Aprobado',
      fileName: 'avsec.pdf',
      version: 2,
    });
  });

  it('resolves event actors and from→to statuses', () => {
    const row = toRequestEventRow(
      'SGA-1',
      {
        eventType: 'RETURNED',
        fromStatus: 'UNDER_DOCUMENT_REVIEW',
        toStatus: 'RETURNED_FOR_CORRECTION',
        actorUserId: 'u1',
        actorRoleCode: 'DOCUMENT_RECEIVER',
        reasonCode: 'MISSING_DOC',
        comment: 'Falta foto',
        occurredAt: d('2026-11-03T00:00:00Z'),
      },
      new Map([['u1', 'Revisor Uno']]),
    );
    expect(row).toMatchObject({
      eventType: 'Devuelta',
      fromStatus: 'En revisión documental',
      toStatus: 'Devuelta para corrección',
      actor: 'Revisor Uno',
      actorRole: 'Receptor de documentos',
    });
  });

  it('maps credentials incl. zones, delivery and photo source', () => {
    const row = toCredentialRow({
      credentialNumber: 'CAR-2026-0001',
      cardCode: 'ABC123',
      credentialType: 'PERMANENT_CARD',
      status: 'DELIVERED',
      holderName: null,
      authorizedZones: ['ROJA', { name: 'Azul' }],
      issuedAt: d('2026-11-01T00:00:00Z'),
      expiresAt: null,
      producedAt: null,
      readyAt: null,
      deliveredAt: d('2026-11-05T00:00:00Z'),
      pickupScheduledAt: null,
      pickupLocation: null,
      photoSource: 'CAPTURED',
      observations: null,
      createdAt: d('2026-11-01T00:00:00Z'),
      subjectUser: { firstName: 'Ana', lastName: 'Pérez' },
      request: {
        requestNumber: 'SGA-1',
        company: { legalName: 'Aerolínea S.A.', tradeName: null },
      },
      deliveryRecord: {
        receivedByName: 'Ana Pérez',
        receivedByIdentification: '8-123-456',
      },
    });
    expect(row).toMatchObject({
      type: 'Carné permanente',
      holder: 'Ana Pérez',
      company: 'Aerolínea S.A.',
      status: 'Entregada',
      zones: 'ROJA, Azul',
      receivedBy: 'Ana Pérez (8-123-456)',
      photoSource: 'Capturada',
    });
  });

  it('flags overdue custody records', () => {
    const row = toCustodyRow(
      {
        holderName: 'Ana',
        documentType: 'NATIONAL_ID',
        documentIdentifier: '8-1-1',
        temporaryPermitRef: null,
        receivedByUserId: 'u1',
        depositTime: d('2026-11-01T00:00:00Z'),
        expectedReturnAt: d('2026-11-02T00:00:00Z'),
        depositNotes: null,
        returnTime: null,
        returnedByUserId: null,
        returnReceivedBy: null,
        returnCondition: null,
        returnNotes: null,
        status: 'OVERDUE',
        credentialNumber: 'CAR-1',
        company: 'AeroPA',
      },
      new Map([['u1', 'Emisor']]),
    );
    expect(row).toMatchObject({
      status: 'Vencido',
      overdue: 'Sí',
      receivedBy: 'Emisor',
      returnedBy: '',
      documentType: 'Cédula',
    });
  });

  it('maps companies with AITSA sync fields and counts', () => {
    const row = toCompanyRow(
      {
        legalName: 'Aerolínea S.A.',
        tradeName: null,
        taxIdentifier: '155-1',
        dv: '45',
        email: null,
        phone: null,
        address: null,
        mainContactName: null,
        status: 'SUSPENDED',
        externalClientId: 'C001',
        externalSource: 'AITSA',
        externalSyncedAt: d('2026-10-01T00:00:00Z'),
        createdAt: d('2026-01-01T00:00:00Z'),
        updatedAt: d('2026-01-01T00:00:00Z'),
      },
      { users: 3, requests: 7 },
    );
    expect(row).toMatchObject({
      ruc: '155-1',
      dv: '45',
      status: 'Suspendida',
      externalClientId: 'C001',
      externalSource: 'AITSA',
      usersCount: 3,
      requestsCount: 7,
    });
  });

  it('never exposes secrets in user rows', () => {
    const source = {
      firstName: 'Ana',
      lastName: 'Pérez',
      documentType: 'NATIONAL_ID',
      documentNumber: '8-1-1',
      email: 'ana@aero.pa',
      phone: null,
      mobile: null,
      department: null,
      position: null,
      employeeNumber: null,
      status: 'ACTIVE',
      createdAt: d('2026-01-01T00:00:00Z'),
      updatedAt: d('2026-01-01T00:00:00Z'),
      company: { legalName: 'Aerolínea S.A.', tradeName: 'AeroPA' },
      roles: ['COMPANY_ADMIN', 'APPLICANT'],
      lastLoginAt: d('2026-12-01T00:00:00Z'),
      mustChangePassword: false,
      // Extra fields that must not leak into the row.
      passwordHash: 'argon2-hash',
      refreshToken: 'tok',
    };
    const row = toUserRow(source);
    expect(row.roles).toBe(
      'Administrador de empresa, Solicitante / Colaborador',
    );
    expect(row.status).toBe('Activo');
    expect(row.documentType).toBe('Cédula');
    expect(Object.keys(row)).not.toContain('passwordHash');
    expect(JSON.stringify(row)).not.toContain('argon2-hash');
    expect(USER_COLUMNS.map((c) => c.key)).not.toContain('passwordHash');
  });

  it('maps audit rows with "Sistema" for actor-less events', () => {
    const row = toAuditRow(
      {
        actorUserId: null,
        actorCompanyId: 'c1',
        action: 'request.submit',
        aggregateType: 'request',
        aggregateId: 'r1',
        previousData: null,
        newData: { status: 'SUBMITTED' },
        metadata: null,
        ipAddress: null,
        userAgent: null,
        correlationId: null,
        occurredAt: d('2026-11-01T00:00:00Z'),
      },
      new Map(),
      new Map([['c1', 'AeroPA']]),
    );
    expect(row.actor).toBe('Sistema');
    expect(row.actorCompany).toBe('AeroPA');
    expect(row.newData).toBe('{"status":"SUBMITTED"}');
  });

  it('marks global alerts and labels severity/status', () => {
    const row = toAlertRow({
      ruleCode: 'CUSTODY_OVERDUE',
      severity: 'CRITICAL',
      entityType: 'custody',
      entityId: 'x',
      title: 'Documento vencido',
      message: 'msg',
      status: 'OPEN',
      observedAt: d('2026-11-01T00:00:00Z'),
      acknowledgedAt: null,
      resolvedAt: null,
      createdAt: d('2026-11-01T00:00:00Z'),
      rule: { name: 'Custodia vencida', scope: 'CUSTODY' },
      company: null,
    });
    expect(row).toMatchObject({
      severity: 'Crítica',
      status: 'Abierta',
      scope: 'Custodia',
      rule: 'Custodia vencida',
      company: 'Global',
    });
  });

  it('computes overdue review tasks only while open', () => {
    const now = d('2026-12-10T00:00:00Z');
    const task = {
      taskType: 'DOCUMENT_REVIEW',
      status: 'PENDING',
      assignedToUserId: 'u1',
      assignedRoleCode: 'DOCUMENT_RECEIVER',
      createdAt: d('2026-12-01T00:00:00Z'),
      assignedAt: null,
      completedAt: null,
      dueAt: d('2026-12-05T00:00:00Z'),
      request: {
        requestNumber: 'SGA-1',
        status: 'UNDER_DOCUMENT_REVIEW',
        company: { legalName: 'Aerolínea S.A.' },
        requestType: { code: 'TEMPORARY_VEHICLE', name: 'Vehículo' },
      },
    };
    const users = new Map([['u1', 'Revisor']]);
    expect(toReviewTaskRow(task, users, now)).toMatchObject({
      overdue: 'Sí',
      taskType: 'Revisión documental',
      taskStatus: 'Pendiente',
      assignedTo: 'Revisor',
      requestType: 'Permiso temporal para vehículo',
    });
    expect(
      toReviewTaskRow({ ...task, status: 'COMPLETED' }, users, now).overdue,
    ).toBe('No');
  });

  it('helpers: fullName, formatZones, jsonCell', () => {
    expect(
      fullName({
        firstName: 'Ana',
        middleName: 'María',
        lastName: 'Pérez',
        secondLastName: ' ',
      }),
    ).toBe('Ana María Pérez');
    expect(formatZones(null)).toBe('');
    expect(formatZones(['A', 'B'])).toBe('A, B');
    expect(jsonCell('x'.repeat(40_000)).length).toBeLessThan(32_767);
  });
});
