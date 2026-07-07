/** A single CSV row represented as a key-value map */
export type CsvRow = Record<string, string>;

/** The 15 target CRM columns */
export type CrmColumn =
  | 'created_at'
  | 'name'
  | 'email'
  | 'country_code'
  | 'mobile_without_country_code'
  | 'company'
  | 'city'
  | 'state'
  | 'country'
  | 'lead_owner'
  | 'crm_status'
  | 'crm_note'
  | 'data_source'
  | 'possession_time'
  | 'description';

/** All 15 CRM columns in order */
export const CRM_COLUMNS: CrmColumn[] = [
  'created_at',
  'name',
  'email',
  'country_code',
  'mobile_without_country_code',
  'company',
  'city',
  'state',
  'country',
  'lead_owner',
  'crm_status',
  'crm_note',
  'data_source',
  'possession_time',
  'description',
];

/** The LLM returns a map of column → JS function string */
export type ColumnFunctions = Record<CrmColumn, string>;

/** A compiled function that takes a row and returns a value */
export type CompiledFunction = (row: CsvRow) => string;

/** Parsed CSV data */
export interface CsvData {
  headers: string[];
  rows: CsvRow[];
}

/** Transformation result stats */
export interface TransformStats {
  total: number;
  skipped: number;
  elapsedMs: number;
}

/** Pipeline configuration */
export interface PipelineConfig {
  /** API key for the LLM provider. If omitted, reads from .env or environment variables. */
  apiKey?: string;
  /** Number of initial rows to sample for schema discovery (default: 5) */
  sampleFirstN?: number;
  /** Number of random rows to sample for schema discovery (default: 10) */
  sampleRandomN?: number;
  /**
   * Override the LLM prompt function (for testing).
   * When provided, apiKey is not required and this function is used directly.
   */
  llmPrompt?: (prompt: string) => Promise<string>;
}

/** Pipeline result */
export interface PipelineResult {
  /** The transformed CRM rows */
  rows: CsvRow[];
  /** Transformation statistics */
  stats: TransformStats;
  /** The generated column functions (useful for inspection) */
  functions: ColumnFunctions;
  /** The prompt that was sent to the LLM for schema discovery */
  prompt: string;
}

/** Allowed CRM status values */
export const ALLOWED_STATUSES = [
  'GOOD_LEAD_FOLLOW_UP',
  'DID_NOT_CONNECT',
  'BAD_LEAD',
  'SALE_DONE',
] as const;

/** Allowed data source values */
export const ALLOWED_DATA_SOURCES = [
  'leads_on_demand',
  'meridian_tower',
  'eden_park',
  'varah_swamy',
  'sarjapur_plots',
] as const;
