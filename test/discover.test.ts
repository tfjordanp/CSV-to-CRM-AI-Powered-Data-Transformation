import { describe, it } from 'mocha';
import { expect } from 'chai';
import { buildPrompt, parseLlmResponse } from '../src/discover.js';
import type { CsvRow } from '../src/types.js';

describe('buildPrompt', () => {
  const headers = ['Full Name', 'Email Address', 'Phone'];
  const sampleRows: CsvRow[] = [
    { 'Full Name': 'Alice', 'Email Address': 'alice@test.com', Phone: '+1234567890' },
    { 'Full Name': 'Bob', 'Email Address': 'bob@test.com', Phone: '+9876543210' },
  ];

  it('includes target schema columns in the prompt', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('created_at');
    expect(prompt).to.include('name');
    expect(prompt).to.include('email');
    expect(prompt).to.include('country_code');
    expect(prompt).to.include('mobile_without_country_code');
    expect(prompt).to.include('company');
    expect(prompt).to.include('city');
    expect(prompt).to.include('state');
    expect(prompt).to.include('country');
    expect(prompt).to.include('lead_owner');
    expect(prompt).to.include('crm_status');
    expect(prompt).to.include('crm_note');
    expect(prompt).to.include('data_source');
    expect(prompt).to.include('possession_time');
    expect(prompt).to.include('description');
  });

  it('includes input headers in the prompt', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('"Full Name"');
    expect(prompt).to.include('"Email Address"');
    expect(prompt).to.include('"Phone"');
  });

  it('includes sample row data in the prompt', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('Alice');
    expect(prompt).to.include('alice@test.com');
    expect(prompt).to.include('Bob');
    expect(prompt).to.include('bob@test.com');
  });

  it('includes CRM status rules', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('GOOD_LEAD_FOLLOW_UP');
    expect(prompt).to.include('DID_NOT_CONNECT');
    expect(prompt).to.include('BAD_LEAD');
    expect(prompt).to.include('SALE_DONE');
  });

  it('includes data source rules', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('leads_on_demand');
    expect(prompt).to.include('meridian_tower');
    expect(prompt).to.include('eden_park');
    expect(prompt).to.include('varah_swamy');
    expect(prompt).to.include('sarjapur_plots');
  });

  it('includes output format instructions', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('Return ONLY a valid JSON object');
    expect(prompt).to.include('no markdown, no code fences');
  });

  it('escapes double quotes in sample row values', () => {
    const rowsWithQuotes: CsvRow[] = [
      { 'Full Name': 'Alice "Ali" Smith', 'Email Address': 'ali@test.com', Phone: '' },
    ];
    const prompt = buildPrompt(headers, rowsWithQuotes);
    expect(prompt).to.include('Alice \\"Ali\\" Smith');
  });

  it('handles empty sample rows', () => {
    const prompt = buildPrompt(headers, []);
    expect(prompt).to.include('Sample rows (first 5 + random):');
    expect(prompt).to.not.include('Row 1');
  });

  it('numbers sample rows sequentially', () => {
    const prompt = buildPrompt(headers, sampleRows);
    expect(prompt).to.include('Row 1');
    expect(prompt).to.include('Row 2');
  });
});

describe('parseLlmResponse', () => {
  const validJson = JSON.stringify({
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
  });

  it('parses a valid JSON response', () => {
    const result = parseLlmResponse(validJson);
    expect(result.created_at).to.equal("(row) => row['date'] || ''");
    expect(result.name).to.equal("(row) => row['name'] || ''");
    expect(result.email).to.equal("(row) => row['email'] || ''");
  });

  it('strips markdown code fences', () => {
    const fenced = '```json\n' + validJson + '\n```';
    const result = parseLlmResponse(fenced);
    expect(result.created_at).to.equal("(row) => row['date'] || ''");
  });

  it('strips markdown code fences without language tag', () => {
    const fenced = '```\n' + validJson + '\n```';
    const result = parseLlmResponse(fenced);
    expect(result.created_at).to.equal("(row) => row['date'] || ''");
  });

  it('throws if a column is missing', () => {
    const incomplete = JSON.stringify({
      created_at: "(row) => row['date'] || ''",
      name: "(row) => row['name'] || ''",
    });
    expect(() => parseLlmResponse(incomplete)).to.throw(/Missing or invalid function for column/);
  });

  it('throws if a column value is not a string', () => {
    const badType = JSON.stringify({
      created_at: 123,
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
    });
    expect(() => parseLlmResponse(badType)).to.throw(/Missing or invalid function for column/);
  });

  it('throws on invalid JSON', () => {
    expect(() => parseLlmResponse('not json')).to.throw();
  });

  it('throws on empty string', () => {
    expect(() => parseLlmResponse('')).to.throw();
  });
});
