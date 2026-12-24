// Rebuilds relay_mers.json from who-country-steps.txt.
//
// who-country-steps.txt is a compact record of WHO's cumulative MERS case series
// as published on 21 December 2026: for each country (UN M49 code), every week
// (YYMMDD, week ending) in which the cumulative total changed, with the new total.
// The global series is the sum of the country series; its SHA-256 is checked
// against the digest of WHO's own global series taken at the same time.

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const LATEST_WEEK = '2026-12-27';
const WHO_GLOBAL_SHA256 = 'ac84bad261435bfa7866c5fccce0fec1f450fd9aa42bbc0a085a7d9c03f481c1';

const iso = (yymmdd) => `20${yymmdd.slice(0, 2)}-${yymmdd.slice(2, 4)}-${yymmdd.slice(4, 6)}`;
const compact = (date) => date.slice(2).replaceAll('-', '');

const countries = readFileSync(join(here, 'who-country-steps.txt'), 'utf8')
  .trim()
  .split(';')
  .map((part) => {
    const [m49, steps] = part.split(':');
    return {
      m49,
      steps: steps.split(',').map((s) => {
        const [date, value] = s.split('=');
        return [iso(date), Number(value)];
      }),
    };
  });

const rows = [];
const row = (m49, type, week, value) =>
  rows.push({ DIM_GEO_CODE_M49: m49, DIM_GEO_CODE_TYPE: type, DIM_TIME: week, VALUE_NUMERIC: value });

const weeks = [...new Set(countries.flatMap((c) => c.steps.map((s) => s[0])))].sort();
const globalSteps = [];
let last = 0;
for (const week of weeks) {
  let total = 0;
  for (const c of countries) {
    let value = 0;
    for (const [w, v] of c.steps) if (w <= week) value = v;
    total += value;
  }
  if (total !== last) globalSteps.push([week, total]);
  last = total;
}

const digest = createHash('sha256')
  .update(`001:${globalSteps.map(([w, v]) => `${compact(w)}=${v}`).join(',')}`)
  .digest('hex');
if (digest !== WHO_GLOBAL_SHA256) {
  throw new Error(`Global series does not match WHO's: ${digest}`);
}

for (const [week, value] of globalSteps) row('001', 'GLOBAL', week, value);
row('001', 'GLOBAL', LATEST_WEEK, last);
for (const c of countries) {
  for (const [week, value] of c.steps) row(c.m49, 'COUNTRY', week, value);
  row(c.m49, 'COUNTRY', LATEST_WEEK, c.steps.at(-1)[1]);
}

writeFileSync(join(here, 'relay_mers.json'), JSON.stringify({ value: rows }) + '\n');
console.log(`relay_mers.json: ${rows.length} rows, global total ${last}, digest verified`);
