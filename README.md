# CSV → CRM: AI-Powered Data Transformation

Transform arbitrary CSV files into a standardized CRM schema using LLM-powered schema discovery. The system automatically detects the LLM provider from your API key (DeepSeek, Anthropic Claude, or Google Gemini), analyzes your CSV structure, generates JavaScript mapping functions, and transforms every row into a 15-column CRM format.

## Features

- **🤖 LLM-Powered Schema Discovery** — Automatically maps any CSV columns to a target CRM schema using AI
- **🔌 Multi-Provider Support** — Works with DeepSeek, Anthropic Claude, and Google Gemini (auto-detected from API key prefix)
- **📊 Interactive Web UI** — Drag-and-drop upload, virtualized table preview, dark mode, responsive design
- **🖥️ CLI Tool** — Process CSV files from the command line with detailed output options
- **🌐 REST API** — Express server with multiple input formats (CSV file, CSV text, JSON, JSON file)
- **🔒 Sandboxed Execution** — Generated JS functions are safety-checked and run in isolated try/catch wrappers
- **📦 Library Mode** — Import `runPipeline()` directly in your Node.js projects

## Target CRM Schema

| Column | Description |
|--------|-------------|
| `created_at` | Timestamp (YYYY-MM-DD HH:mm:ss) |
| `name` | Contact full name |
| `email` | Primary email address |
| `country_code` | Phone country code (e.g., +1, +44, +91) |
| `mobile_without_country_code` | Phone number without country code |
| `company` | Company/organization name |
| `city` | City |
| `state` | State/province |
| `country` | Country |
| `lead_owner` | Assigned sales rep/lead owner |
| `crm_status` | CRM status (GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE) |
| `crm_note` | CRM note (extra emails/phones appended here) |
| `data_source` | Data source identifier |
| `possession_time` | Possession/expected close time |
| `description` | Description |

## Quick Start

### Prerequisites

- Node.js 20+
- An API key from one of: [DeepSeek](https://platform.deepseek.com/), [Anthropic](https://console.anthropic.com/), or [Google AI Studio](https://aistudio.google.com/)

### 1. Install

```bash
git clone <repo-url>
cd GrowEasy-AbritraryCSV-To-CRM-CSV
npm install
cd frontend && npm install && cd ..
```

### 2. Configure API Key

Copy the example env file and add your API key:

```bash
cp .env.example .env
```

Edit `.env` and set one of these:

```env
DEEPSEEK_API_KEY=sk-your-deepseek-api-key
# or
OPENAI_API_KEY=sk-your-openai-api-key
# or
ANTHROPIC_API_KEY=sk-ant-your-anthropic-api-key
# or
GEMINI_API_KEY=your-gemini-api-key
```

The provider is auto-detected from the key prefix:
- `sk-*` → DeepSeek (`deepseek-chat`)
- `sk-ant-*` → Anthropic Claude (`claude-sonnet-4-20250514`)
- `AIza*` → Google Gemini (`gemini-2.0-flash`)

### 3. Run the CLI

```bash
# Process a CSV file (outputs transformed CSV to stdout)
npm run cli -- test-data/input/01-facebook-leads.csv

# Show generated functions and prompt
npm run cli -- test-data/input/01-facebook-leads.csv --show-functions --show-prompt

# Save output to a file
npm run cli -- test-data/input/01-facebook-leads.csv --output output.csv

# Run all test scenarios
npm run cli:all
```

### 4. Start the Web UI

```bash
# Terminal 1: Start the backend server
npm run server

# Terminal 2: Start the frontend dev server
npm run frontend:dev
```

Then open `http://localhost:5173` in your browser.

For production, build the frontend and serve it from the backend:

```bash
npm run frontend:build
npm run server
# Open http://localhost:3000
```

## Environment Variables

### Backend (root `.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DEEPSEEK_API_KEY` | One of these | — | DeepSeek API key (prefix: `sk-`) |
| `OPENAI_API_KEY` | One of these | — | OpenAI API key (prefix: `sk-`) |
| `ANTHROPIC_API_KEY` | One of these | — | Anthropic API key (prefix: `sk-ant-`) |
| `GEMINI_API_KEY` | One of these | — | Google Gemini API key (prefix: `AIza`) |
| `PORT` | No | `3000` | Server port |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_API_BASE` | No | (empty — relative URLs) | Backend API URL. Leave empty when frontend is served by the same origin (Express in production, Vite proxy in dev). Set to an absolute URL only if the backend is on a different origin. |

## Usage

### CLI

```bash
npx tsx src/cli.ts <input.csv> [options]

Options:
  --sample-first <n>    Number of initial rows to sample (default: 5)
  --sample-random <n>   Number of random rows to sample (default: 10)
  --api-key <key>       API key (overrides .env and environment variables)
  --output <file>       Write transformed CSV to file (default: stdout)
  --show-functions      Print the generated column functions
  --show-sample         Print the sampled rows used for schema discovery
  --show-prompt         Print the prompt sent to the LLM
  --help                Show this help message
```

### REST API

The server provides four input endpoints:

```bash
# Upload a CSV file
curl -X POST -F "file=@input.csv" http://localhost:3000/transform

# Send CSV text in body
curl -X POST -H "Content-Type: text/plain" -d "name,email\nJohn,john@example.com" http://localhost:3000/transform/csv

# Send JSON array
curl -X POST -H "Content-Type: application/json" -d '[{"name":"John","email":"john@example.com"}]' http://localhost:3000/transform/json

# Upload a JSON file
curl -X POST -F "file=@data.json" http://localhost:3000/transform/json-file

# Health check
curl http://localhost:3000/health
```

All endpoints return:

```json
{
  "stats": {
    "total": 100,
    "transformed": 98,
    "skipped": 2,
    "elapsedMs": 4523
  },
  "input": {
    "headers": ["Name", "Email", "Phone"],
    "rowCount": 100
  },
  "output": {
    "headers": ["created_at", "name", "email", ...],
    "rowCount": 98,
    "csv": "created_at,name,email,...\n...",
    "rows": [...]
  },
  "functions": {
    "name": "(row) => row['Name'] || row['full_name'] || ''",
    ...
  }
}
```

### Library (Node.js)

```typescript
import { runPipeline, parseCsv, toCsv, CRM_COLUMNS } from './src/index.js';
import type { CsvData, PipelineConfig } from './src/types.js';

// Parse your CSV
const csvData = parseCsv(csvString);

// Run the pipeline
const result = await runPipeline(csvData, {
  apiKey: 'sk-...',           // optional — reads .env / env vars if omitted
  sampleFirstN: 5,            // optional — default 5
  sampleRandomN: 10,          // optional — default 10
});

console.log(result.stats);
// { total: 100, skipped: 2, elapsedMs: 4523 }

console.log(result.rows);
// Array of 15-column CRM rows

// Convert back to CSV
const csvOutput = toCsv(CRM_COLUMNS, result.rows);
```

## Project Structure

```
├── src/
│   ├── index.ts          # Pipeline orchestrator (main entry point)
│   ├── cli.ts            # CLI tool
│   ├── server.ts         # Express REST API server
│   ├── deepseek.ts       # LLM driver (provider detection + prompt)
│   ├── discover.ts       # Schema discovery (prompt builder + LLM response parser)
│   ├── transform.ts      # Row transformation engine
│   ├── sandbox.ts        # Safe JS function compilation & testing
│   ├── csv-utils.ts      # CSV/JSON parsing & serialization
│   └── types.ts          # TypeScript types & constants
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Main app with step-based workflow
│   │   ├── components/
│   │   │   ├── UploadZone.tsx     # Drag-and-drop CSV upload
│   │   │   ├── VirtualTable.tsx   # Virtualized table (100k+ rows)
│   │   │   ├── StatsCard.tsx      # Transformation statistics
│   │   │   ├── ConfirmBar.tsx     # Confirm + progress bar
│   │   │   └── StepIndicator.tsx  # 4-step workflow indicator
│   │   └── index.css             # Global styles + scrollbars
│   └── ...
├── test/
│   ├── csv-utils.test.ts
│   ├── discover.test.ts
│   ├── sandbox.test.ts
│   ├── server.test.ts
│   └── transform.test.ts
├── test-data/
│   ├── input/             # 7 test CSV files (various formats)
│   └── expected-output/   # Expected CRM output for each
├── .env.example           # Backend environment variables
├── frontend/.env.example  # Frontend environment variables
└── package.json
```

## Test Data

The `test-data/` directory includes 7 diverse CSV formats:

| # | File | Source | Challenges |
|---|------|--------|------------|
| 1 | `01-facebook-leads.csv` | Facebook Lead Ads | US phone format |
| 2 | `02-google-ads.csv` | Google Ads Lead Form | UK phone (+44), location parsing |
| 3 | `03-real-estate-crm.csv` | Real Estate CRM Export | Indian phone (+91), custom status mapping |
| 4 | `04-excel-sales-report.csv` | Excel Sales Report | Combined location string, international phones |
| 5 | `05-marketing-agency.csv` | Marketing Agency CSV | No location data |
| 6 | `06-manual-spreadsheet.csv` | Manual Spreadsheet | Indian phone without + prefix |
| 7 | `07-edge-cases.csv` | Edge Cases | Multiple emails/phones, missing data, German format |

Run all test scenarios:

```bash
npm run cli:all
```

## Running Tests

```bash
npm test
```

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run server` | Start the backend API server |
| `npm run cli -- <file>` | Run the CLI tool |
| `npm run frontend:dev` | Start the frontend dev server (Vite) |
| `npm run frontend:build` | Build the frontend for production |
| `npm run frontend:preview` | Preview the production frontend build |
| `npm test` | Run all tests (Mocha) |
| `npm run build` | Compile TypeScript |

## How It Works

1. **Upload** — CSV file is parsed into headers + rows
2. **Sample** — First N + random N rows are sampled for schema discovery
3. **Discover** — A prompt describing the target schema and sample rows is sent to the LLM, which returns JavaScript arrow functions for each of the 15 CRM columns
4. **Sandbox** — The generated functions are safety-checked (no `require`, `eval`, `process`, etc.) and compiled into runnable functions
5. **Test** — Functions are tested on the first row to catch errors early
6. **Transform** — Every row is passed through the compiled functions; rows without both email and phone are skipped
7. **Output** — Transformed CRM rows are returned as JSON or CSV

## License

MIT
