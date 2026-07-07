import { describe, it } from 'mocha';
import { expect } from 'chai';
import { transformRows, transformRowGenerator } from '../src/transform.js';
import type { CsvRow, CompiledFunction } from '../src/types.js';

/**
 * Create a set of compiled functions that map directly from input columns.
 */
function makeIdentityFunctions(): CompiledFunction[] {
  const fns: CompiledFunction[] = [];
  const columns = ['created_at', 'name', 'email', 'country_code', 'mobile_without_country_code',
    'company', 'city', 'state', 'country', 'lead_owner', 'crm_status', 'crm_note',
    'data_source', 'possession_time', 'description'];
  for (const col of columns) {
    fns.push((row: CsvRow) => row[col] ?? '');
  }
  return fns;
}

describe('transformRows', () => {
  const identityFns = makeIdentityFunctions();

  it('transforms all rows', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob', email: 'bob@test.com' },
    ];
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(2);
    expect(stats.total).to.equal(2);
    expect(stats.skipped).to.equal(0);
  });

  it('skips rows with no email AND no phone', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob' }, // no email, no phone → skipped
    ];
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(1);
    expect(stats.total).to.equal(2);
    expect(stats.skipped).to.equal(1);
  });

  it('keeps rows with email but no phone', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
    ];
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(1);
    expect(stats.skipped).to.equal(0);
  });

  it('keeps rows with phone but no email', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', country_code: '+1', mobile_without_country_code: '5551234' },
    ];
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(1);
    expect(stats.skipped).to.equal(0);
  });

  it('applies compiled functions to each row', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com', company: 'Acme Inc' },
    ];
    const { outputRows } = transformRows(rows, identityFns);
    expect(outputRows[0].name).to.equal('Alice');
    expect(outputRows[0].email).to.equal('alice@test.com');
    expect(outputRows[0].company).to.equal('Acme Inc');
  });

  it('reports elapsedMs as a number', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
    ];
    const { stats } = transformRows(rows, identityFns);
    expect(stats.elapsedMs).to.be.a('number');
    expect(stats.elapsedMs).to.be.at.least(0);
  });

  it('handles empty rows array', () => {
    const { outputRows, stats } = transformRows([], identityFns);
    expect(outputRows).to.deep.equal([]);
    expect(stats.total).to.equal(0);
    expect(stats.skipped).to.equal(0);
  });

  it('handles large number of rows', () => {
    const rows: CsvRow[] = Array.from({ length: 1000 }, (_, i) => ({
      name: `User ${i}`,
      email: `user${i}@test.com`,
    }));
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(1000);
    expect(stats.total).to.equal(1000);
    expect(stats.skipped).to.equal(0);
  });

  it('skips rows with empty email and empty phone fields', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob', email: '', country_code: '', mobile_without_country_code: '' },
      { name: 'Charlie', email: 'charlie@test.com' },
    ];
    const { outputRows, stats } = transformRows(rows, identityFns);
    expect(outputRows).to.have.length(2);
    expect(stats.skipped).to.equal(1);
  });
});

describe('transformRowGenerator', () => {
  const identityFns = makeIdentityFunctions();

  it('yields transformed rows', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob', email: 'bob@test.com' },
    ];
    const results = [...transformRowGenerator(rows, identityFns)];
    expect(results).to.have.length(2);
    expect(results[0].row?.name).to.equal('Alice');
    expect(results[1].row?.name).to.equal('Bob');
  });

  it('yields null for skipped rows', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob' }, // no email, no phone → skipped
    ];
    const results = [...transformRowGenerator(rows, identityFns)];
    expect(results).to.have.length(2);
    expect(results[0].row).to.not.be.null;
    expect(results[1].row).to.be.null;
  });

  it('tracks row index correctly', () => {
    const rows: CsvRow[] = [
      { name: 'Alice', email: 'alice@test.com' },
      { name: 'Bob' },
      { name: 'Charlie', email: 'charlie@test.com' },
    ];
    const results = [...transformRowGenerator(rows, identityFns)];
    expect(results[0].index).to.equal(0);
    expect(results[1].index).to.equal(1);
    expect(results[2].index).to.equal(2);
  });

  it('handles empty iterable', () => {
    const results = [...transformRowGenerator([], identityFns)];
    expect(results).to.deep.equal([]);
  });
});
