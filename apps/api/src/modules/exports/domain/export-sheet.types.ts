/** Primitive cell values the Excel writer knows how to format. */
export type ExportCellValue = string | number | boolean | Date | null;

export type ExportColumnType = 'text' | 'date' | 'number' | 'boolean';

export interface ExportColumn<Row> {
  /** Spanish header shown in the first row. */
  header: string;
  key: Extract<keyof Row, string>;
  /** Column width in Excel character units. Derived from the header when omitted. */
  width?: number;
  /** Drives the cell number format. Defaults to `text`. */
  type?: ExportColumnType;
}

export interface ExportSheet<Row = Record<string, ExportCellValue>> {
  /** Worksheet name (max 31 chars; Excel rule). */
  name: string;
  columns: ExportColumn<Row>[];
  rows: Row[];
}

/** Information written on the leading "Resumen" sheet of every export. */
export interface ExportSummary {
  title: string;
  exportedAt: Date;
  exportedBy: string;
  /** Already humanised `label → value` pairs. Empty entries are skipped. */
  filters: Array<{ label: string; value: string }>;
  /** Total rows matching the filters before the safety cap was applied. */
  totalMatched?: number;
  /** Set when the export hit the safety cap and was truncated. */
  truncatedAt?: number | null;
}

/** Safety cap on the number of primary rows any single export will include. */
export const EXPORT_MAX_ROWS = 50_000;

/**
 * Type-erased sheet, used when sheets of different row types travel together
 * (a workbook). Any `ExportSheet<Row>` is assignable to it.
 */
export interface AnyExportSheet {
  name: string;
  columns: ReadonlyArray<{
    header: string;
    key: string;
    width?: number;
    type?: ExportColumnType;
  }>;
  rows: readonly object[];
}
