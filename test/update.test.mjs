// Runs the whole update script against recorded responses.
// The tests in the first part update MERS alone; the last ones run both viruses together.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, '../scripts/update.mjs');
const fixtures = join(here, 'fixtures');

async function update(dir, { fixturesDir = fixtures, env = {}, now = '2026-12-24T18:00:00Z', only = 'mers' } = {}) {
  const out = join(dir, `${only ?? 'mers'}.json`);
  const outputFile = join(dir, 'github-output');
  await writeFile(outputFile, '');
  try {
    const { stdout } = await run(
      process.execPath,
      [script, '--fixtures', fixturesDir, '--out-dir', dir, '--now', now, ...(only ? ['--only', only] : [])],
      { env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_OUTPUT: outputFile, ...env } },
    );
    return { code: 0, stdout, out, output: await readFile(outputFile, 'utf8') };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr, out };
  }
}

const tmp = () => mkdtemp(join(tmpdir(), 'mers-test-'));
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));

test('first run writes a complete data file', async () => {
  const dir = await tmp();
  try {
    const r = await update(dir);
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.output, /changed=true\ncommit=true\nmessage=Update MERS data/);

    const data = await read(r.out);
    assert.equal(data.schema, 1);
    assert.equal(data.checkedAt, '2026-12-24T18:00:00Z');
    assert.equal(data.global.cases, 2649);
    assert.equal(data.global.deaths.value, 967);
    assert.equal(data.global.deaths.asOf, '2026-12-20');
    assert.equal(data.global.countries, 27);
    assert.equal(data.countries.length, 27);
    assert.equal(data.sources.cases.updated, '2026-12-21T05:12:41.820Z');
    assert.match(data.notice, /Unofficial copy/);
    assert.equal(data.sources.cases.licenceUrl, 'https://creativecommons.org/licenses/by/4.0/');
    assert.match(data.sources.cases.termsUrl, /^https:\/\/data\.who\.int\//);
    assert.match(data.sources.cases.changes, /calculated by Coronavirus Tracker/);
    assert.equal(data.risk.who.level, 'moderate');
    assert.equal(data.risk.ecdc.level, 'low');
    assert.equal(data.risk.ecdc.source.published, '2026-11-30');
    assert.equal(data.bulletins.length, 6);
    assert.deepEqual(data.warnings, []);
    assert.equal('countrySum' in data, false);

    const refs = await read(join(dir, 'ref-countries.json'));
    assert.equal(refs.length, 248);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a second run with the same data reports no change', async () => {
  const dir = await tmp();
  try {
    await update(dir);
    const r = await update(dir, { now: '2026-12-25T00:00:00Z' });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.output, /changed=false\ncommit=false/);
    assert.equal((await read(r.out)).checkedAt, '2026-12-25T00:00:00Z');

    const later = await update(dir, { now: '2027-01-25T00:00:00Z' });
    assert.match(later.output, /changed=false\ncommit=true\nmessage=Refresh data check date/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('an implausible drop stops the update and keeps the published file', async () => {
  const dir = await tmp();
  try {
    const published = { schema: 1, checkedAt: '2026-12-01T00:00:00Z', global: { cases: 9999 } };
    await writeFile(join(dir, 'mers.json'), JSON.stringify(published));
    const r = await update(dir);
    assert.equal(r.code, 2);
    assert.match(r.stdout, /fell from 9999 to 2649/);
    assert.deepEqual(await read(r.out), published);

    const forced = await update(dir, { env: { ALLOW_LARGE_CHANGE: '1' } });
    assert.equal(forced.code, 0, forced.stderr);
    assert.equal((await read(forced.out)).global.cases, 2649);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('when bulletins and ECDC are unreadable, earlier values are kept with warnings', async () => {
  const dir = await tmp();
  const broken = await tmp();
  try {
    await update(dir);
    await cp(fixtures, broken, { recursive: true });
    await writeFile(join(broken, 'don.json'), 'not json');
    await writeFile(join(broken, 'ecdc-update.html'), '<p>The page moved.</p>');

    const r = await update(dir, { fixturesDir: broken });
    assert.equal(r.code, 0, r.stderr);
    const data = await read(r.out);
    assert.equal(data.global.cases, 2649);
    assert.equal(data.global.deaths.value, 967);
    assert.equal(data.risk.who.level, 'moderate');
    assert.equal(data.risk.ecdc.level, 'low');
    assert.equal(data.bulletins.length, 6);
    assert.deepEqual(data.warnings.map((w) => w.code), ['bulletins-unavailable', 'ecdc-unavailable']);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(broken, { recursive: true, force: true });
  }
});

test('when the case data is unreadable, nothing is written', async () => {
  const dir = await tmp();
  const broken = await tmp();
  try {
    await cp(fixtures, broken, { recursive: true });
    await writeFile(join(broken, 'relay_mers.json'), '{"value":[]}');
    const r = await update(dir, { fixturesDir: broken });
    assert.equal(r.code, 2);
    assert.match(r.stdout, /WHO case series is empty/);
    await assert.rejects(readFile(r.out));
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(broken, { recursive: true, force: true });
  }
});

test('both viruses are updated in one run', async () => {
  const dir = await tmp();
  try {
    const r = await update(dir, { only: null, now: '2026-12-25T12:00:00Z' });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.output, /changed=true\ncommit=true\nmessage=Update COVID-19 and MERS data\nfailed=\n/);
    assert.equal((await read(join(dir, 'covid.json'))).global.cases, 779835441);
    assert.equal((await read(join(dir, 'mers.json'))).global.cases, 2649);

    const again = await update(dir, { only: null, now: '2026-12-25T18:00:00Z' });
    assert.match(again.output, /changed=false\ncommit=false\nmessage=Refresh data check date\nfailed=\n/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('when one virus fails its checks, the other is still updated', async () => {
  const dir = await tmp();
  try {
    const published = { schema: 1, checkedAt: '2026-12-01T00:00:00Z', global: { cases: 900000000, deaths: 7120000 } };
    await writeFile(join(dir, 'covid.json'), JSON.stringify(published));
    const r = await update(dir, { only: null });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /COVID-19: global cases fell from 900000000 to 779835441/);
    assert.match(r.output, /message=Update MERS data\nfailed=covid\n/);
    assert.deepEqual(await read(join(dir, 'covid.json')), published);
    assert.equal((await read(join(dir, 'mers.json'))).global.cases, 2649);

    const alone = await update(dir, { only: 'covid' });
    assert.equal(alone.code, 2);
    const forced = await update(dir, { only: 'covid', env: { ALLOW_LARGE_CHANGE: '1' } });
    assert.equal(forced.code, 0, forced.stderr);
    assert.equal((await read(forced.out)).global.cases, 779835441);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('when a COVID-19 source is unreadable, its file is left alone', async () => {
  const dir = await tmp();
  const broken = await tmp();
  try {
    await cp(fixtures, broken, { recursive: true });
    await writeFile(join(broken, 'covid_weekly_global_cases.json'), '{"value":[]}');
    const r = await update(dir, { only: null, fixturesDir: broken });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.output, /failed=covid\n/);
    await assert.rejects(readFile(join(dir, 'covid.json')));
    assert.equal((await read(join(dir, 'mers.json'))).global.cases, 2649);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(broken, { recursive: true, force: true });
  }
});
