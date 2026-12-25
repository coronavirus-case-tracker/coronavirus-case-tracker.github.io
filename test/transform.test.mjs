import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  buildCases,
  buildBulletins,
  readBulletins,
  summariseSeries,
  groupSeries,
  plainText,
  lastDateIn,
  extractGlobalTotals,
  extractWhoRisk,
  extractEcdcRisk,
  latestEcdcUpdate,
  check,
  fingerprint,
} from '../scripts/lib/transform.mjs';

const fixtures = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const json = (name) => JSON.parse(readFileSync(join(fixtures, name), 'utf8')).value;
const text = (name) => readFileSync(join(fixtures, name), 'utf8');

const rows = json('relay_mers.json');
const ref = json('ref_country.json');
const don = json('don.json');
const cases = buildCases(rows, ref);

test('global totals match WHO for 21 December 2026', () => {
  assert.equal(cases.global.cases, 2649);
  assert.equal(cases.global.countries, 27);
  assert.equal(cases.countrySum, 2649);
  assert.equal(cases.year, 2026);
  assert.equal(cases.latestWeek, '2026-12-27');
  assert.equal(cases.global.casesThisYear, 14);
  assert.equal(cases.global.casesLast90Days, 4);
  assert.equal(cases.global.firstCaseWeek, '2012-03-25');
  assert.equal(cases.global.latestCaseWeek, '2026-11-22');
});

test('yearly figures add up and match WHO', () => {
  assert.deepEqual(cases.global.byYear, {
    2012: 9, 2013: 194, 2014: 751, 2015: 678, 2016: 249, 2017: 262, 2018: 145, 2019: 224,
    2020: 61, 2021: 20, 2022: 8, 2023: 7, 2024: 8, 2025: 19, 2026: 14,
  });
  const sum = Object.values(cases.global.byYear).reduce((a, b) => a + b, 0);
  assert.equal(sum, 2649);
  for (const c of cases.countries) {
    assert.equal(Object.values(c.byYear).reduce((a, b) => a + b, 0), c.cases, c.name);
  }
});

test('weekly series adds up and finds the peak week', () => {
  assert.equal(cases.global.weekly.reduce((a, w) => a + w[1], 0), 2649);
  assert.deepEqual(cases.global.peakWeek, { week: '2014-04-27', cases: 128 });
});

test('country rows carry the expected figures', () => {
  const by = Object.fromEntries(cases.countries.map((c) => [c.iso3, c]));
  assert.equal(cases.countries[0].iso3, 'SAU');
  assert.equal(by.SAU.cases, 2233);
  assert.equal(by.SAU.casesThisYear, 9);
  assert.equal(by.SAU.region, 'EMR');
  assert.equal(by.KOR.cases, 186);
  assert.equal(by.KOR.latestCaseWeek, '2018-08-26');
  assert.deepEqual(by.CHN.byYear, { 2015: 1, 2026: 3 });
  assert.equal(by.CHN.cases, 4);
  assert.equal(by.CHN.casesLast90Days, 3);
  assert.equal(by.CHN.latestCaseWeek, '2026-11-22');
  assert.equal(by.QAT.casesThisYear, 2);
  assert.equal(by.QAT.casesLast90Days, 0);
  assert.equal(by.FRA.casesLast12Months, 0);
  assert.equal(by.FRA.byYear[2025], 2);
  assert.equal(by.ITA.cases, 1);
  assert.equal(by.DZA.region, 'AFR');
  assert.equal(by.USA.region, 'AMR');
});

test('recent list is newest first', () => {
  assert.deepEqual(cases.recent[0], { week: '2026-11-22', m49: '156', added: 3, total: 4 });
  assert.deepEqual(cases.recent[1], { week: '2026-11-08', m49: '682', added: 1, total: 2233 });
  assert.equal(cases.recent.length, 12);
});

test('a full weekly series gives the same result as a steps-only series', () => {
  const steps = [['2026-01-04', 1], ['2026-03-01', 4]];
  const weekly = [['2026-01-04', 1], ['2026-01-11', 1], ['2026-02-22', 1], ['2026-03-01', 4], ['2026-03-08', 4]];
  const a = summariseSeries(steps, '2026-03-08');
  const b = summariseSeries(weekly, '2026-03-08');
  assert.deepEqual(a, b);
  assert.equal(a.cases, 4);
  assert.deepEqual(a.steps, [['2026-01-04', 1, 1], ['2026-03-01', 3, 4]]);
});

test('a downward revision keeps yearly figures consistent with the total', () => {
  const s = summariseSeries([['2025-12-28', 5], ['2026-01-04', 4], ['2026-02-01', 6]], '2026-02-01');
  assert.equal(s.cases, 6);
  assert.deepEqual(s.byYear, { 2025: 5, 2026: 1 });
});

test('unknown places are kept, regional aggregates are ignored', () => {
  const extra = [
    ...rows,
    { DIM_GEO_CODE_M49: '998', DIM_GEO_CODE_TYPE: 'COUNTRY', DIM_TIME: '2026-12-27', VALUE_NUMERIC: 2 },
    { DIM_GEO_CODE_M49: '957', DIM_GEO_CODE_TYPE: 'WHOREGION', DIM_TIME: '2026-12-27', VALUE_NUMERIC: 2429 },
  ];
  const c = buildCases(extra, ref);
  assert.equal(c.global.countries, 28);
  assert.equal(c.countrySum, 2651);
  const unknown = c.countries.find((x) => x.m49 === '998');
  assert.equal(unknown.name, 'Area 998');
  assert.equal(unknown.iso2, null);
});

test('malformed series are rejected', () => {
  assert.throws(() => groupSeries([]), /empty/);
  assert.throws(
    () => groupSeries([{ DIM_GEO_CODE_M49: '001', DIM_GEO_CODE_TYPE: 'GLOBAL', DIM_TIME: 'soon', VALUE_NUMERIC: 1 }]),
    /unreadable week/,
  );
  assert.throws(
    () => groupSeries([{ DIM_GEO_CODE_M49: '001', DIM_GEO_CODE_TYPE: 'GLOBAL', DIM_TIME: '2026-01-04', VALUE_NUMERIC: 'x' }]),
    /unreadable value/,
  );
  assert.throws(
    () => groupSeries([{ DIM_GEO_CODE_M49: '682', DIM_GEO_CODE_TYPE: 'COUNTRY', DIM_TIME: '2026-01-04', VALUE_NUMERIC: 1 }]),
    /no global row/,
  );
});

test('plainText strips markup and decodes entities', () => {
  assert.equal(plainText('<p>WHO&rsquo;s&nbsp;<b>risk</b> &amp; more&#33;</p><script>x()</script>'), 'WHO’s risk & more!');
});

test('lastDateIn reads the last written date', () => {
  assert.equal(lastDateIn('Between 2012 and 20 December 2026, cases rose.'), '2026-12-20');
  assert.equal(lastDateIn('From 1 March to 5 October 2026 there were cases.'), '2026-10-05');
  assert.equal(lastDateIn('No date here.'), null);
});

test('global totals are read from each phrasing WHO has used', () => {
  const phrasings = [
    ['Between 2012 and 20 December 2026, a cumulative 2649 cases and 967 deaths were reported to WHO worldwide.', 2649, 967, '2026-12-20'],
    ['As of 5 October 2026, WHO had been notified of 2643 laboratory-confirmed MERS cases globally, including 965 deaths, since 2012.', 2643, 965, '2026-10-05'],
    ['As of 21 December 2025, a total of 2635 laboratory-confirmed cases of MERS-CoV infection have been reported globally, with 964 associated deaths.', 2635, 964, '2025-12-21'],
    ['Since 2012, a total 2 635 laboratory-confirmed cases of MERS-CoV infection, with 964 associated deaths (CFR of 37%), have been reported.', 2635, 964, null],
    ['In 2026, 2,649 cases and 967 deaths had been reported worldwide.', 2649, 967, null],
  ];
  for (const [sentence, c, d, asOf] of phrasings) {
    assert.deepEqual(extractGlobalTotals(sentence, 2649), { cases: c, deaths: d, asOf }, sentence);
  }
});

test('country-level and single-year sentences are not mistaken for global totals', () => {
  const not = [
    'Saudi Arabia has reported 2233 cases, including 868 deaths, since 2012.',
    'As of 21 December 2025, a total of 19 cases, including 4 deaths, have been reported to WHO globally.',
    'Since the beginning of the year, five cases including four deaths have been reported.',
    'A total of 2649 cases and 12 deaths were listed.',
  ];
  for (const sentence of not) assert.equal(extractGlobalTotals(sentence, 2649), null, sentence);
});

test('a plausible total later in a sentence is still found', () => {
  const s = 'After 19 cases and 4 deaths in 2025, the global count stands at 2649 cases and 967 deaths.';
  assert.deepEqual(extractGlobalTotals(s, 2649), { cases: 2649, deaths: 967, asOf: null });
});

test('WHO risk level is read from each phrasing WHO has used', () => {
  assert.deepEqual(
    extractWhoRisk('WHO will update its risk assessment later. The global risk of MERS-CoV was last assessed as moderate, as of 29 January 2026.'),
    { level: 'moderate', assessedOn: '2026-01-29' },
  );
  assert.equal(extractWhoRisk('The overall risk remains moderate at both the regional and global levels.').level, 'moderate');
  assert.equal(extractWhoRisk('The risk assessment, which remains high at both the global and regional levels, is unchanged.').level, 'high');
  assert.equal(extractWhoRisk('The global risk is very high.').level, 'very high');
  assert.equal(extractWhoRisk('These cases highlight the continued risk of spillover.'), null);
});

test('ECDC risk level ignores other "low" statements', () => {
  const page = plainText(text('ecdc-update.html'));
  assert.deepEqual(extractEcdcRisk(page), { level: 'low' });
  assert.equal(extractEcdcRisk('The overall risk assessment for the EU/EEA (very low risk) remains unchanged.').level, 'very low');
  assert.equal(extractEcdcRisk('The risk to the EU/EEA is considered moderate.').level, 'moderate');
  assert.equal(extractEcdcRisk('Transmission in Europe remains very low.'), null);
});

test('the newest ECDC update link is chosen', () => {
  assert.deepEqual(latestEcdcUpdate(text('ecdc-event.html')), {
    url: 'https://www.ecdc.europa.eu/en/public-health-events/2012-eip-00049/2026-11-30',
    published: '2026-11-30',
  });
  assert.equal(latestEcdcUpdate('<a href="https://example.org/en/public-health-events/2012-eip-00049/2026-11-30">x</a>'), null);
  assert.equal(latestEcdcUpdate('<p>nothing</p>'), null);
});

test('bulletins are listed newest first with WHO links', () => {
  const list = buildBulletins(don);
  assert.equal(list.length, 6);
  assert.deepEqual(list[0], {
    id: '2026-DON638',
    title: 'Middle East respiratory syndrome (MERS) - China',
    published: '2026-12-20T16:27:18.000Z',
    url: 'https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON638',
  });
  assert.equal(
    list[2].url,
    'https://www.who.int/emergencies/disease-outbreak-news/item/middle-east-respiratory-syndrome-coronavirus---kingdom-of-saudi-arabia',
  );
});

test('bulletin items with unexpected links are dropped', () => {
  const list = buildBulletins([
    { Title: 'x', PublicationDateAndTime: '2026-01-01T00:00:00Z', ItemDefaultUrl: '//evil.example/x' },
    { Title: 'y', PublicationDateAndTime: '2026-01-01T00:00:00Z', ItemDefaultUrl: '/ok"><script>' },
  ]);
  assert.deepEqual(list, []);
});

test('deaths and risk come from the newest bulletin that states them', () => {
  const { deaths, risk } = readBulletins(don, 2649);
  assert.equal(deaths.value, 967);
  assert.equal(deaths.reportedCases, 2649);
  assert.equal(deaths.asOf, '2026-12-20');
  assert.equal(deaths.source.url, 'https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON638');
  assert.equal(risk.level, 'moderate');
  assert.equal(risk.assessedOn, '2026-01-29');

  const older = readBulletins(don.slice(1), 2649);
  assert.equal(older.deaths.value, 965);
  assert.equal(older.deaths.source.title, 'Middle East respiratory syndrome coronavirus - Kingdom of Saudi Arabia');
});

test('checks stop implausible changes and flag mismatches', () => {
  const next = { global: { ...cases.global, deaths: { value: 967 } }, countries: cases.countries, countrySum: cases.countrySum };
  assert.deepEqual(check(next, null), { errors: [], warnings: [] });
  assert.deepEqual(check(next, { global: { cases: 2646 } }), { errors: [], warnings: [] });

  assert.match(check(next, { global: { cases: 2700 } }).errors[0], /fell from 2700 to 2649/);
  assert.match(check(next, { global: { cases: 2000 } }).errors[0], /rose from 2000 to 2649/);
  assert.deepEqual(check(next, { global: { cases: 2000 } }, { allowLargeChange: true }).errors, []);

  const mismatch = check({ ...next, countrySum: 2650 }, null);
  assert.deepEqual(mismatch.warnings, [{ code: 'sum-mismatch', countries: 2650, global: 2649 }]);

  assert.match(check({ ...next, global: { ...next.global, deaths: { value: 3000 } } }, null).errors[0], /Deaths exceed/);
  assert.match(check({ ...next, global: { ...next.global, cases: 0 } }, null).errors[0], /missing or zero/);
});

test('fingerprint ignores the check time only', () => {
  const a = { checkedAt: '2026-12-24T00:00:00Z', global: { cases: 1 } };
  assert.equal(fingerprint(a), fingerprint({ ...a, checkedAt: '2026-12-25T00:00:00Z' }));
  assert.notEqual(fingerprint(a), fingerprint({ ...a, global: { cases: 2 } }));
});
