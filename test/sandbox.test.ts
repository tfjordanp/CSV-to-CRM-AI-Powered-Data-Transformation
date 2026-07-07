import { describe, it } from 'mocha';
import { expect } from 'chai';
import { compileFunctions, testFunctions } from '../src/sandbox.js';
import type { ColumnFunctions, CsvRow } from '../src/types.js';

describe('compileFunctions', () => {
  const validFunctions: ColumnFunctions = {
    created_at: "(row) => row['date'] || ''",
    name: "(row) => row['full_name'] || row['name'] || ''",
    email: "(row) => row['email'] || ''",
    country_code: "(row) => { const p = row['phone'] || ''; return p.startsWith('+') ? p.slice(0, 3) : ''; }",
    mobile_without_country_code: "(row) => { const p = row['phone'] || ''; return p.startsWith('+') ? p.slice(3) : p; }",
    company: "(row) => row['company'] || row['org'] || ''",
    city: "(row) => row['city'] || ''",
    state: "(row) => row['state'] || ''",
    country: "(row) => row['country'] || ''",
    lead_owner: "(row) => row['owner'] || ''",
    crm_status: "(row) => 'GOOD_LEAD_FOLLOW_UP'",
    crm_note: "(row) => row['notes'] || ''",
    data_source: "(row) => row['source'] || ''",
    possession_time: "(row) => row['possession'] || ''",
    description: "(row) => row['desc'] || ''",
  };

  it('compiles all 15 functions', () => {
    const compiled = compileFunctions(validFunctions);
    expect(compiled).to.have.length(15);
  });

  it('compiled functions return string values', () => {
    const compiled = compileFunctions(validFunctions);
    const row: CsvRow = { full_name: 'Alice', email: 'alice@test.com', phone: '+1234567890' };
    for (const fn of compiled) {
      const result = fn(row);
      expect(typeof result).to.equal('string');
    }
  });

  it('compiled functions extract correct values', () => {
    const compiled = compileFunctions(validFunctions);
    const row: CsvRow = { full_name: 'Alice', email: 'alice@test.com', phone: '+1234567890' };
    expect(compiled[1](row)).to.equal('Alice'); // name
    expect(compiled[2](row)).to.equal('alice@test.com'); // email
    expect(compiled[3](row)).to.equal('+12'); // country_code
    expect(compiled[4](row)).to.equal('34567890'); // mobile_without_country_code
  });

  it('returns empty string for missing values (except hardcoded ones)', () => {
    const compiled = compileFunctions(validFunctions);
    const row: CsvRow = {};
    // crm_status is hardcoded to 'GOOD_LEAD_FOLLOW_UP', so skip it
    for (let i = 0; i < compiled.length; i++) {
      if (i === 10) continue; // crm_status index
      expect(compiled[i](row)).to.equal('');
    }
    expect(compiled[10](row)).to.equal('GOOD_LEAD_FOLLOW_UP');
  });

  it('throws on unsafe function patterns', () => {
    const unsafeFunctions: ColumnFunctions = {
      ...validFunctions,
      name: "(row) => require('fs').readFileSync('/etc/passwd')",
    };
    expect(() => compileFunctions(unsafeFunctions)).to.throw(/Unsafe function pattern detected/);
  });

  it('throws on eval pattern', () => {
    const unsafeFunctions: ColumnFunctions = {
      ...validFunctions,
      email: "(row) => eval(row['code'])",
    };
    expect(() => compileFunctions(unsafeFunctions)).to.throw(/Unsafe function pattern detected/);
  });

  it('throws on process access', () => {
    const unsafeFunctions: ColumnFunctions = {
      ...validFunctions,
      name: "(row) => process.env.SECRET",
    };
    expect(() => compileFunctions(unsafeFunctions)).to.throw(/Unsafe function pattern detected/);
  });

  it('throws on fetch usage', () => {
    const unsafeFunctions: ColumnFunctions = {
      ...validFunctions,
      name: "(row) => fetch('http://evil.com')",
    };
    expect(() => compileFunctions(unsafeFunctions)).to.throw(/Unsafe function pattern detected/);
  });

  it('catches runtime errors and returns empty string', () => {
    const throwingFunctions: ColumnFunctions = {
      ...validFunctions,
      name: "(row) => { throw new Error('oops'); }",
    };
    const compiled = compileFunctions(throwingFunctions);
    const row: CsvRow = { name: 'Alice' };
    expect(compiled[1](row)).to.equal(''); // name column returns empty on error
  });
});

describe('testFunctions', () => {
  const validFunctions: ColumnFunctions = {
    created_at: "(row) => row['date'] || ''",
    name: "(row) => row['name'] || ''",
    email: "(row) => row['email'] || ''",
    country_code: "(row) => row['country_code'] || ''",
    mobile_without_country_code: "(row) => row['phone'] || ''",
    company: "(row) => row['company'] || ''",
    city: "(row) => row['city'] || ''",
    state: "(row) => row['state'] || ''",
    country: "(row) => row['country'] || ''",
    lead_owner: "(row) => row['owner'] || ''",
    crm_status: "(row) => 'GOOD_LEAD_FOLLOW_UP'",
    crm_note: "(row) => row['notes'] || ''",
    data_source: "(row) => row['source'] || ''",
    possession_time: "(row) => row['possession'] || ''",
    description: "(row) => row['desc'] || ''",
  };

  it('returns success for all columns on valid functions', () => {
    const compiled = compileFunctions(validFunctions);
    const results = testFunctions(compiled, { name: 'Alice', email: 'alice@test.com' });
    expect(results).to.have.length(15);
    for (const r of results) {
      expect(r.success).to.be.true;
    }
  });

  it('reports column names correctly', () => {
    const compiled = compileFunctions(validFunctions);
    const results = testFunctions(compiled, {});
    const columns = results.map(r => r.column);
    expect(columns).to.deep.equal([
      'created_at', 'name', 'email', 'country_code', 'mobile_without_country_code',
      'company', 'city', 'state', 'country', 'lead_owner', 'crm_status', 'crm_note',
      'data_source', 'possession_time', 'description',
    ]);
  });
});
