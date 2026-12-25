#!/usr/bin/env node
// Assembles the files that get published, and fills in the two addresses that
// depend on where the project lives: the site's own address and the link to
// its source code. Neither is written anywhere in the source, so the project
// can be moved, renamed or given a custom domain without editing code.
//
//   node scripts/build-site.mjs [output directory, default _site]
//
// In site.config.json:
//   "siteUrl":    "auto" = the GitHub Pages address of this repository,
//                 or the full address of a custom domain.
//   "repository": "auto" = this repository on GitHub,
//                 "" = do not link to the source code,
//                 or any https address.

import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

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

const SOCIAL_IMAGE = '<meta property="og:image" content="assets/social-card.png">';

/** Makes the sharing image absolute and adds the canonical address. */
export function finishHtml(html, siteUrl) {
  if (!html.includes(SOCIAL_IMAGE)) throw new Error('index.html: sharing image tag not found');
  if (!siteUrl) return html;
  return html.replace(
    SOCIAL_IMAGE,
    `<meta property="og:image" content="${siteUrl}assets/social-card.png">\n` +
      `  <meta property="og:url" content="${siteUrl}">\n` +
      `  <link rel="canonical" href="${siteUrl}">`,
  );
}

async function main() {
  const out = resolve(process.argv[2] ?? join(root, '_site'));
  if (out === root || !out.startsWith(root)) throw new Error('Output directory must be inside the project');

  const config = JSON.parse(await readFile(join(root, 'site.config.json'), 'utf8'));
  const addresses = resolveAddresses(config, process.env.GITHUB_REPOSITORY);

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await cp(join(root, 'assets'), join(out, 'assets'), { recursive: true });
  await mkdir(join(out, 'data'), { recursive: true });
  for (const file of ['covid.json', 'mers.json']) await cp(join(root, 'data', file), join(out, 'data', file));
  await cp(join(root, 'LICENSE.txt'), join(out, 'LICENSE.txt'));

  await writeFile(join(out, 'site.config.json'), JSON.stringify({ ...config, ...addresses }, null, 2) + '\n');
  await writeFile(
    join(out, 'index.html'),
    finishHtml(await readFile(join(root, 'index.html'), 'utf8'), addresses.siteUrl),
  );

  console.log(`Site assembled in ${out}`);
  console.log(`Address: ${addresses.siteUrl || '(not set)'}`);
  console.log(`Source link: ${addresses.repository || '(none)'}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.log(process.env.GITHUB_ACTIONS ? `::error::${error.message}` : `ERROR: ${error.message}`);
    process.exitCode = 1;
  });
}
