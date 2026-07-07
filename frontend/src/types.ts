/** A single CSV row as key-value pairs */
export type CsvRow = Record<string, string>;

/** Parsed CSV data */
export interface CsvData {
  headers: string[];
  rows: CsvRow[];
}

/** Stats from the backend response */
export interface TransformStats {
  total: number;
  transformed: number;
  skipped: number;
  elapsedMs: number;
}

/** Backend transform response */
export interface TransformResponse {
  stats: TransformStats;
  input: {
    headers: string[];
    rowCount: number;
  };
  output: {
    headers: string[];
    rowCount: number;
    csv: string;
    rows: CsvRow[];
  };
  functions: Record<string, string>;
}

/** Application step */
export type Step = 'upload' | 'preview' | 'processing' | 'result';
