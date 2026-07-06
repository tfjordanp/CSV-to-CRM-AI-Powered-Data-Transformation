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

/** CLI arguments */
export interface CliArgs {
  input: string;
  output?: string;
  apiKey?: string;
  dryRun?: boolean;
}

/** Transformation result stats */
export interface TransformStats {
  total: number;
  skipped: number;
  elapsedMs: number;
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
