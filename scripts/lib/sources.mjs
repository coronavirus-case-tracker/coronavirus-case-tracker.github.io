// Where the data comes from, and how it is fetched.
//
// WHO's dashboards (https://data.who.int/dashboards/covid19 and .../mers) read
// their numbers from WHO's public xMart OData service. This script reads the
// same service.
//
// COVID-19:   weekly new cases and deaths for the world since 2020, the same
//             per place for recent weeks, and cumulative totals per place.
// MERS:       weekly cumulative cases per country since 2012.
// Bulletins:  WHO Disease Outbreak News, through the www.who.int content API.
//             WHO's MERS case data has no deaths, so the global death toll and
//             WHO's stated risk level are read from the text of these bulletins.
// EU risk:    ECDC's monthly MERS-CoV update.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Identifies the script to the servers it reads, with a link back when it runs on GitHub.
const USER_AGENT = process.env.GITHUB_REPOSITORY
  ? `coronavirus-tracker/2.0 (+https://github.com/${process.env.GITHUB_REPOSITORY})`
  : 'coronavirus-tracker/2.0';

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

// --- COVID-19 ---------------------------------------------------------------

const COVID = {
  cases: { weekly: 'COVID_CASES_CONFIRMED_NEW_LAST_7DAYS', total: 'COVID_CASES_CONFIRMED_CUMULATIVE' },
  deaths: { weekly: 'COVID_DEATHS_NEW_LAST_7DAYS', total: 'COVID_DEATHS_CUMULATIVE' },
};
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const day = (value) => {
  if (!ISO_DATE.test(value)) throw new Error(`Not a date: ${value}`);
  return value;
};

/** How far back the per-place weekly reports are read, in weeks. */
export const COVID_RECENT_WEEKS = 26;

export const COVID_URLS = {
  /** Weekly new cases or deaths for the world, from the first week on. */
  weeklyGlobal: (measure) =>
    odata(`${XMART}/RELAY_COVID`, {
      filter:
        `IND_CODE eq '${COVID[measure].weekly}' and DIM_TIME_TYPE eq 'WEEK' ` +
        `and DIM_GEO_CODE_M49 eq '001' and DIM_1_CODE eq null`,
      select: 'DIM_TIME,VALUE_NUMERIC',
      orderby: 'DIM_TIME',
    }),
  /** Weekly new cases or deaths per place since a given week. Weeks without a report have no row. */
  weeklyPlaces: (measure, since) =>
    odata(`${XMART}/RELAY_COVID`, {
      filter:
        `IND_CODE eq '${COVID[measure].weekly}' and DIM_TIME_TYPE eq 'WEEK' ` +
        `and DIM_GEO_CODE_TYPE eq 'COUNTRY' and DIM_1_CODE eq null ` +
        `and DIM_TIME ge '${day(since)}' and VALUE_NUMERIC ne null`,
      select: 'DIM_GEO_CODE_M49,DIM_TIME,VALUE_NUMERIC',
    }),
  /** Cumulative cases or deaths per place and for the world since a given week. */
  totals: (measure, since) =>
    odata(`${XMART}/RELAY_COVID`, {
      filter:
        `IND_CODE eq '${COVID[measure].total}' and DIM_1_CODE eq null and DIM_TIME ge '${day(since)}' ` +
        `and (DIM_GEO_CODE_TYPE eq 'COUNTRY' or DIM_GEO_CODE_TYPE eq 'GLOBAL')`,
      select: 'DIM_GEO_CODE_M49,DIM_GEO_CODE_TYPE,DIM_TIME,VALUE_NUMERIC',
    }),
  loaded: () =>
    odata(`${XMART}/RELAY_COVID`, {
      filter:
        `IND_CODE eq '${COVID.cases.weekly}' and DIM_TIME_TYPE eq 'WEEK' ` +
        `and DIM_GEO_CODE_M49 eq '001' and DIM_1_CODE eq null`,
      select: 'Sys_CommitDateUtc,DIM_TIME',
      orderby: 'DIM_TIME desc',
      top: '1',
    }),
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
  covid: {
    weeklyGlobal: (measure) => odataRows(COVID_URLS.weeklyGlobal(measure)),
    weeklyPlaces: (measure, since) => odataRows(COVID_URLS.weeklyPlaces(measure, since)),
    totals: (measure, since) => odataRows(COVID_URLS.totals(measure, since)),
    loaded: () => odataRows(COVID_URLS.loaded()),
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
    covid: {
      weeklyGlobal: (measure) => json(`covid_weekly_global_${measure}.json`),
      weeklyPlaces: (measure) => json(`covid_weekly_places_${measure}.json`),
      totals: (measure) => json(`covid_totals_${measure}.json`),
      loaded: () => json('covid_loaded.json'),
    },
  };
}
