// Text and number formatting for one language.
// Used by the page (assets/app.js) and by the build (scripts/build-site.mjs),
// so what is written into the HTML and what the page shows are the same words.

import { messages, DEFAULT_LANGUAGE } from './i18n.js';

export const LOCALES = { en: 'en-GB', it: 'it-IT' };

export function createText(lang) {
  const locale = LOCALES[lang] ?? LOCALES[DEFAULT_LANGUAGE];
  const utc = { timeZone: 'UTC' };
  let regions = null;
  try {
    regions = new Intl.DisplayNames([locale], { type: 'region' });
  } catch {
    /* fall back to WHO's names */
  }
  const fmt = {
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

  const t = (key, vars = {}) => {
    const template = messages[lang]?.[key] ?? messages[DEFAULT_LANGUAGE][key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`));
  };
  const tn = (key, n, vars = {}) => {
    const rule = fmt.plural.select(n) === 'one' ? 'one' : 'other';
    return t(`${key}_${rule}`, { n: fmt.number.format(n), ...vars });
  };
  // Dates use non-breaking spaces so a year never wraps onto a line of its own.
  const date = (iso) =>
    fmt.date.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)).replace(/ /g, '\u00a0');
  const number = (n) => fmt.number.format(n);
  const countryName = (country) => {
    if (country?.iso2 && regions) {
      try {
        const name = regions.of(country.iso2);
        if (name && name !== country.iso2) return name;
      } catch {
        /* unknown code */
      }
    }
    return country?.name ?? '';
  };

  return { lang, fmt, t, tn, date, number, countryName };
}
