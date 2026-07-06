import { createReadStream, createWriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import type { CsvData, CsvRow } from './types.js';

/**
 * Parse a CSV string into headers and rows.
 * Handles quoted fields with commas inside them.
 */
export function parseCsv(content: string): CsvData {
  const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = parseCsvLine(lines[0]);
  const rows: CsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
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
 * Parse a single CSV line, handling quoted fields.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());

  return result;
}

/**
 * Convert rows back to CSV string.
 */
export function toCsv(headers: string[], rows: CsvRow[]): string {
  const escape = (val: string): string => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const lines = [headers.map(escape).join(',')];
  for (const row of rows) {
    lines.push(headers.map(h => escape(row[h] ?? '')).join(','));
  }
  return lines.join('\n');
}

/**
 * Read a CSV file.
 */
export async function readCsvFile(filePath: string): Promise<CsvData> {
  const content = await readFileContent(filePath);
  return parseCsv(content);
}

/**
 * Write CSV data to a file.
 */
export async function writeCsvFile(filePath: string, headers: string[], rows: CsvRow[]): Promise<void> {
  const content = toCsv(headers, rows);
  const fs = await import('node:fs/promises');
  await fs.writeFile(filePath, content, 'utf-8');
}

/**
 * Read file content as string.
 */
async function readFileContent(filePath: string): Promise<string> {
  const fs = await import('node:fs/promises');
  return fs.readFile(filePath, 'utf-8');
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

/**
 * Stream-read a CSV, process each row with a function, and write to output.
 * More memory-efficient for large files.
 */
export async function streamTransform(
  inputPath: string,
  outputPath: string,
  headers: string[],
  processRow: (row: CsvRow) => CsvRow | null
): Promise<{ total: number; skipped: number }> {
  const writeStream = createWriteStream(outputPath, 'utf-8');
  const escape = (val: string): string => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  // Write header
  writeStream.write(headers.map(escape).join(',') + '\n');

  const readStream = createReadStream(inputPath, 'utf-8');
  const rl = createInterface({ input: readStream, crlfDelay: Infinity });

  let isFirstLine = true;
  let total = 0;
  let skipped = 0;

  for await (const line of rl) {
    if (line.trim().length === 0) continue;

    if (isFirstLine) {
      isFirstLine = false;
      continue; // skip header
    }

    const values = parseCsvLine(line);
    const inputHeaders = await getHeaders(inputPath);

    const row: CsvRow = {};
    for (let j = 0; j < inputHeaders.length; j++) {
      row[inputHeaders[j]] = values[j] ?? '';
    }

    const outputRow = processRow(row);
    total++;

    if (outputRow === null) {
      skipped++;
      continue;
    }

    writeStream.write(headers.map(h => escape(outputRow[h] ?? '')).join(',') + '\n');
  }

  writeStream.end();
  return { total, skipped };
}

/**
 * Get headers from a CSV file (reads just the first line).
 */
async function getHeaders(filePath: string): Promise<string[]> {
  const fs = await import('node:fs/promises');
  const content = await fs.readFile(filePath, 'utf-8');
  const firstLine = content.split(/\r?\n/)[0];
  return parseCsvLine(firstLine);
}
