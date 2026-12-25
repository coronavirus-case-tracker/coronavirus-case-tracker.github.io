#!/usr/bin/env node
// Rebuilds data/mers.json from the official sources.
//
//   node scripts/update.mjs                  fetch live data and write data/mers.json
//   node scripts/update.mjs --dry-run        fetch and check, write nothing
//   node scripts/update.mjs --fixtures DIR   use recorded responses instead of the network
//   node scripts/update.mjs --print-urls     show the exact requests and exit
//
// If the case data cannot be fetched or fails a check, the script exits with an
// error and leaves the existing file alone, so the site keeps its last good data.
// The other sources are best-effort: when one is unavailable its last published
// value is kept and a warning is recorded in the data file.

import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { live, recorded, URLS } from './lib/sources.mjs';
import {
  buildCases,
  buildBulletins,
  readBulletins,
  latestEcdcUpdate,
  extractEcdcRisk,
  plainText,
  check,
  fingerprint,
} from './lib/transform.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// The data file is offered for download, so its terms travel with it.
const NOTICE =
  'Unofficial copy made automatically by MERS Tracker. It can be late, incomplete or wrong: ' +
  'check the official sources, which prevail. Not medical advice.';
const CASE_DATA_TERMS = {
  licence: 'CC BY 4.0, with the WHO terms and conditions for datasets',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  termsUrl: 'https://data.who.int/redirect-pages/footer/learn-more/terms-and-conditions',
  changes:
    'Weekly cumulative totals are as published by WHO. Yearly, 90-day and 12-month figures, ' +
    'first, latest and peak weeks and the list of recent cases are calculated by MERS Tracker. ' +
    'WHO does not endorse this file.',
};

function parseArgs(argv) {
  const args = { out: join(root, 'data/mers.json') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--print-urls') args.printUrls = true;
    else if (a === '--allow-large-change') args.allowLargeChange = true;
    else if (a === '--fixtures') args.fixtures = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--now') args.now = argv[++i];
    else throw new Error(`Unknown option: ${a}`);
  }
  return args;
}

const inActions = Boolean(process.env.GITHUB_ACTIONS);
const note = (level, message) =>
  console.log(inActions ? `::${level}::${message}` : `${level.toUpperCase()}: ${message}`);

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Pretty JSON with short arrays kept on one line, so diffs stay readable. */
function serialise(data) {
  return (
    JSON.stringify(data, null, 2).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, inner) =>
      `[${inner.replace(/\s*\n\s*/g, ' ')}]`,
    ) + '\n'
  );
}

/** Runs a best-effort step; on failure records a warning and returns null. */
async function attempt(code, warnings, step) {
  try {
    return await step();
  } catch (error) {
    warnings.push({ code, detail: String(error.message ?? error) });
    note('warning', `${code}: ${error.message ?? error}`);
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.printUrls) {
    for (const [name, url] of Object.entries(URLS)) console.log(`${name}\n  ${url}\n`);
    return;
  }

  const source = args.fixtures ? recorded(args.fixtures) : live;
  const previous = await readJson(args.out);
  const refCache = join(dirname(args.out), 'ref-countries.json');
  const warnings = [];

  // 1. Cases. Required: without them there is nothing to publish.
  const rows = await source.series();

  let refCountry = await attempt('country-list-unavailable', warnings, () => source.refCountry());
  if (refCountry?.length) {
    refCountry = refCountry
      .filter((c) => c.CODE_ISO_NUMERIC != null)
      .map(({ CODE_ISO_NUMERIC, CODE_ISO_2, CODE_ISO_3, GRP_WHO_REGION, NAME_SHORT_EN }) => ({
        CODE_ISO_NUMERIC, CODE_ISO_2, CODE_ISO_3, GRP_WHO_REGION, NAME_SHORT_EN,
      }))
      .sort((a, b) => a.CODE_ISO_NUMERIC - b.CODE_ISO_NUMERIC);
  } else {
    refCountry = (await readJson(refCache)) ?? [];
  }

  const cases = buildCases(rows, refCountry);

  const loaded = await attempt('load-date-unavailable', warnings, async () => {
    const stamp = (await source.loaded())?.[0]?.Sys_CommitDateUtc;
    const time = Date.parse(stamp);
    if (Number.isNaN(time)) throw new Error('WHO load date is missing');
    return new Date(time).toISOString();
  });

  // 2. WHO bulletins: list, global deaths, WHO risk level. Best-effort.
  const items = await attempt('bulletins-unavailable', warnings, () => source.bulletins());
  const read = items ? readBulletins(items, cases.global.cases) : { deaths: null, risk: null };
  const bulletins = items ? buildBulletins(items) : (previous?.bulletins ?? []);

  let deaths = read.deaths;
  const lastDeaths = previous?.global?.deaths ?? null;
  if (!deaths) {
    if (items) warnings.push({ code: 'deaths-not-found' });
    deaths = lastDeaths;
  } else if (lastDeaths && deaths.value < lastDeaths.value) {
    warnings.push({ code: 'deaths-lower', found: deaths.value, kept: lastDeaths.value });
    deaths = lastDeaths;
  }

  let whoRisk = read.risk;
  if (!whoRisk) {
    if (items) warnings.push({ code: 'who-risk-not-found' });
    whoRisk = previous?.risk?.who ?? null;
  }

  // 3. ECDC risk level for the EU/EEA. Best-effort.
  let ecdcRisk = await attempt('ecdc-unavailable', warnings, async () => {
    const update = latestEcdcUpdate(await source.ecdcEvent());
    if (!update) throw new Error('No update link found on the ECDC event page');
    const found = extractEcdcRisk(plainText(await source.ecdcUpdate(update.url)));
    if (!found) throw new Error('No risk statement found in the latest ECDC update');
    return { level: found.level, source: update };
  });
  ecdcRisk ??= previous?.risk?.ecdc ?? null;

  // 4. Assemble and check.
  const { countrySum, global, countries, recent, year, latestWeek } = cases;
  const next = {
    schema: 1,
    notice: NOTICE,
    checkedAt: (args.now ? new Date(args.now) : new Date()).toISOString().replace(/\.\d+Z$/, 'Z'),
    year,
    latestWeek,
    sources: {
      cases: {
        name: 'World Health Organization, MERS-CoV dashboard',
        url: 'https://data.who.int/dashboards/mers',
        ...CASE_DATA_TERMS,
        updated: loaded ?? previous?.sources?.cases?.updated ?? null,
      },
    },
    global: { cases: global.cases, deaths, ...withoutCases(global) },
    risk: { who: whoRisk, ecdc: ecdcRisk },
    countries,
    recent,
    bulletins,
    warnings: [],
  };

  const result = check({ ...next, countrySum }, previous, {
    allowLargeChange: args.allowLargeChange || process.env.ALLOW_LARGE_CHANGE === '1',
  });
  next.warnings = [...warnings, ...result.warnings];
  for (const w of result.warnings) note('warning', JSON.stringify(w));

  if (result.errors.length) {
    for (const e of result.errors) note('error', e);
    console.error('\nNothing was written. The published data is unchanged.');
    process.exitCode = 2;
    return;
  }

  // 5. Write.
  // GitHub pauses scheduled workflows in repositories with no activity for 60 days,
  // and MERS data can go unchanged for longer than that. So the file is also
  // committed when the published copy is more than 25 days old.
  const changed = fingerprint(next) !== fingerprint(previous);
  const age = previous?.checkedAt ? Date.parse(next.checkedAt) - Date.parse(previous.checkedAt) : 0;
  const refresh = !changed && age > 25 * 86_400_000;
  console.log(
    [
      `Cases: ${global.cases} in ${global.countries} countries (${global.casesThisYear} in ${year}, ` +
        `${global.casesLast90Days} in the last 90 days)`,
      `Deaths: ${deaths ? `${deaths.value} as of ${deaths.asOf}` : 'not available'}`,
      `Risk: WHO ${whoRisk?.level ?? 'n/a'}, ECDC ${ecdcRisk?.level ?? 'n/a'}`,
      `WHO data loaded: ${next.sources.cases.updated ?? 'unknown'}`,
      `Warnings: ${next.warnings.length}`,
      `Data ${changed ? 'changed' : 'unchanged'} since the last published file`,
    ].join('\n'),
  );

  if (!args.dryRun) {
    await mkdir(dirname(args.out), { recursive: true });
    await writeFile(args.out, serialise(next));
    if (refCountry.length) await writeFile(refCache, serialise(refCountry));
  }
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `changed=${changed}\ncommit=${changed || refresh}\n` +
        `message=${changed ? 'Update MERS data' : 'Refresh data check date'}\n`,
    );
  }
}

function withoutCases({ cases, ...rest }) {
  return rest;
}

main().catch((error) => {
  note('error', error.message ?? String(error));
  console.error('\nNothing was written. The published data is unchanged.');
  process.exitCode = 1;
});
