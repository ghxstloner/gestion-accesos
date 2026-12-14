import * as ExcelJS from 'exceljs';
import {
  ExcelExportService,
  safeSheetName,
  toExcelLocalDate,
} from './excel-export.service';
import {
  CUSTODY_COLUMNS,
  toCustodyRow,
  type CustodyRow,
} from '../domain/export-rows';
import type { ExportColumn } from '../domain/export-sheet.types';

interface SampleRow {
  number: string;
  createdAt: Date | null;
  count: number;
}

const SAMPLE_COLUMNS: ExportColumn<SampleRow>[] = [
  { header: 'Número', key: 'number', width: 18 },
  { header: 'Creada el', key: 'createdAt', type: 'date' },
  { header: 'Cantidad', key: 'count', type: 'number' },
];

async function roundTrip(wb: ExcelJS.Workbook): Promise<ExcelJS.Workbook> {
  const buffer = await wb.xlsx.writeBuffer();
  const read = new ExcelJS.Workbook();
  await read.xlsx.load(buffer);
  return read;
}

describe('ExcelExportService', () => {
  const service = new ExcelExportService();
  const exportedAt = new Date('2026-12-14T15:30:00Z');

  it('builds a Resumen sheet and styled data sheets that read back', async () => {
    const wb = service.build(
      {
        title: 'Exportación de solicitudes',
        exportedAt,
        exportedBy: 'Ana Pérez (ana@aero.pa)',
        filters: [
          { label: 'Estado', value: 'Aprobada' },
          { label: 'Búsqueda', value: '' },
        ],
        totalMatched: 2,
        truncatedAt: null,
      },
      [
        {
          name: 'Solicitudes',
          columns: SAMPLE_COLUMNS,
          rows: [
            {
              number: 'SGA-1',
              createdAt: new Date('2026-12-01T17:45:00Z'),
              count: 3,
            },
            { number: 'SGA-2', createdAt: null, count: 0 },
          ],
        },
      ],
    );

    const read = await roundTrip(wb);
    expect(read.worksheets.map((w) => w.name)).toEqual([
      'Resumen',
      'Solicitudes',
    ]);

    const summary = read.getWorksheet('Resumen');
    const summaryText = summary
      .getSheetValues()
      .flat()
      .filter((v) => typeof v === 'string');
    expect(summaryText).toEqual(
      expect.arrayContaining([
        'Exportación de solicitudes',
        'Fecha de exportación',
        'Exportado por',
        'Ana Pérez (ana@aero.pa)',
        'Filtros aplicados',
        'Estado',
        'Aprobada',
      ]),
    );
    // Empty filter values are skipped.
    expect(summaryText).not.toContain('Búsqueda');

    const ws = read.getWorksheet('Solicitudes');
    expect(ws.getRow(1).values).toEqual([
      undefined,
      'Número',
      'Creada el',
      'Cantidad',
    ]);
    const headerCell = ws.getCell('A1');
    expect(headerCell.font?.bold).toBe(true);
    expect(headerCell.font?.color?.argb).toBe('FFFFFFFF');
    expect((headerCell.fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      'FF1E5BFF',
    );
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(ws.autoFilter).toBeTruthy();

    expect(ws.rowCount).toBe(3);
    expect(ws.getCell('A2').value).toBe('SGA-1');
    const date = ws.getCell('B2').value;
    expect(date).toBeInstanceOf(Date);
    // 17:45Z is 12:45 in Panama (UTC−5): stored as local wall-clock.
    expect((date as Date).toISOString()).toBe('2026-12-01T12:45:00.000Z');
    expect(ws.getCell('B2').numFmt).toBe('dd/mm/yyyy hh:mm');
    expect(ws.getCell('C2').value).toBe(3);
    expect(ws.getCell('B3').value).toBeNull();
    expect(ws.getColumn(1).width).toBe(18);
  });

  it('writes mapped custody rows end-to-end', async () => {
    const row: CustodyRow = toCustodyRow(
      {
        holderName: 'Ana Pérez',
        documentType: 'PASSPORT',
        documentIdentifier: 'P123',
        temporaryPermitRef: 'TMP-9',
        receivedByUserId: 'u1',
        depositTime: new Date('2026-12-01T13:00:00Z'),
        expectedReturnAt: null,
        depositNotes: null,
        returnTime: null,
        returnedByUserId: null,
        returnReceivedBy: null,
        returnCondition: null,
        returnNotes: null,
        status: 'ACTIVE',
        credentialNumber: 'CAR-1',
        company: 'AeroPA',
      },
      new Map([['u1', 'Emisor Uno']]),
    );
    const wb = service.build(
      {
        title: 'Custodia',
        exportedAt,
        exportedBy: 'x',
        filters: [],
      },
      [{ name: 'Custodia', columns: CUSTODY_COLUMNS, rows: [row] }],
    );
    const ws = (await roundTrip(wb)).getWorksheet('Custodia');
    const headers = (ws.getRow(1).values as unknown[]).slice(1);
    expect(headers).toEqual(CUSTODY_COLUMNS.map((c) => c.header));
    const values = (ws.getRow(2).values as unknown[]).slice(1);
    expect(values).toEqual(
      expect.arrayContaining([
        'CAR-1',
        'Ana Pérez',
        'AeroPA',
        'Pasaporte',
        'En custodia',
        'Emisor Uno',
      ]),
    );
  });

  it('adds a truncation notice when the cap was hit', async () => {
    const wb = service.build(
      {
        title: 'T',
        exportedAt,
        exportedBy: 'x',
        filters: [],
        totalMatched: 60_000,
        truncatedAt: 50_000,
      },
      [],
    );
    const text = (await roundTrip(wb))
      .getWorksheet('Resumen')
      .getSheetValues()
      .flat()
      .filter((v): v is string => typeof v === 'string')
      .join(' ');
    expect(text).toContain('Aviso');
    expect(text).toContain('Ninguno');
  });

  it('helpers: filename, safeSheetName, toExcelLocalDate', () => {
    expect(service.filename('solicitudes', exportedAt)).toBe(
      'solicitudes-20261214-1030.xlsx',
    );
    expect(safeSheetName('a/b:c*d?e[f]g' + 'x'.repeat(40)).length).toBe(31);
    expect(safeSheetName('a/b')).toBe('a b');
    expect(
      toExcelLocalDate(new Date('2026-01-01T03:00:00Z')).toISOString(),
    ).toBe('2025-12-31T22:00:00.000Z');
  });
});
