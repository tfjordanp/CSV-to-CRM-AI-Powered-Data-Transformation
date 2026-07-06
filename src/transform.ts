import type { CsvRow, CompiledFunction, TransformStats } from './types.js';
import { CRM_COLUMNS } from './types.js';

/**
 * Check if a row should be skipped (both email and phone are empty).
 */
function shouldSkipRow(row: CsvRow): boolean {
  return !row['email'] && !row['country_code'] && !row['mobile_without_country_code'];
}

/**
 * Transform all rows using the compiled functions.
 * Returns the transformed rows and stats.
 */
export function transformRows(
  rows: CsvRow[],
  compiledFns: CompiledFunction[]
): { outputRows: CsvRow[]; stats: TransformStats } {
  const startTime = Date.now();
  const outputRows: CsvRow[] = [];
  let skipped = 0;

  for (const row of rows) {
    const outputRow: CsvRow = {};

    // Apply each compiled function
    for (let i = 0; i < CRM_COLUMNS.length; i++) {
      outputRow[CRM_COLUMNS[i]] = compiledFns[i](row);
    }

    // Skip rows with no email AND no phone
    if (shouldSkipRow(outputRow)) {
      skipped++;
      continue;
    }

    outputRows.push(outputRow);
  }

  const elapsedMs = Date.now() - startTime;

  return {
    outputRows,
    stats: {
      total: rows.length,
      skipped,
      elapsedMs,
    },
  };
}

/**
 * Transform rows one at a time using a generator pattern.
 * Useful for streaming large files without loading all rows into memory.
 */
export function* transformRowGenerator(
  rows: Iterable<CsvRow>,
  compiledFns: CompiledFunction[]
): Generator<{ row: CsvRow | null; index: number }> {
  let index = 0;

  for (const row of rows) {
    const outputRow: CsvRow = {};

    for (let i = 0; i < CRM_COLUMNS.length; i++) {
      outputRow[CRM_COLUMNS[i]] = compiledFns[i](row);
    }

    if (shouldSkipRow(outputRow)) {
      yield { row: null, index };
    } else {
      yield { row: outputRow, index };
    }

    index++;
  }
}
