import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { discoverSchema } from './discover.js';
import { compileFunctions, testFunctions } from './sandbox.js';
import { transformRows } from './transform.js';
import { CRM_COLUMNS } from './types.js';
import type { CsvData, CsvRow, ColumnFunctions, PipelineConfig, PipelineResult } from './types.js';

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
 * Create an LLM prompt function using @oh-my-pi/pi-ai.
 * The library auto-detects the provider from the API key format.
 */
async function createLlmPrompt(apiKey: string): Promise<(prompt: string) => Promise<string>> {
  const piAi = await import('@oh-my-pi/pi-ai');

  // Use completeSimple for a simple prompt → response flow
  // The library auto-detects provider from API key format
  const { completeSimple } = piAi;
  const { getBundledModel } = await import('@oh-my-pi/pi-catalog');

  // Try to detect the model from the API key prefix
  let modelId = 'deepseek-chat';
  if (apiKey.startsWith('sk-ant-')) modelId = 'claude-sonnet-4-20250514';
  else if (apiKey.startsWith('sk-') && !apiKey.startsWith('sk-ant-')) modelId = 'deepseek-chat';

  const model = getBundledModel('deepseek', modelId);

  return async (prompt: string): Promise<string> => {
    const result = await completeSimple(model, {
      messages: [{ role: 'user', content: prompt, timestamp: Date.now() }],
    }, { apiKey });

    const text = result.content.find((c): c is { type: 'text'; text: string } => c.type === 'text');
    return text?.text ?? '';
  };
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
  const apiKey = loadApiKey(config.apiKey);
  const llmPrompt = await createLlmPrompt(apiKey);

  // Step 1: Schema discovery — LLM generates JS functions for each CRM column
  const functions = await discoverSchema(csvData, llmPrompt, config.sampleFirstN, config.sampleRandomN);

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
  };
}

export { CRM_COLUMNS } from './types.js';
export type { CsvData, CsvRow, ColumnFunctions, PipelineConfig, PipelineResult, TransformStats } from './types.js';
export { parseCsv, toCsv } from './csv-utils.js';
