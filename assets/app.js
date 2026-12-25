// MERS Tracker: reads data/mers.json and draws the page.
// No dependencies. Every value that comes from a data file is inserted as text,
// never as markup.

import { messages, LANGUAGES, DEFAULT_LANGUAGE } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DAY = 86_400_000;
const LOCALES = { en: 'en-GB', it: 'it-IT' };
const RISK_LEVELS = ['very low', 'low', 'moderate', 'high', 'very high'];
const STALE_AFTER = 48 * 3_600_000;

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
// Language
// ---------------------------------------------------------------------------

const state = {
  lang: DEFAULT_LANGUAGE,
  data: null,
  world: null,
  config: null,
  sort: { key: 'cases', dir: 'desc' },
  query: '',
  recentOnly: false,
};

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
    percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }),
    plural: new Intl.PluralRules(locale),
    list: new Intl.ListFormat(locale, { type: 'conjunction' }),
    collator: new Intl.Collator(locale),
    date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', ...utc }),
    dateTime: new Intl.DateTimeFormat(locale, {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short', ...utc,
    }),
    year: new Intl.DateTimeFormat(locale, { year: 'numeric', ...utc }),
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
    const url = new URL(location.href);
    if (lang === DEFAULT_LANGUAGE) url.searchParams.delete('lang');
    else url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
  }
}

// Dates use non-breaking spaces so a year never wraps onto a line of its own.
const date = (iso) =>
  fmt.date.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)).replace(/ /g, '\u00a0');
const number = (n) => fmt.number.format(n);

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
// Status line and notices
// ---------------------------------------------------------------------------

function renderStatus() {
  const { data } = state;
  const status = $('#status');
  const parts = [t('status.checked', { checked: fmt.dateTime.format(new Date(data.checkedAt)) })];
  if (data.sources?.cases?.updated) {
    parts.push(t('status.updated', { updated: date(data.sources.cases.updated) }));
  }
  status.textContent = parts.join(' ');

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
  const partial = ['bulletins-unavailable', 'ecdc-unavailable', 'deaths-not-found', 'who-risk-not-found'];
  if (warnings.some((w) => partial.includes(w.code))) add(t('notice.partial'));
}

// ---------------------------------------------------------------------------
// Headline
// ---------------------------------------------------------------------------

function renderHeadline() {
  const { data } = state;
  const n = data.global.casesLast90Days;
  $('#headline').textContent = n > 0 ? tn('headline', n) : t('headline.none');

  const sub = $('#subline');
  const latest = (data.recent ?? []).filter((r) => r.week === data.recent[0]?.week);
  if (!latest.length) {
    sub.textContent = '';
    return;
  }
  const names = latest.map((r) => countryName(countryByCode(r.m49)));
  const added = latest.reduce((sum, r) => sum + r.added, 0);
  sub.textContent = tn('subline.latest', added, {
    country: fmt.list.format(names),
    week: date(latest[0].week),
  });
}

const countryByCode = (m49) => state.data.countries.find((c) => c.m49 === m49) ?? { m49, name: m49 };

// ---------------------------------------------------------------------------
// Weekly curve
// ---------------------------------------------------------------------------

const curve = { width: 0, index: null };

function weeklyValues() {
  const { global } = state.data;
  const first = Date.parse(`${global.firstCaseWeek}T00:00:00Z`);
  const last = Date.parse(`${state.data.latestWeek}T00:00:00Z`);
  const count = Math.round((last - first) / (7 * DAY)) + 1;
  const values = new Array(count).fill(0);
  for (const [week, cases] of global.weekly) {
    const i = Math.round((Date.parse(`${week}T00:00:00Z`) - first) / (7 * DAY));
    if (i >= 0 && i < count) values[i] = cases;
  }
  const weekAt = (i) => new Date(first + i * 7 * DAY).toISOString().slice(0, 10);
  return { values, first, count, weekAt };
}

function renderCurve() {
  const host = $('#curve');
  const { global } = state.data;
  const width = Math.max(280, Math.floor(host.clientWidth));
  curve.width = width;
  const compact = width < 640;
  const height = compact ? 150 : 200;
  const margin = { top: compact ? 8 : 30, right: 1, bottom: 22, left: 0 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const base = margin.top + plotH;

  const { values, first, count, weekAt } = weeklyValues();
  const peak = Math.max(1, global.peakWeek.cases);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((v) => peak / v <= 3) ?? 1000;
  const top = Math.max(peak, step) * 1.06;
  const x = (i) => margin.left + (i * plotW) / count;
  const y = (v) => base - (v / top) * plotH;

  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, width, height, 'aria-hidden': 'true', focusable: 'false' });

  // Recessive grid: hairlines with their values at the left.
  for (let v = step; v <= peak; v += step) {
    svg.append(s('line', { class: 'grid', x1: margin.left, x2: width - margin.right, y1: y(v), y2: y(v) }));
    svg.append(s('text', { class: 'tick', x: margin.left + 2, y: y(v) - 4 }, number(v)));
  }

  // Last 90 days: the 13 most recent weeks.
  const recentFrom = Math.max(0, count - 13);
  svg.append(s('rect', {
    class: 'recent-band', x: x(recentFrom), y: margin.top,
    width: Math.max(3, x(count) - x(recentFrom)), height: plotH,
  }));

  // The series: one filled step outline, a column per week.
  let d = `M${x(0)},${base}`;
  for (let i = 0; i < count; i++) {
    const yy = y(values[i]).toFixed(1);
    d += `V${yy}H${x(i + 1).toFixed(1)}`;
  }
  d += `V${base}Z`;
  svg.append(s('path', { class: 'series', d }));
  svg.append(s('line', { class: 'axis', x1: margin.left, x2: width - margin.right, y1: base, y2: base }));

  // Year ticks.
  const firstYear = new Date(first).getUTCFullYear() + 1;
  const lastYear = Number(state.data.latestWeek.slice(0, 4));
  const pxPerYear = (plotW / count) * 52.18;
  const every = pxPerYear >= 44 ? 1 : pxPerYear >= 22 ? 2 : pxPerYear >= 15 ? 3 : 5;
  for (let year = firstYear; year <= lastYear; year++) {
    const i = (Date.UTC(year, 0, 1) - first) / (7 * DAY);
    const xx = x(i);
    svg.append(s('line', { class: 'axis', x1: xx, x2: xx, y1: base, y2: base + 4 }));
    if ((year - firstYear) % every === 0 && xx + 30 < width) {
      svg.append(s('text', { class: 'tick', x: xx + 3, y: base + 16 }, String(year)));
    }
  }

  // Direct labels on wide screens; the same two facts are listed under the chart on narrow ones.
  const peakIndex = values.indexOf(global.peakWeek.cases);
  const peakText = t('curve.peak', { n: number(global.peakWeek.cases), week: date(global.peakWeek.week) });
  const recentText = tn('curve.recent', global.casesLast90Days);
  if (!compact) {
    const px = x(peakIndex + 0.5);
    svg.append(s('line', { class: 'leader', x1: px, x2: px, y1: y(values[peakIndex]) - 2, y2: margin.top - 12 }));
    svg.append(s('text', { class: 'label', x: px + 6, y: margin.top - 14 }, peakText));
    svg.append(s('text', { class: 'label', x: width - margin.right, y: margin.top - 14, 'text-anchor': 'end' }, recentText));
  }
  const key = $('#curve-key');
  key.hidden = !compact;
  key.replaceChildren(
    h('li', {}, h('span', { class: 'key key--series' }), peakText),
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
      h('strong', {}, tn('curve.cases', values[index])),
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
    from: fmt.year.format(new Date(first)),
    to: fmt.year.format(new Date(`${state.data.latestWeek}T00:00:00Z`)),
    peakWeek: date(global.peakWeek.week),
    peak: number(global.peakWeek.cases),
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

  // Table view of the same series, by year.
  const body = $('#years-body');
  body.replaceChildren(
    ...Object.entries(global.byYear).map(([year, cases]) =>
      h('tr', {},
        h('th', { scope: 'row' }, Number(year) === state.data.year ? t('curve.sofar', { year }) : year),
        h('td', {}, number(cases)),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Key figures
// ---------------------------------------------------------------------------

function renderFigures() {
  const { data } = state;
  const g = data.global;
  const year = data.year;

  $('#fig-year-label').textContent = t('figures.year', { year });
  $('#fig-year').textContent = number(g.casesThisYear);
  $('#fig-year-note').textContent = t('figures.year.note', {
    n: number(g.byYear[year - 1] ?? 0),
    previous: year - 1,
  });

  $('#fig-total').textContent = number(g.cases);
  $('#fig-total-note').textContent = t('figures.total.note', { week: date(g.firstCaseWeek) });

  const deathsNote = $('#fig-deaths-note');
  if (g.deaths) {
    $('#fig-deaths').textContent = number(g.deaths.value);
    deathsNote.replaceChildren(
      t('figures.deaths.note', {
        share: fmt.percent.format(g.deaths.value / g.deaths.reportedCases),
        date: date(g.deaths.asOf),
      }),
      ' ',
      external(g.deaths.source?.url, t('figures.deaths.source')),
    );
  } else {
    $('#fig-deaths').textContent = t('figures.deaths.none');
    deathsNote.textContent = '';
  }

  const recent = data.countries.filter((c) => c.casesLast12Months > 0).length;
  $('#fig-countries').textContent = number(g.countries);
  $('#fig-countries-note').textContent = tn('figures.countries.note', recent);
}

// ---------------------------------------------------------------------------
// Risk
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
  const { risk } = state.data;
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

// ---------------------------------------------------------------------------
// Recent cases and bulletins
// ---------------------------------------------------------------------------

function renderRecent() {
  const rows = (state.data.recent ?? []).slice(0, 8);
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

  const list = $('#bulletins');
  const items = state.data.bulletins ?? [];
  list.replaceChildren(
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

const bin = (cases) => (cases >= 1000 ? 5 : cases >= 100 ? 4 : cases >= 10 ? 3 : cases >= 2 ? 2 : cases >= 1 ? 1 : 0);
const SMALL_AREA = 60; // px² at map scale; below this a filled outline is too small to see
const PENINSULA = ['682', '784', '634', '048', '414', '512', '887', '400', '422'];

function mapTip(tip, frame, country, event) {
  if (!country) {
    tip.hidden = true;
    return;
  }
  tip.replaceChildren(
    h('span', {}, countryName(country)),
    h('strong', {}, tn('map.tip.total', country.cases)),
    h('span', {}, t('map.tip.year', { n: number(country.casesThisYear), year: state.data.year })),
    h('span', {}, t('map.tip.latest', { week: date(country.latestCaseWeek) })),
  );
  tip.hidden = false;
  const box = frame.getBoundingClientRect();
  const px = event.clientX - box.left;
  const py = event.clientY - box.top;
  tip.style.left = `${Math.min(box.width - tip.offsetWidth, Math.max(0, px + 14))}px`;
  tip.style.top = `${Math.max(0, py - tip.offsetHeight - 10)}px`;
}

function drawMap(host, viewBox, tip, frame) {
  const { world, data } = state;
  const byCode = new Map(data.countries.map((c) => [c.m49, c]));
  const [vx, vy, vw, vh] = viewBox;
  const svg = s('svg', { viewBox: viewBox.join(' '), 'aria-hidden': 'true', focusable: 'false' });
  const land = s('g');
  const marks = s('g');
  svg.append(land, marks);

  const listen = (node, country) => {
    node.addEventListener('pointermove', (event) => mapTip(tip, frame, country, event));
    node.addEventListener('pointerleave', () => mapTip(tip, frame, null));
  };

  for (const [id, d] of world.shapes) {
    const country = byCode.get(id);
    const node = s('path', { d, class: `land b${country ? bin(country.cases) : 0}` });
    if (country) listen(node, country);
    land.append(node);
  }

  const inView = ([x, y]) => x >= vx && x <= vx + vw && y >= vy && y <= vy + vh;
  const drawMarks = () => {
    const scale = (host.clientWidth || vw) / vw;
    const px = (n) => n / scale;
    marks.replaceChildren();
    for (const country of data.countries) {
      const point = world.points[country.m49];
      if (!point || !inView(point)) continue;
      const [x, y, area] = point;
      const small = area * scale * scale < SMALL_AREA;
      if (small) {
        marks.append(s('circle', { class: `dot b${bin(country.cases)}`, cx: x, cy: y, r: px(4.5), 'stroke-width': px(2) }));
      }
      if (country.casesLast12Months > 0) {
        marks.append(s('circle', { class: 'ring-gap', cx: x, cy: y, r: px(9), 'stroke-width': px(5) }));
        marks.append(s('circle', { class: 'ring', cx: x, cy: y, r: px(9), 'stroke-width': px(2.5) }));
      }
      if (small || country.casesLast12Months > 0) {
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
  const { world } = state;
  const section = $('#map-section');
  if (!world) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const frame = $('#map-frame');
  const tip = $('#map-tip');

  const points = PENINSULA.map((code) => world.points[code]).filter(Boolean);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = 13;
  const inset = [
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) - Math.min(...xs) + pad * 2,
    Math.max(...ys) - Math.min(...ys) + pad * 2,
  ].map((n) => Math.round(n * 10) / 10);

  redrawMarks = [
    drawMap($('#map-world'), [0, 0, world.width, world.height], tip, frame),
    drawMap($('#map-inset'), inset, tip, frame),
  ];
  $('#map-world').setAttribute('aria-label', t('map.label'));
}

// ---------------------------------------------------------------------------
// Country table
// ---------------------------------------------------------------------------

const fold = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const COLUMNS = [
  { key: 'name', label: () => t('table.country'), first: 'asc' },
  { key: 'region', label: () => t('table.region'), first: 'asc', class: 'wide-only' },
  { key: 'cases', label: () => t('table.total'), first: 'desc', class: 'num' },
  { key: 'casesThisYear', label: () => t('table.year', { year: state.data.year }), first: 'desc', class: 'num' },
  { key: 'latestCaseWeek', label: () => t('table.latest'), first: 'desc' },
  { key: 'firstCaseWeek', label: () => t('table.first'), first: 'asc', class: 'wide-only' },
];

function renderTable() {
  const { data, sort } = state;
  const region = (c) => (c.region ? t(`region.${c.region}`) : t('region.none'));
  const value = {
    name: countryName,
    region,
    cases: (c) => c.cases,
    casesThisYear: (c) => c.casesThisYear,
    latestCaseWeek: (c) => c.latestCaseWeek ?? '',
    firstCaseWeek: (c) => c.firstCaseWeek ?? '',
  };

  $('#country-head').replaceChildren(
    h('tr', {},
      ...COLUMNS.map((column) => {
        const active = sort.key === column.key;
        const button = h('button', { type: 'button', 'aria-label': t('table.sort', { column: column.label() }) },
          column.label(),
          h('span', { class: 'sort-mark', 'aria-hidden': 'true' }, active ? (sort.dir === 'asc' ? '▲' : '▼') : ''),
        );
        button.addEventListener('click', () => {
          state.sort = { key: column.key, dir: active ? (sort.dir === 'asc' ? 'desc' : 'asc') : column.first };
          renderTable();
        });
        return h('th', {
          scope: 'col',
          class: column.class ?? null,
          'aria-sort': active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : null,
        }, button);
      }),
    ),
  );

  const query = fold(state.query.trim());
  const rows = data.countries
    .filter((c) => !state.recentOnly || c.casesLast12Months > 0)
    .filter((c) => !query || [countryName(c), c.name, c.iso3 ?? '', region(c)].some((text) => fold(text).includes(query)))
    .sort((a, b) => {
      const va = value[sort.key](a);
      const vb = value[sort.key](b);
      const order = typeof va === 'number' ? va - vb : fmt.collator.compare(va, vb);
      return (sort.dir === 'asc' ? order : -order) || b.cases - a.cases || fmt.collator.compare(countryName(a), countryName(b));
    });

  $('#country-body').replaceChildren(
    ...rows.map((c) =>
      h('tr', {},
        h('th', { scope: 'row' },
          countryName(c),
          c.casesLast12Months > 0
            ? h('span', { class: 'recent-mark recent-mark--after', role: 'img', 'aria-label': t('table.recentMark'), title: t('table.recentMark') })
            : null,
        ),
        h('td', { class: 'wide-only' }, region(c)),
        h('td', { class: 'num' }, number(c.cases)),
        h('td', { class: c.casesThisYear ? 'num' : 'num is-zero' }, number(c.casesThisYear)),
        h('td', { class: 'date' }, c.latestCaseWeek ? date(c.latestCaseWeek) : ''),
        h('td', { class: 'date wide-only' }, c.firstCaseWeek ? date(c.firstCaseWeek) : ''),
      ),
    ),
  );

  const total = data.countries.length;
  $('#country-count').textContent =
    rows.length === total ? tn('table.count', total) : t('table.showing', { shown: number(rows.length), total: number(total) });
  $('#country-empty').hidden = rows.length > 0;
  $('#country-table').hidden = rows.length === 0;
}

// ---------------------------------------------------------------------------
// Links, donation, footer
// ---------------------------------------------------------------------------

const localised = (value) => (value && typeof value === 'object' ? value[state.lang] || value[DEFAULT_LANGUAGE] || '' : value || '');

function renderLinks() {
  const groups = state.config?.links ?? [];
  $('#links').replaceChildren(
    ...groups.map((group) =>
      h('div', { class: 'link-group' },
        h('h3', {}, localised(group.group)),
        h('ul', {},
          ...(group.items ?? [])
            .filter((item) => safeUrl(item.url))
            .map((item) => h('li', {}, external(item.url, localised(item.label)))),
        ),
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
const WHO_DASHBOARD = 'Middle East respiratory syndrome coronavirus (MERS-CoV) Dashboard';
const accessDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function whoCitation(checkedAt) {
  const accessed = new Date(checkedAt ?? NaN);
  const base = `data.who.int, ${WHO_DASHBOARD} [Dashboard]. https://data.who.int/dashboards/mers`;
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

  $('#who-citation').textContent = whoCitation(state.data?.checkedAt);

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
  if (!state.data) return;
  renderStatus();
  renderHeadline();
  renderCurve();
  renderFigures();
  renderRisk();
  renderRecent();
  renderMap();
  renderTable();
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
      if (state.data) renderAll();
      else {
        renderLinks();
        renderSupport();
        if (document.body.classList.contains('has-error')) showLoadError();
      }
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
  $('#country-clear').addEventListener('click', () => {
    state.query = '';
    state.recentOnly = false;
    $('#country-search').value = '';
    $('#country-recent').checked = false;
    renderTable();
    $('#country-search').focus();
  });

  const [data, world, config] = await Promise.allSettled([
    getJson('data/mers.json'),
    getJson('assets/world.json'),
    getJson('site.config.json'),
  ]);
  state.config = config.status === 'fulfilled' ? config.value : null;
  state.world = world.status === 'fulfilled' ? world.value : null;

  if (data.status !== 'fulfilled' || !data.value?.global || !Array.isArray(data.value?.countries)) {
    renderAll();
    showLoadError();
    return;
  }
  state.data = data.value;
  document.body.classList.add('is-ready');
  renderAll();

  new ResizeObserver(() => {
    if (Math.floor($('#curve').clientWidth) !== curve.width) renderCurve();
    for (const redraw of redrawMarks) redraw();
  }).observe($('#main'));
}

start();
