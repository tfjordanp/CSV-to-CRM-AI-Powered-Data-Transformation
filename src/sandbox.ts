import type { ColumnFunctions, CompiledFunction, CsvRow } from './types.js';
import { CRM_COLUMNS } from './types.js';

/**
 * Patterns that are dangerous in generated code.
 */
const DANGEROUS_PATTERNS = [
  /require\s*\(/,
  /import\s*\(/,
  /process\s*\./,
  /global\s*\./,
  /this\s*\./,
  /\.constructor\b/,
  /\.prototype\b/,
  /eval\s*\(/,
  /Function\s*\(/,
  /setTimeout/,
  /setInterval/,
  /fetch\s*\(/,
  /XMLHttpRequest/,
  /child_process/,
  /exec\s*\(/,
  /spawn\s*\(/,
  /fs\s*\./,
  /import\s*\.meta/,
];

/**
 * Check if a function string contains dangerous patterns.
 */
function isSafe(fnStr: string): boolean {
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(fnStr)) {
      return false;
    }
  }
  return true;
}

/**
 * Sanitize and compile a JS function string into a runnable function.
 * Wraps in try/catch so a failing column doesn't crash the whole row.
 */
function compileFunction(fnStr: string): CompiledFunction {
  if (!isSafe(fnStr)) {
    throw new Error(`Unsafe function pattern detected: ${fnStr.slice(0, 100)}`);
  }

  // Compile the function
  const fn = new Function('row', `"use strict"; return (${fnStr})(row);`) as (row: CsvRow) => string;

  // Wrap in try/catch for safety
  return (row: CsvRow): string => {
    try {
      const result = fn(row);
      return typeof result === 'string' ? result : String(result ?? '');
    } catch {
      return '';
    }
  };
}

/**
 * Compile all column functions from the LLM response.
 * Returns an array of 15 compiled functions in CRM_COLUMNS order.
 */
export function compileFunctions(functions: ColumnFunctions): CompiledFunction[] {
  return CRM_COLUMNS.map(col => compileFunction(functions[col]));
}

/**
 * Test-run all compiled functions on a sample row to verify they work.
 * Returns array of { column, success, error? } for each column.
 */
export function testFunctions(
  compiledFns: CompiledFunction[],
  sampleRow: CsvRow
): { column: string; success: boolean; error?: string }[] {
  return CRM_COLUMNS.map((col, i) => {
    try {
      const result = compiledFns[i](sampleRow);
      return { column: col, success: true };
    } catch (err) {
      return { column: col, success: false, error: String(err) };
    }
  });
}
