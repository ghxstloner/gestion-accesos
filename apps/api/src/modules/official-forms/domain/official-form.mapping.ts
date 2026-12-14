/**
 * Pure mapping from an SGA access request to the AcroForm fields of the
 * official Tocumen form "Autorización de Solicitud Único de Carnés Permanentes
 * y Permisos Temporales" (template: assets/pdf-templates/tocumen-solicitud-unica.pdf).
 *
 * Template layout (0-based page indexes):
 *   0  main form (10 person rows, zones, access points)
 *   1  annex "Detalles del personal" — persons 1-4 (+ ID copy boxes)
 *   2  annex "Detalles del personal" — persons 5-8
 *   3  annex "Detalles del personal" — persons 9-10
 *   4  annex "Detalles de vehículos" — 10 rows
 *   5  annex "Detalles de herramientas y equipos" — 10 rows
 *
 * Person fields are shared between page 0 and pages 1-3 (same AcroForm field
 * with two widgets), so one template "instance" holds up to 10 persons,
 * 10 vehicles and 10 equipment rows. Longer lists are rendered with extra
 * template instances whose annex pages are appended to the output.
 */

export interface OfficialFormImage {
  bytes: Uint8Array;
  format: 'png' | 'jpg';
}

export interface OfficialFormParticipant {
  fullName: string;
  identification: string | null;
  position: string | null;
  /** Copy of the identity document (JPG/PNG only). */
  idCopy?: OfficialFormImage | null;
}

export interface OfficialFormVehicle {
  brand: string;
  model: string;
  plateNumber: string;
}

export interface OfficialFormEquipment {
  brand: string | null;
  equipmentType: string;
  serialNumber: string | null;
  quantity: number;
}

export interface OfficialFormAccessArea {
  /** ACCESS_AREA catalog code, e.g. `ROJA-A`, `BLANCA-T1`. */
  code: string;
  justification: string | null;
}

export interface OfficialFormData {
  requestNumber: string | null;
  /** REQUEST_TYPE catalog code (PERMANENT_CARD, TEMPORARY_PERSON, ...). */
  requestTypeCode: string | null;
  /** Date printed at the top right ("Panamá, Fecha"). */
  issueDate: Date;
  /** "Nombre del Titular" — Gerente de Protección y Seguridad Aeroportuaria. */
  securityManagerName: string;
  companyName: string;
  authorizedSignerName: string | null;
  reason: string;
  serviceCompanyName: string | null;
  validFrom: Date | null;
  validUntil: Date | null;
  scheduleFrom: string | null;
  scheduleUntil: string | null;
  /** ACCESS_POINT catalog codes. */
  accessPointCodes: string[];
  accessAreas: OfficialFormAccessArea[];
  participants: OfficialFormParticipant[];
  vehicles: OfficialFormVehicle[];
  equipment: OfficialFormEquipment[];
  companyLogo?: OfficialFormImage | null;
}

export interface OfficialFormInstance {
  /** Text field name → value. */
  text: Record<string, string>;
  /** Check box field names to tick. */
  checks: string[];
  /** Push-button (image box) field name → image to draw inside its widgets. */
  images: Record<string, OfficialFormImage>;
}

export interface OfficialFormPagePick {
  instance: number;
  /** 0-based page index in the template. */
  page: number;
}

export interface OfficialFormPlan {
  instances: OfficialFormInstance[];
  /** Output pages, in order. */
  pages: OfficialFormPagePick[];
}

export const TEMPLATE_PAGE = {
  MAIN: 0,
  PERSONS: [1, 2, 3] as const,
  VEHICLES: 4,
  EQUIPMENT: 5,
} as const;

export const ROWS_PER_INSTANCE = 10;
/** Persons per annex page (pages 1, 2 hold 4; page 3 holds 2). */
const PERSONS_PER_ANNEX_PAGE = [4, 4, 2] as const;

export const FIELD = {
  securityManager: 'Gerente de Protección y Seguridad Aeroportuaria',
  issueDate: 'Fecha1',
  company: 'Nombre del Organismo o Empresa Solicitante',
  authorizedSignature: 'Firma Autorizada del Organismo o Empresa',
  reason: 'Motivo de Visita o Actividad',
  serviceCompany: 'Nombre de la Empresa de Asistencia o Servicios Varios',
  validFrom: 'Fecha2',
  validUntil: 'Fecha3',
  scheduleAm: 'A.M',
  schedulePm: 'P.M',
  personPermanent: 'Per Perm',
  personTemporary: 'Per Tem',
  vehiclePermanent: 'Veh Perm',
  vehicleTemporary: 'Veh Tem',
  equipmentPermanent: 'Herr Perm',
  equipmentTemporary: 'Herr Tem',
  annexPersons: 'Anexo de la(s) Persona(s)',
  annexVehicles: 'Detalle de Vehículo(s)',
  annexEquipment: 'Equipo(s) o Herramienta(s)',
  logo: 'LOGO',
} as const;

/** ACCESS_POINT code → check box on the form (several gates share one box). */
export const ACCESS_POINT_FIELDS: Record<string, string> = {
  EMP_T1T2: 'Puerta de Empleado T1-T2',
  FOOD_COURT: 'Food Court',
  PORTON_1: 'Portón No. 1-3',
  PORTON_2: 'Portón No. 1-3',
  PORTON_3: 'Portón No. 1-3',
  PORTON_8: 'Portón No. 8-15',
  PORTON_9: 'Portón No. 8-15',
  PORTON_10: 'Portón No. 8-15',
  PORTON_11: 'Portón No. 8-15',
  PORTON_12: 'Portón No. 8-15',
  PORTON_13: 'Portón No. 8-15',
  PORTON_14: 'Portón No. 8-15',
  PORTON_15: 'Portón No. 8-15',
  EDIF_CARGA: 'Edificio de Carga',
};

/** ACCESS_AREA code → justification text field. */
export const ACCESS_AREA_TEXT_FIELDS: Record<string, string> = {
  'ROJA-A': 'A- Plataforma',
  'ROJA-B': 'B- Calle de Rodaje',
  'ROJA-C': 'C- Pista',
  'NARANJA-A': 'A- Puente de Abordaje',
  'NARANJA-B': 'B- SATE – Hipódromo',
  'AZUL-A': 'A- Aduana',
  'AZUL-B': 'B- Migración',
  'AMARILLA-A': 'A- Zona Internacional',
  'AMARILLA-B': 'B- Salas de Pre-embarques',
  'VERDE-A': 'A- Plataforma1',
  'VERDE-B': 'B- Calle de Rodaje1',
  'VERDE-C': 'C- Pista1',
  'BLANCA-APC': 'Área Pública Controlada',
  'CELESTE-ADM': 'Administrativo',
};

/** ACCESS_AREA code → check box (white zone terminals have no text box). */
export const ACCESS_AREA_CHECK_FIELDS: Record<string, string> = {
  'BLANCA-T1': 'Terminal 1',
  'BLANCA-T2': 'Terminal 2',
  'BLANCA-TC': 'Terminal de Carga',
};

const ANNEX_MARK = 'X';

export function personNameField(row: number): string {
  return `Nombre del Solicitante${row}`;
}

/** Person ID field names for row 1..10 (page 0 uses "…Row9/10" for 9-10). */
export function personIdFields(row: number): string[] {
  const annex = `No de ID Personal${row}`;
  return row >= 9 ? [annex, `No de ID PersonalRow${row}`] : [annex];
}

export function personIdCopyField(row: number): string {
  return `COPIA DE CÉDULA${row}`;
}

/** Vehicle "MARCA" fields on the vehicle annex are numbered 11..20. */
export function vehicleFields(row: number) {
  return {
    brand: `MARCA${row + 10}`,
    model: `MODELO${row}`,
    plate: `MATRÍCULA${row}`,
  };
}

export function equipmentFields(row: number) {
  return { brand: `MARCA${row}`, type: `TIPO${row}`, serial: `SERIE${row}` };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Calendar date (validity) → DD-MM-AAAA. Validity dates are stored as
 * date-only values (UTC midnight), so the UTC components are the real date.
 */
export function formatDateOnly(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getUTCDate())}-${pad2(date.getUTCMonth() + 1)}-${date.getUTCFullYear()}`;
}

/** Timestamp → DD-MM-AAAA in Panamá local time (UTC-5, no DST). */
export function formatPanamaDate(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return formatDateOnly(new Date(date.getTime() - 5 * 60 * 60 * 1000));
}

/**
 * Formats a schedule time ("HH:mm", 24 h) for the A.M. / P.M. boxes as a
 * 12-hour clock. When the time does not belong to the box's period the
 * period suffix is appended so the value is never ambiguous.
 */
export function formatScheduleTime(
  value: string | null,
  box: 'am' | 'pm',
): string {
  if (!value) return '';
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return value.trim();
  const hours = Number(match[1]);
  const minutes = match[2];
  if (hours > 23) return value.trim();
  const isPm = hours >= 12;
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const text = `${h12}:${minutes}`;
  if (box === 'am' && isPm) return `${text} pm`;
  if (box === 'pm' && !isPm) return `${text} am`;
  return text;
}

function clean(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/** Number of person annex pages (1..3) needed to show `count` persons. */
function personAnnexPages(count: number): number[] {
  const pages: number[] = [];
  let shown = 0;
  for (let i = 0; i < PERSONS_PER_ANNEX_PAGE.length && shown < count; i++) {
    pages.push(TEMPLATE_PAGE.PERSONS[i]);
    shown += PERSONS_PER_ANNEX_PAGE[i];
  }
  return pages;
}

function emptyInstance(): OfficialFormInstance {
  return { text: {}, checks: [], images: {} };
}

function fillPersons(
  instance: OfficialFormInstance,
  persons: readonly OfficialFormParticipant[],
): void {
  persons.forEach((person, idx) => {
    const row = idx + 1;
    instance.text[personNameField(row)] = clean(person.fullName);
    for (const field of personIdFields(row)) {
      instance.text[field] = clean(person.identification);
    }
    if (person.idCopy) instance.images[personIdCopyField(row)] = person.idCopy;
  });
}

function fillVehicles(
  instance: OfficialFormInstance,
  vehicles: readonly OfficialFormVehicle[],
): void {
  vehicles.forEach((vehicle, idx) => {
    const f = vehicleFields(idx + 1);
    instance.text[f.brand] = clean(vehicle.brand);
    instance.text[f.model] = clean(vehicle.model);
    instance.text[f.plate] = clean(vehicle.plateNumber);
  });
}

function fillEquipment(
  instance: OfficialFormInstance,
  equipment: readonly OfficialFormEquipment[],
): void {
  equipment.forEach((item, idx) => {
    const f = equipmentFields(idx + 1);
    const qty = item.quantity > 1 ? ` (x${item.quantity})` : '';
    instance.text[f.brand] = clean(item.brand);
    instance.text[f.type] = `${clean(item.equipmentType)}${qty}`;
    instance.text[f.serial] = clean(item.serialNumber);
  });
}

/**
 * Builds the fill plan: which template instances to fill with which values,
 * and which of their pages make up the output document.
 */
export function buildOfficialFormPlan(
  data: OfficialFormData,
): OfficialFormPlan {
  const type = data.requestTypeCode ?? '';
  const isPermanent = type === 'PERMANENT_CARD';

  const personChunks = chunk(data.participants, ROWS_PER_INSTANCE);
  const vehicleChunks = chunk(data.vehicles, ROWS_PER_INSTANCE);
  const equipmentChunks = chunk(data.equipment, ROWS_PER_INSTANCE);

  // The person annex ("Trámite de solicitud de permisos temporales") is
  // attached to temporary permits; a permanent-card request only needs it
  // when the main page cannot list every person.
  const includePersonAnnex =
    data.participants.length > 0 &&
    (!isPermanent || data.participants.length > ROWS_PER_INSTANCE);
  const includeVehicleAnnex = data.vehicles.length > 0;
  const includeEquipmentAnnex = data.equipment.length > 0;

  const instanceCount = Math.max(
    1,
    personChunks.length,
    vehicleChunks.length,
    equipmentChunks.length,
  );
  const instances = Array.from({ length: instanceCount }, emptyInstance);

  for (const instance of instances) {
    if (data.companyLogo) instance.images[FIELD.logo] = data.companyLogo;
    if (includePersonAnnex) instance.text[FIELD.annexPersons] = ANNEX_MARK;
    if (includeVehicleAnnex) instance.text[FIELD.annexVehicles] = ANNEX_MARK;
    if (includeEquipmentAnnex) instance.text[FIELD.annexEquipment] = ANNEX_MARK;
  }

  // ── Main page (instance 0) ──
  const main = instances[0];
  const t = main.text;
  t[FIELD.securityManager] = clean(data.securityManagerName);
  t[FIELD.issueDate] = formatPanamaDate(data.issueDate);
  t[FIELD.company] = clean(data.companyName);
  t[FIELD.authorizedSignature] = clean(data.authorizedSignerName);
  t[FIELD.reason] = clean(data.reason);
  t[FIELD.serviceCompany] = clean(data.serviceCompanyName);
  t[FIELD.validFrom] = formatDateOnly(data.validFrom);
  t[FIELD.validUntil] = formatDateOnly(data.validUntil);
  t[FIELD.scheduleAm] = formatScheduleTime(data.scheduleFrom, 'am');
  t[FIELD.schedulePm] = formatScheduleTime(data.scheduleUntil, 'pm');

  const checks = new Set<string>();
  if (type === 'PERMANENT_CARD') checks.add(FIELD.personPermanent);
  if (type === 'TEMPORARY_PERSON') checks.add(FIELD.personTemporary);
  if (type === 'TEMPORARY_VEHICLE' || data.vehicles.length > 0) {
    checks.add(isPermanent ? FIELD.vehiclePermanent : FIELD.vehicleTemporary);
  }
  if (type === 'TEMPORARY_EQUIPMENT' || data.equipment.length > 0) {
    checks.add(
      isPermanent ? FIELD.equipmentPermanent : FIELD.equipmentTemporary,
    );
  }
  for (const code of data.accessPointCodes) {
    const field = ACCESS_POINT_FIELDS[code];
    if (field) checks.add(field);
  }

  // Zone justification: what the request stored for the area; otherwise the
  // primary participant's position (as on the paper form); otherwise the
  // request reason.
  const fallbackJustification =
    clean(data.participants[0]?.position) || clean(data.reason);
  for (const area of data.accessAreas) {
    const textField = ACCESS_AREA_TEXT_FIELDS[area.code];
    if (textField) {
      t[textField] = clean(area.justification) || fallbackJustification;
    }
    const checkField = ACCESS_AREA_CHECK_FIELDS[area.code];
    if (checkField) checks.add(checkField);
  }
  main.checks = [...checks];

  // ── Lists (instance k holds rows k*10 .. k*10+9) ──
  personChunks.forEach((persons, k) => fillPersons(instances[k], persons));
  vehicleChunks.forEach((rows, k) => fillVehicles(instances[k], rows));
  equipmentChunks.forEach((rows, k) => fillEquipment(instances[k], rows));

  // ── Output page order: main, persons, vehicles, equipment ──
  const pages: OfficialFormPagePick[] = [
    { instance: 0, page: TEMPLATE_PAGE.MAIN },
  ];
  if (includePersonAnnex) {
    personChunks.forEach((persons, k) => {
      for (const page of personAnnexPages(persons.length)) {
        pages.push({ instance: k, page });
      }
    });
  }
  if (includeVehicleAnnex) {
    vehicleChunks.forEach((_, k) =>
      pages.push({ instance: k, page: TEMPLATE_PAGE.VEHICLES }),
    );
  }
  if (includeEquipmentAnnex) {
    equipmentChunks.forEach((_, k) =>
      pages.push({ instance: k, page: TEMPLATE_PAGE.EQUIPMENT }),
    );
  }

  return { instances, pages };
}
