// Checks on the page itself: wording in both languages, links, licence and the assembled site.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { messages } from '../assets/i18n.js';

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const html = read('index.html');
const links = [...html.matchAll(/<a\b[^>]*>/g)].map(([tag]) => ({
  tag,
  href: /href="([^"]*)"/.exec(tag)?.[1] ?? '',
  rel: /rel="([^"]*)"/.exec(tag)?.[1] ?? '',
}));

test('each virus has the same set of texts where the page needs both', () => {
  const shared = ['name', 'tab.summary_one', 'tab.summary_other', 'map.inset', 'curve.caption.cases', 'curve.what.cases', 'curve.range.all', 'map.heading', 'map.label', 'map.legend', 'map.note', 'table.heading', 'table.recentOnly', 'table.count_one', 'table.count_other', 'about.heading', 'about.more'];
  const numbered = [...[0, 1, 2, 3, 4, 5].map((n) => `map.bin.${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `about.${n}`)];
  for (const virus of ['covid', 'mers']) {
    for (const key of [...shared, ...numbered]) assert.ok(messages.en[`${virus}.${key}`], `${virus}.${key}`);
  }
  assert.match(html, /id="tab-covid"[^>]*aria-selected="true"/);
  assert.match(html, /id="tab-mers"/);
});

test('every text key exists in English and in Italian', () => {
  assert.deepEqual(Object.keys(messages.it).sort(), Object.keys(messages.en).sort());
  for (const [lang, table] of Object.entries(messages)) {
    for (const [key, value] of Object.entries(table)) assert.ok(value.trim(), `${lang}: ${key} is empty`);
  }
  const used = [...html.matchAll(/data-i18n(?:-label)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 50);
  for (const key of used) assert.ok(key in messages.en, `index.html uses "${key}", which has no text`);
});

test('the page carries the disclaimer and the licence, and the footer links to both', () => {
  for (const id of ['disclaimer', 'licence', 'who-citation-covid', 'who-citation-mers', 'publisher']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  for (const part of ['official', 'medical', 'accuracy', 'warranty', 'links', 'privacy']) {
    for (const lang of ['en', 'it']) {
      assert.ok(messages[lang][`disclaimer.${part}.t`], `${lang}: disclaimer.${part}.t`);
      assert.ok(messages[lang][`disclaimer.${part}.d`].length > 60, `${lang}: disclaimer.${part}.d`);
    }
  }
  const footer = html.slice(html.indexOf('<footer'));
  assert.match(footer, /href="#disclaimer"/);
  assert.match(footer, /href="#licence"/);
});

test('when donations are switched on, both languages say who receives the money', () => {
  const { donation } = JSON.parse(read('site.config.json'));
  if (!donation.url) return;
  assert.match(donation.url, /^https:\/\/[^\s"<>]+$/);
  for (const lang of ['en', 'it']) {
    assert.ok(donation.recipient[lang]?.trim(), `recipient (${lang})`);
    assert.ok(donation.purpose[lang]?.trim().length > 40, `purpose (${lang})`);
    if (donation.button) assert.ok(donation.button[lang]?.trim(), `button (${lang})`);
  }
});

test('the population figures are whole numbers for three-letter country codes', () => {
  const population = JSON.parse(read('assets/population.json'));
  assert.ok(Number.isInteger(population.year) && population.year >= 2024);
  assert.match(population.source.licence, /CC BY 4\.0/);
  const entries = Object.entries(population.values);
  assert.ok(entries.length > 200);
  for (const [code, people] of entries) {
    assert.match(code, /^[A-Z]{3}$/, code);
    assert.ok(Number.isInteger(people) && people > 0, code);
  }
  // Spot checks against the source, to catch a shifted or mistyped list.
  assert.equal(population.values.BRA, 212812405);
  assert.equal(population.values.ITA, 58943146);
  assert.equal(population.values.TUV, 9492);
});

test('no test depends on the figures in the published data', () => {
  // The workflow runs the tests before every update. A test that read data/
  // and expected particular numbers would fail as soon as WHO published new
  // ones, and from then on nothing would be updated or published. Figures are
  // checked against the recorded responses in test/fixtures instead. This file
  // is the only one that may open the published data, and only to compare it
  // with what the build made of it.
  const here = join(root, 'test');
  for (const file of readdirSync(here).filter((name) => name.endsWith('.test.mjs') && name !== 'site.test.mjs')) {
    const source = readFileSync(join(here, file), 'utf8');
    assert.doesNotMatch(source, /(?:join\(root,\s*|read\()['"`]data\b/, `${file} reads the published data`);
  }
});

test('while the data loads, what follows it waits below the first screen', () => {
  // Otherwise the terms and the footer show at the top and jump down when the
  // figures are drawn, which search engines count against the page.
  const css = read('assets/styles.css');
  assert.match(html, /<div id="detail"[^>]*>\s*<section class="cover cover--end needs-data"/);
  // While it waits, the top of the cover fills the screen. The height is on the
  // block that stays in place, not on the panel under it, which moves when the tabs appear.
  assert.match(html, /<main id="main">\s*<div class="cover cover--lead">/);
  assert.match(css, /body:not\(\.is-ready\):not\(\.has-error\) \.cover--lead \{\s*min-height: 100vh;/);
  assert.doesNotMatch(css, /#detail \{[^}]*(min-height|background)/);
  const after = html.slice(html.indexOf('id="support"'));
  assert.doesNotMatch(after, /needs-data/, 'nothing after the panel depends on the data');
});

test('links inside the page lead to something that exists', () => {
  // A bare "#" is a placeholder that the script fills in.
  const targets = links.map((link) => link.href).filter((href) => href.startsWith('#') && href.length > 1);
  assert.ok(targets.length >= 6);
  for (const target of targets) assert.match(html, new RegExp(`id="${target.slice(1)}"`), target);
  for (const section of ['trend', 'map', 'countries', 'about']) assert.ok(targets.includes(`#${section}`), section);
});

test('links to other sites are https and cannot reach back into the page', () => {
  const outside = links.filter((link) => /^[a-z]+:/i.test(link.href));
  assert.ok(outside.length >= 5);
  for (const link of outside) {
    assert.match(link.href, /^https:\/\//, link.tag);
    assert.match(link.rel, /noopener/, link.tag);
    assert.match(link.rel, /noreferrer/, link.tag);
  }
});

test('the licence is MIT and names the project, not a person', () => {
  const licence = read('LICENSE.txt');
  assert.match(licence, /^MIT License\n/);
  assert.match(licence, /Copyright \(c\) \d{4} Coronavirus Tracker contributors\n/);
  assert.match(licence, /THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND/);
  assert.equal(JSON.parse(read('package.json')).license, 'MIT');
  for (const needed of ['creativecommons.org/licenses/by/4.0', 'data.who.int/redirect-pages/footer/learn-more/terms-and-conditions', 'ecdc.europa.eu/en/copyright', 'OFL.txt']) {
    assert.ok(read('NOTICE.md').includes(needed), `NOTICE.md should mention ${needed}`);
  }
});

test('the assembled site contains every local file its pages link to', async () => {
  const out = join(root, `.site-check-${process.pid}`);
  try {
    await run(process.execPath, [join(root, 'scripts/build-site.mjs'), out], {
      env: {
        ...process.env,
        GITHUB_ACTIONS: '',
        GITHUB_OUTPUT: '',
        GITHUB_REPOSITORY: 'some-org/some-org.github.io',
        GITHUB_SHA: '0123456789abcdef0123456789abcdef01234567',
        // As if the updater had just run and could not refresh MERS.
        UPDATE_FAILED: 'mers',
      },
    });
    for (const page of ['', 'mers/', 'it/', 'it/mers/']) {
      const built = readFileSync(join(out, page, 'index.html'), 'utf8');
      const local = [...built.matchAll(/(?:href|src)="(\/[^"#]*)"/g)].map((m) => m[1].split('?')[0]);
      assert.ok(local.includes('/LICENSE.txt'));
      assert.ok(local.includes('/assets/fonts/OFL.txt'));
      assert.ok(local.some((target) => target.startsWith('/it/')), 'a link to the Italian version');
      assert.ok(local.includes('/mers/') || local.includes('/it/mers/'), 'a link to the MERS page');
      for (const target of local) {
        const file = target.endsWith('/') ? `${target}index.html` : target;
        assert.ok(existsSync(join(out, file)), `${page || '/'} links to ${target}, which is not published`);
      }
    }
    assert.match(readFileSync(join(out, 'LICENSE.txt'), 'utf8'), /^MIT License/);
    for (const file of ['data/covid.json', 'data/mers.json']) {
      assert.match(readFileSync(join(out, file), 'utf8'), /"notice": "Unofficial copy made automatically by Coronavirus Tracker/, file);
    }
    assert.equal(readFileSync(join(out, 'robots.txt'), 'utf8'), 'User-agent: *\nAllow: /\n\nSitemap: https://some-org.github.io/sitemap.xml\n');
    for (const file of ['sitemap.xml', 'llms.txt']) assert.ok(existsSync(join(out, file)), file);
    // Health reports: one for the site, one per virus, at the addresses the first one gives.
    const health = JSON.parse(readFileSync(join(out, 'health.json'), 'utf8'));
    assert.equal(health.status, 'degraded');
    assert.equal(health.commit, '0123456');
    assert.equal(health.version, JSON.parse(read('package.json')).version);
    assert.deepEqual(Object.keys(health.datasets), ['covid', 'mers']);
    assert.ok(Date.parse(health.validUntil) > Date.parse(health.builtAt));
    for (const [virus, address] of Object.entries(health.details)) {
      assert.equal(address, `https://some-org.github.io/health/${virus}.json`);
      const report = JSON.parse(readFileSync(join(out, 'health', `${virus}.json`), 'utf8'));
      assert.equal(report.dataset, virus);
      assert.equal(report.status, health.datasets[virus]);
      assert.equal(report.lastCheck, virus === 'mers' ? 'failed' : 'ok');
      assert.equal(report.checkedAt, JSON.parse(read(`data/${virus}.json`)).checkedAt);
    }
    assert.equal(health.datasets.mers, 'degraded');
    assert.match(readFileSync(join(out, 'llms.txt'), 'utf8'), /\(https:\/\/some-org\.github\.io\/health\.json\)/);
    // Files in public/ are published unchanged at the root.
    assert.equal(readFileSync(join(out, 'BingSiteAuth.xml'), 'utf8'), read('public/BingSiteAuth.xml'));
    // The IndexNow key is published as a file named after it, and kept out of the public config.
    const { indexNowKey } = JSON.parse(read('site.config.json'));
    assert.equal(readFileSync(join(out, `${indexNowKey}.txt`), 'utf8'), indexNowKey);
    assert.equal('indexNowKey' in JSON.parse(readFileSync(join(out, 'site.config.json'), 'utf8')), false);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
