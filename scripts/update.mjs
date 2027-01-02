#!/usr/bin/env node
// Rebuilds data/covid.json and data/mers.json from the official sources.
//
//   node scripts/update.mjs                      fetch, check, write both files
//   node scripts/update.mjs --only covid         one dataset: covid or mers
//   node scripts/update.mjs --dry-run            fetch and check, write nothing
//   node scripts/update.mjs --fixtures test/fixtures --out-dir /tmp/data --now 2026-12-24T18:00:00Z
//   node scripts/update.mjs --print-urls         show the addresses that are read
//
// Each dataset is updated on its own. When one cannot be read or fails its
// checks, its published file stays as it is and the other is still updated.
// Within a dataset, the case data is required; bulletins and the ECDC risk
// level are best-effort and keep their last published values when unavailable.

import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { live, recorded, URLS, COVID_URLS, COVID_RECENT_WEEKS } from './lib/sources.mjs';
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
import { buildCovid, checkCovid } from './lib/covid.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATASETS = ['covid', 'mers'];
const LABELS = { covid: 'COVID-19', mers: 'MERS' };
const DAY = 86_400_000;

// The data files are offered for download, so their terms travel with them.
const NOTICE =
  'Unofficial copy made automatically by Coronavirus Tracker. It can be late, incomplete or wrong: ' +
  'check the official sources, which prevail. Not medical advice.';
const WHO_TERMS = {
  licence: 'CC BY 4.0, with the WHO terms and conditions for datasets',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  termsUrl: 'https://data.who.int/redirect-pages/footer/learn-more/terms-and-conditions',
};
const CHANGES = {
  mers:
    'Weekly cumulative totals are as published by WHO. Yearly, 90-day and 12-month figures, ' +
    'first, latest and peak weeks and the list of recent cases are calculated by Coronavirus Tracker. ' +
    'WHO does not endorse this file.',
  covid:
    'Weekly counts and cumulative totals are as published by WHO. The 28-day sums, yearly figures, ' +
    'peak weeks, the number of places reporting and the cases not assigned to a place are calculated ' +
    'by Coronavirus Tracker. WHO does not endorse this file.',
};

function parseArgs(argv) {
  const args = { outDir: join(root, 'data'), only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--print-urls') args.printUrls = true;
    else if (a === '--allow-large-change') args.allowLargeChange = true;
    else if (a === '--fixtures') args.fixtures = argv[++i];
    else if (a === '--out-dir') args.outDir = argv[++i];
    else if (a === '--now') args.now = argv[++i];
    else if (a === '--only') {
      args.only = argv[++i];
      if (!DATASETS.includes(args.only)) throw new Error(`--only takes one of: ${DATASETS.join(', ')}`);
    } else throw new Error(`Unknown option: ${a}`);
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

async function loadDate(read) {
  const stamp = (await read())?.[0]?.Sys_CommitDateUtc;
  const time = Date.parse(stamp);
  if (Number.isNaN(time)) throw new Error('WHO load date is missing');
  return new Date(time).toISOString();
}

const withoutCases = ({ cases, ...rest }) => rest;
const shiftWeeks = (isoDate, weeks) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + weeks * 7 * DAY).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// MERS
// ---------------------------------------------------------------------------

async function buildMers({ source, previous, refCountry, checkedAt, allowLargeChange }) {
  const warnings = [];

  // 1. Cases. Required: without them there is nothing to publish.
  const cases = buildCases(await source.series(), refCountry);
  const loaded = await attempt('load-date-unavailable', warnings, () => loadDate(source.loaded));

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
    checkedAt,
    year,
    latestWeek,
    sources: {
      cases: {
        name: 'World Health Organization, MERS-CoV dashboard',
        url: 'https://data.who.int/dashboards/mers',
        ...WHO_TERMS,
        changes: CHANGES.mers,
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

  const result = check({ ...next, countrySum }, previous, { allowLargeChange });
  next.warnings = [...warnings, ...result.warnings];
  return {
    next,
    errors: result.errors,
    checkWarnings: result.warnings,
    summary: [
      `Cases: ${global.cases} in ${global.countries} countries (${global.casesThisYear} in ${year}, ` +
        `${global.casesLast90Days} in the last 90 days)`,
      `Deaths: ${deaths ? `${deaths.value} as of ${deaths.asOf}` : 'not available'}`,
      `Risk: WHO ${whoRisk?.level ?? 'n/a'}, ECDC ${ecdcRisk?.level ?? 'n/a'}`,
    ],
  };
}

// ---------------------------------------------------------------------------
// COVID-19
// ---------------------------------------------------------------------------

async function buildCovidData({ source, previous, refCountry, checkedAt, allowLargeChange }) {
  const warnings = [];
  const covid = source.covid;

  // The world series comes first: its newest week decides which recent weeks to read per place.
  const [globalCases, globalDeaths] = await Promise.all([covid.weeklyGlobal('cases'), covid.weeklyGlobal('deaths')]);
  const newest = globalCases
    .map((row) => String(row?.DIM_TIME ?? '').slice(0, 10))
    .filter((week) => /^\d{4}-\d{2}-\d{2}$/.test(week))
    .sort()
    .pop();
  if (!newest) throw new Error('WHO COVID-19 weekly cases have no readable week');
  const since = shiftWeeks(newest, -(COVID_RECENT_WEEKS - 1));
  const totalsSince = shiftWeeks(newest, -3);

  const [countryCases, countryDeaths, totalCases, totalDeaths] = await Promise.all([
    covid.weeklyPlaces('cases', since),
    covid.weeklyPlaces('deaths', since),
    covid.totals('cases', totalsSince),
    covid.totals('deaths', totalsSince),
  ]);
  const loaded = await attempt('covid-load-date-unavailable', warnings, () => loadDate(covid.loaded));

  const built = buildCovid({
    globalCases, globalDeaths, countryCases, countryDeaths, totalCases, totalDeaths, refCountry,
    recentWeeks: COVID_RECENT_WEEKS,
  });
  const next = {
    schema: 1,
    notice: NOTICE,
    checkedAt,
    year: built.year,
    latestWeek: built.latestWeek,
    recentWeeks: COVID_RECENT_WEEKS,
    sources: {
      cases: {
        name: 'World Health Organization, COVID-19 dashboard',
        url: 'https://data.who.int/dashboards/covid19',
        ...WHO_TERMS,
        changes: CHANGES.covid,
        updated: loaded ?? previous?.sources?.cases?.updated ?? null,
      },
    },
    global: built.global,
    countries: built.countries,
    warnings: [],
  };

  const result = checkCovid(next, previous, { allowLargeChange, now: Date.parse(checkedAt) });
  next.warnings = [...warnings, ...built.warnings, ...result.warnings];
  const g = next.global;
  return {
    next,
    errors: result.errors,
    checkWarnings: [...built.warnings, ...result.warnings],
    summary: [
      `Cases: ${g.cases} in total, ${g.cases28} in the 28 days to ${next.latestWeek} (${g.casesPrev28} in the 28 days before)`,
      `Deaths: ${g.deaths} in total, ${g.deaths28} in the last 28 days (${g.deathsPrev28} before)`,
      `Places: ${g.places}, of which ${g.reporting28} reported in the last 28 days`,
    ],
  };
}

// ---------------------------------------------------------------------------

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.printUrls) {
    const example = '2026-01-04';
    const urls = {
      ...Object.fromEntries(Object.entries(URLS).map(([name, url]) => [`mers ${name}`, url])),
      'covid weekly, world (cases; deaths alike)': COVID_URLS.weeklyGlobal('cases'),
      [`covid weekly, places since ${example}`]: COVID_URLS.weeklyPlaces('cases', example),
      [`covid totals since ${example}`]: COVID_URLS.totals('cases', example),
      'covid loaded': COVID_URLS.loaded(),
    };
    for (const [name, url] of Object.entries(urls)) console.log(`${name}\n  ${url}\n`);
    return;
  }

  const source = args.fixtures ? recorded(args.fixtures) : live;
  const allowLargeChange = args.allowLargeChange || process.env.ALLOW_LARGE_CHANGE === '1';
  const checkedAt = (args.now ? new Date(args.now) : new Date()).toISOString().replace(/\.\d+Z$/, 'Z');
  const refCache = join(args.outDir, 'ref-countries.json');

  // WHO's country list gives names, ISO codes and regions. Its last good copy is kept as a fallback.
  const refWarnings = [];
  let refCountry = await attempt('country-list-unavailable', refWarnings, () => source.refCountry());
  let refFresh = false;
  if (refCountry?.length) {
    refFresh = true;
    refCountry = refCountry
      .filter((c) => c.CODE_ISO_NUMERIC != null)
      .map(({ CODE_ISO_NUMERIC, CODE_ISO_2, CODE_ISO_3, GRP_WHO_REGION, NAME_SHORT_EN }) => ({
        CODE_ISO_NUMERIC, CODE_ISO_2, CODE_ISO_3, GRP_WHO_REGION, NAME_SHORT_EN,
      }))
      .sort((a, b) => a.CODE_ISO_NUMERIC - b.CODE_ISO_NUMERIC);
  } else {
    refCountry = (await readJson(refCache)) ?? [];
  }

  const builders = { covid: buildCovidData, mers: buildMers };
  const done = [];
  const failed = [];
  let written = 0;

  for (const name of DATASETS.filter((d) => !args.only || d === args.only)) {
    const file = join(args.outDir, `${name}.json`);
    const previous = await readJson(file);
    console.log(`\n${LABELS[name]}`);
    try {
      const { next, errors, checkWarnings, summary } = await builders[name]({
        source, previous, refCountry, checkedAt, allowLargeChange,
      });
      next.warnings = [...refWarnings, ...next.warnings];
      for (const w of checkWarnings) note('warning', JSON.stringify(w));
      if (errors.length) {
        for (const e of errors) note('error', e);
        throw new Error('checks failed');
      }

      // GitHub pauses scheduled workflows in repositories with no activity for 60 days,
      // and the data can go unchanged for longer than that. So a file is also
      // committed when its published copy is more than 25 days old.
      const changed = fingerprint(next) !== fingerprint(previous);
      const age = previous?.checkedAt ? Date.parse(next.checkedAt) - Date.parse(previous.checkedAt) : 0;
      const refresh = !changed && age > 25 * DAY;
      console.log(
        [
          ...summary,
          `WHO data loaded: ${next.sources.cases.updated ?? 'unknown'}`,
          `Warnings: ${next.warnings.length}`,
          `Data ${changed ? 'changed' : 'unchanged'} since the last published file`,
        ].join('\n'),
      );
      if (!args.dryRun) {
        await mkdir(args.outDir, { recursive: true });
        await writeFile(file, serialise(next));
        written++;
      }
      done.push({ name, changed, refresh });
    } catch (error) {
      if (error.message !== 'checks failed') note('error', `${LABELS[name]}: ${error.message ?? error}`);
      console.error(`Nothing was written for ${LABELS[name]}. Its published data is unchanged.`);
      failed.push(name);
    }
  }

  if (written && refFresh) await writeFile(refCache, serialise(refCountry));

  const changedNames = done.filter((d) => d.changed).map((d) => LABELS[d.name]);
  const commit = done.some((d) => d.changed || d.refresh);
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `changed=${changedNames.length > 0}\ncommit=${commit}\n` +
        `message=${changedNames.length ? `Update ${changedNames.join(' and ')} data` : 'Refresh data check date'}\n` +
        `failed=${failed.join(',')}\n`,
    );
  }
  if (failed.length) {
    console.error(`\nNot updated: ${failed.map((name) => LABELS[name]).join(', ')}.`);
    if (done.length === 0) process.exitCode = 2;
  }
}

main().catch((error) => {
  note('error', error.message ?? String(error));
  console.error('\nNothing was written. The published data is unchanged.');
  process.exitCode = 1;
});
