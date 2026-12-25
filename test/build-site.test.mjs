import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { resolveAddresses, finishHtml } from '../scripts/build-site.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const auto = { siteUrl: 'auto', repository: 'auto' };

test('addresses follow the repository the project lives in', () => {
  assert.deepEqual(resolveAddresses(auto, 'Some-Org/mers-cov-tracker'), {
    siteUrl: 'https://some-org.github.io/mers-cov-tracker/',
    repository: 'https://github.com/Some-Org/mers-cov-tracker',
  });
});

test('a repository named after its owner is served at the root', () => {
  assert.equal(resolveAddresses(auto, 'some-org/some-org.github.io').siteUrl, 'https://some-org.github.io/');
  assert.equal(resolveAddresses(auto, 'Some-Org/Some-Org.github.io').siteUrl, 'https://some-org.github.io/');
});

test('a custom domain and a hidden source link are respected', () => {
  assert.deepEqual(resolveAddresses({ siteUrl: 'https://example.org', repository: '' }, 'some-org/site'), {
    siteUrl: 'https://example.org/',
    repository: '',
  });
});

test('outside GitHub nothing is guessed', () => {
  assert.deepEqual(resolveAddresses(auto, undefined), { siteUrl: '', repository: '' });
  assert.deepEqual(resolveAddresses({ siteUrl: 'javascript:alert(1)', repository: 'http://x' }, ''), {
    siteUrl: '',
    repository: '',
  });
});

test('the published page gets absolute sharing addresses', () => {
  const html = finishHtml(readFileSync(join(root, 'index.html'), 'utf8'), 'https://some-org.github.io/');
  assert.match(html, /<meta property="og:image" content="https:\/\/some-org\.github\.io\/assets\/social-card\.png">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/some-org\.github\.io\/">/);
  assert.throws(() => finishHtml('<html></html>', 'https://x/'), /sharing image tag not found/);
});

test('no account or site address is written in the published sources', () => {
  // Addresses are worked out when the site is built, so the project can move without edits.
  const files = ['index.html', 'site.config.json', 'assets/app.js', 'assets/i18n.js', 'scripts/lib/sources.mjs', 'README.md', 'NOTICE.md', 'LICENSE.txt'];
  for (const file of files) {
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /github\.com\/(?!topojson\/|apps\/)[\w-]+\/[\w.-]*tracker|[\w-]*tracker[\w-]*\.github\.io/i, file);
  }
});
