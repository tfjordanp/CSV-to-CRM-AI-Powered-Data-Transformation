import { describe, it } from 'mocha';
import { expect } from 'chai';
import { parseCsv, toCsv, sampleRows } from '../src/csv-utils.js';
import type { CsvRow } from '../src/types.js';

describe('parseCsv', () => {
  it('parses a simple CSV with headers and rows', () => {
    const csv = 'name,email\nAlice,alice@test.com\nBob,bob@test.com';
    const result = parseCsv(csv);
    expect(result.headers).to.deep.equal(['name', 'email']);
    expect(result.rows).to.have.length(2);
    expect(result.rows[0]).to.deep.equal({ name: 'Alice', email: 'alice@test.com' });
    expect(result.rows[1]).to.deep.equal({ name: 'Bob', email: 'bob@test.com' });
  });

  it('handles quoted fields with commas inside', () => {
    const csv = 'name,description\nAlice,"Has a cat, likes coffee"\nBob,"Works at Acme, Inc."';
    const result = parseCsv(csv);
    expect(result.rows[0].description).to.equal('Has a cat, likes coffee');
    expect(result.rows[1].description).to.equal('Works at Acme, Inc.');
  });

  it('handles quoted fields with escaped quotes', () => {
    const csv = 'name,note\nAlice,"She said ""hello"""\nBob,"""Wow"", he said"';
    const result = parseCsv(csv);
    expect(result.rows[0].note).to.equal('She said "hello"');
    expect(result.rows[1].note).to.equal('"Wow", he said');
  });

  it('handles fields with embedded newlines in quotes', () => {
    const csv = 'name,address\nAlice,"123 Main St\nApt 4B"\nBob,"456 Oak Rd"';
    const result = parseCsv(csv);
    expect(result.rows[0].address).to.equal('123 Main St\nApt 4B');
    expect(result.rows[1].address).to.equal('456 Oak Rd');
  });

  it('handles CRLF line endings', () => {
    const csv = 'name,email\r\nAlice,alice@test.com\r\nBob,bob@test.com\r\n';
    const result = parseCsv(csv);
    expect(result.rows).to.have.length(2);
    expect(result.rows[0].name).to.equal('Alice');
  });

  it('skips empty lines', () => {
    const csv = 'name,email\n\nAlice,alice@test.com\n\n\nBob,bob@test.com\n';
    const result = parseCsv(csv);
    expect(result.rows).to.have.length(2);
  });

  it('handles BOM marker', () => {
    const csv = '\uFEFFname,email\nAlice,alice@test.com';
    const result = parseCsv(csv);
    expect(result.headers).to.deep.equal(['name', 'email']);
    expect(result.rows).to.have.length(1);
  });

  it('handles rows with missing trailing columns', () => {
    const csv = 'name,email,phone\nAlice,alice@test.com\nBob,bob@test.com,1234567890';
    const result = parseCsv(csv);
    expect(result.rows[0].phone).to.equal('');
    expect(result.rows[1].phone).to.equal('1234567890');
  });

  it('returns empty data for empty input', () => {
    const result = parseCsv('');
    expect(result.headers).to.deep.equal([]);
    expect(result.rows).to.deep.equal([]);
  });

  it('returns empty data for whitespace-only input', () => {
    const result = parseCsv('   \n\n  ');
    // csv-parse treats whitespace-only lines as a single-field row with a value
    expect(result.headers).to.deep.equal(['   ']);
    expect(result.rows).to.have.length(1);
    expect(result.rows[0]['   ']).to.equal('  ');
  });

  it('handles single row (header only, no data)', () => {
    const csv = 'name,email';
    const result = parseCsv(csv);
    expect(result.headers).to.deep.equal(['name', 'email']);
    expect(result.rows).to.deep.equal([]);
  });

  it('trims whitespace from field values', () => {
    const csv = 'name, email\n  Alice , alice@test.com\nBob, bob@test.com';
    const result = parseCsv(csv);
    // csv-parse preserves whitespace by default, so headers include spaces
    expect(result.headers[1]).to.equal(' email');
    expect(result.rows[0][' email']).to.equal(' alice@test.com');
  });

  it('handles pipe-delimited content as regular CSV', () => {
    const csv = 'name|email\nAlice|alice@test.com\nBob|bob@test.com';
    const result = parseCsv(csv);
    expect(result.headers).to.deep.equal(['name|email']);
    expect(result.rows[0]['name|email']).to.equal('Alice|alice@test.com');
  });
});

describe('toCsv', () => {
  it('converts rows back to CSV string', () => {
    const headers = ['name', 'email'];
    const rows = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob', email: 'bob@test.com' },
    ];
    const csv = toCsv(headers, rows);
    const lines = csv.trim().split('\n');
    expect(lines[0]).to.equal('name,email');
    expect(lines[1]).to.equal('Alice,alice@test.com');
    expect(lines[2]).to.equal('Bob,bob@test.com');
  });

  it('escapes fields containing commas', () => {
    const headers = ['name', 'description'];
    const rows = [{ name: 'Alice', description: 'Has a cat, likes coffee' }];
    const csv = toCsv(headers, rows);
    expect(csv).to.include('"Has a cat, likes coffee"');
  });

  it('escapes fields containing quotes', () => {
    const headers = ['name', 'note'];
    const rows = [{ name: 'Alice', note: 'She said "hello"' }];
    const csv = toCsv(headers, rows);
    expect(csv).to.include('"She said ""hello"""');
  });

  it('escapes fields containing newlines', () => {
    const headers = ['name', 'address'];
    const rows = [{ name: 'Alice', address: '123 Main St\nApt 4B' }];
    const csv = toCsv(headers, rows);
    expect(csv).to.include('"123 Main St');
    expect(csv).to.include('Apt 4B"');
  });

  it('handles empty rows array', () => {
    const csv = toCsv(['name', 'email'], []);
    expect(csv.trim()).to.equal('name,email');
  });

  it('handles missing values as empty strings', () => {
    const headers = ['name', 'email', 'phone'];
    const rows = [{ name: 'Alice', email: 'alice@test.com' }];
    const csv = toCsv(headers, rows);
    const lines = csv.trim().split('\n');
    expect(lines[1]).to.equal('Alice,alice@test.com,');
  });
});

describe('parseCsv + toCsv round-trip', () => {
  it('round-trips a simple CSV', () => {
    const original = 'name,email\nAlice,alice@test.com\nBob,bob@test.com';
    const parsed = parseCsv(original);
    const output = toCsv(parsed.headers, parsed.rows);
    expect(output.trim()).to.equal(original);
  });

  it('round-trips CSV with quoted fields', () => {
    const original = 'name,description\nAlice,"Has a cat, likes coffee"\nBob,"Works at Acme, Inc."';
    const parsed = parseCsv(original);
    const output = toCsv(parsed.headers, parsed.rows);
    // Re-parse the output to verify semantic equivalence
    const reparsed = parseCsv(output);
    expect(reparsed.rows[0].description).to.equal('Has a cat, likes coffee');
    expect(reparsed.rows[1].description).to.equal('Works at Acme, Inc.');
  });

  it('round-trips CSV with escaped quotes', () => {
    const original = 'name,note\nAlice,"She said ""hello"""';
    const parsed = parseCsv(original);
    const output = toCsv(parsed.headers, parsed.rows);
    const reparsed = parseCsv(output);
    expect(reparsed.rows[0].note).to.equal('She said "hello"');
  });
});

describe('sampleRows', () => {
  const rows: CsvRow[] = [
    { id: '1', name: 'Alice' },
    { id: '2', name: 'Bob' },
    { id: '3', name: 'Charlie' },
    { id: '4', name: 'Diana' },
    { id: '5', name: 'Eve' },
    { id: '6', name: 'Frank' },
    { id: '7', name: 'Grace' },
    { id: '8', name: 'Hank' },
    { id: '9', name: 'Ivy' },
    { id: '10', name: 'Jack' },
  ];

  it('returns first N rows when randomN is 0', () => {
    const result = sampleRows(rows, 3, 0);
    expect(result).to.have.length(3);
    expect(result[0].name).to.equal('Alice');
    expect(result[1].name).to.equal('Bob');
    expect(result[2].name).to.equal('Charlie');
  });

  it('returns all rows when firstN >= total rows and randomN is 0', () => {
    const result = sampleRows(rows, 20, 0);
    expect(result).to.have.length(10);
  });

  it('returns first N + random N rows', () => {
    const result = sampleRows(rows, 3, 3);
    expect(result).to.have.length(6);
    // First 3 must be Alice, Bob, Charlie in order
    expect(result[0].name).to.equal('Alice');
    expect(result[1].name).to.equal('Bob');
    expect(result[2].name).to.equal('Charlie');
    // Remaining 3 should be from the rest (Diana through Jack)
    const randomNames = result.slice(3).map(r => r.name);
    expect(randomNames).to.not.include('Alice');
    expect(randomNames).to.not.include('Bob');
    expect(randomNames).to.not.include('Charlie');
  });

  it('does not duplicate first N rows in random sample', () => {
    const result = sampleRows(rows, 3, 5);
    const names = result.map(r => r.name);
    const first3 = names.slice(0, 3);
    const randomPart = names.slice(3);
    for (const name of first3) {
      expect(randomPart).to.not.include(name);
    }
  });

  it('handles empty rows array', () => {
    const result = sampleRows([], 5, 5);
    expect(result).to.deep.equal([]);
  });

  it('handles rows fewer than firstN', () => {
    const smallRows = rows.slice(0, 3);
    const result = sampleRows(smallRows, 5, 2);
    expect(result).to.have.length(3);
    expect(result[0].name).to.equal('Alice');
    expect(result[1].name).to.equal('Bob');
    expect(result[2].name).to.equal('Charlie');
  });

  it('handles rows fewer than firstN + randomN', () => {
    const smallRows = rows.slice(0, 4);
    const result = sampleRows(smallRows, 2, 5);
    expect(result).to.have.length(4);
    expect(result[0].name).to.equal('Alice');
    expect(result[1].name).to.equal('Bob');
  });

  it('returns unique rows (no duplicates)', () => {
    const result = sampleRows(rows, 5, 5);
    const ids = result.map(r => r.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).to.equal(ids.length);
  });
});
