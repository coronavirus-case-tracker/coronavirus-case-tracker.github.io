#!/usr/bin/env node
// Assembles the files that get published.
//
//   node scripts/build-site.mjs [output directory, default _site]
//
// The page is written four times, once per language and virus, each at its own
// address: "", "mers/", "it/" and "it/mers/". Every copy carries its language,
// title, description and the latest figures in the HTML itself, so search
// engines and AI assistants that do not run scripts still read real content.
// The same script then takes over in the browser.
//
// It also writes the health reports (health.json and one per virus), which say
// whether the last update worked and how old the data is. When the updater ran
// before this script, UPDATE_FAILED names the viruses it could not refresh.
//
// Two addresses depend on where the project lives: the site's own address and
// the link to its source code. Neither is written in the source. In site.config.json:
//   "siteUrl":    "auto" = the GitHub Pages address of this repository,
//                 or the full address of a custom domain.
//   "repository": "auto" = this repository on GitHub,
//                 "" = do not link to the source code,
//                 or any https address.

import { cp, mkdir, readFile, writeFile, rm, appendFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, DEFAULT_LANGUAGE } from '../assets/i18n.js';
import { createText } from '../assets/format.js';
import { headline, headlineParts, answers, support, pagePath, FACT_SHEETS } from '../assets/content.js';
import { siteHealth, serialiseHealth, updaterResult } from './lib/health.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VIRUSES = ['covid', 'mers'];
const SITE_NAME = 'Coronavirus Tracker';
const LOCALE_TAGS = { en: 'en_GB', it: 'it_IT' };

/** Every page of the site. */
export const PAGES = LANGUAGES.flatMap((lang) => VIRUSES.map((virus) => ({ lang, virus, path: pagePath(lang, virus) })));

const https = (value) => (typeof value === 'string' && /^https:\/\/[^\s"<>]+$/i.test(value) ? value : null);

/** Works out the published addresses from the config and "owner/name". */
export function resolveAddresses(config, repository) {
  const [owner, name] = String(repository ?? '').split('/');
  const known = Boolean(owner && name);
  const host = known ? `${owner.toLowerCase()}.github.io` : null;

  let siteUrl = https(config.siteUrl);
  if (!siteUrl && known) {
    siteUrl = name.toLowerCase() === host ? `https://${host}/` : `https://${host}/${name}/`;
  }
  if (siteUrl && !siteUrl.endsWith('/')) siteUrl += '/';

  let code = '';
  if (config.repository === 'auto') code = known ? `https://github.com/${owner}/${name}` : '';
  else code = https(config.repository) ?? '';

  return { siteUrl: siteUrl ?? '', repository: code };
}

const escape = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (text) => String(text).replace(/\u00a0/g, ' ');

/** Replaces the text of the element with this id; it must not contain other elements. */
function fill(html, id, inner, { show = false } = {}) {
  const pattern = new RegExp(`(<(\\w+)\\b[^>]*\\sid="${id}"[^>]*>)[^<]*(</\\2>)`);
  if (!pattern.test(html)) throw new Error(`index.html: no element with id "${id}" to fill`);
  return html.replace(pattern, (_, open, tag, close) => (show ? open.replace(/\shidden(?=[\s>])/, '') : open) + inner + close);
}

function setAttribute(html, id, name, value) {
  const pattern = new RegExp(`(<\\w+\\b[^>]*\\sid="${id}"[^>]*?\\s${name}=")[^"]*(")`);
  if (!pattern.test(html)) throw new Error(`index.html: no ${name} on the element with id "${id}"`);
  return html.replace(pattern, (_, before, after) => before + escape(value) + after);
}

function replaceOnce(html, pattern, replacement, what) {
  if (!pattern.test(html)) throw new Error(`index.html: ${what} not found`);
  return html.replace(pattern, replacement);
}

/** Title and description of one page, from the current figures. */
export function pageMeta(page, sets, T) {
  const vars = {
    covid: sets.covid ? T.number(sets.covid.global.cases28) : '',
    date: sets.covid ? T.date(sets.covid.latestWeek) : '',
    mers: sets.mers ? T.number(sets.mers.global.casesLast90Days) : '',
    total: sets.mers ? T.number(sets.mers.global.cases) : '',
  };
  return {
    title: T.t(`${page.virus}.meta.title`),
    description: plain(T.t(`${page.virus}.meta.description`, vars)),
  };
}

/** schema.org description of the site, the page, the two datasets and the questions answered on the page. */
export function structuredData(page, { siteUrl, sets }, T) {
  const url = siteUrl + page.path;
  const meta = pageMeta(page, sets, T);
  const checked = [sets.covid?.checkedAt, sets.mers?.checkedAt].filter(Boolean).sort().pop();
  const who = { '@type': 'Organization', name: 'World Health Organization', url: 'https://www.who.int/' };
  const dataset = (virus, name, description, from) => {
    const set = sets[virus];
    if (!set) return null;
    return {
      '@type': 'Dataset',
      '@id': `${siteUrl}data/${virus}.json#dataset`,
      name,
      description,
      url: siteUrl + pagePath(DEFAULT_LANGUAGE, virus),
      license: 'https://creativecommons.org/licenses/by/4.0/',
      isAccessibleForFree: true,
      creator: who,
      isBasedOn: set.sources?.cases?.url,
      publisher: { '@id': `${siteUrl}#website` },
      dateModified: set.sources?.cases?.updated ?? set.checkedAt,
      temporalCoverage: `${from}/${set.latestWeek}`,
      spatialCoverage: { '@type': 'Place', name: 'World' },
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${siteUrl}data/${virus}.json` }],
    };
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}#website`,
        url: siteUrl,
        name: SITE_NAME,
        description: 'Independent overview of COVID-19 and MERS, built on official data.',
        inLanguage: LANGUAGES,
      },
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name: meta.title,
        description: meta.description,
        inLanguage: page.lang,
        isPartOf: { '@id': `${siteUrl}#website` },
        ...(checked ? { dateModified: checked } : {}),
      },
      dataset(
        'covid',
        'COVID-19 cases and deaths reported to WHO, by week and by country',
        'Weekly COVID-19 cases and deaths worldwide since 2020, with totals and the latest 28 days for each country and area. Unofficial copy of World Health Organization data, with sums calculated by Coronavirus Tracker.',
        sets.covid?.global?.firstWeek,
      ),
      dataset(
        'mers',
        'MERS-CoV cases reported to WHO, by week and by country',
        'Weekly MERS cases worldwide since 2012 and totals for each country. Unofficial copy of World Health Organization data, with sums calculated by Coronavirus Tracker.',
        sets.mers?.global?.firstCaseWeek,
      ),
      {
        '@type': 'FAQPage',
        '@id': `${url}#answers`,
        inLanguage: page.lang,
        mainEntity: answers(sets, T).map(({ q, a }) => ({
          '@type': 'Question',
          name: plain(q),
          acceptedAnswer: { '@type': 'Answer', text: plain(a) },
        })),
      },
    ].filter(Boolean),
  };
}

/**
 * Writes one page from the template: language, addresses, head and the
 * sentences made from the data.
 *
 * @param template  index.html
 * @param page      { lang, virus, path }
 * @param context   { siteUrl, base, sets: { covid, mers }, config: site.config.json }
 */
export function renderPage(template, page, context) {
  const { siteUrl, base, sets } = context;
  const { lang, virus } = page;
  const T = createText(lang);
  const meta = pageMeta(page, sets, T);
  let html = template;

  // Language, virus and site root, for the script.
  html = replaceOnce(html, /<html lang="[a-z-]+">/, `<html lang="${lang}" data-virus="${virus}" data-base="${escape(base)}">`, 'html tag');

  // Text that only depends on the language.
  html = html.replace(/(<[^>]*\sdata-i18n="([^"]+)"[^>]*>)([^<]*)/g, (all, open, key) => open + escape(T.t(key)));
  html = html.replace(/aria-label="[^"]*"(\s+data-i18n-label="([^"]+)")/g, (all, rest, key) => `aria-label="${escape(T.t(key))}"${rest}`);
  html = html.replace(/(data-lang="(\w+)" aria-pressed=")(?:true|false)"/g, (all, before, code) => `${before}${code === lang}"`);
  html = html.replace(/(data-virus="(\w+)" aria-pressed=")(?:true|false)"/g, (all, before, code) => `${before}${code === virus}"`);
  html = html.replace(/(id="tab-(\w+)"[^>]*aria-selected=")(?:true|false)"/g, (all, before, code) => `${before}${code === virus}"`);
  html = replaceOnce(html, /aria-labelledby="tab-\w+"/, `aria-labelledby="tab-${virus}"`, 'detail panel');

  // Head.
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escape(meta.title)}</title>`, 'title');
  html = replaceOnce(html, /(<meta name="description" content=")[^"]*"/, `$1${escape(meta.description)}"`, 'description');
  html = replaceOnce(html, /(<meta property="og:title" content=")[^"]*"/, `$1${escape(meta.title)}"`, 'og:title');
  html = replaceOnce(html, /(<meta property="og:description" content=")[^"]*"/, `$1${escape(meta.description)}"`, 'og:description');
  const alternates = LANGUAGES.map((code) => `  <link rel="alternate" hreflang="${code}" href="${siteUrl}${pagePath(code, virus)}">`);
  const head = [
    `<meta property="og:image" content="${siteUrl || base}assets/social-card.png">`,
    `  <meta property="og:locale" content="${LOCALE_TAGS[lang]}">`,
    ...(siteUrl
      ? [
          `  <meta property="og:url" content="${siteUrl}${page.path}">`,
          `  <link rel="canonical" href="${siteUrl}${page.path}">`,
          ...alternates,
          `  <link rel="alternate" hreflang="x-default" href="${siteUrl}${pagePath(DEFAULT_LANGUAGE, virus)}">`,
        ]
      : []),
  ].join('\n');
  html = replaceOnce(html, /<meta property="og:image" content="assets\/social-card\.png">/, head, 'sharing image tag');
  const data = JSON.stringify(structuredData(page, context, T)).replace(/</g, '\\u003c');
  html = replaceOnce(html, /<\/head>/, `  <script type="application/ld+json">${data}</script>\n</head>`, 'head');

  // Files are addressed from the site root, so they resolve from every page.
  html = html.replace(/\b(href|src)="(assets\/|data\/|LICENSE\.txt)/g, `$1="${escape(base)}$2`);
  html = html.replace(/href="\.\/"/g, `href="${escape(base + pagePath(lang, VIRUSES[0]))}"`);
  for (const code of VIRUSES) html = setAttribute(html, `page-${code}`, 'href', base + pagePath(lang, code));
  for (const code of LANGUAGES) html = setAttribute(html, `lang-${code}`, 'href', base + pagePath(code, virus));
  html = setAttribute(html, 'footer-data', 'href', `${base}data/${virus}.json`);

  // Sentences made from the data.
  const set = sets[virus];
  if (set) {
    const text = headline(virus, set, T);
    // The number the sentence opens with is marked up, so the page can set it large.
    const [figure, rest] = headlineParts(text);
    html = fill(html, 'headline', (figure ? `<span class="headline__figure">${escape(figure)}</span> ` : '') + escape(rest));
    html = fill(html, 'subline', escape(text.sub));
    if (text.context) html = fill(html, 'lead-context', escape(text.context), { show: true });
    if (text.note) html = fill(html, 'lead-note', escape(text.note), { show: true });
    const status = [
      T.t('status.checked', { checked: T.fmt.dateTime.format(new Date(set.checkedAt)) }),
      set.sources?.cases?.updated ? T.t('status.updated', { updated: T.date(set.sources.cases.updated) }) : '',
    ];
    html = fill(html, 'status', escape(status.filter(Boolean).join(' ')));
  }
  html = fill(
    html,
    'answers-list',
    // Open, so the answers show without scripts; on a narrow screen the page's script closes them.
    answers(sets, T)
      .map(({ q, a }) => `\n          <details open><summary><h3>${escape(q)}</h3></summary><p>${escape(a)}</p></details>`)
      .join('') + '\n        ',
  );
  // The donation section: who receives the money and where the button leads.
  const donate = support(context.config, T);
  html = fill(
    html,
    'support-body',
    donate
      ? [
          `<p class="support-lead">${escape(donate.lead)}</p>`,
          donate.purpose ? `<p>${escape(donate.purpose)}</p>` : '',
          `<p><a class="button button--large" href="${escape(donate.url)}" rel="noopener noreferrer">${escape(donate.label)}</a></p>`,
          `<p class="small">${escape(donate.note)}</p>`,
        ].join('')
      : `<p>${escape(T.t('support.unset'))}</p>`,
  );
  html = fill(html, 'about-heading', escape(T.t(`${virus}.about.heading`)));
  html = fill(
    html,
    'about-body',
    [1, 2, 3, 4, 5, 6].map((n) => `\n              <p>${escape(T.t(`${virus}.about.${n}`))}</p>`).join('') + '\n            ',
  );
  html = fill(html, 'about-more', escape(T.t(`${virus}.about.more`)));
  html = setAttribute(html, 'about-more', 'href', FACT_SHEETS[virus]);
  return html;
}

export function sitemap(siteUrl, lastModified) {
  const urls = PAGES.map((page) => {
    const alternates = LANGUAGES.map(
      (code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${siteUrl}${pagePath(code, page.virus)}"/>`,
    ).join('\n');
    const modified = lastModified ? `\n    <lastmod>${lastModified}</lastmod>` : '';
    return `  <url>\n    <loc>${siteUrl}${page.path}</loc>${modified}\n${alternates}\n  </url>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    `${urls.join('\n')}\n</urlset>\n`
  );
}

/** A plain summary for AI assistants, in the llms.txt convention. */
export function llmsTxt({ siteUrl, sets }) {
  const T = createText(DEFAULT_LANGUAGE);
  const page = (lang, virus) => siteUrl + pagePath(lang, virus);
  return plain(`# ${SITE_NAME}

> Independent, automatically updated overview of COVID-19 and MERS cases and deaths by country, built from World Health Organization data. Not an official source and not medical advice.

## Current figures

${answers(sets, T).map(({ q, a }) => `- ${q} ${a}`).join('\n')}

## Pages

- [COVID-19 and overview](${page('en', 'covid')}): latest 28 days, weekly trend, map and table by country
- [MERS](${page('en', 'mers')}): cases by country, latest reports, WHO and ECDC risk levels
- [COVID-19 e quadro generale, in italiano](${page('it', 'covid')})
- [MERS, in italiano](${page('it', 'mers')})

## Data

- [COVID-19 data, JSON](${siteUrl}data/covid.json): weekly cases and deaths worldwide since 2020; totals and the latest 28 days per country
- [MERS data, JSON](${siteUrl}data/mers.json): weekly cases worldwide since 2012; totals per country; risk levels
- [Status, JSON](${siteUrl}health.json): whether the latest update worked, when the figures were last checked and how old they are

## Source and terms

The figures are the World Health Organization's, from its COVID-19 dashboard (https://data.who.int/dashboards/covid19) and MERS-CoV dashboard (https://data.who.int/dashboards/mers), under CC BY 4.0 with WHO's terms for datasets. When citing them, credit WHO as the source; this site is an unofficial copy and WHO does not endorse it.
`);
}

/** Builds the site into `out`. */
export async function build(
  out,
  { repository = process.env.GITHUB_REPOSITORY, log = console.log, now = new Date(), failed = updaterResult() } = {},
) {
  if (out === root || !out.startsWith(root)) throw new Error('Output directory must be inside the project');
  const read = async (file) => JSON.parse(await readFile(join(root, file), 'utf8'));
  const config = await read('site.config.json');
  const addresses = resolveAddresses(config, repository);
  const base = addresses.siteUrl ? new URL(addresses.siteUrl).pathname : '/';
  const sets = {};
  for (const virus of VIRUSES) sets[virus] = await read(`data/${virus}.json`).catch(() => null);
  const context = { siteUrl: addresses.siteUrl, base, sets, config };

  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, 'data'), { recursive: true });
  // Files in public/ go to the root of the site as they are, for example the
  // files search engines ask for to confirm who owns the site.
  await cp(join(root, 'public'), out, { recursive: true }).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  await cp(join(root, 'assets'), join(out, 'assets'), { recursive: true });
  for (const virus of VIRUSES) await cp(join(root, 'data', `${virus}.json`), join(out, 'data', `${virus}.json`));
  await cp(join(root, 'LICENSE.txt'), join(out, 'LICENSE.txt'));

  const { indexNowKey, ...published } = config;
  await writeFile(join(out, 'site.config.json'), JSON.stringify({ ...published, ...addresses }, null, 2) + '\n');

  const template = await readFile(join(root, 'index.html'), 'utf8');
  for (const page of PAGES) {
    await mkdir(join(out, page.path), { recursive: true });
    await writeFile(join(out, page.path, 'index.html'), renderPage(template, page, context));
  }

  // For monitoring tools: is the data being kept up to date?
  const { version } = await read('package.json');
  const health = siteHealth(sets, {
    now,
    failed,
    version,
    commit: process.env.GITHUB_SHA?.slice(0, 7),
    address: addresses.siteUrl || base,
  });
  await mkdir(join(out, 'health'), { recursive: true });
  await writeFile(join(out, 'health.json'), serialiseHealth(health.site));
  for (const virus of VIRUSES) await writeFile(join(out, 'health', `${virus}.json`), serialiseHealth(health.datasets[virus]));

  // For search engines and AI assistants.
  const key = /^[a-f0-9]{8,128}$/.test(indexNowKey ?? '') ? indexNowKey : '';
  if (addresses.siteUrl) {
    const checked = [sets.covid?.checkedAt, sets.mers?.checkedAt].filter(Boolean).sort().pop();
    await writeFile(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${addresses.siteUrl}sitemap.xml\n`);
    await writeFile(join(out, 'sitemap.xml'), sitemap(addresses.siteUrl, checked?.slice(0, 10)));
    await writeFile(join(out, 'llms.txt'), llmsTxt(context));
    if (key) await writeFile(join(out, `${key}.txt`), key);
  }
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `indexnow=${addresses.siteUrl ? key : ''}\n`);

  log(`Site assembled in ${out}: ${PAGES.length} pages`);
  log(`Address: ${addresses.siteUrl || '(not set)'}`);
  log(`Health: ${health.site.status} (${VIRUSES.map((virus) => `${virus} ${health.datasets[virus].status}`).join(', ')})`);
  log(`Source link: ${addresses.repository || '(none)'}`);
  return { out, ...addresses };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(resolve(process.argv[2] ?? join(root, '_site'))).catch((error) => {
    console.log(process.env.GITHUB_ACTIONS ? `::error::${error.message}` : `ERROR: ${error.message}`);
    process.exitCode = 1;
  });
}
