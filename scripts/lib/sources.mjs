// Where the data comes from, and how it is fetched.
//
// Cases:      WHO's MERS-CoV dashboard (https://data.who.int/dashboards/mers) reads
//             its numbers from WHO's public xMart OData service. This script reads
//             the same service: weekly cumulative cases per country since 2012.
// Bulletins:  WHO Disease Outbreak News, through the www.who.int content API.
//             WHO's case data has no deaths, so the global death toll and WHO's
//             stated risk level are read from the text of these bulletins.
// EU risk:    ECDC's monthly MERS-CoV update.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Identifies the script to the servers it reads, with a link back when it runs on GitHub.
const USER_AGENT = process.env.GITHUB_REPOSITORY
  ? `mers-cov-tracker/1.0 (+https://github.com/${process.env.GITHUB_REPOSITORY})`
  : 'mers-cov-tracker/1.0';

const XMART = 'https://xmart-api-public.who.int/DATA_';
const CUMULATIVE_CASES = '3D383AFC33FC43'; // indicator "Cumulative MERS Cases"

const odata = (base, params) =>
  `${base}?${Object.entries(params)
    .map(([key, value]) => `$${key}=${encodeURIComponent(value)}`)
    .join('&')}`;

export const URLS = {
  series: odata(`${XMART}/RELAY_MERS`, {
    filter:
      `IND_ID eq '${CUMULATIVE_CASES}' and DIM_TIME_TYPE eq 'WEEK' and DIM_1_CODE eq null ` +
      `and VALUE_NUMERIC gt 0 and DIM_GEO_CODE_TYPE ne 'WHOREGION' ` +
      `and DIM_GEO_CODE_TYPE ne 'WORLDBANKINCOMEGROUP'`,
    select: 'DIM_GEO_CODE_M49,DIM_GEO_CODE_TYPE,DIM_TIME,VALUE_NUMERIC',
  }),
  loaded: odata(`${XMART}/RELAY_MERS`, {
    filter: `IND_ID eq '${CUMULATIVE_CASES}' and DIM_GEO_CODE_M49 eq '001'`,
    select: 'Sys_CommitDateUtc,DIM_TIME',
    orderby: 'DIM_TIME desc',
    top: '1',
  }),
  refCountry: odata(`${XMART}/REF_COUNTRY`, {
    select: 'CODE_ISO_NUMERIC,CODE_ISO_2,CODE_ISO_3,GRP_WHO_REGION,NAME_SHORT_EN',
  }),
  bulletins: odata('https://www.who.int/api/news/diseaseoutbreaknews', {
    filter: "contains(Title,'MERS') or contains(Title,'Middle East respiratory syndrome')",
    orderby: 'PublicationDateAndTime desc',
    top: '12',
    select:
      'Title,PublicationDateAndTime,ItemDefaultUrl,UrlName,DonId,Summary,Overview,Epidemiology,Assessment',
  }),
  ecdcEvent: 'https://www.ecdc.europa.eu/en/public-health-events/2012-EIP-00049',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, { accept, attempts = 3, timeoutMs = 60_000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: accept },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(2_000 * attempt);
    }
  }
  throw new Error(`${new URL(url).host}: ${lastError?.message ?? lastError}`);
}

/** Reads every page of an OData collection. */
async function odataRows(url) {
  const rows = [];
  let next = url;
  for (let page = 0; next && page < 50; page++) {
    const body = await (await request(next, { accept: 'application/json' })).json();
    if (!Array.isArray(body?.value)) throw new Error(`${new URL(url).host}: response has no rows`);
    rows.push(...body.value);
    next = body['@odata.nextLink'] ?? null;
  }
  return rows;
}

const text = async (url) => (await request(url, { accept: 'text/html' })).text();

/** Live sources. */
export const live = {
  series: () => odataRows(URLS.series),
  loaded: () => odataRows(URLS.loaded),
  refCountry: () => odataRows(URLS.refCountry),
  bulletins: () => odataRows(URLS.bulletins),
  ecdcEvent: () => text(URLS.ecdcEvent),
  ecdcUpdate: (url) => {
    if (!url.startsWith('https://www.ecdc.europa.eu/')) throw new Error('Unexpected ECDC link');
    return text(url);
  },
};

/** Recorded sources, for tests and for running without network access. */
export function recorded(dir) {
  const json = async (name) => JSON.parse(await readFile(join(dir, name), 'utf8')).value;
  const file = (name) => readFile(join(dir, name), 'utf8');
  return {
    series: () => json('relay_mers.json'),
    loaded: () => json('relay_loaded.json'),
    refCountry: () => json('ref_country.json'),
    bulletins: () => json('don.json'),
    ecdcEvent: () => file('ecdc-event.html'),
    ecdcUpdate: () => file('ecdc-update.html'),
  };
}
