import {
  buildOfficialFormPlan,
  formatDateOnly,
  formatPanamaDate,
  formatScheduleTime,
  type OfficialFormData,
  type OfficialFormParticipant,
} from './official-form.mapping';

const png = { bytes: new Uint8Array([1, 2, 3]), format: 'png' as const };

function person(i: number, extra: Partial<OfficialFormParticipant> = {}) {
  return {
    fullName: `Persona ${i}`,
    identification: `8-000-${i}`,
    position: 'Técnico',
    ...extra,
  };
}

function baseData(overrides: Partial<OfficialFormData> = {}): OfficialFormData {
  return {
    requestNumber: 'SGA-2026-000001',
    requestTypeCode: 'TEMPORARY_PERSON',
    issueDate: new Date('2026-12-14T03:00:00Z'), // 13-12-2026 22:00 in Panamá
    securityManagerName: 'Ing. Titular Ejemplo',
    companyName: 'Empresa Demo, S.A.',
    authorizedSignerName: 'Firmante Demo',
    reason: 'Mantenimiento   de\nrelojes',
    serviceCompanyName: 'Servicios Demo',
    validFrom: new Date('2026-12-20T00:00:00Z'),
    validUntil: new Date('2026-12-23T00:00:00Z'),
    scheduleFrom: '08:00',
    scheduleUntil: '17:30',
    accessPointCodes: ['EMP_T1T2', 'PORTON_2', 'PORTON_9', 'EDIF_CARGA'],
    accessAreas: [
      { code: 'ROJA-A', justification: 'Trabajo en plataforma' },
      { code: 'NARANJA-B', justification: null },
      { code: 'VERDE-C', justification: '  ' },
      { code: 'BLANCA-T2', justification: null },
      { code: 'CELESTE-ADM', justification: 'Reuniones' },
      { code: 'UNKNOWN', justification: 'x' },
    ],
    participants: [person(1, { idCopy: png }), person(2)],
    vehicles: [],
    equipment: [],
    ...overrides,
  };
}

describe('official form mapping', () => {
  describe('formatters', () => {
    it('formats validity dates as DD-MM-AAAA using the calendar (UTC) date', () => {
      expect(formatDateOnly(new Date('2026-01-05T00:00:00Z'))).toBe(
        '05-01-2026',
      );
      expect(formatDateOnly(null)).toBe('');
    });

    it('formats timestamps in Panamá time (UTC-5)', () => {
      expect(formatPanamaDate(new Date('2026-12-14T03:00:00Z'))).toBe(
        '13-12-2026',
      );
      expect(formatPanamaDate(new Date('2026-12-14T05:00:00Z'))).toBe(
        '14-12-2026',
      );
    });

    it('formats schedule times for the A.M. / P.M. boxes', () => {
      expect(formatScheduleTime('08:00', 'am')).toBe('8:00');
      expect(formatScheduleTime('17:30', 'pm')).toBe('5:30');
      expect(formatScheduleTime('12:00', 'pm')).toBe('12:00');
      expect(formatScheduleTime('00:15', 'am')).toBe('12:15');
      expect(formatScheduleTime('22:00', 'am')).toBe('10:00 pm');
      expect(formatScheduleTime('06:00', 'pm')).toBe('6:00 am');
      expect(formatScheduleTime(null, 'am')).toBe('');
    });
  });

  it('maps the main page fields', () => {
    const plan = buildOfficialFormPlan(baseData());
    expect(plan.instances).toHaveLength(1);
    const { text, checks, images } = plan.instances[0];

    expect(text).toMatchObject({
      'Gerente de Protección y Seguridad Aeroportuaria': 'Ing. Titular Ejemplo',
      Fecha1: '13-12-2026',
      'Nombre del Organismo o Empresa Solicitante': 'Empresa Demo, S.A.',
      'Firma Autorizada del Organismo o Empresa': 'Firmante Demo',
      'Motivo de Visita o Actividad': 'Mantenimiento de relojes',
      'Nombre de la Empresa de Asistencia o Servicios Varios': 'Servicios Demo',
      Fecha2: '20-12-2026',
      Fecha3: '23-12-2026',
      'A.M': '8:00',
      'P.M': '5:30',
      'Nombre del Solicitante1': 'Persona 1',
      'No de ID Personal1': '8-000-1',
      'Nombre del Solicitante2': 'Persona 2',
      'Anexo de la(s) Persona(s)': 'X',
    });
    expect(images['COPIA DE CÉDULA1']).toBe(png);
    expect(images['COPIA DE CÉDULA2']).toBeUndefined();

    expect(checks).toEqual(
      expect.arrayContaining([
        'Per Tem',
        'Puerta de Empleado T1-T2',
        'Portón No. 1-3',
        'Portón No. 8-15',
        'Edificio de Carga',
        'Terminal 2',
      ]),
    );
    expect(checks).not.toContain('Per Perm');
    expect(checks).not.toContain('Veh Tem');
    expect(checks).not.toContain('Food Court');
    // No vehicle / equipment annex markers.
    expect(text['Detalle de Vehículo(s)']).toBeUndefined();
    expect(text['Equipo(s) o Herramienta(s)']).toBeUndefined();
  });

  it('fills zone justifications with stored text or the primary position', () => {
    const { text } = buildOfficialFormPlan(baseData()).instances[0];
    expect(text['A- Plataforma']).toBe('Trabajo en plataforma');
    expect(text['B- SATE – Hipódromo']).toBe('Técnico');
    expect(text['C- Pista1']).toBe('Técnico');
    expect(text['Administrativo']).toBe('Reuniones');
    expect(text['A- Aduana']).toBeUndefined();
  });

  it('falls back to the request reason when no participant position exists', () => {
    const plan = buildOfficialFormPlan(
      baseData({ participants: [person(1, { position: null })] }),
    );
    expect(plan.instances[0].text['B- SATE – Hipódromo']).toBe(
      'Mantenimiento de relojes',
    );
  });

  it('uses the "Row9/10" ID fields on the main page for persons 9-10', () => {
    const participants = Array.from({ length: 10 }, (_, i) => person(i + 1));
    const { text } = buildOfficialFormPlan(baseData({ participants }))
      .instances[0];
    expect(text['No de ID Personal9']).toBe('8-000-9');
    expect(text['No de ID PersonalRow9']).toBe('8-000-9');
    expect(text['No de ID PersonalRow10']).toBe('8-000-10');
  });

  it('selects pages: main + person annex pages for a temporary permit', () => {
    expect(buildOfficialFormPlan(baseData()).pages).toEqual([
      { instance: 0, page: 0 },
      { instance: 0, page: 1 },
    ]);
    const five = Array.from({ length: 5 }, (_, i) => person(i + 1));
    expect(
      buildOfficialFormPlan(baseData({ participants: five })).pages,
    ).toEqual([
      { instance: 0, page: 0 },
      { instance: 0, page: 1 },
      { instance: 0, page: 2 },
    ]);
  });

  it('keeps a permanent card request to the main page only', () => {
    const plan = buildOfficialFormPlan(
      baseData({ requestTypeCode: 'PERMANENT_CARD' }),
    );
    expect(plan.pages).toEqual([{ instance: 0, page: 0 }]);
    expect(plan.instances[0].checks).toContain('Per Perm');
    expect(plan.instances[0].checks).not.toContain('Per Tem');
    expect(plan.instances[0].text['Anexo de la(s) Persona(s)']).toBeUndefined();
  });

  it('maps vehicles and equipment to their annexes', () => {
    const plan = buildOfficialFormPlan(
      baseData({
        requestTypeCode: 'TEMPORARY_VEHICLE',
        vehicles: [{ brand: 'Toyota', model: 'Hilux', plateNumber: 'AB1234' }],
        equipment: [
          {
            brand: null,
            equipmentType: 'Taladro',
            serialNumber: 'S-1',
            quantity: 3,
          },
        ],
      }),
    );
    const { text, checks } = plan.instances[0];
    expect(checks).toEqual(expect.arrayContaining(['Veh Tem', 'Herr Tem']));
    expect(checks).not.toContain('Per Tem');
    expect(text).toMatchObject({
      MARCA11: 'Toyota',
      MODELO1: 'Hilux',
      MATRÍCULA1: 'AB1234',
      MARCA1: '',
      TIPO1: 'Taladro (x3)',
      SERIE1: 'S-1',
      'Detalle de Vehículo(s)': 'X',
      'Equipo(s) o Herramienta(s)': 'X',
    });
    expect(plan.pages).toEqual([
      { instance: 0, page: 0 },
      { instance: 0, page: 1 },
      { instance: 0, page: 4 },
      { instance: 0, page: 5 },
    ]);
  });

  it('spreads more than 10 rows over extra template instances', () => {
    const participants = Array.from({ length: 13 }, (_, i) => person(i + 1));
    const vehicles = Array.from({ length: 11 }, (_, i) => ({
      brand: 'Marca',
      model: 'Modelo',
      plateNumber: `P-${i + 1}`,
    }));
    const plan = buildOfficialFormPlan(baseData({ participants, vehicles }));

    expect(plan.instances).toHaveLength(2);
    expect(plan.instances[1].text['Nombre del Solicitante1']).toBe(
      'Persona 11',
    );
    expect(plan.instances[1].text['Nombre del Solicitante3']).toBe(
      'Persona 13',
    );
    expect(plan.instances[1].text['MATRÍCULA1']).toBe('P-11');
    // Main-page values only live in instance 0.
    expect(plan.instances[1].text['Fecha1']).toBeUndefined();
    expect(plan.pages).toEqual([
      { instance: 0, page: 0 },
      { instance: 0, page: 1 },
      { instance: 0, page: 2 },
      { instance: 0, page: 3 },
      { instance: 1, page: 1 },
      { instance: 0, page: 4 },
      { instance: 1, page: 4 },
    ]);
  });

  it('puts the company logo in every instance', () => {
    const participants = Array.from({ length: 11 }, (_, i) => person(i + 1));
    const plan = buildOfficialFormPlan(
      baseData({ participants, companyLogo: png }),
    );
    expect(plan.instances.every((i) => i.images.LOGO === png)).toBe(true);
  });
});
