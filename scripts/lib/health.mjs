// Health reports: small JSON files that say whether the site's data is being
// kept up to date. Monitoring tools read them at health.json, health/covid.json
// and health/mers.json.
//
// The site is made of static files, so a report describes the run that
// published the site, not the moment it is read. Each report therefore says
// until when it is valid: past that time the updater has stopped running, and
// the status in the report no longer holds.

import { COVID_LIMITS } from './covid.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SERVICE = 'Coronavirus Tracker';
const LABELS = { covid: 'COVID-19', mers: 'MERS' };

export const HEALTH = {
  /** How often the updater runs (the schedule in the workflow). */
  scheduleHours: 6,
  /** A report is valid for two runs and an hour, because GitHub starts scheduled runs late or skips one. */
  validHours: 13,
  /** The newest week in the data may lag; beyond this many days the data counts as old. */
  staleDays: COVID_LIMITS.staleDays,
};

const stamp = (date) => new Date(date).toISOString().replace(/\.\d+Z$/, 'Z');

/**
 * Reads the updater's result from the environment: the datasets it could not
 * refresh in this run, or null when the updater did not run before the build.
 */
export function updaterResult(value = process.env.UPDATE_FAILED) {
  if (value === undefined) return null;
  return value.split(',').map((name) => name.trim()).filter(Boolean);
}

/**
 * Health of one dataset.
 *
 *   ok        the last update worked and the data is current
 *   degraded  the site shows this data, but the last update failed or the data is old
 *   down      there is no data to show
 *
 * @param name     'covid' or 'mers'
 * @param set      the published data file, or null when it is missing
 * @param options  now: time of the build; failed: see updaterResult()
 */
export function datasetHealth(name, set, { now = new Date(), failed = null, limits = HEALTH } = {}) {
  const time = new Date(now).getTime();
  const report = {
    status: 'down',
    dataset: name,
    name: LABELS[name] ?? name,
    builtAt: stamp(time),
    validUntil: stamp(time + limits.validHours * HOUR),
  };
  if (!set) return { ...report, problems: ['data-missing'] };

  const lastCheck = failed === null ? 'unknown' : failed.includes(name) ? 'failed' : 'ok';
  const age = Math.floor((time - Date.parse(`${set.latestWeek}T00:00:00Z`)) / DAY);
  const problems = [];
  if (lastCheck === 'failed') problems.push('update-failed');
  // A week that cannot be read counts as old.
  if (!(age <= limits.staleDays)) problems.push('data-old');

  return {
    ...report,
    status: problems.length ? 'degraded' : 'ok',
    lastCheck,
    checkedAt: set.checkedAt ?? null,
    sourceUpdated: set.sources?.cases?.updated ?? null,
    latestWeek: set.latestWeek ?? null,
    dataAgeDays: Number.isFinite(age) ? Math.max(0, age) : null,
    staleAfterDays: limits.staleDays,
    warnings: (set.warnings ?? []).map((warning) => warning?.code).filter(Boolean),
    problems,
  };
}

/**
 * Health of the whole site and of each dataset.
 *
 * @param sets     { covid, mers }: the published data files, null when missing
 * @param options  now, failed, limits as in datasetHealth();
 *                 version, commit: what was built; address: where the site is published ('' = unknown)
 * @returns        { site, datasets: { covid, mers } }, one object per published file
 */
export function siteHealth(sets, { now = new Date(), failed = null, limits = HEALTH, version, commit, address = '' } = {}) {
  const time = new Date(now).getTime();
  const names = Object.keys(sets);
  const datasets = Object.fromEntries(names.map((name) => [name, datasetHealth(name, sets[name], { now: time, failed, limits })]));
  const states = names.map((name) => datasets[name].status);
  const status = states.every((state) => state === 'ok')
    ? 'ok'
    : states.every((state) => state === 'down')
      ? 'down'
      : 'degraded';

  const site = {
    status,
    service: SERVICE,
    ...(version ? { version } : {}),
    ...(commit ? { commit } : {}),
    builtAt: stamp(time),
    validUntil: stamp(time + limits.validHours * HOUR),
    datasets: Object.fromEntries(names.map((name) => [name, datasets[name].status])),
    details: Object.fromEntries(names.map((name) => [name, `${address}health/${name}.json`])),
    note:
      `Written each time the site is published, normally every ${limits.scheduleHours} hours. ` +
      'A static file cannot change by itself: when the current time is past validUntil, ' +
      'the updater has stopped and the status no longer holds.',
  };
  return { site, datasets };
}

export const serialiseHealth = (report) => JSON.stringify(report, null, 2) + '\n';
