import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import type { Response } from 'express';
import type {
  ExportCellValue,
  ExportColumn,
  AnyExportSheet,
  ExportSummary,
} from '../domain/export-sheet.types';

/** SGA brand blue (#1E5BFF) as ARGB. */
const SGA_BLUE = 'FF1E5BFF';
const WHITE = 'FFFFFFFF';
const DATE_FORMAT = 'dd/mm/yyyy hh:mm';
/** Wall-clock zone for the dates written to Excel (Tocumen, UTC−5, no DST). */
export const EXPORT_TIME_ZONE = 'America/Panama';

export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Excel stores dates without a time zone, and exceljs serialises a JS Date as
 * its UTC wall-clock. Shift the instant so the spreadsheet shows the local
 * (Panama) time users see in the web app.
 */
export function toExcelLocalDate(
  date: Date,
  timeZone: string = EXPORT_TIME_ZONE,
): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return new Date(
    Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second'),
      date.getUTCMilliseconds(),
    ),
  );
}

/** Excel worksheet names: max 31 chars, none of : \ / ? * [ ] */
export function safeSheetName(name: string): string {
  return name.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31) || 'Hoja';
}

function formatSummaryDate(date: Date): string {
  return new Intl.DateTimeFormat('es-PA', {
    timeZone: EXPORT_TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Builds styled .xlsx workbooks for the SGA list exports: a leading "Resumen"
 * sheet (export date, user, filters) followed by one data sheet per entity
 * with a brand-blue bold header row, frozen header, autofilter, sensible
 * column widths and real Excel dates.
 */
@Injectable()
export class ExcelExportService {
  build(summary: ExportSummary, sheets: AnyExportSheet[]): ExcelJS.Workbook {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SGA – Sistema de Gestión de Accesos';
    workbook.created = summary.exportedAt;
    workbook.modified = summary.exportedAt;

    this.addSummarySheet(workbook, summary, sheets);
    for (const sheet of sheets) this.addDataSheet(workbook, sheet);
    return workbook;
  }

  /**
   * Streams the workbook as an attachment. Callers must have finished every
   * query before invoking this so errors still surface as JSON responses.
   */
  async send(
    res: Response,
    workbook: ExcelJS.Workbook,
    filename: string,
  ): Promise<void> {
    res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    res.setHeader('Cache-Control', 'no-store');
    await workbook.xlsx.write(res);
    res.end();
  }

  /** `<base>-YYYYMMDD-HHmm.xlsx` in Panama time. */
  filename(base: string, at: Date = new Date()): string {
    const local = toExcelLocalDate(at).toISOString();
    const stamp = `${local.slice(0, 10).replace(/-/g, '')}-${local.slice(11, 16).replace(':', '')}`;
    return `${base}-${stamp}.xlsx`;
  }

  private addSummarySheet(
    workbook: ExcelJS.Workbook,
    summary: ExportSummary,
    sheets: AnyExportSheet[],
  ): void {
    const ws = workbook.addWorksheet('Resumen', {
      properties: { tabColor: { argb: SGA_BLUE } },
    });
    ws.columns = [{ width: 30 }, { width: 70 }];

    const title = ws.addRow([summary.title]);
    title.font = { bold: true, size: 14, color: { argb: SGA_BLUE } };
    ws.addRow(['SGA – Sistema de Gestión de Accesos']).font = {
      italic: true,
      color: { argb: 'FF667085' },
    };
    ws.addRow([]);

    const info: Array<[string, string]> = [
      ['Fecha de exportación', formatSummaryDate(summary.exportedAt)],
      ['Exportado por', summary.exportedBy],
    ];
    if (summary.totalMatched !== undefined) {
      info.push(['Registros encontrados', String(summary.totalMatched)]);
    }
    if (summary.truncatedAt) {
      info.push([
        'Aviso',
        `La exportación se limitó a ${summary.truncatedAt.toLocaleString('es-PA')} registros. Refine los filtros para obtener el resto.`,
      ]);
    }
    for (const [k, v] of info) this.addKeyValue(ws, k, v);

    ws.addRow([]);
    this.addSectionHeader(ws, 'Filtros aplicados');
    const filters = summary.filters.filter((f) => f.value !== '');
    if (filters.length === 0) {
      this.addKeyValue(
        ws,
        'Ninguno',
        'Se exportaron todos los registros visibles',
      );
    } else {
      for (const f of filters) this.addKeyValue(ws, f.label, f.value);
    }

    ws.addRow([]);
    this.addSectionHeader(ws, 'Contenido');
    for (const sheet of sheets) {
      this.addKeyValue(
        ws,
        safeSheetName(sheet.name),
        `${sheet.rows.length} filas`,
      );
    }
  }

  private addSectionHeader(ws: ExcelJS.Worksheet, text: string): void {
    const row = ws.addRow([text, '']);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { bold: true, color: { argb: WHITE } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: SGA_BLUE },
      };
    });
  }

  private addKeyValue(ws: ExcelJS.Worksheet, key: string, value: string): void {
    const row = ws.addRow([key, value]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }

  private addDataSheet(workbook: ExcelJS.Workbook, sheet: AnyExportSheet) {
    const columns = sheet.columns as ExportColumn<Record<string, unknown>>[];
    const ws = workbook.addWorksheet(safeSheetName(sheet.name), {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    ws.columns = columns.map((c) => ({
      header: c.header,
      key: c.key,
      width:
        c.width ?? (c.type === 'date' ? 18 : Math.max(12, c.header.length + 4)),
      style:
        c.type === 'date'
          ? { numFmt: DATE_FORMAT }
          : c.type === 'number'
            ? { numFmt: '0' }
            : {},
    }));

    const header = ws.getRow(1);
    header.height = 22;
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: WHITE } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: SGA_BLUE },
      };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FF1442C0' } } };
    });

    for (const row of sheet.rows as Record<string, unknown>[]) {
      const values: Record<string, ExportCellValue> = {};
      for (const c of columns) values[c.key] = this.cellValue(row[c.key], c);
      ws.addRow(values);
    }

    if (columns.length > 0) {
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: columns.length },
      };
    }
  }

  private cellValue(
    value: unknown,
    column: ExportColumn<Record<string, unknown>>,
  ): ExportCellValue {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : toExcelLocalDate(value);
    }
    if (column.type === 'date' && typeof value === 'string') {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? value : toExcelLocalDate(d);
    }
    if (typeof value === 'bigint') return Number(value);
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return value;
    }
    return JSON.stringify(value);
  }
}
