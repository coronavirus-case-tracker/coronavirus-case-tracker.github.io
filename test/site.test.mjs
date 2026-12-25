// Checks on the page itself: wording in both languages, links, licence and the assembled site.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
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
  const shared = ['name', 'tab.unit', 'curve.caption.cases', 'curve.what.cases', 'curve.range.all', 'map.heading', 'map.label', 'map.legend', 'map.note', 'table.heading', 'table.recentOnly', 'table.count_one', 'table.count_other', 'about.heading', 'about.more'];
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

test('the assembled site contains every local file the page links to', async () => {
  const out = join(root, `.site-check-${process.pid}`);
  try {
    await run(process.execPath, [join(root, 'scripts/build-site.mjs'), out], {
      env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_REPOSITORY: 'some-org/some-org.github.io' },
    });
    const built = readFileSync(join(out, 'index.html'), 'utf8');
    const local = [...built.matchAll(/(?:href|src)="([^"#]+)"/g)]
      .map((m) => m[1].split('?')[0])
      .filter((target) => !/^[a-z]+:/i.test(target) && target !== './');
    assert.ok(local.includes('LICENSE.txt'));
    assert.ok(local.includes('assets/fonts/OFL.txt'));
    for (const target of local) assert.ok(existsSync(join(out, target)), `${target} is linked but not published`);
    assert.match(readFileSync(join(out, 'LICENSE.txt'), 'utf8'), /^MIT License/);
    for (const file of ['data/covid.json', 'data/mers.json']) {
      assert.match(readFileSync(join(out, file), 'utf8'), /"notice": "Unofficial copy made automatically by Coronavirus Tracker/, file);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
