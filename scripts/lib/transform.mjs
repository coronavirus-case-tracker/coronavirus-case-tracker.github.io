// Pure functions that turn raw source responses into the site's data file.
// Nothing in here touches the network or the file system, so all of it is
// covered by `npm test`.

/** WHO geo-group codes for its six regions, as used in REF_COUNTRY.GRP_WHO_REGION. */
export const WHO_REGIONS = {
  953: 'AFR',
  954: 'AMR',
  955: 'SEAR',
  956: 'EUR',
  957: 'EMR',
  958: 'WPR',
};

/** Geo types in the WHO series that are sums of other rows, not places. */
const AGGREGATE_TYPES = new Set(['GLOBAL', 'WHOREGION', 'WORLDBANKINCOMEGROUP']);

const DAY = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const toTime = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`);

/**
 * Groups the WHO cumulative-case rows by place.
 *
 * @param rows  rows from RELAY_MERS: { DIM_GEO_CODE_M49, DIM_GEO_CODE_TYPE, DIM_TIME, VALUE_NUMERIC }
 * @returns { global: [[week, cumulative]], places: Map<m49, [[week, cumulative]]> }
 */
export function groupSeries(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('WHO case series is empty');
  }
  const byPlace = new Map();
  let global = null;

  for (const row of rows) {
    const code = String(row.DIM_GEO_CODE_M49 ?? '').padStart(3, '0');
    const type = String(row.DIM_GEO_CODE_TYPE ?? '');
    const week = String(row.DIM_TIME ?? '').slice(0, 10);
    const value = Number(row.VALUE_NUMERIC);

    if (!ISO_DATE.test(week) || Number.isNaN(toTime(week))) {
      throw new Error(`WHO case series has an unreadable week: ${JSON.stringify(row.DIM_TIME)}`);
    }
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`WHO case series has an unreadable value for ${code} ${week}: ${row.VALUE_NUMERIC}`);
    }
    if (AGGREGATE_TYPES.has(type) && type !== 'GLOBAL') continue;

    let points;
    if (type === 'GLOBAL') {
      global ??= new Map();
      points = global;
    } else {
      if (!byPlace.has(code)) byPlace.set(code, new Map());
      points = byPlace.get(code);
    }
    if (points.has(week) && points.get(week) !== value) {
      throw new Error(`WHO case series has two different values for ${code} ${week}`);
    }
    points.set(week, value);
  }

  if (!global) throw new Error('WHO case series has no global row');

  const sorted = (points) => [...points.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return {
    global: sorted(global),
    places: new Map([...byPlace.entries()].map(([code, points]) => [code, sorted(points)])),
  };
}

/**
 * Summarises one cumulative series.
 *
 * Works the same on a full weekly series and on one that only lists the weeks
 * where the total changed, because the total carries forward between rows.
 *
 * Yearly figures are assigned to the year in which the week ends.
 */
export function summariseSeries(points, latestWeek) {
  const last91 = toTime(latestWeek) - 91 * DAY;
  const last364 = toTime(latestWeek) - 364 * DAY;

  const byYear = {};
  const steps = [];
  let previous = 0;
  let firstCaseWeek = null;
  let latestCaseWeek = null;
  let casesLast90Days = 0;
  let casesLast12Months = 0;

  for (const [week, cumulative] of points) {
    const added = cumulative - previous;
    previous = cumulative;
    if (added === 0) continue;

    const year = week.slice(0, 4);
    byYear[year] = (byYear[year] ?? 0) + added;
    const time = toTime(week);
    if (time > last91) casesLast90Days += added;
    if (time > last364) casesLast12Months += added;

    if (added > 0) {
      firstCaseWeek ??= week;
      latestCaseWeek = week;
      steps.push([week, added, cumulative]);
    }
  }

  return {
    cases: previous,
    byYear,
    firstCaseWeek,
    latestCaseWeek,
    casesLast90Days,
    casesLast12Months,
    steps,
  };
}

/**
 * Builds the case part of the data file from the WHO series and country list.
 *
 * @param rows        RELAY_MERS rows (see groupSeries)
 * @param refCountry  REF_COUNTRY rows: { CODE_ISO_NUMERIC, CODE_ISO_2, CODE_ISO_3, GRP_WHO_REGION, NAME_SHORT_EN }
 */
export function buildCases(rows, refCountry = []) {
  const { global, places } = groupSeries(rows);
  const latestWeek = global[global.length - 1][0];
  const year = latestWeek.slice(0, 4);

  const meta = new Map(
    refCountry.map((c) => [String(c.CODE_ISO_NUMERIC).padStart(3, '0'), c]),
  );

  const world = summariseSeries(global, latestWeek);
  const weekly = world.steps.map(([week, added]) => [week, added]);
  const peak = weekly.reduce((best, w) => (w[1] > best[1] ? w : best), ['', 0]);

  const countries = [];
  const recent = [];
  for (const [m49, points] of places) {
    const s = summariseSeries(points, latestWeek);
    if (s.cases === 0) continue;
    const ref = meta.get(m49);
    countries.push({
      m49,
      iso2: ref?.CODE_ISO_2 ?? null,
      iso3: ref?.CODE_ISO_3 ?? null,
      name: ref?.NAME_SHORT_EN ?? `Area ${m49}`,
      region: WHO_REGIONS[ref?.GRP_WHO_REGION] ?? null,
      cases: s.cases,
      casesThisYear: s.byYear[year] ?? 0,
      casesLast90Days: s.casesLast90Days,
      casesLast12Months: s.casesLast12Months,
      firstCaseWeek: s.firstCaseWeek,
      latestCaseWeek: s.latestCaseWeek,
      byYear: s.byYear,
    });
    for (const [week, added, total] of s.steps) recent.push({ week, m49, added, total });
  }

  countries.sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name));
  recent.sort((a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : b.added - a.added));

  return {
    year: Number(year),
    latestWeek,
    global: {
      cases: world.cases,
      countries: countries.length,
      casesThisYear: world.byYear[year] ?? 0,
      casesLast90Days: world.casesLast90Days,
      casesLast12Months: world.casesLast12Months,
      firstCaseWeek: world.firstCaseWeek,
      latestCaseWeek: world.latestCaseWeek,
      peakWeek: { week: peak[0], cases: peak[1] },
      byYear: world.byYear,
      weekly,
    },
    countries,
    recent: recent.slice(0, 12),
    countrySum: countries.reduce((sum, c) => sum + c.cases, 0),
  };
}

// ---------------------------------------------------------------------------
// Text extraction from WHO Disease Outbreak News and ECDC updates
// ---------------------------------------------------------------------------

const ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…',
};

/** Strips markup and decodes entities; the result is never used as HTML. */
export function plainText(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

export function sentences(text) {
  return String(text ?? '')
    .split(/(?<=[.!?])\s+(?=[A-Z“"'(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const DATE_IN_TEXT = new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})\\s+(\\d{4})\\b`, 'gi');

/** Returns the last "20 December 2026"-style date in a sentence as 2026-12-20, or null. */
export function lastDateIn(text) {
  let found = null;
  for (const m of String(text ?? '').matchAll(DATE_IN_TEXT)) {
    const month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    const iso = `${m[3]}-${String(month).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
    if (!Number.isNaN(toTime(iso))) found = iso;
  }
  return found;
}

const number = (s) => Number(String(s).replace(/[ ,.\u00a0\u202f]/g, ''));

// A whole number, optionally grouped in thousands: 2649, 2,649, 2 649.
const NUMBER = '(\\d{1,3}(?:[ ,.\\u00a0\\u202f]\\d{3})+|\\d+)';

const TOTALS = new RegExp(
  `${NUMBER}\\s+` +
    '(?:laboratory[- ]confirmed\\s+)?(?:MERS(?:-CoV)?\\s+)?cases\\b' +
    '[^.;]{0,180}?' +
    '\\b(?:and|including|with)\\s+' +
    `${NUMBER}\\s+` +
    '(?:associated\\s+|related\\s+|MERS-related\\s+)?deaths\\b',
  'gi',
);

/**
 * Finds the global cumulative cases and deaths stated in a WHO bulletin.
 *
 * WHO's public case data has no deaths, so the death toll is read from the
 * sentence WHO uses in its bulletins. A match only counts when the case figure
 * in the same sentence is close to WHO's own global total, which rules out
 * country-level and single-year sentences.
 *
 * @param text          plain text of the bulletin
 * @param globalCases   current global total from the WHO case series
 */
export function extractGlobalTotals(text, globalCases) {
  for (const sentence of sentences(text)) {
    for (const m of sentence.matchAll(TOTALS)) {
      const cases = number(m[1]);
      const deaths = number(m[2]);
      if (!Number.isInteger(cases) || !Number.isInteger(deaths)) continue;
      if (cases > globalCases + 50 || cases < globalCases * 0.9) continue;
      if (deaths < cases * 0.2 || deaths > cases * 0.6) continue;
      return { cases, deaths, asOf: lastDateIn(sentence) };
    }
  }
  return null;
}

const LEVEL = '(very low|low|moderate|high|very high)';
const WHO_RISK = new RegExp(`\\b(?:as|remains?|is|was)\\s+${LEVEL}\\b`, 'i');

/** Finds WHO's stated global risk level in a bulletin: { level, assessedOn } or null. */
export function extractWhoRisk(text) {
  for (const sentence of sentences(text)) {
    if (!/\brisk\b/i.test(sentence) || !/\bglobal/i.test(sentence)) continue;
    const m = sentence.match(WHO_RISK);
    if (m) return { level: m[1].toLowerCase(), assessedOn: lastDateIn(sentence) };
  }
  return null;
}

const ECDC_RISK = [
  new RegExp(`\\bposes?\\s+an?\\s+${LEVEL}\\s+risk\\s+(?:to|for)\\s+the\\s+EU/EEA`, 'i'),
  new RegExp(`\\brisk\\b[^.]{0,120}?\\bEU/EEA\\s*\\(\\s*${LEVEL}\\s+risk\\s*\\)`, 'i'),
  new RegExp(`\\brisk\\s+(?:to|for)\\s+the\\s+EU/EEA\\s+(?:is|remains)\\s+(?:considered\\s+(?:to be\\s+)?)?${LEVEL}\\b`, 'i'),
];

/** Finds ECDC's stated risk level for the EU/EEA in an update page, or null. */
export function extractEcdcRisk(text) {
  for (const sentence of sentences(text)) {
    for (const pattern of ECDC_RISK) {
      const m = sentence.match(pattern);
      if (m) return { level: m[1].toLowerCase() };
    }
  }
  return null;
}

/** Finds the newest update link on ECDC's MERS event page: { url, published } or null. */
export function latestEcdcUpdate(html, base = 'https://www.ecdc.europa.eu') {
  let best = null;
  const links = String(html ?? '').matchAll(
    /href="((?:https:\/\/www\.ecdc\.europa\.eu)?\/en\/public-health-events\/2012-eip-00049\/(\d{4}-\d{2}-\d{2}))"/gi,
  );
  for (const m of links) {
    if (Number.isNaN(toTime(m[2]))) continue;
    if (!best || m[2] > best.published) {
      best = { url: new URL(m[1], base).href, published: m[2] };
    }
  }
  return best;
}

const BULLETIN_BASE = 'https://www.who.int/emergencies/disease-outbreak-news/item';

/** Normalises WHO bulletin items, newest first. */
export function buildBulletins(items, limit = 6) {
  return (items ?? [])
    .filter((it) => it?.Title && it?.PublicationDateAndTime && /^\/[\w\-().%]+$/.test(it.ItemDefaultUrl ?? ''))
    .map((it) => ({
      id: it.DonId || it.UrlName || it.ItemDefaultUrl.slice(1),
      title: plainText(it.Title),
      published: new Date(it.PublicationDateAndTime).toISOString(),
      url: BULLETIN_BASE + it.ItemDefaultUrl,
    }))
    .sort((a, b) => (a.published < b.published ? 1 : -1))
    .slice(0, limit);
}

/**
 * Reads global totals and the WHO risk level from bulletin items, newest first.
 * Each is taken from the most recent bulletin that states it.
 */
export function readBulletins(items, globalCases) {
  const ordered = [...(items ?? [])].sort((a, b) =>
    String(a.PublicationDateAndTime) < String(b.PublicationDateAndTime) ? 1 : -1,
  );
  let deaths = null;
  let risk = null;

  for (const it of ordered) {
    const source = {
      title: plainText(it.Title),
      published: new Date(it.PublicationDateAndTime).toISOString(),
      url: BULLETIN_BASE + it.ItemDefaultUrl,
    };
    const fields = [it.Assessment, it.Summary, it.Overview, it.Epidemiology].map(plainText);

    if (!deaths) {
      for (const text of fields) {
        const found = extractGlobalTotals(text, globalCases);
        if (found) {
          deaths = {
            value: found.deaths,
            reportedCases: found.cases,
            asOf: found.asOf ?? source.published.slice(0, 10),
            source,
          };
          break;
        }
      }
    }
    if (!risk) {
      for (const text of fields) {
        const found = extractWhoRisk(text);
        if (found) {
          risk = { level: found.level, assessedOn: found.assessedOn, source };
          break;
        }
      }
    }
    if (deaths && risk) break;
  }
  return { deaths, risk };
}

// ---------------------------------------------------------------------------
// Checks before anything is written
// ---------------------------------------------------------------------------

export const LIMITS = {
  /** A drop larger than this in the global total is treated as a broken source. */
  maxDrop: 10,
  /** A rise larger than this between two runs needs a person to confirm it. */
  maxRise: 500,
};

/**
 * Compares new data with what is currently published.
 *
 * `errors` stop the update, so the site keeps its last good data.
 * `warnings` are published with the data and shown on the site.
 */
export function check(next, previous, { allowLargeChange = false } = {}) {
  const errors = [];
  const warnings = [];
  const g = next.global;

  if (!Number.isInteger(g.cases) || g.cases <= 0) errors.push('Global case total is missing or zero.');
  if (!next.countries.length) errors.push('No country has any cases.');
  if (next.countries.some((c) => !Number.isInteger(c.cases) || c.cases < 0)) {
    errors.push('A country has an unreadable case total.');
  }
  for (const [year, n] of Object.entries(g.byYear)) {
    if (n < 0) warnings.push({ code: 'negative-year', year: Number(year), value: n });
  }

  if (next.countrySum !== g.cases) {
    warnings.push({ code: 'sum-mismatch', countries: next.countrySum, global: g.cases });
  }
  if (g.deaths && g.deaths.value > g.cases) errors.push('Deaths exceed cases.');

  const before = previous?.global?.cases;
  if (Number.isInteger(before) && !allowLargeChange) {
    if (g.cases < before - LIMITS.maxDrop) {
      errors.push(`Global total fell from ${before} to ${g.cases}; refusing to publish without review.`);
    }
    if (g.cases > before + LIMITS.maxRise) {
      errors.push(`Global total rose from ${before} to ${g.cases} in one update; refusing to publish without review.`);
    }
  }
  return { errors, warnings };
}

/** The data file without the fields that change on every run. */
export function fingerprint(data) {
  const { checkedAt, ...rest } = data ?? {};
  return JSON.stringify(rest);
}
