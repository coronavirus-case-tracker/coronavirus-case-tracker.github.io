// Coronavirus Tracker: reads data/covid.json and data/mers.json and draws the page.
// No dependencies. Every value that comes from a data file is inserted as text,
// never as markup.

import { messages, LANGUAGES, DEFAULT_LANGUAGE } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const LOCALES = { en: 'en-GB', it: 'it-IT' };
const RISK_LEVELS = ['very low', 'low', 'moderate', 'high', 'very high'];
const STALE_AFTER = 48 * 3_600_000;

const VIRUSES = ['covid', 'mers'];
const DATA_FILES = { covid: 'data/covid.json', mers: 'data/mers.json' };
const FACT_SHEETS = {
  covid: 'https://www.who.int/news-room/fact-sheets/detail/coronavirus-disease-(covid-19)',
  mers: 'https://www.who.int/news-room/fact-sheets/detail/middle-east-respiratory-syndrome-coronavirus-(MERS-CoV)',
};
/** Weeks shaded as "recent" on the chart: 28 days for COVID-19, 90 days for MERS. */
const RECENT_WEEKS = { covid: 4, mers: 13 };
/** Rows shown before "Show all" in a long country table. */
const ROW_LIMIT = 20;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child == null) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function s(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null) node.setAttribute(key, value);
  }
  if (text != null) node.textContent = text;
  return node;
}

/** Only https links from the data and config files are ever turned into links. */
const safeUrl = (url) => (typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url) ? url : null);

const external = (url, label, attrs = {}) =>
  safeUrl(url)
    ? h('a', { href: safeUrl(url), rel: 'noopener noreferrer', ...attrs }, label)
    : h('span', {}, label);

// ---------------------------------------------------------------------------
// State and language
// ---------------------------------------------------------------------------

const state = {
  lang: DEFAULT_LANGUAGE,
  virus: 'covid',
  sets: { covid: null, mers: null },
  world: null,
  config: null,
  sort: { covid: { key: 'cases28', dir: 'desc' }, mers: { key: 'cases', dir: 'desc' } },
  range: { covid: 'year', mers: 'all' },
  measure: 'cases',
  query: '',
  recentOnly: false,
  showAll: false,
};

/** The data of the virus being shown. */
const current = () => state.sets[state.virus];

let fmt = {};

function initialLanguage() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (LANGUAGES.includes(fromUrl)) return fromUrl;
  try {
    const stored = localStorage.getItem('lang');
    if (LANGUAGES.includes(stored)) return stored;
  } catch {
    /* storage unavailable: keep the default */
  }
  return DEFAULT_LANGUAGE;
}

function t(key, vars = {}) {
  const template = messages[state.lang][key] ?? messages[DEFAULT_LANGUAGE][key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`));
}

function tn(key, n, vars = {}) {
  const rule = fmt.plural.select(n) === 'one' ? 'one' : 'other';
  return t(`${key}_${rule}`, { n: fmt.number.format(n), ...vars });
}

/** Text that differs between the two viruses. */
const tv = (key, vars) => t(`${state.virus}.${key}`, vars);

function setLanguage(lang, { remember = false } = {}) {
  state.lang = lang;
  const locale = LOCALES[lang];
  const utc = { timeZone: 'UTC' };
  let regions = null;
  try {
    regions = new Intl.DisplayNames([locale], { type: 'region' });
  } catch {
    /* fall back to WHO's names */
  }
  fmt = {
    // Group thousands even in four-digit numbers (Italian would otherwise print 2649).
    number: new Intl.NumberFormat(locale, { useGrouping: 'always' }),
    // "780 million" for the big totals, "20M" for chart ticks.
    compact: new Intl.NumberFormat(locale, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }),
    tick: new Intl.NumberFormat(locale, { notation: 'compact', compactDisplay: 'short', maximumSignificantDigits: 3 }),
    percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }),
    change: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
    plural: new Intl.PluralRules(locale),
    list: new Intl.ListFormat(locale, { type: 'conjunction' }),
    collator: new Intl.Collator(locale),
    date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', ...utc }),
    dateTime: new Intl.DateTimeFormat(locale, {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short', ...utc,
    }),
    year: new Intl.DateTimeFormat(locale, { year: 'numeric', ...utc }),
    month: new Intl.DateTimeFormat(locale, { month: 'short', ...utc }),
    regions,
  };

  document.documentElement.lang = lang;
  document.title = t('meta.title');
  $('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  for (const node of $$('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of $$('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  for (const button of $$('[data-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  }

  if (remember) {
    try {
      localStorage.setItem('lang', lang);
    } catch {
      /* storage unavailable */
    }
    writeAddress();
  }
}

/** Keeps the language and the virus in the address, so a link opens the same view. */
function writeAddress() {
  const url = new URL(location.href);
  if (state.lang === DEFAULT_LANGUAGE) url.searchParams.delete('lang');
  else url.searchParams.set('lang', state.lang);
  if (state.virus === VIRUSES[0]) url.searchParams.delete('virus');
  else url.searchParams.set('virus', state.virus);
  history.replaceState(null, '', url);
}

// Dates use non-breaking spaces so a year never wraps onto a line of its own.
const date = (iso) =>
  fmt.date.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)).replace(/ /g, '\u00a0');
const number = (n) => fmt.number.format(n);
const DASH = '—';

/** Sets a heading's text, keeping "COVID-19" on one line. */
function setHeading(node, text) {
  const parts = text.split('COVID-19');
  node.replaceChildren(...parts.flatMap((part, i) => (i ? [h('span', { class: 'nowrap' }, 'COVID-19'), part] : [part])));
}

/** A big total as a short number and its unit: 780 + "million". */
function compactParts(n) {
  const parts = fmt.compact.formatToParts(n);
  const unit = parts.find((part) => part.type === 'compact')?.value ?? '';
  const figure = parts.filter((part) => part.type !== 'compact').map((part) => part.value).join('').trim();
  return { figure, unit };
}

function countryName(country) {
  if (country?.iso2 && fmt.regions) {
    try {
      const name = fmt.regions.of(country.iso2);
      if (name && name !== country.iso2) return name;
    } catch {
      /* unknown code */
    }
  }
  return country?.name ?? '';
}

// ---------------------------------------------------------------------------
// Virus tabs
// ---------------------------------------------------------------------------

/** Weekly cases of one virus without gaps, from the first week to the latest. */
function weeklyCases(virus) {
  const data = state.sets[virus];
  if (virus === 'covid') return data.global.weekly.cases;
  const first = Date.parse(`${data.global.firstCaseWeek}T00:00:00Z`);
  const count = Math.round((Date.parse(`${data.latestWeek}T00:00:00Z`) - first) / WEEK) + 1;
  const cases = new Array(count).fill(0);
  for (const [week, n] of data.global.weekly) {
    const i = Math.round((Date.parse(`${week}T00:00:00Z`) - first) / WEEK);
    if (i >= 0 && i < count) cases[i] = n;
  }
  return cases;
}

/** A small column chart of the last 52 weeks, drawn in the text colour of its tab. */
function sparkline(values) {
  const recent = values.slice(-52).map((v) => Math.max(0, v));
  const peak = Math.max(1, ...recent);
  const height = 24;
  let d = `M0,${height}`;
  recent.forEach((v, i) => {
    d += `V${(height - Math.max(v > 0 ? 1.5 : 0, (v / peak) * height)).toFixed(1)}H${(i + 1) * 2}`;
  });
  const svg = s('svg', { viewBox: `0 0 ${recent.length * 2} ${height}`, preserveAspectRatio: 'none', focusable: 'false' });
  svg.append(s('path', { d: `${d}V${height}Z` }));
  return svg;
}

function covidChange(g) {
  if (!(g.casesPrev28 > 0)) return null;
  const change = (g.cases28 - g.casesPrev28) / g.casesPrev28;
  return { direction: change >= 0.005 ? 'up' : change <= -0.005 ? 'down' : 'same', percent: fmt.change.format(Math.abs(change)) };
}

function tabTrend(virus, set) {
  if (virus === 'mers') return [tn('mers.tab.trend', set.global.casesThisYear, { year: set.year })];
  const change = covidChange(set.global);
  if (!change) return [];
  const mark = { up: '▲', down: '▼', same: '' }[change.direction];
  return [
    mark ? h('span', { class: 'tab__mark', 'aria-hidden': 'true' }, mark) : null,
    t(`covid.tab.trend.${change.direction}`, { percent: change.percent }),
  ].filter(Boolean);
}

function renderTabs() {
  for (const virus of VIRUSES) {
    const tab = $(`#tab-${virus}`);
    const set = state.sets[virus];
    const selected = virus === state.virus;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    tab.disabled = !set;
    $('.tab__name', tab).textContent = t(`${virus}.name`);
    $('.tab__value', tab).textContent = set
      ? number(virus === 'covid' ? set.global.cases28 : set.global.casesLast90Days)
      : DASH;
    $('.tab__unit', tab).textContent = !set
      ? t('tab.unavailable')
      : virus === 'covid'
        ? t('covid.tab.unit', { date: date(set.latestWeek) })
        : t('mers.tab.unit');
    $('.tab__trend', tab).replaceChildren(...(set ? tabTrend(virus, set) : []));
    $('.tab__spark', tab).replaceChildren(...(set ? [sparkline(weeklyCases(virus))] : []));
  }
  for (const button of $$('#virus-switch [data-virus]')) {
    button.textContent = t(`${button.dataset.virus}.name`);
    button.setAttribute('aria-pressed', String(button.dataset.virus === state.virus));
    button.disabled = !state.sets[button.dataset.virus];
  }
  $('#detail').setAttribute('aria-labelledby', `tab-${state.virus}`);
}

function selectVirus(virus, { focus = false } = {}) {
  if (!state.sets[virus] || virus === state.virus) return;
  state.virus = virus;
  state.query = '';
  state.recentOnly = false;
  state.showAll = false;
  state.measure = 'cases';
  $('#country-search').value = '';
  $('#country-recent').checked = false;
  writeAddress();
  renderAll();
  if (focus) $(`#tab-${virus}`).focus();
}

// ---------------------------------------------------------------------------
// Status line and notices
// ---------------------------------------------------------------------------

function renderStatus() {
  const data = current();
  const parts = [t('status.checked', { checked: fmt.dateTime.format(new Date(data.checkedAt)) })];
  if (data.sources?.cases?.updated) {
    parts.push(t('status.updated', { updated: date(data.sources.cases.updated) }));
  }
  $('#status').textContent = parts.join(' ');

  const notices = $('#notices');
  notices.replaceChildren();
  const add = (text) => notices.append(h('p', { class: 'notice' }, text));

  if (Date.now() - Date.parse(data.checkedAt) > STALE_AFTER) {
    add(t('notice.stale', { checked: date(data.checkedAt) }));
  }
  const warnings = data.warnings ?? [];
  const mismatch = warnings.find((w) => w.code === 'sum-mismatch');
  if (mismatch) {
    add(t('notice.sum', { countries: number(mismatch.countries), global: number(mismatch.global) }));
  }
  if (warnings.some((w) => w.code === 'covid-data-old')) add(t('covid.notice.old', { week: date(data.latestWeek) }));
  const partial = ['bulletins-unavailable', 'ecdc-unavailable', 'deaths-not-found', 'who-risk-not-found'];
  if (warnings.some((w) => partial.includes(w.code))) add(t('notice.partial'));
}

// ---------------------------------------------------------------------------
// Headline
// ---------------------------------------------------------------------------

const countryByCode = (m49) => current().countries.find((c) => c.m49 === m49) ?? { m49, name: m49 };

function renderHeadline() {
  const data = current();
  const g = data.global;
  const headline = $('#headline');
  const sub = $('#subline');
  const note = $('#lead-note');

  if (state.virus === 'covid') {
    const to = date(data.latestWeek);
    setHeading(headline, g.cases28 > 0 ? tn('covid.headline', g.cases28, { date: to }) : t('covid.headline.none', { date: to }));
    const change = covidChange(g);
    sub.textContent = change ? t(`covid.change.${change.direction}`, { percent: change.percent, previous: number(g.casesPrev28) }) : '';
    note.textContent = t('covid.caveat');
    note.hidden = false;
    return;
  }

  note.hidden = true;
  const n = g.casesLast90Days;
  headline.textContent = n > 0 ? tn('mers.headline', n) : t('mers.headline.none');
  const latest = (data.recent ?? []).filter((r) => r.week === data.recent[0]?.week);
  if (!latest.length) {
    sub.textContent = '';
    return;
  }
  const names = latest.map((r) => countryName(countryByCode(r.m49)));
  const added = latest.reduce((sum, r) => sum + r.added, 0);
  sub.textContent = tn('mers.subline', added, { country: fmt.list.format(names), week: date(latest[0].week) });
}

// ---------------------------------------------------------------------------
// Weekly curve
// ---------------------------------------------------------------------------

const curve = { width: 0, index: null };

/** Weekly values of the virus being shown, from its first week to the latest. */
function weeklySeries() {
  const data = current();
  const cases = weeklyCases(state.virus);
  const from = state.virus === 'covid' ? data.global.weekly.from : data.global.firstCaseWeek;
  return {
    first: Date.parse(`${from}T00:00:00Z`),
    count: cases.length,
    cases,
    deaths: state.virus === 'covid' ? data.global.weekly.deaths : null,
  };
}

/** A round step that puts two to four gridlines under the highest value. */
function gridStep(peak) {
  const power = 10 ** Math.floor(Math.log10(Math.max(peak, 4) / 4));
  return [1, 2, 5, 10].map((m) => Math.max(1, m * power)).find((v) => peak / v < 5) ?? power * 10;
}

function renderCurve() {
  const host = $('#curve');
  const data = current();
  const { virus } = state;
  const measure = virus === 'covid' ? state.measure : 'cases';
  const range = state.range[virus];

  // Controls.
  setHeading($('#curve-caption'), tv(`curve.caption.${measure}`));
  $('#curve-measure').hidden = virus !== 'covid';
  $('#curve-range-all').textContent = tv('curve.range.all');
  for (const button of $$('[data-measure]')) button.setAttribute('aria-pressed', String(button.dataset.measure === measure));
  for (const button of $$('[data-range]')) button.setAttribute('aria-pressed', String(button.dataset.range === range));

  const full = weeklySeries();
  const start = range === 'year' ? Math.max(0, full.count - 53) : 0;
  const values = full[measure].slice(start).map((v) => Math.max(0, v));
  const other = virus === 'covid' ? full[measure === 'cases' ? 'deaths' : 'cases'].slice(start) : null;
  const count = values.length;
  const first = full.first + start * WEEK;
  const weekAt = (i) => new Date(first + i * WEEK).toISOString().slice(0, 10);

  const width = Math.max(280, Math.floor(host.clientWidth));
  curve.width = width;
  const compact = width < 640;
  const height = compact ? 150 : 200;
  const margin = { top: compact ? 8 : 30, right: 1, bottom: 22, left: 0 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const base = margin.top + plotH;

  let peakIndex = 0;
  for (let i = 1; i < count; i++) if (values[i] > values[peakIndex]) peakIndex = i;
  const peak = Math.max(1, values[peakIndex]);
  const step = gridStep(peak);
  const top = Math.max(peak, step) * 1.06;
  const x = (i) => margin.left + (i * plotW) / count;
  const y = (v) => base - (v / top) * plotH;

  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, width, height, 'aria-hidden': 'true', focusable: 'false' });

  // Recessive grid: hairlines with their values at the left.
  for (let v = step; v <= peak; v += step) {
    svg.append(s('line', { class: 'grid', x1: margin.left, x2: width - margin.right, y1: y(v), y2: y(v) }));
    svg.append(s('text', { class: 'tick', x: margin.left + 2, y: y(v) - 4 }, v >= 10_000 ? fmt.tick.format(v) : number(v)));
  }

  // The recent period the headline talks about.
  const recentFrom = Math.max(0, count - RECENT_WEEKS[virus]);
  svg.append(s('rect', {
    class: 'recent-band', x: x(recentFrom), y: margin.top,
    width: Math.max(3, x(count) - x(recentFrom)), height: plotH,
  }));

  // The series: one filled step outline, a column per week.
  let d = `M${x(0)},${base}`;
  for (let i = 0; i < count; i++) d += `V${y(values[i]).toFixed(1)}H${x(i + 1).toFixed(1)}`;
  d += `V${base}Z`;
  svg.append(s('path', { class: 'series', d }));
  svg.append(s('line', { class: 'axis', x1: margin.left, x2: width - margin.right, y1: base, y2: base }));

  // Time ticks: months on a one-year view, years on the long view.
  const startDate = new Date(first);
  const endTime = first + count * WEEK;
  const tickAt = (time, label) => {
    const xx = x((time - first) / WEEK);
    svg.append(s('line', { class: 'axis', x1: xx, x2: xx, y1: base, y2: base + 4 }));
    if (label && xx + 30 < width) svg.append(s('text', { class: 'tick', x: xx + 3, y: base + 16 }, label));
  };
  if (count <= 60) {
    const pxPerMonth = (plotW / count) * 4.35;
    const every = pxPerMonth >= 40 ? 1 : pxPerMonth >= 20 ? 2 : 3;
    let n = 0;
    for (let m = startDate.getUTCMonth() + 1, yr = startDate.getUTCFullYear(); ; m++, n++) {
      const time = Date.UTC(yr, m, 1);
      if (time >= endTime) break;
      const when = new Date(time);
      const label = when.getUTCMonth() === 0 ? fmt.year.format(when) : fmt.month.format(when);
      tickAt(time, n % every === 0 || when.getUTCMonth() === 0 ? label : null);
    }
  } else {
    const firstYear = startDate.getUTCFullYear() + 1;
    const lastYear = new Date(endTime - DAY).getUTCFullYear();
    const pxPerYear = (plotW / count) * 52.18;
    const every = pxPerYear >= 44 ? 1 : pxPerYear >= 22 ? 2 : pxPerYear >= 15 ? 3 : 5;
    for (let year = firstYear; year <= lastYear; year++) {
      tickAt(Date.UTC(year, 0, 1), (year - firstYear) % every === 0 ? String(year) : null);
    }
  }

  // Two facts, labelled on the chart where there is room and listed under it otherwise.
  const peakText = t(`curve.peak.${measure}`, { n: number(values[peakIndex]), week: date(weekAt(peakIndex)) });
  const recentTotal = values.slice(recentFrom).reduce((sum, v) => sum + v, 0);
  const recentText = virus === 'covid'
    ? tn(`covid.curve.recent.${measure}`, recentTotal, { date: date(data.latestWeek) })
    : tn('mers.curve.recent.cases', recentTotal);
  const peakX = x(peakIndex + 0.5);
  const peakOnRight = peakX > width * 0.5;
  const direct = !compact && !peakOnRight;
  if (!compact) {
    svg.append(s('line', { class: 'leader', x1: peakX, x2: peakX, y1: y(values[peakIndex]) - 2, y2: margin.top - 12 }));
    svg.append(s('text', {
      class: 'label', x: peakOnRight ? peakX - 6 : peakX + 6, y: margin.top - 14, 'text-anchor': peakOnRight ? 'end' : 'start',
    }, peakText));
    if (direct) {
      svg.append(s('text', { class: 'label', x: width - margin.right, y: margin.top - 14, 'text-anchor': 'end' }, recentText));
    }
  }
  const key = $('#curve-key');
  key.hidden = direct;
  key.replaceChildren(
    ...(compact ? [h('li', {}, h('span', { class: 'key key--series' }), peakText)] : []),
    h('li', {}, h('span', { class: 'key key--recent' }), recentText),
  );

  // Hover and keyboard readout.
  const cross = s('line', { class: 'cross', y1: margin.top, y2: base, visibility: 'hidden' });
  svg.append(cross);
  const tip = $('#curve-tip');
  const show = (i) => {
    const index = Math.min(count - 1, Math.max(0, i));
    curve.index = index;
    const xx = x(index + 0.5);
    cross.setAttribute('x1', xx);
    cross.setAttribute('x2', xx);
    cross.setAttribute('visibility', 'visible');
    tip.replaceChildren(
      h('strong', {}, tn(`count.${measure}`, values[index])),
      other ? h('span', {}, tn(`count.${measure === 'cases' ? 'deaths' : 'cases'}`, other[index])) : null,
      h('span', {}, t('curve.week', { week: date(weekAt(index)) })),
    );
    tip.hidden = false;
    // Beside the crosshair, not over it, flipping sides near the right edge.
    const tipWidth = tip.offsetWidth;
    const left = xx + 10 + tipWidth > width ? xx - 10 - tipWidth : xx + 10;
    tip.style.left = `${Math.max(0, left)}px`;
    tip.style.top = `${margin.top + 4}px`;
  };
  const hide = () => {
    cross.setAttribute('visibility', 'hidden');
    tip.hidden = true;
    curve.index = null;
  };

  host.replaceChildren(svg);
  host.setAttribute('aria-label', t('curve.label', {
    what: tv(`curve.what.${measure}`),
    from: date(weekAt(0)),
    to: date(weekAt(count - 1)),
    peakWeek: date(weekAt(peakIndex)),
    peak: tn(`count.${measure}`, values[peakIndex]),
  }));
  host.onpointermove = (event) => {
    const rect = host.getBoundingClientRect();
    show(Math.floor(((event.clientX - rect.left - margin.left) / plotW) * count));
  };
  host.onpointerleave = hide;
  host.onblur = hide;
  host.onkeydown = (event) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, PageUp: -52, PageDown: 52 };
    if (event.key in moves) show((curve.index ?? count - 1) + moves[event.key]);
    else if (event.key === 'Home') show(0);
    else if (event.key === 'End') show(count - 1);
    else if (event.key === 'Escape') hide();
    else return;
    event.preventDefault();
  };

  // Table view of the whole series, by year.
  const withDeaths = virus === 'covid';
  $('#years-head').replaceChildren(
    h('tr', {},
      h('th', { scope: 'col' }, t('curve.year')),
      h('th', { scope: 'col', class: 'num' }, t('curve.cases')),
      withDeaths ? h('th', { scope: 'col', class: 'num' }, t('curve.deaths')) : null,
    ),
  );
  $('#years-body').replaceChildren(
    ...Object.entries(data.global.byYear).map(([year, entry]) =>
      h('tr', {},
        h('th', { scope: 'row' }, Number(year) === data.year ? t('curve.sofar', { year }) : year),
        h('td', {}, number(withDeaths ? entry.cases : entry)),
        withDeaths ? h('td', {}, number(entry.deaths)) : null,
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Key figures
// ---------------------------------------------------------------------------

function figures() {
  const data = current();
  const g = data.global;

  if (state.virus === 'covid') {
    const to = date(data.latestWeek);
    return [
      { label: t('covid.fig.deaths28', { date: to }), value: number(g.deaths28), note: [t('covid.fig.prev', { n: number(g.deathsPrev28) })] },
      { label: t('covid.fig.reporting'), value: number(g.reporting28), note: [t('covid.fig.reporting.note', { places: number(g.places) })] },
      { label: t('covid.fig.cases'), ...compactParts(g.cases), note: [t('covid.fig.exact', { n: number(g.cases) })] },
      { label: t('covid.fig.deaths'), ...compactParts(g.deaths), note: [t('covid.fig.exact', { n: number(g.deaths) })] },
    ];
  }

  const year = data.year;
  const recent = data.countries.filter((c) => c.casesLast12Months > 0).length;
  return [
    {
      label: t('mers.fig.year', { year }),
      value: number(g.casesThisYear),
      note: [t('mers.fig.year.note', { n: number(g.byYear[year - 1] ?? 0), previous: year - 1 })],
    },
    { label: t('mers.fig.total'), value: number(g.cases), note: [t('mers.fig.total.note', { week: date(g.firstCaseWeek) })] },
    g.deaths
      ? {
          label: t('mers.fig.deaths'),
          value: number(g.deaths.value),
          note: [
            t('mers.fig.deaths.note', {
              share: fmt.percent.format(g.deaths.value / g.deaths.reportedCases),
              date: date(g.deaths.asOf),
            }),
            ' ',
            external(g.deaths.source?.url, t('mers.fig.deaths.source')),
          ],
        }
      : { label: t('mers.fig.deaths'), value: t('mers.fig.deaths.none'), note: [] },
    { label: t('mers.fig.countries'), value: number(g.countries), note: [tn('mers.fig.countries.note', recent)] },
  ];
}

function renderFigures() {
  $('#figures').replaceChildren(
    ...figures().map((figure) =>
      h('div', {},
        h('dt', {}, figure.label),
        h('dd', {}, figure.value ?? figure.figure, figure.unit ? h('span', { class: 'figures__unit' }, ` ${figure.unit}`) : null),
        h('dd', { class: 'figures__note' }, ...figure.note),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Risk, recent cases and bulletins (MERS)
// ---------------------------------------------------------------------------

function renderRiskItem(prefix, risk, noteParts) {
  const level = $(`#${prefix}-level`);
  const meter = $(`#${prefix}-meter`);
  const note = $(`#${prefix}-note`);
  const step = risk ? RISK_LEVELS.indexOf(risk.level) + 1 : 0;

  level.textContent = step ? t(`risk.level.${risk.level}`) : t('risk.none');
  meter.replaceChildren();
  meter.hidden = !step;
  if (step) {
    meter.setAttribute('aria-label', t('risk.meter', { step }));
    for (let i = 1; i <= RISK_LEVELS.length; i++) {
      meter.append(h('span', { class: i <= step ? 'is-on' : null }));
    }
  }
  note.replaceChildren(...(risk ? noteParts(risk) : []));
}

function renderRisk() {
  const section = $('#risk-section');
  section.hidden = state.virus !== 'mers';
  if (section.hidden) return;
  const { risk } = current();
  renderRiskItem('risk-who', risk?.who, (r) => [
    t('risk.who.note', { date: date(r.source.published) }),
    r.assessedOn ? ` ${t('risk.who.assessed', { date: date(r.assessedOn) })}` : '',
    ' ',
    external(r.source.url, t('risk.read')),
  ]);
  renderRiskItem('risk-ecdc', risk?.ecdc, (r) => [
    t('risk.ecdc.note', { date: date(r.source.published) }),
    ' ',
    external(r.source.url, t('risk.read')),
  ]);
}

function renderRecent() {
  const section = $('#recent-section');
  section.hidden = state.virus !== 'mers';
  if (section.hidden) return;
  const data = current();
  const rows = (data.recent ?? []).slice(0, 8);
  $('#recent-body').replaceChildren(
    ...rows.map((r) =>
      h('tr', {},
        h('td', { class: 'date' }, date(r.week)),
        h('th', { scope: 'row' }, countryName(countryByCode(r.m49))),
        h('td', { class: 'num' }, number(r.added)),
        h('td', { class: 'num' }, number(r.total)),
      ),
    ),
  );

  const items = data.bulletins ?? [];
  $('#bulletins').replaceChildren(
    ...(items.length
      ? items.map((b) =>
          h('li', {},
            h('time', { datetime: b.published }, date(b.published)),
            external(b.url, b.title, { lang: 'en' }),
          ),
        )
      : [h('li', {}, t('bulletins.none'))]),
  );
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------

/** Colour steps: cases in the latest 28 days for COVID-19, cases since 2012 for MERS. */
const BINS = {
  covid: ({ cases28: n }) => (n >= 100_000 ? 5 : n >= 10_000 ? 4 : n >= 1000 ? 3 : n >= 100 ? 2 : n >= 1 ? 1 : 0),
  mers: ({ cases: n }) => (n >= 1000 ? 5 : n >= 100 ? 4 : n >= 10 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0),
};
const SMALL_AREA = 60; // px² at map scale; below this a filled outline is too small to see
const PENINSULA = ['682', '784', '634', '048', '414', '512', '887', '400', '422'];

function mapTipLines(country) {
  if (state.virus === 'covid') {
    return [
      h('span', {}, countryName(country)),
      h('strong', {}, country.cases28 === null ? t('covid.map.tip.none') : tn('count.cases', country.cases28)),
      country.deaths28 === null ? null : h('span', {}, tn('count.deaths', country.deaths28)),
      h('span', {}, t('covid.map.tip.total', { n: number(country.cases) })),
    ];
  }
  return [
    h('span', {}, countryName(country)),
    h('strong', {}, tn('mers.map.tip.total', country.cases)),
    h('span', {}, t('mers.map.tip.year', { n: number(country.casesThisYear), year: current().year })),
    h('span', {}, t('mers.map.tip.latest', { week: date(country.latestCaseWeek) })),
  ];
}

function mapTip(tip, frame, country, event) {
  if (!country) {
    tip.hidden = true;
    return;
  }
  tip.replaceChildren(...mapTipLines(country));
  tip.hidden = false;
  const box = frame.getBoundingClientRect();
  const px = event.clientX - box.left;
  const py = event.clientY - box.top;
  tip.style.left = `${Math.min(box.width - tip.offsetWidth, Math.max(0, px + 14))}px`;
  tip.style.top = `${Math.max(0, py - tip.offsetHeight - 10)}px`;
}

function drawMap(host, viewBox, tip, frame) {
  const { world, virus } = state;
  const data = current();
  const bin = BINS[virus];
  const ringed = (country) => virus === 'mers' && country.casesLast12Months > 0;
  const byCode = new Map(data.countries.map((c) => [c.m49, c]));
  const [vx, vy, vw, vh] = viewBox;
  const svg = s('svg', { viewBox: viewBox.join(' '), 'aria-hidden': 'true', focusable: 'false' });
  const land = s('g');
  const marks = s('g');
  svg.append(land, marks);

  // Hovering shows a country's figures; so does a tap, which stays until the next tap.
  const listen = (node, country) => {
    node.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') mapTip(tip, frame, country, event);
    });
    node.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') mapTip(tip, frame, null);
    });
    node.addEventListener('click', (event) => {
      mapTip(tip, frame, country, event);
      event.stopPropagation();
    });
  };

  for (const [id, d] of world.shapes) {
    const country = byCode.get(id);
    const node = s('path', { d, class: `land b${country ? bin(country) : 0}${country ? ' has-data' : ''}` });
    if (country) listen(node, country);
    land.append(node);
  }

  const inView = ([x, y]) => x >= vx && x <= vx + vw && y >= vy && y <= vy + vh;
  const drawMarks = () => {
    const scale = (host.clientWidth || vw) / vw;
    const px = (n) => n / scale;
    marks.replaceChildren();
    for (const country of data.countries) {
      const step = bin(country);
      if (step === 0 && !ringed(country)) continue;
      const point = world.points[country.m49];
      if (!point || !inView(point)) continue;
      const [x, y, area] = point;
      const small = area * scale * scale < SMALL_AREA;
      if (small && step > 0) {
        marks.append(s('circle', { class: `dot b${step}`, cx: x, cy: y, r: px(4.5), 'stroke-width': px(2) }));
      }
      if (ringed(country)) {
        marks.append(s('circle', { class: 'ring-gap', cx: x, cy: y, r: px(9), 'stroke-width': px(5) }));
        marks.append(s('circle', { class: 'ring', cx: x, cy: y, r: px(9), 'stroke-width': px(2.5) }));
      }
      if (small || ringed(country)) {
        const hit = s('circle', { class: 'hit', cx: x, cy: y, r: px(13) });
        listen(hit, country);
        marks.append(hit);
      }
    }
  };

  host.replaceChildren(svg);
  drawMarks();
  return drawMarks;
}

let redrawMarks = [];

function renderMap() {
  const { world, virus } = state;
  const section = $('#map');
  if (!world) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const data = current();
  const frame = $('#map-frame');
  const tip = $('#map-tip');
  const to = date(data.latestWeek);

  setHeading($('#map-heading'), tv('map.heading'));
  $('#map-legend-title').textContent = tv('map.legend', { date: to });
  $('#map-legend').replaceChildren(
    ...[5, 4, 3, 2, 1, 0].map((step) => h('li', {}, h('span', { class: `swatch b${step}` }), h('span', {}, tv(`map.bin.${step}`)))),
    ...(virus === 'mers' ? [h('li', {}, h('span', { class: 'swatch swatch--ring' }), h('span', {}, t('mers.map.recent')))] : []),
  );
  $('#map-note').textContent = tv('map.note');

  // The Arabian Peninsula is enlarged for MERS, where most cases are.
  const inset = $('#map-inset-figure');
  inset.hidden = virus !== 'mers';
  frame.classList.toggle('map--single', inset.hidden);

  redrawMarks = [drawMap($('#map-world'), [0, 0, world.width, world.height], tip, frame)];
  if (!inset.hidden) {
    const points = PENINSULA.map((code) => world.points[code]).filter(Boolean);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const pad = 13;
    const box = [
      Math.min(...xs) - pad,
      Math.min(...ys) - pad,
      Math.max(...xs) - Math.min(...xs) + pad * 2,
      Math.max(...ys) - Math.min(...ys) + pad * 2,
    ].map((n) => Math.round(n * 10) / 10);
    redrawMarks.push(drawMap($('#map-inset'), box, tip, frame));
  }
  $('#map-world').setAttribute('aria-label', tv('map.label', { date: to }));
}

// ---------------------------------------------------------------------------
// Country table
// ---------------------------------------------------------------------------

const fold = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const COLUMNS = {
  covid: [
    { key: 'name', type: 'name', label: () => t('table.country'), first: 'asc' },
    { key: 'region', type: 'text', label: () => t('table.region'), first: 'asc', class: 'wide-only' },
    { key: 'cases28', type: 'count', label: () => t('covid.table.cases28'), first: 'desc' },
    { key: 'deaths28', type: 'count', label: () => t('covid.table.deaths28'), first: 'desc' },
    { key: 'cases', type: 'count', label: () => t('covid.table.cases'), first: 'desc' },
    { key: 'deaths', type: 'count', label: () => t('covid.table.deaths'), first: 'desc', class: 'wide-only' },
    { key: 'lastReport', type: 'date', label: () => t('covid.table.lastReport'), first: 'desc', class: 'wide-only' },
  ],
  mers: [
    { key: 'name', type: 'name', label: () => t('table.country'), first: 'asc' },
    { key: 'region', type: 'text', label: () => t('table.region'), first: 'asc', class: 'wide-only' },
    { key: 'cases', type: 'count', label: () => t('mers.table.total'), first: 'desc' },
    { key: 'casesThisYear', type: 'count', label: () => t('mers.table.year', { year: current().year }), first: 'desc' },
    { key: 'latestCaseWeek', type: 'date', label: () => t('mers.table.latest'), first: 'desc' },
    { key: 'firstCaseWeek', type: 'date', label: () => t('mers.table.first'), first: 'asc', class: 'wide-only' },
  ],
};

/** Marks a country as "recent": it reported in the latest 28 days (COVID-19) or had cases in the last 12 months (MERS). */
const isRecent = (country) => (state.virus === 'covid' ? country.cases28 !== null : country.casesLast12Months > 0);

function renderTable() {
  const { virus } = state;
  const data = current();
  const sort = state.sort[virus];
  const columns = COLUMNS[virus];
  const region = (c) => (c.region ? t(`region.${c.region}`) : t('region.none'));
  const read = (c, column) =>
    column.type === 'name' ? countryName(c) : column.key === 'region' ? region(c) : c[column.key] ?? null;
  const classes = (column, extra) => [column.type === 'count' ? 'num' : column.type === 'date' ? 'date' : null, column.class, extra].filter(Boolean).join(' ') || null;

  setHeading($('#table-heading'), tv('table.heading'));
  $('#country-recent-label').textContent = tv('table.recentOnly');

  $('#country-head').replaceChildren(
    h('tr', {},
      ...columns.map((column) => {
        const active = sort.key === column.key;
        const button = h('button', { type: 'button', 'aria-label': t('table.sort', { column: column.label() }) },
          column.label(),
          h('span', { class: 'sort-mark', 'aria-hidden': 'true' }, active ? (sort.dir === 'asc' ? '▲' : '▼') : ''),
        );
        button.addEventListener('click', () => {
          state.sort[virus] = { key: column.key, dir: active ? (sort.dir === 'asc' ? 'desc' : 'asc') : column.first };
          renderTable();
        });
        return h('th', {
          scope: 'col',
          class: classes(column),
          'aria-sort': active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : null,
        }, button);
      }),
    ),
  );

  const sortColumn = columns.find((column) => column.key === sort.key) ?? columns[0];
  const query = fold(state.query.trim());
  const rows = data.countries
    .filter((c) => !state.recentOnly || isRecent(c))
    .filter((c) => !query || [countryName(c), c.name, c.iso3 ?? '', region(c)].some((text) => fold(text).includes(query)))
    .sort((a, b) => {
      const va = read(a, sortColumn);
      const vb = read(b, sortColumn);
      // Places with nothing to show sort last, whichever way the column is sorted.
      const missing = (va === null || va === '') - (vb === null || vb === '');
      if (missing) return missing;
      const order = typeof va === 'number' ? va - vb : fmt.collator.compare(String(va ?? ''), String(vb ?? ''));
      return (sort.dir === 'asc' ? order : -order) || b.cases - a.cases || fmt.collator.compare(countryName(a), countryName(b));
    });

  const limited = !state.showAll && !query && rows.length > ROW_LIMIT + 10;
  const shown = limited ? rows.slice(0, ROW_LIMIT) : rows;

  $('#country-body').replaceChildren(
    ...shown.map((c) =>
      h('tr', {},
        ...columns.map((column) => {
          const value = read(c, column);
          if (column.type === 'name') {
            return h('th', { scope: 'row' },
              value,
              virus === 'mers' && isRecent(c)
                ? h('span', { class: 'recent-mark recent-mark--after', role: 'img', 'aria-label': t('mers.table.recentMark'), title: t('mers.table.recentMark') })
                : null,
            );
          }
          if (column.type === 'count') {
            return h('td', { class: classes(column, value ? null : 'is-zero') }, value === null ? DASH : number(value));
          }
          if (column.type === 'date') return h('td', { class: classes(column, value ? null : 'is-zero') }, value ? date(value) : DASH);
          return h('td', { class: classes(column) }, value);
        }),
      ),
    ),
  );

  const total = data.countries.length;
  $('#country-count').textContent =
    rows.length === total ? tn(`${virus}.table.count`, total) : t('table.showing', { shown: number(rows.length), total: number(total) });
  $('#country-empty').hidden = rows.length > 0;
  $('#country-table').hidden = rows.length === 0;

  const more = $('#country-more');
  more.hidden = !(limited || (state.showAll && !query && rows.length > ROW_LIMIT + 10));
  $('#country-toggle').textContent = limited ? t('table.showAll', { n: number(rows.length) }) : t('table.showFewer');

  const note = $('#country-note');
  if (virus === 'covid') {
    const { unassigned } = data.global;
    note.replaceChildren(
      t('covid.table.note', { date: date(data.latestWeek), weeks: number(data.recentWeeks ?? 26) }),
      unassigned?.cases > 0
        ? ` ${t('covid.table.unassigned', { cases: number(unassigned.cases), deaths: number(unassigned.deaths) })}`
        : '',
      ' ',
      t('source.who'),
    );
  } else {
    note.replaceChildren(
      h('span', { class: 'recent-mark', 'aria-hidden': 'true' }),
      `${t('mers.table.recentMark')}. ${t('mers.table.note')} ${t('source.who')}`,
    );
  }
}

// ---------------------------------------------------------------------------
// About, links, donation, footer
// ---------------------------------------------------------------------------

const localised = (value) => (value && typeof value === 'object' ? value[state.lang] || value[DEFAULT_LANGUAGE] || '' : value || '');

function renderAbout() {
  setHeading($('#about-heading'), tv('about.heading'));
  $('#about-body').replaceChildren(...[1, 2, 3, 4, 5, 6].map((n) => h('p', {}, tv(`about.${n}`))));
  const more = $('#about-more');
  more.textContent = tv('about.more');
  more.href = FACT_SHEETS[state.virus];
}

/** Links marked for one virus are shown with that virus; the rest are always shown. */
function renderLinks() {
  const groups = (state.config?.links ?? [])
    .map((group) => ({
      title: localised(group.group),
      items: (group.items ?? []).filter((item) => safeUrl(item.url) && (!item.for || item.for === state.virus)),
    }))
    .filter((group) => group.items.length);
  $('#links').replaceChildren(
    ...groups.map((group) =>
      h('div', { class: 'link-group' },
        h('h3', {}, group.title),
        h('ul', {}, ...group.items.map((item) => h('li', {}, external(item.url, localised(item.label))))),
      ),
    ),
  );
}

function renderSupport() {
  const donation = state.config?.donation ?? {};
  const url = safeUrl(donation.url);
  const recipient = localised(donation.recipient);
  const body = $('#support-body');

  if (!url || !recipient) {
    body.replaceChildren(h('p', {}, t('support.unset')));
    return;
  }
  body.replaceChildren(
    h('p', { class: 'support-lead' }, t('support.recipient', { recipient })),
    localised(donation.purpose) ? h('p', {}, localised(donation.purpose)) : null,
    h('p', {}, external(url, t('support.cta', { recipient }), { class: 'button button--large' })),
    h('p', { class: 'small' }, t('support.external')),
  );
}

// WHO asks for this exact form of credit, with the year and the day the data
// was accessed. It stays in English in every language, as a reference does.
const WHO_DASHBOARDS = {
  covid: ['WHO Coronavirus (COVID-19) dashboard', 'https://data.who.int/dashboards/covid19'],
  mers: ['Middle East respiratory syndrome coronavirus (MERS-CoV) Dashboard', 'https://data.who.int/dashboards/mers'],
};
const accessDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function whoCitation(virus, checkedAt) {
  const [name, url] = WHO_DASHBOARDS[virus];
  const accessed = new Date(checkedAt ?? NaN);
  const base = `data.who.int, ${name} [Dashboard]. ${url}`;
  if (Number.isNaN(accessed.getTime())) return `World Health Organization, ${base}`;
  return `World Health Organization ${accessed.getUTCFullYear()} ${base} (Accessed on ${accessDate.format(accessed)})`;
}

function renderFooter() {
  const repository = safeUrl(state.config?.repository);
  const links = {
    '#footer-method': `${repository}#how-the-data-is-updated`,
    '#footer-code': repository,
    '#licence-notice': `${repository}/blob/main/NOTICE.md`,
    '#report': `${repository}/issues`,
  };
  for (const [selector, href] of Object.entries(links)) {
    $(selector).hidden = !repository;
    if (repository) $('a', $(selector)).href = href;
  }

  for (const virus of VIRUSES) {
    $(`#who-citation-${virus}`).textContent = whoCitation(virus, state.sets[virus]?.checkedAt);
  }
  $('#footer-data').setAttribute('href', DATA_FILES[state.virus]);

  const publisher = localised(state.config?.publisher);
  $('#publisher').hidden = !publisher;
  $('#publisher-body').textContent = publisher;
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

function renderAll() {
  renderLinks();
  renderSupport();
  renderFooter();
  if (!current()) return;
  renderTabs();
  renderStatus();
  renderHeadline();
  renderCurve();
  renderFigures();
  renderRisk();
  renderRecent();
  renderMap();
  renderTable();
  renderAbout();
}

async function getJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

function showLoadError() {
  document.body.classList.add('has-error');
  $('#status').replaceChildren(
    h('strong', {}, t('status.error.title')),
    ' ',
    t('status.error.body'),
    ' ',
    (() => {
      const button = h('button', { type: 'button', class: 'text-button' }, t('status.reload'));
      button.addEventListener('click', () => location.reload());
      return button;
    })(),
  );
}

async function start() {
  setLanguage(initialLanguage());

  for (const button of $$('[data-lang]')) {
    button.addEventListener('click', () => {
      setLanguage(button.dataset.lang, { remember: true });
      renderAll();
      if (document.body.classList.contains('has-error')) showLoadError();
    });
  }
  for (const button of $$('[data-virus]')) button.addEventListener('click', () => selectVirus(button.dataset.virus));
  for (const tab of $$('.tab')) {
    tab.addEventListener('keydown', (event) => {
      const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -VIRUSES.length, End: VIRUSES.length };
      if (!(event.key in moves)) return;
      const index = Math.min(VIRUSES.length - 1, Math.max(0, VIRUSES.indexOf(state.virus) + moves[event.key]));
      selectVirus(VIRUSES[index], { focus: true });
      event.preventDefault();
    });
  }
  for (const button of $$('[data-measure]')) {
    button.addEventListener('click', () => {
      state.measure = button.dataset.measure;
      renderCurve();
    });
  }
  for (const button of $$('[data-range]')) {
    button.addEventListener('click', () => {
      state.range[state.virus] = button.dataset.range;
      renderCurve();
    });
  }
  $('#country-search').addEventListener('input', (event) => {
    state.query = event.target.value;
    renderTable();
  });
  $('#country-recent').addEventListener('change', (event) => {
    state.recentOnly = event.target.checked;
    renderTable();
  });
  $('#country-toggle').addEventListener('click', () => {
    state.showAll = !state.showAll;
    renderTable();
  });
  $('#country-clear').addEventListener('click', () => {
    state.query = '';
    state.recentOnly = false;
    $('#country-search').value = '';
    $('#country-recent').checked = false;
    renderTable();
    $('#country-search').focus();
  });

  const [covid, mers, world, config] = await Promise.allSettled([
    getJson(DATA_FILES.covid),
    getJson(DATA_FILES.mers),
    getJson('assets/world.json'),
    getJson('site.config.json'),
  ]);
  const usable = (result) =>
    result.status === 'fulfilled' && result.value?.global && Array.isArray(result.value?.countries) ? result.value : null;
  state.sets = { covid: usable(covid), mers: usable(mers) };
  state.config = config.status === 'fulfilled' ? config.value : null;
  state.world = world.status === 'fulfilled' ? world.value : null;

  const asked = new URLSearchParams(location.search).get('virus');
  state.virus = [asked, ...VIRUSES].find((virus) => VIRUSES.includes(virus) && state.sets[virus]) ?? VIRUSES[0];

  if (!current()) {
    renderAll();
    showLoadError();
    return;
  }
  document.body.classList.add('is-ready');
  renderAll();

  new ResizeObserver(() => {
    if (Math.floor($('#curve').clientWidth) !== curve.width) renderCurve();
    for (const redraw of redrawMarks) redraw();
  }).observe($('#main'));

  document.addEventListener('click', () => {
    $('#map-tip').hidden = true;
  });
  watchScroll();
}

/**
 * Keeps the bar under the header useful while scrolling: it marks the section
 * being read, and offers the virus switch once the tabs are out of sight.
 */
function watchScroll() {
  if (!('IntersectionObserver' in window)) {
    $('#virus-switch').hidden = false;
    return;
  }
  new IntersectionObserver(([entry]) => {
    $('#virus-switch').hidden = entry.isIntersecting;
  }).observe($('#tabs'));

  const links = new Map($$('#subnav-links a').map((link) => [link.getAttribute('href').slice(1), link]));
  const visible = new Set();
  const spy = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id);
      else visible.delete(entry.target.id);
    }
    const active = [...links.keys()].find((id) => visible.has(id));
    for (const [id, link] of links) {
      if (id === active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-25% 0px -60% 0px' });
  for (const id of links.keys()) {
    const section = document.getElementById(id);
    if (section) spy.observe(section);
  }
}

start();
