#!/usr/bin/env node

import { readFileSync, existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { createReadStream, createWriteStream } from 'node:fs';

import { discoverSchema, buildPrompt, parseLlmResponse } from './discover.js';
import { compileFunctions, testFunctions } from './sandbox.js';
import { transformRows } from './transform.js';
import { readCsvFile, writeCsvFile, parseCsv, toCsv, sampleRows } from './csv-utils.js';
import { CRM_COLUMNS } from './types.js';
import type { CliArgs, CsvRow, ColumnFunctions } from './types.js';

/**
 * Parse CLI arguments.
 */
function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  const result: CliArgs = { input: '' };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--input':
        result.input = args[++i] || '';
        break;
      case '--output':
        result.output = args[++i] || '';
        break;
      case '--api-key':
        result.apiKey = args[++i] || '';
        break;
      case '--dry-run':
        result.dryRun = true;
        break;
    }
  }

  return result;
}

/**
 * Load API key from args, .env file, or environment.
 */
function loadApiKey(cliKey?: string): string {
  if (cliKey) return cliKey;

  // Try .env file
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
    'No API key found. Provide via --api-key, .env file, or environment variable.'
  );
}

/**
 * Create an LLM prompt function using @oh-my-pi/pi-ai.
 */
async function createLlmPrompt(apiKey: string): Promise<(prompt: string) => Promise<string>> {
  // Dynamic import since pi-ai is ESM-only
  const piAi = await import('@oh-my-pi/pi-ai');

  // The pi-ai library auto-detects the provider from the API key format
  // and returns a driver object with a prompt method
  const driver = piAi.driver({ apiKey });

  return async (prompt: string): Promise<string> => {
    const response = await driver.prompt(prompt);
    return response;
  };
}

/**
 * Print generated functions for inspection.
 */
function printFunctions(functions: ColumnFunctions): void {
  console.log('\n=== Generated Column Functions ===\n');
  for (const col of CRM_COLUMNS) {
    console.log(`${col}:`);
    console.log(`  ${functions[col]}`);
    console.log();
  }
}

/**
 * Main entry point.
 */
async function main(): Promise<void> {
  const args = parseArgs();

  if (!args.input) {
    console.error('Usage: tsx src/index.ts --input <csv> [--output <csv>] [--api-key <key>] [--dry-run]');
    process.exit(1);
  }

  const inputPath = resolve(process.cwd(), args.input);
  if (!existsSync(inputPath)) {
    console.error(`Input file not found: ${inputPath}`);
    process.exit(1);
  }

  const outputPath = args.output
    ? resolve(process.cwd(), args.output)
    : inputPath.replace(/\.csv$/i, '-crm.csv');

  console.log(`Input:  ${inputPath}`);
  console.log(`Output: ${outputPath}`);
  console.log();

  // Step 1: Read CSV
  console.log('Reading CSV...');
  const csvData = await readCsvFile(inputPath);
  console.log(`  ${csvData.rows.length} rows, ${csvData.headers.length} columns`);
  console.log(`  Headers: [${csvData.headers.join(', ')}]`);
  console.log();

  // Step 2: Load API key and create LLM driver
  console.log('Initializing LLM...');
  const apiKey = loadApiKey(args.apiKey);
  const llmPrompt = await createLlmPrompt(apiKey);
  console.log('  LLM driver ready');
  console.log();

  // Step 3: Schema discovery
  console.log('Discovering schema...');
  const functions = await discoverSchema(csvData, llmPrompt);
  console.log('  Schema discovered successfully');
  console.log();

  // Print generated functions
  printFunctions(functions);

  // Step 4: Compile and test functions
  console.log('Compiling functions...');
  const compiledFns = compileFunctions(functions);

  // Test on first row
  if (csvData.rows.length > 0) {
    const testResults = testFunctions(compiledFns, csvData.rows[0]);
    const failed = testResults.filter(r => !r.success);
    if (failed.length > 0) {
      console.error(`  ${failed.length} column functions failed test:`);
      for (const f of failed) {
        console.error(`    - ${f.column}: ${f.error}`);
      }
      process.exit(1);
    }
    console.log('  All functions passed test on sample row');
  }
  console.log();

  // Step 5: Dry run or transform
  if (args.dryRun) {
    console.log('=== DRY RUN COMPLETE ===');
    console.log('No output file written. Use --output to specify output path.');
    return;
  }

  console.log('Transforming rows...');
  const { outputRows, stats } = transformRows(csvData.rows, compiledFns);
  console.log();

  // Step 6: Write output
  console.log('Writing output...');
  await writeCsvFile(outputPath, CRM_COLUMNS, outputRows);
  console.log();

  // Summary
  console.log('=== SUMMARY ===');
  console.log(`  Total rows:    ${stats.total}`);
  console.log(`  Transformed:   ${stats.total - stats.skipped}`);
  console.log(`  Skipped:       ${stats.skipped}`);
  console.log(`  Time:          ${stats.elapsedMs}ms`);
  console.log(`  Output:        ${outputPath}`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
