#!/usr/bin/env node
// Records WHO's live COVID-19 responses as test fixtures.
//
//   node test/fixtures/record-covid.mjs
//
// The tests compare the pipeline's output with figures from the recorded day,
// so after recording again, update the expected figures in test/covid.test.mjs
// and test/update.test.mjs.

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { live, COVID_RECENT_WEEKS } from '../../scripts/lib/sources.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DAY = 86_400_000;
const shiftWeeks = (isoDate, weeks) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + weeks * 7 * DAY).toISOString().slice(0, 10);
const save = (name, rows) => writeFile(join(here, name), `${JSON.stringify({ value: rows })}\n`);
const pick = (rows, keys) => rows.map((row) => Object.fromEntries(keys.map((key) => [key, row[key]])));

const globalCases = await live.covid.weeklyGlobal('cases');
const newest = globalCases.map((row) => String(row.DIM_TIME).slice(0, 10)).sort().pop();
const since = shiftWeeks(newest, -(COVID_RECENT_WEEKS - 1));

for (const measure of ['cases', 'deaths']) {
  const world = measure === 'cases' ? globalCases : await live.covid.weeklyGlobal(measure);
  await save(`covid_weekly_global_${measure}.json`, pick(world, ['DIM_TIME', 'VALUE_NUMERIC']));
  await save(
    `covid_weekly_places_${measure}.json`,
    pick(await live.covid.weeklyPlaces(measure, since), ['DIM_GEO_CODE_M49', 'DIM_TIME', 'VALUE_NUMERIC']),
  );
  // Only the newest week of totals is kept: it is all the pipeline uses.
  const totals = (await live.covid.totals(measure, newest)).filter((row) => String(row.DIM_TIME).slice(0, 10) === newest);
  await save(`covid_totals_${measure}.json`, pick(totals, ['DIM_GEO_CODE_M49', 'DIM_GEO_CODE_TYPE', 'DIM_TIME', 'VALUE_NUMERIC']));
}
await save('covid_loaded.json', pick(await live.covid.loaded(), ['Sys_CommitDateUtc', 'DIM_TIME']));

const ref = (await live.refCountry())
  .filter((c) => c.CODE_ISO_NUMERIC != null)
  .sort((a, b) => a.CODE_ISO_NUMERIC - b.CODE_ISO_NUMERIC);
await save('ref_country.json', pick(ref, ['CODE_ISO_NUMERIC', 'CODE_ISO_2', 'CODE_ISO_3', 'GRP_WHO_REGION', 'NAME_SHORT_EN']));

console.log(`Recorded WHO COVID-19 data up to the week ending ${newest}, and ${ref.length} places.`);
