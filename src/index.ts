import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { discoverSchema } from './discover.js';
import { compileFunctions, testFunctions } from './sandbox.js';
import { transformRows } from './transform.js';
import { CRM_COLUMNS } from './types.js';
import type { CsvData, CsvRow, ColumnFunctions, PipelineConfig, PipelineResult } from './types.js';
import { createLlmPrompt } from './deepseek.js';

/**
 * Load API key from config, .env file, or environment variables.
 */
function loadApiKey(apiKey?: string): string {
  if (apiKey) return apiKey;

  // Try .env file in cwd
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    const envContent = readFileSync(envPath, 'utf-8');
    const match = envContent.match(/^(?:DEEPSEEK|OPENAI|ANTHROPIC|GEMINI)_API_KEY=(.+)$/m);
    if (match) return match[1].trim();
  }

  // Try environment variables
  for (const key of ['DEEPSEEK_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY']) {
    if (process.env[key]) return process.env[key];
  }

  throw new Error(
    'No API key found. Provide via config.apiKey, .env file, or environment variable.'
  );
}

/**
 * Run the full CSV-to-CRM pipeline.
 *
 * Takes raw CSV data (headers + rows), discovers the schema mapping via LLM,
 * compiles the mapping into JS functions, and transforms every row.
 *
 * @param csvData - The parsed CSV data (headers + rows)
 * @param config  - Optional pipeline configuration
 * @returns The transformed CRM rows, stats, and generated functions
 */
export async function runPipeline(
  csvData: CsvData,
  config: PipelineConfig = {}
): Promise<PipelineResult> {
  const llmPrompt: (prompt: string) => Promise<string> =
    config.llmPrompt ?? await createLlmPrompt(loadApiKey(config.apiKey));

  // Step 1: Schema discovery — LLM generates JS functions for each CRM column
  const { functions, prompt } = await discoverSchema(csvData, llmPrompt, config.sampleFirstN, config.sampleRandomN);

  // Step 2: Compile the JS function strings into runnable functions
  const compiledFns = compileFunctions(functions);

  // Step 3: Test the functions on the first row to catch errors early
  if (csvData.rows.length > 0) {
    const testResults = testFunctions(compiledFns, csvData.rows[0]);
    const failed = testResults.filter(r => !r.success);
    if (failed.length > 0) {
      throw new Error(
        `${failed.length} column functions failed test:\n` +
        failed.map(f => `  - ${f.column}: ${f.error}`).join('\n')
      );
    }
  }

  // Step 4: Transform all rows
  const { outputRows, stats } = transformRows(csvData.rows, compiledFns);

  return {
    rows: outputRows,
    stats,
    functions,
    prompt,
  };
}

export { CRM_COLUMNS } from './types.js';
export type { CsvData, CsvRow, ColumnFunctions, PipelineConfig, PipelineResult, TransformStats } from './types.js';
export { parseCsv, toCsv } from './csv-utils.js';
