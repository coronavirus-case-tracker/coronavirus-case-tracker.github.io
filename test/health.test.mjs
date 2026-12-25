// Checks on the health reports published at health.json and health/<virus>.json.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datasetHealth, siteHealth, serialiseHealth, updaterResult, HEALTH } from '../scripts/lib/health.mjs';

const covid = {
  checkedAt: '2026-12-25T12:57:20Z',
  latestWeek: '2026-12-06',
  sources: { cases: { updated: '2026-12-22T02:18:39.383Z' } },
  warnings: [],
};
const mers = {
  checkedAt: '2026-12-25T12:57:20Z',
  // WHO's MERS series runs to the end of the current week.
  latestWeek: '2026-12-27',
  sources: { cases: { updated: '2026-12-21T05:12:41.820Z' } },
  warnings: [{ code: 'ecdc-unavailable', detail: 'timeout' }],
};
const now = '2026-12-25T13:00:00Z';

test('a dataset that was just updated and is current is ok', () => {
  assert.deepEqual(datasetHealth('covid', covid, { now, failed: [] }), {
    status: 'ok',
    dataset: 'covid',
    name: 'COVID-19',
    builtAt: '2026-12-25T13:00:00Z',
    validUntil: '2026-12-26T02:00:00Z',
    lastCheck: 'ok',
    checkedAt: '2026-12-25T12:57:20Z',
    sourceUpdated: '2026-12-22T02:18:39.383Z',
    latestWeek: '2026-12-06',
    dataAgeDays: 19,
    staleAfterDays: 45,
    warnings: [],
    problems: [],
  });
});

test('warnings are listed but do not change the status', () => {
  const report = datasetHealth('mers', mers, { now, failed: [] });
  assert.equal(report.status, 'ok');
  assert.deepEqual(report.warnings, ['ecdc-unavailable']);
  // A week that ends in the future is zero days old, not a negative number.
  assert.equal(report.dataAgeDays, 0);
});

test('a failed update degrades that dataset only', () => {
  const failed = ['mers'];
  const bad = datasetHealth('mers', mers, { now, failed });
  assert.equal(bad.status, 'degraded');
  assert.equal(bad.lastCheck, 'failed');
  assert.deepEqual(bad.problems, ['update-failed']);
  assert.equal(datasetHealth('covid', covid, { now, failed }).status, 'ok');
});

test('data counts as old only past the limit', () => {
  const day = (n) => new Date(Date.parse('2026-12-06T00:00:00Z') + n * 86_400_000);
  assert.equal(datasetHealth('covid', covid, { now: day(HEALTH.staleDays), failed: [] }).status, 'ok');
  const old = datasetHealth('covid', covid, { now: day(HEALTH.staleDays + 1), failed: [] });
  assert.equal(old.status, 'degraded');
  assert.deepEqual(old.problems, ['data-old']);
  assert.equal(old.dataAgeDays, 46);
});

test('a week that cannot be read counts as old', () => {
  const report = datasetHealth('covid', { ...covid, latestWeek: undefined }, { now, failed: [] });
  assert.equal(report.status, 'degraded');
  assert.deepEqual(report.problems, ['data-old']);
  assert.equal(report.dataAgeDays, null);
});

test('missing data is down', () => {
  assert.deepEqual(datasetHealth('covid', null, { now, failed: [] }), {
    status: 'down',
    dataset: 'covid',
    name: 'COVID-19',
    builtAt: '2026-12-25T13:00:00Z',
    validUntil: '2026-12-26T02:00:00Z',
    problems: ['data-missing'],
  });
});

test('when the updater did not run, the last check is unknown and the data decides', () => {
  const report = datasetHealth('covid', covid, { now, failed: null });
  assert.equal(report.lastCheck, 'unknown');
  assert.equal(report.status, 'ok');
});

test('the updater result is read from the environment', () => {
  assert.equal(updaterResult(undefined), null);
  assert.deepEqual(updaterResult(''), []);
  assert.deepEqual(updaterResult('covid'), ['covid']);
  assert.deepEqual(updaterResult('covid, mers'), ['covid', 'mers']);
});

test('the site is ok only when every dataset is, and down only when none is left', () => {
  const overall = (sets, failed = []) => siteHealth(sets, { now, failed }).site;
  assert.equal(overall({ covid, mers }).status, 'ok');
  assert.deepEqual(overall({ covid, mers }, ['covid']).datasets, { covid: 'degraded', mers: 'ok' });
  assert.equal(overall({ covid, mers }, ['covid']).status, 'degraded');
  assert.equal(overall({ covid, mers: null }).status, 'degraded');
  assert.equal(overall({ covid: null, mers: null }).status, 'down');
});

test('the site report says what was built, until when it holds and where the details are', () => {
  const { site, datasets } = siteHealth({ covid, mers }, {
    now,
    failed: [],
    version: '2.0.0',
    commit: 'abc1234',
    address: 'https://some-org.github.io/',
  });
  assert.deepEqual(Object.keys(site), ['status', 'service', 'version', 'commit', 'builtAt', 'validUntil', 'datasets', 'details', 'note']);
  assert.equal(site.service, 'Coronavirus Tracker');
  assert.equal(site.builtAt, '2026-12-25T13:00:00Z');
  // Two scheduled runs and an hour.
  assert.equal(Date.parse(site.validUntil) - Date.parse(site.builtAt), (2 * HEALTH.scheduleHours + 1) * 3_600_000);
  assert.deepEqual(site.details, {
    covid: 'https://some-org.github.io/health/covid.json',
    mers: 'https://some-org.github.io/health/mers.json',
  });
  assert.deepEqual(Object.keys(datasets), ['covid', 'mers']);
  // Without a version or a commit, as in a local build, the fields are left out.
  assert.deepEqual(Object.keys(siteHealth({ covid, mers }, { now }).site).slice(0, 3), ['status', 'service', 'builtAt']);
});

test('a monitor that only searches for a phrase can tell ok from not ok', () => {
  // "status": "ok" must appear once when all is well and never otherwise,
  // whatever the other fields say.
  const count = (report) => serialiseHealth(report).split('"status": "ok"').length - 1;
  const good = siteHealth({ covid, mers }, { now, failed: [] });
  const bad = siteHealth({ covid, mers }, { now, failed: ['covid'] });
  assert.equal(count(good.site), 1);
  assert.equal(count(good.datasets.covid), 1);
  assert.equal(count(bad.site), 0);
  assert.equal(count(bad.datasets.covid), 0);
  assert.equal(count(bad.datasets.mers), 1);
  assert.match(serialiseHealth(good.site), /^\{\n  "status": "ok",\n/);
});
