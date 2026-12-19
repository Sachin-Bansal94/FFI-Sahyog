export const CSV_COLUMNS = [
  'name',
  'phone',
  'blood_group',
  'donation_date',
  'category',
  'locality',
  'consent',
] as const;
/** Minimal RFC-4180-style CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (q) throw Error('Unclosed quotation mark in CSV');
  row.push(cur);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

export const REQUIRED_CAMP_COLUMNS = CSV_COLUMNS.slice(0, 3);
const aliases = new Map([
  ['donor_name', 'name'],
  ['full_name', 'name'],
  ['mobile', 'phone'],
  ['mobile_number', 'phone'],
  ['phone_number', 'phone'],
  ['bloodgroup', 'blood_group'],
  ['date_of_donation', 'donation_date'],
  ['donor_category', 'category'],
]);

export function readCampCsv(text: string) {
  if (text.length > 1_500_000) throw Error('CSV exceeds 1.5 million characters.');
  const rows = parseCsv(text);
  if (rows.length < 2) throw Error('Include a header and at least one donor.');
  if (rows.length > 2001) throw Error('Import up to 2,000 rows at a time.');
  const header = rows[0]!.map((value, i) => {
    const key = value.trim().toLowerCase().replace(/[ -]+/g, '_');
    const column = aliases.get(key) ?? key;
    if (!CSV_COLUMNS.some((c) => c === column))
      throw Error('Unknown column ' + (i + 1) + '. Rename or remove it using the template.');
    return column;
  });
  const duplicate = header.find((key, i) => header.indexOf(key) !== i);
  if (duplicate) throw Error('Duplicate column: ' + duplicate);
  const missing = REQUIRED_CAMP_COLUMNS.filter((key) => !header.includes(key));
  if (missing.length) throw Error('Missing required columns: ' + missing.join(', '));
  return { header, rows };
}
