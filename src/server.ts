#!/usr/bin/env node

/**
 * Express server for the CSV-to-CRM pipeline.
 *
 * Endpoints:
 *   POST /transform              — upload a CSV file (multipart/form-data, field "file")
 *   POST /transform/csv          — send CSV text in request body (text/plain or application/json { csv: "..." })
 *   POST /transform/json         — send JSON array of flat objects in request body
 *   POST /transform/json-file    — upload a .json file (multipart/form-data, field "file")
 *   GET  /health                 — health check
 *
 * The app is exported for testing. When run directly, it starts listening.
 */

import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import multer from 'multer';
import { runPipeline } from './index.js';
import { parseCsv, parseJson, toCsv } from './csv-utils.js';
import { CRM_COLUMNS } from './types.js';
import type { CsvData } from './types.js';

export const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// ─── Middleware ───────────────────────────────────────────────────

app.use(express.json({ limit: '10mb' }));
app.use(express.text({ limit: '10mb', type: 'text/plain' }));

// ─── Serve frontend build (production) ───────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDist = path.resolve(__dirname, '..', 'frontend', 'dist');

app.use(express.static(frontendDist));

// ─── Multer: file uploads ────────────────────────────────────────

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.originalname.endsWith('.csv')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are accepted'));
    }
  },
});

const jsonUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/json' ||
      file.originalname.endsWith('.json')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only JSON files are accepted'));
    }
  },
});

// ─── Shared helpers ──────────────────────────────────────────────

/** Parse sample query params with defaults. */
function getSampleParams(req: express.Request): { sampleFirstN: number; sampleRandomN: number } {
  const sampleFirstN = req.query.sampleFirst ? parseInt(req.query.sampleFirst as string, 10) : 5;
  const sampleRandomN = req.query.sampleRandom ? parseInt(req.query.sampleRandom as string, 10) : 10;
  return { sampleFirstN, sampleRandomN };
}

/** Build the standard JSON response from pipeline result + input metadata. */
function buildResponse(result: Awaited<ReturnType<typeof runPipeline>>, csvData: CsvData) {
  const csvOutput = toCsv(CRM_COLUMNS, result.rows);
  return {
    stats: {
      total: result.stats.total,
      transformed: result.stats.total - result.stats.skipped,
      skipped: result.stats.skipped,
      elapsedMs: result.stats.elapsedMs,
    },
    input: {
      headers: csvData.headers,
      rowCount: csvData.rows.length,
    },
    output: {
      headers: CRM_COLUMNS,
      rowCount: result.rows.length,
      csv: csvOutput,
      rows: result.rows,
    },
    functions: result.functions,
  };
}

/** Run the pipeline and send the response. */
async function handleTransform(csvData: CsvData, req: express.Request, res: express.Response) {
  if (csvData.rows.length === 0) {
    res.status(400).json({ error: 'Input data is empty or has no data rows.' });
    return;
  }

  const { sampleFirstN, sampleRandomN } = getSampleParams(req);

  // Allow injecting a mock LLM response via query param (for testing).
  // The value should be a JSON string of the column functions object.
  // The mock function ignores the prompt and returns this fixed JSON.
  let llmPrompt: ((prompt: string) => Promise<string>) | undefined;
  const llmPromptStr = (req.query.llmPrompt as string) || (req.body?.llmPrompt as string);
  if (llmPromptStr) {
    // Validate it's parseable JSON
    JSON.parse(llmPromptStr);
    llmPrompt = async () => llmPromptStr;
  }

  const result = await runPipeline(csvData, { sampleFirstN, sampleRandomN, llmPrompt });
  res.json(buildResponse(result, csvData));
}

// ─── Health check ────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── POST /transform — CSV file upload ───────────────────────────

app.post('/transform', csvUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded. Use multipart/form-data with field name "file".' });
      return;
    }
    const csvContent = req.file.buffer.toString('utf-8');
    const csvData = parseCsv(csvContent);
    await handleTransform(csvData, req, res);
  } catch (err: any) {
    console.error('Transform error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── POST /transform/csv — CSV text in body ──────────────────────

app.post('/transform/csv', async (req, res) => {
  try {
    let csvContent: string;

    if (typeof req.body === 'string') {
      // text/plain
      csvContent = req.body;
    } else if (req.body && typeof req.body.csv === 'string') {
      // application/json { csv: "..." }
      csvContent = req.body.csv;
    } else {
      res.status(400).json({
        error: 'Send CSV as text/plain body, or as application/json with { "csv": "..." }',
      });
      return;
    }

    const csvData = parseCsv(csvContent);
    await handleTransform(csvData, req, res);
  } catch (err: any) {
    console.error('Transform CSV error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── POST /transform/json — JSON array of flat objects in body ───

app.post('/transform/json', async (req, res) => {
  try {
    const data = req.body;

    if (!Array.isArray(data) || data.length === 0) {
      res.status(400).json({
        error: 'Request body must be a non-empty JSON array of flat objects.',
      });
      return;
    }

    const csvData = parseJson(data);
    await handleTransform(csvData, req, res);
  } catch (err: any) {
    console.error('Transform JSON error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── POST /transform/json-file — JSON file upload ────────────────

app.post('/transform/json-file', jsonUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded. Use multipart/form-data with field name "file".' });
      return;
    }

    const raw = JSON.parse(req.file.buffer.toString('utf-8'));
    if (!Array.isArray(raw) || raw.length === 0) {
      res.status(400).json({
        error: 'JSON file must contain a non-empty array of flat objects.',
      });
      return;
    }

    const csvData = parseJson(raw);
    await handleTransform(csvData, req, res);
  } catch (err: any) {
    console.error('Transform JSON file error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── SPA fallback: serve index.html for any unmatched GET route ──

app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/transform') && req.path !== '/health') {
    res.sendFile(path.join(frontendDist, 'index.html'));
    return;
  }
  next();
});

// ─── Error handling middleware ───────────────────────────────────

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: `Upload error: ${err.message}` });
  } else if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON in request body.' });
  } else if (err.message?.includes('CSV') || err.message?.includes('JSON')) {
    res.status(400).json({ error: err.message });
  } else {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// ─── Start ───────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`CSV-to-CRM server listening on http://localhost:${PORT}`);
  console.log(`  POST /transform              — upload a CSV file`);
  console.log(`  POST /transform/csv          — send CSV text in body`);
  console.log(`  POST /transform/json         — send JSON array in body`);
  console.log(`  POST /transform/json-file    — upload a JSON file`);
  console.log(`  GET  /health                 — health check`);
});
