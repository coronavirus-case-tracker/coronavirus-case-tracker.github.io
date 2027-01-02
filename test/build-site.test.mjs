import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { resolveAddresses, renderPage, structuredData, sitemap, llmsTxt, PAGES } from '../scripts/build-site.mjs';
import { support, covidContext, answers, headline, headlineParts } from '../assets/content.js';
import { createText } from '../assets/format.js';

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

const template = readFileSync(join(root, 'index.html'), 'utf8');

// The figures checked below come from the recorded responses in test/fixtures,
// run through the update script at a fixed date. They must never be read from
// the published data folder: every update rewrites it, and a test that depends
// on it starts failing the day WHO publishes new numbers, which stops the
// updates altogether because the workflow runs the tests first.
function recordedSets() {
  const dir = mkdtempSync(join(tmpdir(), 'tracker-sets-'));
  try {
    execFileSync(
      process.execPath,
      [join(root, 'scripts/update.mjs'), '--fixtures', join(root, 'test/fixtures'), '--out-dir', dir, '--now', '2026-12-25T12:00:00Z'],
      { env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_OUTPUT: '' }, stdio: 'ignore' },
    );
    return Object.fromEntries(['covid', 'mers'].map((virus) => [virus, JSON.parse(readFileSync(join(dir, `${virus}.json`), 'utf8'))]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const sets = recordedSets();
const context = { siteUrl: 'https://some-org.github.io/', base: '/', sets };
const page = (path) => PAGES.find((p) => p.path === path);

test('the site has one page per language and virus', () => {
  assert.deepEqual(PAGES.map((p) => p.path), ['', 'mers/', 'it/', 'it/mers/']);
});

test('each page states its language, address and alternates', () => {
  for (const p of PAGES) {
    const html = renderPage(template, p, context);
    assert.match(html, new RegExp(`<html lang="${p.lang}" data-virus="${p.virus}" data-base="/">`), p.path);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://some-org\\.github\\.io/${p.path}">`), p.path);
    const other = p.virus === 'mers' ? 'mers/' : '';
    assert.match(html, new RegExp(`hreflang="en" href="https://some-org\\.github\\.io/${other}"`));
    assert.match(html, new RegExp(`hreflang="it" href="https://some-org\\.github\\.io/it/${other}"`));
    assert.match(html, new RegExp(`hreflang="x-default" href="https://some-org\\.github\\.io/${other}"`));
    assert.match(html, /<meta property="og:image" content="https:\/\/some-org\.github\.io\/assets\/social-card\.png">/);
    // Files are addressed from the site root, so they work from pages in folders.
    assert.doesNotMatch(html, /(?:href|src)="(?:assets|data)\//, p.path);
    assert.match(html, /<script type="module" src="\/assets\/app\.js">/);
  }
  assert.throws(() => renderPage('<html lang="en"></html>', PAGES[0], context), /not found/);
});

test('titles, descriptions and headlines carry the current figures in the page itself', () => {
  const english = renderPage(template, page(''), context);
  assert.match(english, /<title>Coronavirus Tracker – COVID-19 and MERS Cases by Country<\/title>/);
  assert.match(english, /<meta name="description" content="236,453 COVID-19 cases reported worldwide in the 28 days to 6 Dec 2026, and 4 MERS cases in the last 90 days\./);
  // The headline is one sentence; the number it opens with is marked up to be set large.
  assert.match(english, /<h1 id="headline"><span class="headline__figure">236,453<\/span> COVID-19 cases reported worldwide in the 28 days to 6(?:\u00a0| )Dec(?:\u00a0| )2026<\/h1>/);
  assert.match(english, /<details open><summary><h3>How many MERS cases are there\?<\/h3><\/summary><p>4 MERS cases were reported worldwide in the last 90 days, and 14 in 2026\. Since 2012, 2,649 cases have been reported in 27 countries\./);
  // One country accounts for most of the world figure, and the page says so.
  assert.match(english, /<p class="lead__context" id="lead-context">Most of them come from one country: Brazil reported 164,667 \(70%\)\.<\/p>/);
  assert.match(english, /Brazil \(164,667\), United Kingdom \(14,188\)/);
  assert.match(english, /<p[^>]*id="lead-note">Many countries have reduced testing/);

  const mers = renderPage(template, page('mers/'), context);
  assert.match(mers, /<title>MERS Tracker – Latest MERS-CoV Cases and Map by Country<\/title>/);
  assert.match(mers, /<h1 id="headline"><span class="headline__figure">4<\/span> MERS cases worldwide in the last 90 days<\/h1>/);
  assert.match(mers, /id="tab-mers"[^>]*aria-selected="true"/);
  assert.match(mers, /<h2 id="about-heading">What MERS is<\/h2>/);

  const italian = renderPage(template, page('it/mers/'), context);
  assert.match(italian, /<title>MERS Tracker – Casi di MERS-CoV per paese, mappa e dati<\/title>/);
  assert.match(italian, /<h1 id="headline"><span class="headline__figure">4<\/span> casi di MERS nel mondo negli ultimi 90 giorni<\/h1>/);
  assert.match(italian, /<h2 id="answers-heading" data-i18n="qa\.heading">Domande e risposte<\/h2>/);
  assert.match(italian, /data-lang="it" aria-pressed="true"/);
  assert.match(italian, /<a id="lang-en" href="\/mers\/"/);
  assert.match(italian, /<a class="brand__name" href="\/it\/">/);
});

test('structured data describes the page, both datasets and the questions answered', () => {
  const html = renderPage(template, page('it/'), context);
  const json = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1];
  const graph = JSON.parse(json)['@graph'];
  assert.deepEqual(graph.map((node) => node['@type']), ['WebSite', 'WebPage', 'Dataset', 'Dataset', 'FAQPage']);
  assert.equal(graph[1].inLanguage, 'it');
  assert.equal(graph[2].license, 'https://creativecommons.org/licenses/by/4.0/');
  assert.equal(graph[2].creator.name, 'World Health Organization');
  assert.equal(graph[2].temporalCoverage, '2020-01-05/2026-12-06');
  assert.equal(graph[2].distribution[0].contentUrl, 'https://some-org.github.io/data/covid.json');
  assert.equal(graph[4].mainEntity.length, 7);
  // The questions in the data are the ones shown on the page.
  const T = createText('it');
  for (const question of structuredData(page('it/'), context, T)['@graph'][4].mainEntity) {
    assert.ok(html.includes(`<h3>${question.name}</h3>`), question.name);
  }
});

test('the headline says when one country accounts for much of the world figure', () => {
  const T = createText('en');
  const world = (cases28, shares) => ({
    global: { cases28 },
    countries: shares.map((n, i) => ({ name: `Place ${i}`, iso2: i === 0 ? 'BR' : null, cases28: n })),
  });
  assert.equal(covidContext(world(1000, [700, 200, null]), T), 'Most of them come from one country: Brazil reported 700 (70%).');
  assert.equal(covidContext(world(1000, [300, 250]), T), 'The largest share comes from one country: Brazil reported 300 (30%).');
  // Below a quarter it is not worth a sentence; nor when nothing was reported.
  assert.equal(covidContext(world(1000, [240, 200]), T), '');
  assert.equal(covidContext(world(0, [null, null]), T), '');
  assert.equal(covidContext(world(1000, [700]), createText('it')), 'La maggior parte viene da un solo paese: Brasile, con 700 casi (70%).');
});

test('a headline without a number stays whole', () => {
  const T = createText('en');
  const none = { ...sets.mers, recent: [], global: { ...sets.mers.global, casesLast90Days: 0 } };
  const text = headline('mers', none, T);
  assert.deepEqual(headlineParts(text), ['', 'No MERS cases worldwide in the last 90 days']);
  assert.deepEqual(headlineParts(headline('mers', sets.mers, T)), ['4', 'MERS cases worldwide in the last 90 days']);
  const html = renderPage(template, page('mers/'), { ...context, sets: { ...sets, mers: none } });
  assert.match(html, /<h1 id="headline">No MERS cases worldwide in the last 90 days<\/h1>/);
});

test('early in a year, MERS cases this year read as "none so far", not as "0"', () => {
  const mers = { ...sets.mers, year: 2027, global: { ...sets.mers.global, casesThisYear: 0 } };
  const answer = (lang) => answers({ covid: null, mers }, createText(lang)).find((item) => /MERS/.test(item.q)).a;
  assert.match(answer('en'), /^4 MERS cases were reported worldwide in the last 90 days, and none so far in 2027\. Since 2012, 2,649 cases/);
  assert.match(answer('it'), /nel 2027 finora nessuno\. Dal 2012/);
  assert.doesNotMatch(answer('en'), /\b0 in 2027/);
});

test('the donation section says who gets the money, or that donations are not set up', () => {
  const donation = {
    url: 'https://example.org/give?to=tracker&x=1',
    recipient: { en: 'Example Organisation', it: 'Organizzazione Esempio' },
    purpose: { en: 'For the servers.', it: 'Per i server.' },
  };
  const body = (html) => /<div id="support-body"[^>]*>(.*?)<\/div>/s.exec(html)[1];

  // Not set up: every page says so, in its language.
  assert.equal(body(renderPage(template, page(''), context)), '<p>Donations are not set up yet. This site does not collect money or payment details.</p>');
  assert.match(body(renderPage(template, page('it/'), { ...context, config: { donation: { url: '', recipient: {} } } })), /^<p>Le donazioni non sono ancora attive\./);
  // An address that is not https, or no recipient, counts as not set up.
  assert.equal(support({ donation: { ...donation, url: 'http://example.org/give' } }, createText('en')), null);
  assert.equal(support({ donation: { ...donation, url: 'javascript:alert(1)' } }, createText('en')), null);
  assert.equal(support({ donation: { ...donation, url: 'https://example.org/"><script>' } }, createText('en')), null);
  assert.equal(support({ donation: { ...donation, recipient: { en: '', it: '' } } }, createText('en')), null);

  // Set up: recipient first, then the purpose, the button and the note.
  const english = body(renderPage(template, page('mers/'), { ...context, config: { donation } }));
  assert.equal(
    english,
    '<p class="support-lead">Donations go to Example Organisation.</p><p>For the servers.</p>' +
      '<p><a class="button button--large" href="https://example.org/give?to=tracker&amp;x=1" rel="noopener noreferrer">Donate to Example Organisation</a></p>' +
      '<p class="small">The button opens the recipient’s own donation page. This site does not handle money or payment details.</p>',
  );
  const italian = body(renderPage(template, page('it/'), { ...context, config: { donation: { ...donation, button: { en: 'Give', it: 'Dona ora' } } } }));
  assert.match(italian, /<p class="support-lead">Le donazioni vanno a Organizzazione Esempio\.<\/p><p>Per i server\.<\/p>/);
  assert.match(italian, />Dona ora<\/a>/);
});

test('the sitemap and the summary for AI assistants list every page', () => {
  const map = sitemap('https://some-org.github.io/', '2026-12-25');
  for (const p of PAGES) assert.ok(map.includes(`<loc>https://some-org.github.io/${p.path}</loc>`), p.path);
  assert.equal(map.match(/<lastmod>2026-12-25<\/lastmod>/g).length, 4);
  const llms = llmsTxt(context);
  assert.match(llms, /^# Coronavirus Tracker\n\n> Independent/);
  assert.match(llms, /779,835,441 cases and 7,120,217 deaths/);
  assert.match(llms, /\(https:\/\/some-org\.github\.io\/it\/mers\/\)/);
  assert.match(llms, /credit WHO as the source/);
});

test('no account or site address is written in the published sources', () => {
  // Addresses are worked out when the site is built, so the project can move without edits.
  const files = ['index.html', 'site.config.json', 'assets/app.js', 'assets/i18n.js', 'scripts/lib/sources.mjs', 'README.md', 'NOTICE.md', 'LICENSE.txt'];
  for (const file of files) {
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /github\.com\/(?!topojson\/|apps\/)[\w-]+\/[\w.-]*tracker|[\w-]*tracker[\w-]*\.github\.io/i, file);
  }
});
