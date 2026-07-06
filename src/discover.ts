import type { CsvRow, ColumnFunctions, CrmColumn, CsvData } from './types.js';
import { CRM_COLUMNS } from './types.js';

/**
 * Build the prompt for the LLM to discover the schema mapping.
 */
export function buildPrompt(headers: string[], sampleRows: CsvRow[]): string {
  const targetSchema = CRM_COLUMNS.map(col => {
    const descriptions: Record<string, string> = {
      created_at: 'Timestamp (must be parseable by new Date())',
      name: 'Full name of the contact',
      email: 'Primary email address',
      country_code: 'Phone country code (e.g., +1, +44, +91)',
      mobile_without_country_code: 'Phone number digits only, without country code',
      company: 'Company or organization name',
      city: 'City name',
      state: 'State or province',
      country: 'Country name',
      lead_owner: 'Assigned sales representative',
      crm_status: 'One of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE',
      crm_note: 'Remarks, follow-up notes, extra emails/phones, any useful info',
      data_source: 'One of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots (or blank if unsure)',
      possession_time: 'Possession or expected close date',
      description: 'Description of the lead or product interest',
    };
    return `  "${col}": ${descriptions[col] || ''}`;
  }).join('\n');

  const sampleRowsStr = sampleRows.map((row, i) => {
    const fields = headers.map(h => `    "${h}": "${(row[h] || '').replace(/"/g, '\\"')}"`).join(',\n');
    return `  Row ${i + 1}: {\n${fields}\n  }`;
  }).join(',\n');

  return `You are a CSV data transformation engine. Your task is to analyze an input CSV and generate JavaScript arrow functions that map each row to a target CRM schema.

=== TARGET SCHEMA ===
You need to produce rows with these 15 columns:
${targetSchema}

=== RULES ===
1. CRM STATUS: Only use one of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE
2. DATA SOURCE: Only use one of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. Leave blank ("") if none match confidently.
3. DATE FORMAT: created_at must be convertible using JavaScript: new Date(value)
4. CRM NOTES: Put remarks, follow-up notes, extra phone numbers, extra email addresses, and any useful information that doesn't fit another field into crm_note
5. MULTIPLE EMAILS: If multiple email addresses exist (pipe-separated), use the first email and append remaining emails into crm_note
6. MULTIPLE PHONES: If multiple mobile numbers exist (pipe-separated), use the first mobile and append remaining numbers into crm_note

=== INPUT CSV ===
Headers: [${headers.map(h => `"${h}"`).join(', ')}]

Sample rows (first 5 + random):
${sampleRowsStr}

=== OUTPUT FORMAT ===
Return ONLY a valid JSON object (no markdown, no code fences). Each key is a target column name, and each value is a JavaScript arrow function string that takes a single parameter "row" (a key-value object of the input row) and returns the value for that column.

The functions must:
- Be robust with fallback chains: try multiple possible input column names
- Handle missing/undefined values gracefully (return empty string "")
- Follow all rules above
- Use ONLY the row parameter (no external variables, no require, no import)
- Be safe to run with new Function('row', fnString)
- Return string values only

Example format:
{"created_at": "(row) => { const v = row['submitted_at'] || ''; const d = new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString().slice(0,19).replace('T',' '); }", "name": "(row) => row['full_name'] || row['Name'] || ''"}`;
}

/**
 * Parse the LLM response into a ColumnFunctions map.
 */
export function parseLlmResponse(response: string): ColumnFunctions {
  // Try to extract JSON from the response (handle markdown code fences)
  let jsonStr = response.trim();

  // Remove markdown code fences if present
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    jsonStr = fenceMatch[1].trim();
  }

  const parsed = JSON.parse(jsonStr) as Record<string, string>;

  // Validate all 15 columns are present
  const result: Partial<ColumnFunctions> = {};
  for (const col of CRM_COLUMNS) {
    if (typeof parsed[col] !== 'string') {
      throw new Error(`Missing or invalid function for column: ${col}`);
    }
    result[col] = parsed[col];
  }

  return result as ColumnFunctions;
}

/**
 * Run schema discovery: build prompt, call LLM, parse response.
 */
export async function discoverSchema(
  csvData: CsvData,
  llmPrompt: (prompt: string) => Promise<string>,
  sampleFirstN = 5,
  sampleRandomN = 10
): Promise<ColumnFunctions> {
  const { headers, rows } = csvData;

  // Sample rows: first N + random N from the rest
  const samples: CsvRow[] = [];
  for (let i = 0; i < Math.min(sampleFirstN, rows.length); i++) {
    samples.push(rows[i]);
  }
  if (rows.length > sampleFirstN) {
    const remaining = rows.slice(sampleFirstN);
    const count = Math.min(sampleRandomN, remaining.length);
    const shuffled = [...remaining].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      samples.push(shuffled[i]);
    }
  }

  const prompt = buildPrompt(headers, samples);
  const response = await llmPrompt(prompt);
  return parseLlmResponse(response);
}
