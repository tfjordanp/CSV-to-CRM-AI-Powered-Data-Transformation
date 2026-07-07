#!/usr/bin/env node

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { runPipeline } from './index.js';
import { parseCsv, toCsv } from './csv-utils.js';
import { CRM_COLUMNS } from './types.js';

/**
 * Print a progress message to stderr (so stdout stays clean for CSV output).
 */
function progress(msg: string): void {
  process.stderr.write(`[${new Date().toISOString().slice(11, 19)}] ${msg}\n`);
}

/**
 * Print a section header to stderr.
 */
function section(title: string): void {
  process.stderr.write(`\n${'='.repeat(60)}\n`);
  process.stderr.write(`  ${title}\n`);
  process.stderr.write(`${'='.repeat(60)}\n`);
}

/**
 * Print usage information.
 */
function printUsage(): void {
  console.log(`
Usage: npx tsx src/cli.ts <input.csv> [options]

Options:
  --sample-first <n>    Number of initial rows to sample (default: 5)
  --sample-random <n>   Number of random rows to sample (default: 10)
  --api-key <key>       API key (overrides .env and environment variables)
  --output <file>       Write transformed CSV to file (default: stdout)
  --show-functions      Print the generated column functions
  --show-sample         Print the sampled rows used for schema discovery
  --show-prompt         Print the prompt sent to the LLM
  --help                Show this help message

Examples:
  npx tsx src/cli.ts input.csv
  npx tsx src/cli.ts input.csv --output output.csv --show-functions
  npx tsx src/cli.ts input.csv --sample-first 10 --sample-random 20
`);
}

/**
 * Parse CLI arguments.
 */
function parseArgs(): {
  inputFile: string;
  sampleFirstN: number;
  sampleRandomN: number;
  apiKey?: string;
  outputFile?: string;
  showFunctions: boolean;
  showSample: boolean;
  showPrompt: boolean;
} {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    printUsage();
    process.exit(0);
  }

  let inputFile = '';
  let sampleFirstN = 5;
  let sampleRandomN = 10;
  let apiKey: string | undefined;
  let outputFile: string | undefined;
  let showFunctions = false;
  let showSample = false;
  let showPrompt = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--sample-first' && i + 1 < args.length) {
      sampleFirstN = parseInt(args[++i], 10);
    } else if (arg === '--sample-random' && i + 1 < args.length) {
      sampleRandomN = parseInt(args[++i], 10);
    } else if (arg === '--api-key' && i + 1 < args.length) {
      apiKey = args[++i];
    } else if (arg === '--output' && i + 1 < args.length) {
      outputFile = args[++i];
    } else if (arg === '--show-functions') {
      showFunctions = true;
    } else if (arg === '--show-sample') {
      showSample = true;
    } else if (arg === '--show-prompt') {
      showPrompt = true;
    } else if (!arg.startsWith('--')) {
      inputFile = arg;
    }
  }

  if (!inputFile) {
    console.error('Error: No input file specified.');
    printUsage();
    process.exit(1);
  }

  return { inputFile, sampleFirstN, sampleRandomN, apiKey, outputFile, showFunctions, showSample, showPrompt };
}

/**
 * Main entry point.
 */
async function main(): Promise<void> {
  const opts = parseArgs();

  // Resolve input file path
  const inputPath = resolve(process.cwd(), opts.inputFile);
  if (!existsSync(inputPath)) {
    console.error(`Error: File not found: ${inputPath}`);
    process.exit(1);
  }

  section('CSV-to-CRM Pipeline');
  progress(`Input file: ${inputPath}`);
  progress(`Sample: first ${opts.sampleFirstN} + random ${opts.sampleRandomN} rows`);

  // Step 1: Read and parse CSV
  progress('Reading CSV file...');
  const csvContent = readFileSync(inputPath, 'utf-8');
  const csvData = parseCsv(csvContent);
  progress(`Parsed ${csvData.rows.length} rows with ${csvData.headers.length} columns`);
  progress(`Headers: ${csvData.headers.join(', ')}`);

  // Show sample rows if requested
  if (opts.showSample) {
    section('Sample Rows (first 3)');
    for (let i = 0; i < Math.min(3, csvData.rows.length); i++) {
      const row = csvData.rows[i];
      const fields = csvData.headers.map(h => `    ${h}: ${row[h] ?? ''}`).join('\n');
      process.stderr.write(`  Row ${i + 1}:\n${fields}\n\n`);
    }
  }

  // Step 2: Run pipeline
  section('Schema Discovery');
  progress('Calling LLM to discover schema mapping...');
  const startTime = Date.now();

  const result = await runPipeline(csvData, {
    apiKey: opts.apiKey,
    sampleFirstN: opts.sampleFirstN,
    sampleRandomN: opts.sampleRandomN,
  });

  const discoveryTime = Date.now() - startTime;
  progress(`Schema discovery completed in ${discoveryTime}ms`);

  // Show the prompt if requested
  if (opts.showPrompt) {
    section('LLM Prompt');
    process.stderr.write(result.prompt + '\n');
  }

  // Step 3: Show generated functions if requested
  if (opts.showFunctions) {
    section('Generated Column Functions');
    for (const col of CRM_COLUMNS) {
      process.stderr.write(`  ${col}:\n    ${result.functions[col]}\n\n`);
    }
  }

  // Step 4: Show stats
  section('Transformation Results');
  progress(`Total rows: ${result.stats.total}`);
  progress(`Transformed: ${result.stats.total - result.stats.skipped}`);
  progress(`Skipped (no email/phone): ${result.stats.skipped}`);
  progress(`Time: ${result.stats.elapsedMs}ms`);

  // Step 5: Output transformed CSV
  const csvOutput = toCsv(CRM_COLUMNS, result.rows);

  if (opts.outputFile) {
    const outputPath = resolve(process.cwd(), opts.outputFile);
    const { writeFileSync } = await import('node:fs');
    writeFileSync(outputPath, csvOutput, 'utf-8');
    progress(`Output written to: ${outputPath}`);
  } else {
    // Write CSV to stdout
    process.stdout.write(csvOutput);
  }

  // Step 6: Show preview if outputting to file
  if (opts.outputFile && result.rows.length > 0) {
    section('Preview (first 3 rows)');
    for (let i = 0; i < Math.min(3, result.rows.length); i++) {
      const row = result.rows[i];
      const fields = CRM_COLUMNS.map(col => `    ${col}: ${row[col] ?? ''}`).join('\n');
      process.stderr.write(`  Row ${i + 1}:\n${fields}\n\n`);
    }
  }

  section('Done');
  progress(`Pipeline completed successfully. ${result.rows.length} CRM rows generated.`);
}

main().catch(err => {
  console.error(`\nError: ${err.message}`);
  if (err.stack) {
    console.error(err.stack);
  }
  process.exit(1);
});
