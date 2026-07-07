import { describe, it, before, after } from 'mocha';
import { expect } from 'chai';
import request from 'supertest';
import { app } from '../src/server.js';
import { CRM_COLUMNS } from '../src/types.js';
import type { ColumnFunctions } from '../src/types.js';

/**
 * Build a mock LLM response JSON string for the given column functions.
 * The mock returns a fixed JSON string regardless of the prompt.
 */
function mockLlmResponse(functions?: Partial<ColumnFunctions>): string {
  const defaults: ColumnFunctions = {
    created_at: "(row) => { const v = row['submitted_at'] || row['date'] || ''; const d = new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString().slice(0,19).replace('T',' '); }",
    name: "(row) => row['name'] || row['full_name'] || ''",
    email: "(row) => { const e = row['email'] || ''; const parts = e.split('|'); return parts[0] || ''; }",
    country_code: "(row) => { const p = (row['phone'] || row['phone_number'] || '').trim(); const m = p.match(/^([+]?\\d{1,3})/); return m ? m[1] : ''; }",
    mobile_without_country_code: "(row) => { const p = (row['phone'] || row['phone_number'] || '').replace(/[^\\d]/g, ''); return p.replace(/^\\d{1,3}/, ''); }",
    company: "(row) => row['company'] || row['company_name'] || ''",
    city: "(row) => row['city'] || ''",
    state: "(row) => row['state'] || ''",
    country: "(row) => row['country'] || ''",
    lead_owner: "(row) => row['lead_owner'] || ''",
    crm_status: "(row) => 'GOOD_LEAD_FOLLOW_UP'",
    crm_note: "(row) => row['notes'] || ''",
    data_source: "(row) => ''",
    possession_time: "(row) => ''",
    description: "(row) => row['description'] || ''",
  };

  const merged = { ...defaults, ...functions };
  return JSON.stringify(merged);
}

// ─── Tests ───────────────────────────────────────────────────────

describe('Express Server', () => {
  let server: any;

  before(() => {
    // Start the server on a random port for testing
    server = app.listen(0);
  });

  after(() => {
    server?.close();
  });

  // ─── Health ─────────────────────────────────────────────────────

  describe('GET /health', () => {
    it('returns status ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('ok');
      expect(res.body.timestamp).to.be.a('string');
    });
  });

  // ─── POST /transform (CSV file upload) ─────────────────────────

  describe('POST /transform', () => {
    it('returns 400 when no file is uploaded', async () => {
      const res = await request(app).post('/transform');
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('No file uploaded');
    });

    it('returns 400 when a non-CSV file is uploaded', async () => {
      const res = await request(app)
        .post('/transform')
        .attach('file', Buffer.from('not a csv'), { filename: 'test.txt', contentType: 'text/plain' });
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('Only CSV files');
    });

    it('transforms a CSV file and returns stats + output', async () => {
      const csvContent = 'name,email,phone\nAlice,alice@test.com,+1-555-0101\nBob,bob@test.com,+1-555-0102';
      const res = await request(app)
        .post('/transform')
        .query({ llmPrompt: mockLlmResponse() })
        .attach('file', Buffer.from(csvContent), { filename: 'test.csv', contentType: 'text/csv' });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(2);
      expect(res.body.stats.transformed).to.equal(2);
      expect(res.body.stats.skipped).to.equal(0);
      expect(res.body.stats.elapsedMs).to.be.a('number');
      expect(res.body.input.headers).to.deep.equal(['name', 'email', 'phone']);
      expect(res.body.input.rowCount).to.equal(2);
      expect(res.body.output.headers).to.deep.equal(CRM_COLUMNS);
      expect(res.body.output.rowCount).to.equal(2);
      expect(res.body.output.csv).to.be.a('string');
      expect(res.body.output.rows).to.have.length(2);
      expect(res.body.functions).to.be.an('object');
      expect(Object.keys(res.body.functions)).to.have.length(15);
    });
  });

  // ─── POST /transform/csv (CSV text in body) ────────────────────

  describe('POST /transform/csv', () => {
    it('returns 400 when body is not CSV text', async () => {
      const res = await request(app)
        .post('/transform/csv')
        .send({ notCsv: true });
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('Send CSV as text/plain');
    });

    it('accepts CSV as text/plain body', async () => {
      const csvContent = 'name,email\nAlice,alice@test.com';
      const res = await request(app)
        .post('/transform/csv')
        .set('Content-Type', 'text/plain')
        .send(csvContent)
        .query({ llmPrompt: mockLlmResponse() });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(1);
      expect(res.body.output.rows[0].name).to.equal('Alice');
    });

    it('accepts CSV as application/json { csv: "..." }', async () => {
      const res = await request(app)
        .post('/transform/csv')
        .send({ csv: 'name,email\nBob,bob@test.com' })
        .query({ llmPrompt: mockLlmResponse() });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(1);
      expect(res.body.output.rows[0].name).to.equal('Bob');
    });

    it('returns 400 for empty CSV', async () => {
      const res = await request(app)
        .post('/transform/csv')
        .set('Content-Type', 'text/plain')
        .send('')
        .query({ llmPrompt: mockLlmResponse() });

      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('empty');
    });
  });

  // ─── POST /transform/json (JSON array in body) ─────────────────

  describe('POST /transform/json', () => {
    it('returns 400 when body is not an array', async () => {
      const res = await request(app)
        .post('/transform/json')
        .send({ notAnArray: true });
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('non-empty JSON array');
    });

    it('returns 400 when array is empty', async () => {
      const res = await request(app)
        .post('/transform/json')
        .send([]);
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('non-empty JSON array');
    });

    it('transforms a JSON array of flat objects', async () => {
      const data = [
        { name: 'Alice', email: 'alice@test.com', phone: '+1-555-0101' },
        { name: 'Bob', email: 'bob@test.com', phone: '+1-555-0102' },
      ];
      const res = await request(app)
        .post('/transform/json')
        .send(data)
        .query({ llmPrompt: mockLlmResponse() });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(2);
      expect(res.body.stats.transformed).to.equal(2);
      expect(res.body.input.headers).to.include.members(['name', 'email', 'phone']);
      expect(res.body.input.rowCount).to.equal(2);
      expect(res.body.output.rows).to.have.length(2);
    });

    it('handles objects with different key sets', async () => {
      const data = [
        { name: 'Alice', email: 'alice@test.com' },
        { name: 'Bob', phone: '+1-555-0102' },
      ];
      const res = await request(app)
        .post('/transform/json')
        .send(data)
        .query({ llmPrompt: mockLlmResponse() });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(2);
      // Both rows should have all keys (missing ones as empty)
      expect(res.body.input.headers).to.include.members(['name', 'email', 'phone']);
    });
  });

  // ─── POST /transform/json-file (JSON file upload) ──────────────

  describe('POST /transform/json-file', () => {
    it('returns 400 when no file is uploaded', async () => {
      const res = await request(app).post('/transform/json-file');
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('No file uploaded');
    });

    it('returns 400 when a non-JSON file is uploaded', async () => {
      const res = await request(app)
        .post('/transform/json-file')
        .attach('file', Buffer.from('not json'), { filename: 'test.txt', contentType: 'text/plain' });
      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('Only JSON files');
    });

    it('transforms a JSON file upload', async () => {
      const data = [
        { name: 'Charlie', email: 'charlie@test.com', phone: '+1-555-0103' },
      ];
      const res = await request(app)
        .post('/transform/json-file')
        .query({ llmPrompt: mockLlmResponse() })
        .attach('file', Buffer.from(JSON.stringify(data)), { filename: 'data.json', contentType: 'application/json' });

      expect(res.status).to.equal(200);
      expect(res.body.stats.total).to.equal(1);
      expect(res.body.output.rows[0].name).to.equal('Charlie');
    });

    it('returns 400 when JSON file contains a non-array', async () => {
      const res = await request(app)
        .post('/transform/json-file')
        .query({ llmPrompt: mockLlmResponse() })
        .attach('file', Buffer.from(JSON.stringify({ not: 'array' })), { filename: 'bad.json', contentType: 'application/json' });

      expect(res.status).to.equal(400);
      expect(res.body.error).to.include('non-empty array');
    });
  });

  // ─── Error handling ────────────────────────────────────────────

  describe('Error handling', () => {
    it('returns 500 when the pipeline throws', async () => {
      // Pass an invalid mock response (not valid JSON for column functions)
      const res = await request(app)
        .post('/transform/csv')
        .set('Content-Type', 'text/plain')
        .send('name,email\nAlice,alice@test.com')
        .query({ llmPrompt: 'not valid json at all' });

      expect(res.status).to.equal(500);
      expect(res.body.error).to.be.a('string');
    });
  });
});
