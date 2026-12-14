import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  PDFCheckBox,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFTextField,
  StandardFonts,
  decodePDFRawStream,
} from 'pdf-lib';
import {
  buildOfficialFormPlan,
  type OfficialFormData,
} from '../domain/official-form.mapping';
import {
  fillOfficialFormInstance,
  renderOfficialFormPdf,
  toFontSafeText,
} from './official-form-pdf.renderer';

const TEMPLATE = readFileSync(
  resolve(
    __dirname,
    '../../../../assets/pdf-templates/tocumen-solicitud-unica.pdf',
  ),
);

// 1×1 PNG.
const PNG = {
  bytes: new Uint8Array(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
      'base64',
    ),
  ),
  format: 'png' as const,
};

function sampleData(
  overrides: Partial<OfficialFormData> = {},
): OfficialFormData {
  return {
    requestNumber: 'SGA-2026-000123',
    requestTypeCode: 'TEMPORARY_PERSON',
    issueDate: new Date('2026-12-14T15:00:00Z'),
    securityManagerName: 'Ing. Titular Ejemplo',
    companyName: 'Compañía Aérea Demo, S.A.',
    authorizedSignerName: 'Roberto Díaz',
    reason: 'Instalación de relojes biométricos',
    serviceCompanyName: 'Tecnología Demo',
    validFrom: new Date('2026-12-20T00:00:00Z'),
    validUntil: new Date('2026-12-23T00:00:00Z'),
    scheduleFrom: '08:00',
    scheduleUntil: '17:00',
    accessPointCodes: ['EMP_T1T2', 'FOOD_COURT'],
    accessAreas: [
      { code: 'ROJA-A', justification: 'Instalación en plataforma' },
      { code: 'BLANCA-T1', justification: null },
    ],
    participants: [
      {
        fullName: 'Ana Lucía Pérez Ñúñez',
        identification: '8-123-4567',
        position: 'Técnica',
        idCopy: PNG,
      },
    ],
    vehicles: [{ brand: 'Toyota', model: 'Hilux', plateNumber: 'AB1234' }],
    equipment: [],
    companyLogo: PNG,
    ...overrides,
  };
}

/** Decoded content of every stream in the document (latin1). */
async function allStreamText(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const chunks: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    try {
      chunks.push(
        Buffer.from(decodePDFRawStream(obj).decode()).toString('latin1'),
      );
    } catch {
      /* images / fonts with unsupported filters */
    }
  }
  return chunks.join('\n');
}

describe('official form PDF renderer', () => {
  it('ships a template without filled values', async () => {
    const doc = await PDFDocument.load(TEMPLATE);
    const form = doc.getForm();
    expect(doc.getPageCount()).toBe(6);
    const fields = form.getFields();
    expect(fields.length).toBeGreaterThan(100);
    for (const field of fields) {
      if (field instanceof PDFTextField) {
        expect(field.getText() ?? '').toBe('');
      }
      if (field instanceof PDFCheckBox) expect(field.isChecked()).toBe(false);
    }
  });

  it('fills text fields and check boxes of the template', async () => {
    const plan = buildOfficialFormPlan(sampleData());
    const doc = await fillOfficialFormInstance(TEMPLATE, plan.instances[0], {
      flatten: false,
    });
    const form = doc.getForm();
    expect(form.getTextField('Nombre del Solicitante1').getText()).toBe(
      'Ana Lucía Pérez Ñúñez',
    );
    expect(form.getTextField('Fecha2').getText()).toBe('20-12-2026');
    expect(form.getTextField('MATRÍCULA1').getText()).toBe('AB1234');
    expect(form.getCheckBox('Per Tem').isChecked()).toBe(true);
    expect(form.getCheckBox('Food Court').isChecked()).toBe(true);
    expect(form.getCheckBox('Terminal 1').isChecked()).toBe(true);
    expect(form.getCheckBox('Per Perm').isChecked()).toBe(false);
  });

  it('renders a flattened PDF with the selected pages and the values drawn', async () => {
    const plan = buildOfficialFormPlan(sampleData());
    const bytes = await renderOfficialFormPdf(TEMPLATE, plan);

    const out = await PDFDocument.load(bytes);
    // main + 1 person annex page + vehicle annex
    expect(out.getPageCount()).toBe(3);
    // Flattened: no interactive fields left.
    // (check the catalog first: getForm() would create an empty AcroForm)
    expect(out.catalog.get(PDFName.of('AcroForm'))).toBeUndefined();
    expect(out.getForm().getFields()).toHaveLength(0);

    const scratch = await PDFDocument.create();
    const font = await scratch.embedFont(StandardFonts.HelveticaBold);
    const content = (await allStreamText(bytes)).toUpperCase();
    for (const value of [
      'Ana Lucía Pérez Ñúñez',
      'Compañía Aérea Demo, S.A.',
      '14-12-2026',
      'AB1234',
    ]) {
      const hex = font.encodeText(value).toString().toUpperCase();
      expect(content).toContain(hex);
    }
  });

  it('adds annex pages for long lists', async () => {
    const participants = Array.from({ length: 12 }, (_, i) => ({
      fullName: `Persona ${i + 1}`,
      identification: `8-000-${i + 1}`,
      position: null,
    }));
    const plan = buildOfficialFormPlan(
      sampleData({ participants, vehicles: [] }),
    );
    const bytes = await renderOfficialFormPdf(TEMPLATE, plan);
    const out = await PDFDocument.load(bytes);
    // main + 3 annex pages (persons 1-10) + 1 annex page (persons 11-12)
    expect(out.getPageCount()).toBe(5);
  });

  it('replaces characters the standard font cannot encode', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    expect(toFontSafeText('Peña Ñandú ¿ü? – €', font)).toBe(
      'Peña Ñandú ¿ü? – €',
    );
    expect(toFontSafeText('Ğülşen 漢', font)).toBe('Gülsen ?');
  });
});
