// Pure functions that turn WHO's COVID-19 rows into data/covid.json.
// Nothing in here touches the network or the file system.
//
// WHO publishes one row per place and week. A week with no row, or with an
// empty value, means the place sent no report for that week. That is different
// from a report of zero, and the difference is kept: figures for a place that
// has not reported are null, never 0.

import { WHO_REGIONS } from './transform.mjs';

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const toTime = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`);
const toDate = (time) => new Date(time).toISOString().slice(0, 10);
const code = (value) => String(value ?? '').padStart(3, '0');

/** Places in WHO's COVID-19 data that its country list does not describe. */
const EXTRA_PLACES = {
  412: { CODE_ISO_2: 'XK', CODE_ISO_3: 'XKX', GRP_WHO_REGION: '956', NAME_SHORT_EN: 'Kosovo' },
};

function readRow(row, what) {
  const week = String(row?.DIM_TIME ?? '').slice(0, 10);
  if (!ISO_DATE.test(week) || Number.isNaN(toTime(week))) {
    throw new Error(`${what} has an unreadable week: ${JSON.stringify(row?.DIM_TIME)}`);
  }
  const raw = row.VALUE_NUMERIC;
  if (raw === null || raw === undefined || raw === '') return { week, value: null };
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    throw new Error(`${what} has an unreadable value for ${week}: ${JSON.stringify(raw)}`);
  }
  return { week, value };
}

/**
 * Turns the global weekly rows into one unbroken list of weeks.
 * A missing week counts as zero and is reported in `gaps`.
 *
 * @returns { from, values: number[], gaps: string[] }
 */
export function weeklySeries(rows, what = 'WHO weekly series') {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`${what} is empty`);
  const byWeek = new Map();
  for (const row of rows) {
    const { week, value } = readRow(row, what);
    if (byWeek.has(week) && byWeek.get(week) !== (value ?? 0)) {
      throw new Error(`${what} has two different values for ${week}`);
    }
    byWeek.set(week, value ?? 0);
  }
  const weeks = [...byWeek.keys()].sort();
  const first = toTime(weeks[0]);
  const last = toTime(weeks[weeks.length - 1]);
  if ((last - first) % WEEK !== 0) throw new Error(`${what} does not run in whole weeks`);

  const values = [];
  const gaps = [];
  for (let time = first; time <= last; time += WEEK) {
    const week = toDate(time);
    if (!byWeek.has(week)) gaps.push(week);
    values.push(byWeek.get(week) ?? 0);
  }
  for (const week of weeks) {
    if ((toTime(week) - first) % WEEK !== 0) throw new Error(`${what} has a week off the weekly grid: ${week}`);
  }
  return { from: weeks[0], values, gaps };
}

/** Lines a second series up with the weeks of the first; weeks it lacks count as zero. */
function alignTo(series, from, length) {
  const offset = Math.round((toTime(series.from) - toTime(from)) / WEEK);
  return Array.from({ length }, (_, i) => series.values[i - offset] ?? 0);
}

const sum = (values) => values.reduce((total, value) => total + value, 0);

/** Sums of the last four weeks and of the four before them. */
function windows(values) {
  const n = values.length;
  return { last28: sum(values.slice(Math.max(0, n - 4))), prev28: sum(values.slice(Math.max(0, n - 8), Math.max(0, n - 4))) };
}

/**
 * Per-place reports from the recent weekly rows.
 * @returns Map<m49, Map<week, value>>, rows with an empty value left out
 */
function recentByPlace(rows, what) {
  const places = new Map();
  for (const row of rows ?? []) {
    const { week, value } = readRow(row, what);
    if (value === null) continue;
    const m49 = code(row.DIM_GEO_CODE_M49);
    if (!places.has(m49)) places.set(m49, new Map());
    places.get(m49).set(week, value);
  }
  return places;
}

/** The newest cumulative value for each place, and for the world. */
function latestCumulative(rows, what) {
  const places = new Map();
  let world = null;
  for (const row of rows ?? []) {
    const { week, value } = readRow(row, what);
    if (value === null) continue;
    if (value < 0) throw new Error(`${what} has a negative total for ${code(row.DIM_GEO_CODE_M49)}`);
    const type = String(row.DIM_GEO_CODE_TYPE ?? '');
    if (type === 'GLOBAL') {
      if (!world || week > world.week) world = { week, value };
    } else if (type === 'COUNTRY') {
      const m49 = code(row.DIM_GEO_CODE_M49);
      const known = places.get(m49);
      if (!known || week > known.week) places.set(m49, { week, value });
    }
  }
  return { places, world };
}

/**
 * Builds the COVID-19 part of the site's data.
 *
 * @param input.globalCases     weekly new cases, world: { DIM_TIME, VALUE_NUMERIC }
 * @param input.globalDeaths    weekly new deaths, world
 * @param input.countryCases    weekly new cases per place for recent weeks: { DIM_GEO_CODE_M49, DIM_TIME, VALUE_NUMERIC }
 * @param input.countryDeaths   weekly new deaths per place for recent weeks
 * @param input.totalCases      cumulative cases per place and world for recent weeks, with DIM_GEO_CODE_TYPE
 * @param input.totalDeaths     cumulative deaths per place and world for recent weeks
 * @param input.refCountry      WHO country list (REF_COUNTRY rows)
 * @param input.recentWeeks     how many of the newest weeks are kept per place, for the small charts
 */
export function buildCovid({ globalCases, globalDeaths, countryCases, countryDeaths, totalCases, totalDeaths, refCountry = [], recentWeeks = 26 }) {
  const warnings = [];
  const cases = weeklySeries(globalCases, 'WHO COVID-19 weekly cases');
  const deathsRaw = weeklySeries(globalDeaths, 'WHO COVID-19 weekly deaths');
  const count = cases.values.length;
  const deaths = { from: cases.from, values: alignTo(deathsRaw, cases.from, count) };
  if (cases.gaps.length || deathsRaw.gaps.length) {
    warnings.push({ code: 'covid-weekly-gap', weeks: [...new Set([...cases.gaps, ...deathsRaw.gaps])].slice(0, 8) });
  }

  const first = toTime(cases.from);
  const weekAt = (i) => toDate(first + i * WEEK);
  const latestWeek = weekAt(count - 1);
  const lastFour = new Set([0, 1, 2, 3].map((k) => weekAt(count - 1 - k)));
  const previousFour = new Set([4, 5, 6, 7].map((k) => weekAt(count - 1 - k)));
  // The newest weeks, oldest first: each place's weekly cases are published for these.
  const recent = Array.from({ length: Math.min(recentWeeks, count) }, (_, k) => weekAt(count - Math.min(recentWeeks, count) + k));

  const byYear = {};
  for (let i = 0; i < count; i++) {
    const year = weekAt(i).slice(0, 4);
    byYear[year] ??= { cases: 0, deaths: 0 };
    byYear[year].cases += cases.values[i];
    byYear[year].deaths += deaths.values[i];
  }
  const peakOf = (values) => {
    let best = 0;
    for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
    return { week: weekAt(best), value: values[best] };
  };

  const cumulativeCases = latestCumulative(totalCases, 'WHO COVID-19 cumulative cases');
  const cumulativeDeaths = latestCumulative(totalDeaths, 'WHO COVID-19 cumulative deaths');
  if (cumulativeCases.places.size === 0) throw new Error('WHO COVID-19 cumulative cases list no places');

  const weeklyCases = recentByPlace(countryCases, 'WHO COVID-19 weekly cases by place');
  const weeklyDeaths = recentByPlace(countryDeaths, 'WHO COVID-19 weekly deaths by place');
  const meta = new Map(refCountry.map((c) => [code(c.CODE_ISO_NUMERIC), c]));

  const windowSum = (reports, weeks) => {
    if (!reports) return null;
    let total = null;
    for (const [week, value] of reports) if (weeks.has(week)) total = (total ?? 0) + value;
    return total;
  };
  const newest = (reports) => (reports?.size ? [...reports.keys()].sort().pop() : null);

  const countries = [];
  for (const [m49, total] of cumulativeCases.places) {
    const ref = meta.get(m49) ?? EXTRA_PLACES[Number(m49)];
    const c = weeklyCases.get(m49);
    const d = weeklyDeaths.get(m49);
    countries.push({
      m49,
      iso2: ref?.CODE_ISO_2 ?? null,
      iso3: ref?.CODE_ISO_3 ?? null,
      name: ref?.NAME_SHORT_EN ?? `Area ${m49}`,
      region: WHO_REGIONS[ref?.GRP_WHO_REGION] ?? null,
      cases: total.value,
      deaths: cumulativeDeaths.places.get(m49)?.value ?? null,
      cases28: windowSum(c, lastFour),
      casesPrev28: windowSum(c, previousFour),
      deaths28: windowSum(d, lastFour),
      deathsPrev28: windowSum(d, previousFour),
      lastReport: newest(c),
      // Weekly cases in the newest weeks, oldest first; null is a week without a report.
      // Left out for places that sent nothing in that time.
      ...(recent.some((week) => c?.has(week)) ? { weekly: recent.map((week) => c.get(week) ?? null) } : {}),
    });
  }
  countries.sort((a, b) => (b.cases28 ?? -1) - (a.cases28 ?? -1) || b.cases - a.cases || a.name.localeCompare(b.name));

  const weeklyTotalCases = sum(cases.values);
  const weeklyTotalDeaths = sum(deaths.values);
  const worldCases = cumulativeCases.world?.value ?? weeklyTotalCases;
  const worldDeaths = cumulativeDeaths.world?.value ?? weeklyTotalDeaths;
  if (worldCases !== weeklyTotalCases || worldDeaths !== weeklyTotalDeaths) {
    warnings.push({
      code: 'covid-weekly-sum',
      cases: { weekly: weeklyTotalCases, total: worldCases },
      deaths: { weekly: weeklyTotalDeaths, total: worldDeaths },
    });
  }
  const totalWeek = cumulativeCases.world?.week ?? [...cumulativeCases.places.values()].map((p) => p.week).sort().pop();
  if (totalWeek !== latestWeek) warnings.push({ code: 'covid-totals-behind', totals: totalWeek, weekly: latestWeek });

  const c28 = windows(cases.values);
  const d28 = windows(deaths.values);
  const placeCases = sum(countries.map((p) => p.cases));
  const placeDeaths = sum(countries.map((p) => p.deaths ?? 0));

  return {
    latestWeek,
    year: Number(latestWeek.slice(0, 4)),
    global: {
      cases: worldCases,
      deaths: worldDeaths,
      cases28: c28.last28,
      casesPrev28: c28.prev28,
      deaths28: d28.last28,
      deathsPrev28: d28.prev28,
      places: countries.length,
      reporting28: countries.filter((p) => p.cases28 !== null).length,
      withCases28: countries.filter((p) => p.cases28 > 0).length,
      unassigned: { cases: worldCases - placeCases, deaths: worldDeaths - placeDeaths },
      firstWeek: cases.from,
      peakWeek: (({ week, value }) => ({ week, cases: value }))(peakOf(cases.values)),
      peakDeathsWeek: (({ week, value }) => ({ week, deaths: value }))(peakOf(deaths.values)),
      byYear,
      weekly: { from: cases.from, cases: cases.values, deaths: deaths.values },
    },
    countries,
    warnings,
  };
}

export const COVID_LIMITS = {
  /** Fewer weeks than this means the series was cut short. */
  minWeeks: 300,
  /** Fewer places than this means the list is incomplete. */
  minPlaces: 200,
  /** WHO revises past weeks, so totals can fall a little. A larger fall is treated as a broken source. */
  maxDropShare: 0.005,
  /** A rise larger than this between two runs needs a person to confirm it. */
  maxRise: 5_000_000,
  /** The newest week may lag; beyond this many days the data is flagged as old. */
  staleDays: 45,
};

/**
 * Checks new COVID-19 data against what is currently published.
 * `errors` stop the update; `warnings` are published with the data.
 */
export function checkCovid(next, previous, { allowLargeChange = false, now = Date.now(), limits = COVID_LIMITS } = {}) {
  const errors = [];
  const warnings = [];
  const g = next.global;
  const whole = (n) => Number.isInteger(n) && n >= 0;

  if (!whole(g.cases) || g.cases === 0) errors.push('COVID-19: global case total is missing or zero.');
  if (!whole(g.deaths)) errors.push('COVID-19: global death total is missing.');
  if (whole(g.cases) && whole(g.deaths) && g.deaths > g.cases) errors.push('COVID-19: deaths exceed cases.');
  if (g.weekly.cases.length < limits.minWeeks) {
    errors.push(`COVID-19: the weekly series has ${g.weekly.cases.length} weeks; at least ${limits.minWeeks} are expected.`);
  }
  if (g.weekly.cases.length !== g.weekly.deaths.length) errors.push('COVID-19: cases and deaths cover different weeks.');
  if (next.countries.length < limits.minPlaces) {
    errors.push(`COVID-19: only ${next.countries.length} places are listed; at least ${limits.minPlaces} are expected.`);
  }
  if (next.countries.some((p) => !whole(p.cases) || (p.deaths !== null && !whole(p.deaths)))) {
    errors.push('COVID-19: a place has an unreadable total.');
  }
  if (g.unassigned.cases < 0 || g.unassigned.deaths < 0) {
    warnings.push({ code: 'covid-sum-mismatch', cases: g.unassigned.cases, deaths: g.unassigned.deaths });
  }
  if (g.weekly.cases.some((n) => n < 0) || g.weekly.deaths.some((n) => n < 0)) warnings.push({ code: 'covid-negative-week' });

  const ageDays = Math.floor((now - Date.parse(`${next.latestWeek}T00:00:00Z`)) / DAY);
  if (ageDays > limits.staleDays) warnings.push({ code: 'covid-data-old', latestWeek: next.latestWeek, days: ageDays });

  const before = previous?.global;
  if (before && !allowLargeChange) {
    for (const key of ['cases', 'deaths']) {
      if (!whole(before[key]) || !whole(g[key])) continue;
      if (g[key] < before[key] * (1 - limits.maxDropShare)) {
        errors.push(`COVID-19: global ${key} fell from ${before[key]} to ${g[key]}; refusing to publish without review.`);
      }
      if (key === 'cases' && g.cases > before.cases + limits.maxRise) {
        errors.push(`COVID-19: global cases rose from ${before.cases} to ${g.cases} in one update; refusing to publish without review.`);
      }
    }
  }
  return { errors, warnings };
}
