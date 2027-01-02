// COVID-19: the transform on small made-up inputs, then on WHO data recorded on 25 December 2026.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { weeklySeries, buildCovid, checkCovid, COVID_LIMITS } from '../scripts/lib/covid.mjs';

const fixtures = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const rows = (name) => JSON.parse(readFileSync(join(fixtures, name), 'utf8')).value;

const week = (n) => new Date(Date.UTC(2026, 0, 4) + n * 7 * 86_400_000).toISOString().slice(0, 10);
const world = (values) => values.map((value, n) => ({ DIM_TIME: week(n), VALUE_NUMERIC: value }));
const place = (m49, reports) => Object.entries(reports).map(([n, value]) => ({ DIM_GEO_CODE_M49: m49, DIM_TIME: week(Number(n)), VALUE_NUMERIC: value }));
const total = (m49, value, n = 9, type = 'COUNTRY') => ({ DIM_GEO_CODE_M49: m49, DIM_GEO_CODE_TYPE: type, DIM_TIME: week(n), VALUE_NUMERIC: value });
const ref = [
  { CODE_ISO_NUMERIC: 40, CODE_ISO_2: 'AT', CODE_ISO_3: 'AUT', GRP_WHO_REGION: '956', NAME_SHORT_EN: 'Austria' },
  { CODE_ISO_NUMERIC: 380, CODE_ISO_2: 'IT', CODE_ISO_3: 'ITA', GRP_WHO_REGION: '956', NAME_SHORT_EN: 'Italy' },
];

function small() {
  return buildCovid({
    // ten weeks; the last four add up to 100 cases and 6 deaths, the four before to 40 and 4
    globalCases: world([5, 5, 10, 10, 10, 10, 10, 20, 30, 40]),
    globalDeaths: world([0, 0, 1, 1, 1, 1, 0, 1, 2, 3]),
    countryCases: [...place('040', { 2: 4, 6: 0, 7: 5, 9: 25 }), ...place('380', { 4: 7 })],
    countryDeaths: place('040', { 9: 2 }),
    totalCases: [total('040', 100), total('380', 40), total('412', 5), total('040', 90, 8), total('001', 150, 9, 'GLOBAL'), total('953', 999, 9, 'WHOREGION')],
    totalDeaths: [total('040', 4), total('380', 2), total('001', 10, 9, 'GLOBAL')],
    refCountry: ref,
  });
}

test('a weekly series is made unbroken, and its gaps are reported', () => {
  const series = weeklySeries([{ DIM_TIME: week(2), VALUE_NUMERIC: 7 }, { DIM_TIME: week(0), VALUE_NUMERIC: 3 }, { DIM_TIME: `${week(3)}T00:00:00Z`, VALUE_NUMERIC: null }]);
  assert.deepEqual(series, { from: week(0), values: [3, 0, 7, 0], gaps: [week(1)] });
  assert.throws(() => weeklySeries([]), /is empty/);
  assert.throws(() => weeklySeries([{ DIM_TIME: 'soon', VALUE_NUMERIC: 1 }]), /unreadable week/);
  assert.throws(() => weeklySeries([{ DIM_TIME: week(0), VALUE_NUMERIC: 'many' }]), /unreadable value/);
  assert.throws(() => weeklySeries([{ DIM_TIME: week(0), VALUE_NUMERIC: 1 }, { DIM_TIME: week(0), VALUE_NUMERIC: 2 }]), /two different values/);
  assert.throws(() => weeklySeries([{ DIM_TIME: '2026-01-04', VALUE_NUMERIC: 1 }, { DIM_TIME: '2026-01-13', VALUE_NUMERIC: 2 }]), /whole weeks/);
});

test('28-day figures are the four newest weeks and the four before them', () => {
  const { global, latestWeek, year } = small();
  assert.equal(latestWeek, week(9));
  assert.equal(year, 2026);
  assert.deepEqual([global.cases28, global.casesPrev28, global.deaths28, global.deathsPrev28], [100, 40, 6, 4]);
  assert.deepEqual(global.peakWeek, { week: week(9), cases: 40 });
  assert.deepEqual(global.byYear, { 2026: { cases: 150, deaths: 10 } });
  assert.deepEqual(global.weekly, { from: week(0), cases: [5, 5, 10, 10, 10, 10, 10, 20, 30, 40], deaths: [0, 0, 1, 1, 1, 1, 0, 1, 2, 3] });
});

test('a place that sent no report is not shown as zero', () => {
  const { countries, global } = small();
  const [austria, italy, kosovo] = ['040', '380', '412'].map((m49) => countries.find((c) => c.m49 === m49));
  // Austria reported in weeks 6, 7 and 9 (30 cases, one report of zero among them) and in week 2 (4 cases).
  assert.deepEqual([austria.cases28, austria.casesPrev28, austria.deaths28, austria.deathsPrev28, austria.lastReport], [30, 4, 2, null, week(9)]);
  // Italy last reported in week 4: nothing in the last four weeks.
  assert.deepEqual([italy.cases28, italy.casesPrev28, italy.deaths28, italy.lastReport], [null, 7, null, week(4)]);
  assert.deepEqual([kosovo.cases28, kosovo.lastReport, kosovo.deaths], [null, null, null]);
  // Weekly cases for the small charts: oldest week first, null where nothing was reported,
  // a reported zero kept as zero, and no list at all for a place that sent nothing.
  assert.deepEqual(austria.weekly, [null, null, 4, null, null, null, 0, 5, null, 25]);
  assert.deepEqual(italy.weekly, [null, null, null, null, 7, null, null, null, null, null]);
  assert.equal('weekly' in kosovo, false);
  assert.deepEqual([global.places, global.reporting28, global.withCases28], [3, 1, 1]);
  // Sorted by recent cases, places without a report last.
  assert.deepEqual(countries.map((c) => c.m49), ['040', '380', '412']);
});

test('totals use the newest week, name places WHO\'s list lacks, and keep what belongs to no place', () => {
  const { countries, global, warnings } = small();
  assert.equal(countries.find((c) => c.m49 === '040').cases, 100);
  assert.deepEqual(
    countries.map(({ name, iso2, region }) => [name, iso2, region]),
    [['Austria', 'AT', 'EUR'], ['Italy', 'IT', 'EUR'], ['Kosovo', 'XK', 'EUR']],
  );
  assert.deepEqual([global.cases, global.deaths], [150, 10]);
  assert.deepEqual(global.unassigned, { cases: 5, deaths: 4 });
  assert.deepEqual(warnings, []);
});

test('disagreements inside WHO\'s data are reported, not hidden', () => {
  const built = buildCovid({
    globalCases: world([1, 2, 3]),
    globalDeaths: [{ DIM_TIME: week(1), VALUE_NUMERIC: 1 }],
    countryCases: [],
    countryDeaths: [],
    totalCases: [total('040', 9, 1), total('001', 9, 1, 'GLOBAL')],
    totalDeaths: [total('001', 1, 1, 'GLOBAL')],
    refCountry: ref,
  });
  assert.deepEqual(built.global.weekly.deaths, [0, 1, 0]);
  assert.deepEqual(built.warnings.map((w) => w.code), ['covid-weekly-sum', 'covid-totals-behind']);
  assert.throws(() => buildCovid({ globalCases: world([1]), globalDeaths: world([0]), totalCases: [], totalDeaths: [] }), /list no places/);
});

test('the checks stop broken or implausible data', () => {
  const next = { latestWeek: week(9), countries: small().countries, global: small().global };
  const loose = { ...COVID_LIMITS, minWeeks: 5, minPlaces: 2 };
  const now = Date.parse(`${week(11)}T00:00:00Z`);

  assert.deepEqual(checkCovid(next, null, { now, limits: loose }), { errors: [], warnings: [] });
  assert.deepEqual(
    checkCovid(next, null, { now }).errors.map((e) => e.replace(/\d+/g, 'N')),
    ['COVID-N: the weekly series has N weeks; at least N are expected.', 'COVID-N: only N places are listed; at least N are expected.'],
  );
  assert.deepEqual(checkCovid(next, null, { now: now + 60 * 86_400_000, limits: loose }).warnings.map((w) => w.code), ['covid-data-old']);

  const dropped = checkCovid(next, { global: { cases: 200, deaths: 10 } }, { now, limits: loose });
  assert.match(dropped.errors[0], /global cases fell from 200 to 150/);
  assert.deepEqual(checkCovid(next, { global: { cases: 200, deaths: 10 } }, { now, limits: loose, allowLargeChange: true }).errors, []);
  // WHO revises past weeks: a small fall is accepted.
  assert.deepEqual(checkCovid({ ...next, global: { ...next.global, cases: 100_000 } }, { global: { cases: 100_300, deaths: 10 } }, { now, limits: loose }).errors, []);
  const jumped = checkCovid({ ...next, global: { ...next.global, cases: 9_000_000 } }, { global: { cases: 100, deaths: 10 } }, { now, limits: loose });
  assert.match(jumped.errors[0], /rose from 100 to 9000000/);
  assert.match(checkCovid({ ...next, global: { ...next.global, deaths: 151 } }, null, { now, limits: loose }).errors[0], /deaths exceed cases/);
});

// ---------------------------------------------------------------------------
// WHO data as recorded on 25 December 2026 (week ending 6 December 2026)
// ---------------------------------------------------------------------------

const recorded = buildCovid({
  globalCases: rows('covid_weekly_global_cases.json'),
  globalDeaths: rows('covid_weekly_global_deaths.json'),
  countryCases: rows('covid_weekly_places_cases.json'),
  countryDeaths: rows('covid_weekly_places_deaths.json'),
  totalCases: rows('covid_totals_cases.json'),
  totalDeaths: rows('covid_totals_deaths.json'),
  refCountry: rows('ref_country.json'),
});

test('world figures match WHO\'s dashboard for the week ending 6 December 2026', () => {
  const g = recorded.global;
  assert.equal(recorded.latestWeek, '2026-12-06');
  assert.deepEqual([g.cases, g.deaths], [779835441, 7120217]);
  assert.deepEqual([g.cases28, g.casesPrev28], [236453, 65111]);
  assert.deepEqual([g.deaths28, g.deathsPrev28], [1318, 989]);
  assert.equal(g.weekly.cases.length, 362);
  assert.equal(g.firstWeek, '2020-01-05');
  assert.deepEqual(g.peakWeek, { week: '2022-12-25', cases: 44236227 });
  assert.deepEqual(g.peakDeathsWeek, { week: '2021-01-24', deaths: 103719 });
  assert.deepEqual(recorded.warnings, []);
});

test('weekly figures add up to the totals, by year and overall', () => {
  const g = recorded.global;
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  assert.equal(sum(g.weekly.cases), g.cases);
  assert.equal(sum(g.weekly.deaths), g.deaths);
  assert.equal(sum(Object.values(g.byYear).map((y) => y.cases)), g.cases);
  assert.equal(sum(Object.values(g.byYear).map((y) => y.deaths)), g.deaths);
  assert.deepEqual(Object.keys(g.byYear), ['2020', '2021', '2022', '2023', '2024', '2025', '2026']);
});

test('places: all 234 are listed, with reports only where WHO received them', () => {
  const { countries, global } = recorded;
  assert.equal(countries.length, 234);
  assert.deepEqual([global.places, global.reporting28, global.withCases28], [234, 64, 55]);
  assert.deepEqual(global.unassigned, { cases: 764, deaths: 13 });
  assert.equal(countries.reduce((sum, c) => sum + (c.cases28 ?? 0), 0), global.cases28);
  assert.equal(countries.reduce((sum, c) => sum + (c.deaths28 ?? 0), 0), global.deaths28);

  assert.deepEqual(
    (({ m49, iso2, name, region, cases, deaths, cases28, casesPrev28, deaths28, lastReport }) => ({ m49, iso2, name, region, cases, deaths, cases28, casesPrev28, deaths28, lastReport }))(countries[0]),
    { m49: '076', iso2: 'BR', name: 'Brazil', region: 'AMR', cases: 38247067, deaths: 704280, cases28: 164667, casesPrev28: 16700, deaths28: 119, lastReport: '2026-12-06' },
  );
  const italy = countries.find((c) => c.iso2 === 'IT');
  assert.deepEqual([italy.cases, italy.cases28, italy.deaths28], [26970752, 515, null]);
  assert.equal(countries.filter((c) => !c.iso2).length, 0);
  assert.equal(countries.find((c) => c.m49 === '412').name, 'Kosovo');
  assert.deepEqual(checkCovid({ latestWeek: recorded.latestWeek, countries, global }, null, { now: Date.parse('2026-12-25T12:00:00Z') }), { errors: [], warnings: [] });
});
