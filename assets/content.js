// Sentences made from the data: the headline of each virus and the questions
// and answers. Pure functions of the data and a language (see format.js), used
// by the page and by the build.

/** WHO's fact sheet for each virus. */
export const FACT_SHEETS = {
  covid: 'https://www.who.int/news-room/fact-sheets/detail/coronavirus-disease-(covid-19)',
  mers: 'https://www.who.int/news-room/fact-sheets/detail/middle-east-respiratory-syndrome-coronavirus-(MERS-CoV)',
};

/** How COVID-19 cases in the latest 28 days compare with the 28 days before, or null. */
export function covidChange(g, T) {
  if (!(g.casesPrev28 > 0)) return null;
  const change = (g.cases28 - g.casesPrev28) / g.casesPrev28;
  return { direction: change >= 0.005 ? 'up' : change <= -0.005 ? 'down' : 'same', percent: T.fmt.change.format(Math.abs(change)) };
}

/** Headline, the sentence under it and an optional note, for one virus. */
export function headline(virus, set, T) {
  const g = set.global;
  if (virus === 'covid') {
    const to = T.date(set.latestWeek);
    const change = covidChange(g, T);
    return {
      headline: g.cases28 > 0 ? T.tn('covid.headline', g.cases28, { date: to }) : T.t('covid.headline.none', { date: to }),
      sub: change ? T.t(`covid.change.${change.direction}`, { percent: change.percent, previous: T.number(g.casesPrev28) }) : '',
      note: T.t('covid.caveat'),
    };
  }
  const n = g.casesLast90Days;
  const latest = (set.recent ?? []).filter((r) => r.week === set.recent[0]?.week);
  const names = latest.map((r) => T.countryName(set.countries.find((c) => c.m49 === r.m49) ?? { name: r.m49 }));
  const added = latest.reduce((sum, r) => sum + r.added, 0);
  return {
    headline: n > 0 ? T.tn('mers.headline', n) : T.t('mers.headline.none'),
    sub: latest.length ? T.tn('mers.subline', added, { country: T.fmt.list.format(names), week: T.date(latest[0].week) }) : '',
    note: '',
  };
}

/**
 * Plain questions with answers written from the current data.
 * @param sets { covid, mers }, either of which may be missing
 * @returns [{ q, a }]
 */
export function answers(sets, T) {
  const { covid, mers } = sets;
  const list = [];

  if (covid) {
    const g = covid.global;
    const to = T.date(covid.latestWeek);
    const change = covidChange(g, T);
    list.push({
      q: T.t('qa.covid.now.q'),
      a: [
        T.t('qa.covid.now.a', { cases: T.number(g.cases28), deaths: T.number(g.deaths28), date: to }),
        change ? T.t(`covid.change.${change.direction}`, { percent: change.percent, previous: T.number(g.casesPrev28) }) : '',
        T.t('qa.covid.now.reporting', { reporting: T.number(g.reporting28), places: T.number(g.places) }),
      ].filter(Boolean).join(' '),
    });
    const top = covid.countries.filter((c) => c.cases28 > 0).slice(0, 5);
    if (top.length) {
      list.push({
        q: T.t('qa.covid.where.q'),
        a: T.t('qa.covid.where.a', {
          date: to,
          list: T.fmt.list.format(top.map((c) => `${T.countryName(c)} (${T.number(c.cases28)})`)),
        }),
      });
    }
    list.push({
      q: T.t('qa.covid.total.q'),
      a: T.t('qa.covid.total.a', { cases: T.number(g.cases), deaths: T.number(g.deaths), date: to }),
    });
  }

  if (mers) {
    const g = mers.global;
    const parts = [
      T.t('qa.mers.cases.a', {
        recent: T.number(g.casesLast90Days),
        thisYear: T.number(g.casesThisYear),
        year: mers.year,
        total: T.number(g.cases),
        countries: T.number(g.countries),
      }),
      g.deaths ? T.t('qa.mers.cases.deaths', { deaths: T.number(g.deaths.value), date: T.date(g.deaths.asOf) }) : '',
      headline('mers', mers, T).sub,
    ];
    list.push({ q: T.t('qa.mers.cases.q'), a: parts.filter(Boolean).join(' ') });

    const who = mers.risk?.who?.level;
    const ecdc = mers.risk?.ecdc?.level;
    if (who || ecdc) {
      list.push({
        q: T.t('qa.mers.risk.q'),
        a: [
          who ? T.t('qa.mers.risk.who', { level: T.t(`risk.level.${who}`).toLowerCase() }) : '',
          ecdc ? T.t('qa.mers.risk.ecdc', { level: T.t(`risk.level.${ecdc}`).toLowerCase() }) : '',
          T.t('qa.mers.risk.note'),
        ].filter(Boolean).join(' '),
      });
    }
  }

  const checked = [covid?.checkedAt, mers?.checkedAt].filter(Boolean).sort().pop();
  list.push({
    q: T.t('qa.source.q'),
    a: T.t('qa.source.a') + (checked ? ` ${T.t('qa.source.checked', { checked: T.fmt.dateTime.format(new Date(checked)) })}` : ''),
  });
  list.push({ q: T.t('qa.official.q'), a: T.t('qa.official.a') });
  return list;
}

/** Address of a view inside the site: "", "mers/", "it/" or "it/mers/". */
const inLanguage = (value, lang) => (value && typeof value === 'object' ? value[lang] || value.en || '' : value || '');

/**
 * What the donation section says: who receives the money, what it is for and
 * where the button leads. Null while donations are not set up, which is the
 * case until the configuration gives both an https address and a recipient.
 *
 * @param config  site.config.json
 */
export function support(config, T) {
  const donation = config?.donation ?? {};
  const url = typeof donation.url === 'string' && /^https:\/\/[^\s"<>]+$/i.test(donation.url) ? donation.url : null;
  const recipient = inLanguage(donation.recipient, T.lang);
  if (!url || !recipient) return null;
  return {
    url,
    lead: T.t('support.recipient', { recipient }),
    purpose: inLanguage(donation.purpose, T.lang),
    label: inLanguage(donation.button, T.lang) || T.t('support.cta', { recipient }),
    note: T.t('support.external'),
  };
}

export const pagePath = (lang, virus) => `${lang === 'en' ? '' : `${lang}/`}${virus === 'covid' ? '' : `${virus}/`}`;
