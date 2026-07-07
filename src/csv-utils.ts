import { parse as csvParse } from 'csv-parse/sync';
import { stringify as csvStringify } from 'csv-stringify/sync';
import { readFile, writeFile } from 'node:fs/promises';
import type { CsvData, CsvRow } from './types.js';

/**
 * Parse a CSV string into headers and rows.
 * Uses the mature csv-parse library which handles:
 * - Quoted fields with embedded commas, newlines, and escaped quotes
 * - Different line endings (CRLF, LF)
 * - BOM markers
 * - Empty lines
 */
export function parseCsv(content: string): CsvData {
  const records = csvParse(content, {
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
  }) as string[][];

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0];
  const rows: CsvRow[] = [];

  for (let i = 1; i < records.length; i++) {
    const values = records[i];
    if (values.length === 0) continue;

    const row: CsvRow = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? '';
    }
    rows.push(row);
  }

  return { headers, rows };
}

/**
 * Convert rows back to CSV string.
 * Uses the mature csv-stringify library.
 */
export function toCsv(headers: string[], rows: CsvRow[]): string {
  const data = rows.map(row => headers.map(h => row[h] ?? ''));
  return csvStringify([headers, ...data], {
    header: false,
  });
}

/**
 * Read a CSV file.
 */
export async function readCsvFile(filePath: string): Promise<CsvData> {
  const content = await readFile(filePath, 'utf-8');
  return parseCsv(content);
}

/**
 * Write CSV data to a file.
 */
export async function writeCsvFile(filePath: string, headers: string[], rows: CsvRow[]): Promise<void> {
  const content = toCsv(headers, rows);
  await writeFile(filePath, content, 'utf-8');
}

/**
 * Parse a JSON array of flat objects into CsvData (headers + rows).
 * All unique keys across all objects become headers.
 * Missing keys become empty strings.
 */
export function parseJson(data: Record<string, any>[]): CsvData {
  // Collect all unique keys in insertion order
  const headerSet = new Set<string>();
  for (const obj of data) {
    for (const key of Object.keys(obj)) {
      headerSet.add(key);
    }
  }
  const headers = [...headerSet];

  const rows: CsvRow[] = data.map(obj => {
    const row: CsvRow = {};
    for (const h of headers) {
      const val = obj[h];
      row[h] = val == null ? '' : String(val);
    }
    return row;
  });

  return { headers, rows };
}

/**
 * Sample rows: first N rows + random rows from the rest.
 */
export function sampleRows(rows: CsvRow[], firstN: number, randomN: number): CsvRow[] {
  const samples: CsvRow[] = [];

  // First N rows
  for (let i = 0; i < Math.min(firstN, rows.length); i++) {
    samples.push(rows[i]);
  }

  // Random rows from the remaining
  if (rows.length > firstN) {
    const remaining = rows.slice(firstN);
    const count = Math.min(randomN, remaining.length);
    const shuffled = [...remaining].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      samples.push(shuffled[i]);
    }
  }

  return samples;
}
