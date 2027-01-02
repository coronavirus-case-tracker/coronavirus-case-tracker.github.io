// Interface text. English is the default; Italian is the second language.
// Keys that start with "covid." or "mers." belong to one virus; the rest are shared.
// To add a language, copy the `en` block, translate it, and add a button with
// a matching data-lang attribute to the language switch in index.html.

export const LANGUAGES = ['en', 'it'];
export const DEFAULT_LANGUAGE = 'en';

export const messages = {
  en: {
    'covid.meta.title': 'Coronavirus Tracker – COVID-19 and MERS Cases by Country',
    'covid.meta.description':
      '{covid} COVID-19 cases reported worldwide in the 28 days to {date}, and {mers} MERS cases in the last 90 days. By country, with maps and trends, from WHO data.',
    'mers.meta.title': 'MERS Tracker – Latest MERS-CoV Cases and Map by Country',
    'mers.meta.description':
      '{mers} MERS cases worldwide in the last 90 days, {total} since 2012. Cases by country, map, latest reports and the official WHO and ECDC risk levels.',

    'skip': 'Skip to content',

    'brand.note': 'Independent overview of COVID-19 and MERS, built on official data',

    'lang.label': 'Language',

    'nav.donate': 'Donate',
    'nav.label': 'On this page',
    'nav.trend': 'Trend',
    'nav.map': 'Map',
    'nav.countries': 'Countries',
    'nav.about': 'About',

    'tabs.label': 'Virus',

    'tab.unavailable': 'Data not available',

    'status.loading': 'Loading the latest data…',
    'status.checked': 'Last checked {checked}.',
    'status.updated': 'WHO data last updated {updated}.',
    'status.error.title': 'The data could not be loaded.',
    'status.error.body': 'Reload the page to try again. The official sources listed below are not affected.',
    'status.reload': 'Reload',

    'notice.stale':
      'Automatic updates have not run since {checked}. Figures may be out of date; check the official sources below.',
    'notice.sum':
      'Country figures add up to {countries}, while WHO reports {global} worldwide. The difference comes from the source data.',
    'notice.partial':
      'Some sources could not be read at the last update. Their most recent published values are shown.',

    'covid.name': 'COVID-19',
    'covid.tab.summary_one': '{n} case in 28 days',
    'covid.tab.summary_other': '{n} cases in 28 days',
    'covid.headline.none': 'No COVID-19 cases reported worldwide in the 28 days to {date}',
    'covid.headline_one': '{n} COVID-19 case reported worldwide in the 28 days to {date}',
    'covid.headline_other': '{n} COVID-19 cases reported worldwide in the 28 days to {date}',
    'covid.change.up': 'That is {percent} more than in the 28 days before ({previous}).',
    'covid.change.down': 'That is {percent} fewer than in the 28 days before ({previous}).',
    'covid.change.same': 'That is the same as in the 28 days before.',
    'covid.context.most': 'Most of them come from one country: {country} reported {n} ({share}).',
    'covid.context.top': 'The largest share comes from one country: {country} reported {n} ({share}).',
    'covid.caveat':
      'Many countries have reduced testing and reporting, so these figures understate the real number of infections.',
    'covid.notice.old':
      'WHO’s most recent COVID-19 figures are for the week ending {week}. Nothing newer has been published.',
    'covid.curve.caption.cases': 'Weekly COVID-19 cases reported to WHO',
    'covid.curve.caption.deaths': 'Weekly COVID-19 deaths reported to WHO',
    'covid.curve.what.cases': 'COVID-19 cases',
    'covid.curve.what.deaths': 'COVID-19 deaths',
    'covid.curve.range.all': 'Since 2020',
    'covid.curve.recent.cases_one': '28 days to {date}: {n} case',
    'covid.curve.recent.cases_other': '28 days to {date}: {n} cases',
    'covid.curve.recent.deaths_one': '28 days to {date}: {n} death',
    'covid.curve.recent.deaths_other': '28 days to {date}: {n} deaths',
    'covid.curve.note': 'Recent weeks can still change: some countries report late and WHO revises its figures.',
    'covid.fig.deaths28': 'Deaths, 28 days to {date}',
    'covid.fig.prev': '{n} in the 28 days before',
    'covid.fig.reporting': 'Countries reporting',
    'covid.fig.reporting.note': 'of {places} countries and areas sent WHO a report in these 28 days',
    'covid.fig.cases': 'Cases since 2020',
    'covid.fig.deaths': 'Deaths since 2020',
    'covid.fig.exact': '{n} reported to WHO',
    'covid.map.heading': 'Where COVID-19 cases are being reported',
    'covid.map.label':
      'World map coloured by the number of COVID-19 cases each country reported to WHO in the 28 days to {date}. Every figure is in the table that follows.',
    'covid.map.legend': 'Cases reported in the 28 days to {date}',
    'covid.map.bin.5': '100,000 or more',
    'covid.map.bin.4': '10,000 to 99,999',
    'covid.map.bin.3': '1,000 to 9,999',
    'covid.map.bin.2': '100 to 999',
    'covid.map.bin.1': '1 to 99',
    'covid.map.bin.z': 'No cases reported',
    'covid.map.bin.0': 'No report sent',
    'covid.map.inset': 'Europe, enlarged',
    'covid.map.tip.none': 'No report in these 28 days',
    'covid.map.tip.total': '{n} cases since 2020',
    'covid.map.note':
      'The map shows what countries reported, not how widely the virus is spreading: countries that test and report more show more cases.',
    'covid.table.heading': 'COVID-19 by country',
    'covid.table.recentOnly': 'Only countries that sent a report in these 28 days',
    'covid.table.cases28': 'Cases, 28 days',
    'covid.table.deaths28': 'Deaths, 28 days',
    'covid.table.cases': 'Cases since 2020',
    'covid.table.deaths': 'Deaths since 2020',
    'covid.table.lastReport': 'Latest report',
    'covid.table.rate': 'Per 100,000 people, 28 days',
    'covid.table.trend': 'Cases, last {weeks} weeks',
    'covid.table.trend.label': 'Highest week: {n}, week ending {week}',
    'covid.table.trend.none': 'No reports in these weeks',
    'covid.table.count_one': '{n} country or area',
    'covid.table.count_other': '{n} countries and areas',
    'covid.table.note':
      'The 28 days end on {date}. A dash means WHO received no report for that period. “Latest report” is the end of the most recent week with a report, looking back {weeks} weeks.',
    'covid.table.note.trend': 'The small charts show weekly cases over those {weeks} weeks, each on its own scale; a gap is a week without a report.',
    'covid.table.note.rate': 'Rates use population figures for {year} from the World Bank.',
    'covid.table.unassigned':
      'The world totals include {cases} cases and {deaths} deaths that WHO does not assign to any country.',
    'covid.about.heading': 'What COVID-19 is',
    'covid.about.1':
      'COVID-19 is the disease caused by the coronavirus SARS-CoV-2, first identified in December 2019.',
    'covid.about.2':
      'The virus spreads mainly through the air, in droplets and smaller particles that an infected person breathes out, most easily indoors and in crowded places.',
    'covid.about.3':
      'Most people have a mild illness, with symptoms such as fever, cough, sore throat or tiredness, and recover without treatment. Older people and those with chronic conditions are at higher risk of severe illness.',
    'covid.about.4':
      'Vaccines lower the risk of severe illness and death. Each country’s health authority decides who is offered them, and when.',
    'covid.about.5':
      'WHO declared a public health emergency of international concern in January 2020 and ended it in May 2023. The virus continues to circulate.',
    'covid.about.6':
      'If you have symptoms, keep your distance from others where you can and follow your health authority’s advice. Seek medical care promptly if you have difficulty breathing.',
    'covid.about.more': 'Read the WHO fact sheet',

    'mers.headline.none': 'No MERS cases worldwide in the last 90 days',
    'mers.headline_one': '{n} MERS case worldwide in the last 90 days',
    'mers.headline_other': '{n} MERS cases worldwide in the last 90 days',
    'mers.subline_one': 'Most recent: {country}, {n} case in the week ending {week}.',
    'mers.subline_other': 'Most recent: {country}, {n} cases in the week ending {week}.',
    'mers.curve.caption.cases': 'Weekly MERS cases reported to WHO',
    'mers.curve.recent.cases_one': 'Last 90 days: {n} case',
    'mers.curve.recent.cases_other': 'Last 90 days: {n} cases',
    'mers.fig.year': 'Cases in {year}',
    'mers.fig.total': 'Cases since 2012',
    'mers.fig.deaths': 'Deaths since 2012',
    'mers.fig.countries': 'Countries with cases',
    'mers.fig.year.note': '{n} in {previous}',
    'mers.fig.total.note': 'First case: week ending {week}',
    'mers.fig.deaths.note':
      '{share} of reported cases, as of {date}. WHO notes the true share is likely lower, because mild cases often go undetected.',
    'mers.fig.deaths.source': 'WHO bulletin',
    'mers.fig.deaths.none': 'Not available',
    'mers.fig.countries.note_one': '{n} with cases in the last 12 months',
    'mers.fig.countries.note_other': '{n} with cases in the last 12 months',
    'mers.map.heading': 'Where MERS cases have been reported',
    'mers.map.label':
      'World map coloured by the number of MERS cases each country has reported since 2012. Every figure is in the table that follows.',
    'mers.map.inset': 'Arabian Peninsula, enlarged',
    'mers.map.legend': 'Cases since 2012',
    'mers.map.bin.5': '1,000 or more',
    'mers.map.bin.4': '100 to 999',
    'mers.map.bin.3': '10 to 99',
    'mers.map.bin.2': '2 to 9',
    'mers.map.bin.1': '1',
    'mers.map.bin.0': 'None reported',
    'mers.map.recent': 'Cases in the last 12 months',
    'mers.map.tip.total_one': '{n} case since 2012',
    'mers.map.tip.total_other': '{n} cases since 2012',
    'mers.map.tip.year': '{n} in {year}',
    'mers.map.tip.latest': 'Most recent: week ending {week}',
    'mers.map.note':
      'Countries are shown by where cases were reported, which is not always where the infection happened.',
    'mers.table.recentOnly': 'Only countries with cases in the last 12 months',
    'mers.table.total': 'Cases since 2012',
    'mers.table.year': 'Cases in {year}',
    'mers.table.latest': 'Most recent case',
    'mers.table.first': 'First case',
    'mers.table.count_one': '{n} country',
    'mers.table.count_other': '{n} countries',
    'mers.table.recentMark': 'Cases in the last 12 months',
    'mers.table.note': 'Dates are the end of the week WHO assigns to a case.',
    'mers.about.heading': 'What MERS is',
    'mers.about.1':
      'Middle East respiratory syndrome (MERS) is a respiratory illness caused by a coronavirus, MERS-CoV, first identified in 2012.',
    'mers.about.2':
      'Most people are infected through contact with dromedary camels. The virus also passes between people in close contact, mainly in hospitals.',
    'mers.about.3':
      'Typical symptoms are fever, cough and shortness of breath. Illness ranges from none at all to severe pneumonia; older people and those with chronic conditions are at higher risk.',
    'mers.about.4':
      'There is no licensed vaccine or specific treatment. Care supports the patient through the illness.',
    'mers.about.5':
      'To lower the risk, wash your hands before and after touching animals, avoid contact with sick camels, and do not consume raw camel milk or undercooked camel meat.',
    'mers.about.6':
      'If you develop fever, cough or breathing difficulty within 14 days of visiting an affected area, contact a doctor and mention where you have been.',
    'mers.about.more': 'Read the WHO fact sheet',
    'mers.name': 'MERS',
    'mers.tab.summary_one': '{n} case in 90 days',
    'mers.tab.summary_other': '{n} cases in 90 days',
    'mers.curve.what.cases': 'MERS cases',
    'mers.curve.range.all': 'Since 2012',
    'mers.table.heading': 'MERS cases by country',

    'curve.peak.cases': 'Highest week: {n} cases, week ending {week}',
    'curve.week': 'Week ending {week}',
    'curve.year': 'Year',
    'curve.cases': 'Cases',
    'curve.sofar': '{year}, so far',
    'curve.range.label': 'Period',
    'curve.range.year': 'Last 12 months',
    'curve.measure.label': 'Figure shown',
    'curve.measure.cases': 'Cases',
    'curve.measure.deaths': 'Deaths',
    'curve.label':
      'Chart of weekly {what} reported to WHO from {from} to {to}. The highest week was the one ending {peakWeek}, with {peak}. Use the left and right arrow keys to read individual weeks.',
    'curve.peak.deaths': 'Highest week: {n} deaths, week ending {week}',
    'curve.table': 'Show the figures by year as a table',
    'curve.deaths': 'Deaths',

    'count.cases_one': '{n} case',
    'count.cases_other': '{n} cases',
    'count.deaths_one': '{n} death',
    'count.deaths_other': '{n} deaths',

    'source.who': 'Source: World Health Organization.',

    'figures.heading': 'Key figures',

    'risk.heading': 'Official risk assessments',
    'risk.intro': 'These are the agencies’ own assessments. This site does not assess risk.',
    'risk.who.scope': 'Worldwide',
    'risk.who.agency': 'World Health Organization',
    'risk.ecdc.scope': 'European Union and EEA',
    'risk.ecdc.agency': 'European Centre for Disease Prevention and Control',
    'risk.level.very low': 'Very low',
    'risk.level.low': 'Low',
    'risk.level.moderate': 'Moderate',
    'risk.level.high': 'High',
    'risk.level.very high': 'Very high',
    'risk.meter': 'Level {step} of 5 on a scale from very low to very high',
    'risk.who.note': 'Stated in the WHO bulletin of {date}.',
    'risk.who.assessed': 'Assessment dated {date}.',
    'risk.ecdc.note': 'Stated in the ECDC update of {date}.',
    'risk.read': 'Read it',
    'risk.none': 'Not available',

    'recent.heading': 'Latest cases in WHO data',
    'recent.week': 'Week ending',
    'recent.country': 'Country',
    'recent.added': 'New cases',
    'recent.total': 'Country total',
    'recent.note':
      'WHO assigns each case to a week. That week can be earlier than the date the case was announced.',

    'bulletins.heading': 'WHO outbreak bulletins',
    'bulletins.note': 'Titles are shown as published by WHO, in English.',
    'bulletins.none': 'No bulletins available.',

    'table.search': 'Search countries',
    'table.country': 'Country',
    'table.region': 'WHO region',
    'table.sort': 'Sort by {column}',
    'table.showing': 'Showing {shown} of {total} countries',
    'table.empty': 'No country matches your search.',
    'table.clear': 'Clear search',
    'table.showAll': 'Show all {n}',
    'table.showFewer': 'Show fewer',

    'region.AFR': 'Africa',
    'region.AMR': 'Americas',
    'region.SEAR': 'South-East Asia',
    'region.EUR': 'Europe',
    'region.EMR': 'Eastern Mediterranean',
    'region.WPR': 'Western Pacific',
    'region.none': 'Not assigned',

    'qa.heading': 'Questions and answers',
    'qa.covid.now.q': 'How many COVID-19 cases are being reported now?',
    'qa.covid.now.a': '{cases} COVID-19 cases and {deaths} deaths were reported to the World Health Organization worldwide in the 28 days to {date}.',
    'qa.covid.now.reporting':
      'Only {reporting} of {places} countries and areas sent a report in that time, so the real number of infections is higher.',
    'qa.covid.where.q': 'Which countries report the most COVID-19 cases?',
    'qa.covid.where.a': 'In the 28 days to {date}, the most cases were reported by {list}.',
    'qa.covid.total.q': 'How many COVID-19 cases and deaths have there been in total?',
    'qa.covid.total.a': '{cases} cases and {deaths} deaths have been reported to WHO since January 2020, up to {date}.',
    'qa.mers.cases.q': 'How many MERS cases are there?',
    'qa.mers.cases.a':
      '{recent} MERS cases were reported worldwide in the last 90 days, and {thisYear} in {year}. Since 2012, {total} cases have been reported in {countries} countries.',
    'qa.mers.cases.a.none':
      '{recent} MERS cases were reported worldwide in the last 90 days, and none so far in {year}. Since 2012, {total} cases have been reported in {countries} countries.',
    'qa.mers.cases.deaths': '{deaths} people had died as of {date}.',
    'qa.mers.risk.q': 'How high is the risk from MERS?',
    'qa.mers.risk.who': 'WHO rates the global risk as {level}.',
    'qa.mers.risk.ecdc': 'ECDC rates the risk for the European Union and EEA as {level}.',
    'qa.mers.risk.note': 'These are the agencies’ assessments; this site does not assess risk.',
    'qa.source.q': 'Where do these figures come from, and how often are they updated?',
    'qa.source.a':
      'From the World Health Organization’s COVID-19 and MERS-CoV dashboards. This site checks them every six hours; WHO refreshes its data about once a week.',
    'qa.source.checked': 'Last check: {checked}.',
    'qa.official.q': 'Is this an official website?',
    'qa.official.a':
      'No. Coronavirus Tracker is an independent project. It is not affiliated with WHO, ECDC or any authority, and it does not give medical advice.',

    'about.disclaimer': 'This is general information, not medical advice.',

    'links.heading': 'Official sources',

    'support.heading': 'Donate',
    'support.cta': 'Donate to {recipient}',
    'support.recipient': 'Donations go to {recipient}.',
    'support.external':
      'The button opens the recipient’s own donation page. This site does not handle money or payment details.',
    'support.unset': 'Donations are not set up yet. This site does not collect money or payment details.',

    'disclaimer.heading': 'Disclaimer',
    'disclaimer.official.t': 'Not an official source',
    'disclaimer.official.d':
      'Coronavirus Tracker is an independent project. It is not affiliated with, endorsed by or run on behalf of the World Health Organization, the European Centre for Disease Prevention and Control or any government or health authority. Those organisations are named only to credit the sources of the data.',
    'disclaimer.medical.t': 'Not medical advice',
    'disclaimer.medical.d':
      'The site gives general information. It is not medical advice and does not replace a doctor, a pharmacist or your local health authority. If you feel unwell or think you may have been exposed to the virus, contact a health professional. In an emergency, call your local emergency number.',
    'disclaimer.accuracy.t': 'Figures can be late or wrong',
    'disclaimer.accuracy.d':
      'Figures are copied automatically from the sources named on this page. They can be incomplete, out of date, revised by the source or read incorrectly by the software. Before relying on a figure, check it against the official source. Where the two differ, the official source is right.',
    'disclaimer.accuracy.report': 'Report an error',
    'disclaimer.warranty.t': 'No warranty',
    'disclaimer.warranty.d':
      'The site is provided as it is, without any warranty. As far as the law allows, the people who run it accept no liability for loss or damage that results from using it or from decisions based on it.',
    'disclaimer.links.t': 'Links to other sites',
    'disclaimer.links.d':
      'Links lead to sites run by others. This project does not control them and is not responsible for what they contain.',
    'disclaimer.privacy.t': 'Privacy',
    'disclaimer.privacy.d':
      'This site sets no cookies, stores nothing in your browser and uses no analytics or advertising. The site is hosted on GitHub Pages, and GitHub logs the IP addresses of visitors for security purposes.',
    'disclaimer.privacy.link': 'GitHub privacy statement',
    'disclaimer.publisher.t': 'Who runs this site',

    'licence.heading': 'Licence and credits',
    'licence.data.t': 'Case data',
    'licence.data.d':
      'Used under the Creative Commons Attribution 4.0 licence and WHO’s terms for datasets. Weekly counts and totals are WHO’s. This site calculates the 28-day, 90-day, 12-month and yearly figures from them. WHO does not endorse this site or its figures.',
    'licence.cc': 'CC BY 4.0 licence',
    'licence.data.terms': 'WHO terms for datasets',
    'licence.risk.t': 'Risk levels and bulletins',
    'licence.risk.d':
      'The risk levels and the global number of deaths are read from WHO Disease Outbreak News and from ECDC’s monthly MERS-CoV update. Bulletin titles are WHO’s own. ECDC material is used under the CC BY 4.0 licence.',
    'licence.risk.who': 'WHO copyright and licensing',
    'licence.risk.ecdc': 'ECDC copyright notice',
    'licence.code.t': 'Software and text',
    'licence.code.d':
      'The software and the text written for this site are free to use, change and share under the MIT licence. The data and the material listed here keep their own terms.',
    'licence.code.link': 'Read the MIT licence',
    'licence.notice': 'Terms for data and other material',
    'licence.population.t': 'Population figures',
    'licence.population.d':
      'The rates per 100,000 people use population figures for 2025 from the World Bank’s World Development Indicators, under the CC BY 4.0 licence.',
    'licence.population.link': 'World Bank population data',
    'licence.other.t': 'Map and typeface',
    'licence.other.d':
      'Base map: Natural Earth, public domain. Typeface: Atkinson Hyperlegible Next, SIL Open Font License 1.1.',
    'licence.other.font': 'Read the font licence',

    'footer.independent':
      'Coronavirus Tracker is an independent project. It is not an official source and does not give medical advice.',
    'footer.pages': 'Pages',
    'footer.page.covid': 'COVID-19 and overview',
    'footer.page.mers': 'MERS',
    'footer.method': 'How the data is updated',
    'footer.data': 'Download the data (JSON)',
    'footer.code': 'Source code',

    'noscript': 'This page needs JavaScript to show the figures. The official sources are listed below.',
  },

  it: {
    'covid.meta.title': 'Coronavirus Tracker – Casi di COVID-19 e MERS per paese',
    'covid.meta.description':
      '{covid} casi di COVID-19 segnalati nel mondo nei 28 giorni fino al {date} e {mers} casi di MERS negli ultimi 90 giorni. Per paese, con mappe e andamento, da dati OMS.',
    'mers.meta.title': 'MERS Tracker – Casi di MERS-CoV per paese, mappa e dati',
    'mers.meta.description':
      '{mers} casi di MERS nel mondo negli ultimi 90 giorni, {total} dal 2012. Casi per paese, mappa, ultime segnalazioni e livelli di rischio ufficiali di OMS ed ECDC.',

    'skip': 'Vai al contenuto',

    'brand.note': 'Quadro indipendente su COVID-19 e MERS, basato su dati ufficiali',

    'lang.label': 'Lingua',

    'nav.donate': 'Dona',
    'nav.label': 'In questa pagina',
    'nav.trend': 'Andamento',
    'nav.map': 'Mappa',
    'nav.countries': 'Paesi',
    'nav.about': 'Informazioni',

    'tabs.label': 'Virus',

    'tab.unavailable': 'Dati non disponibili',

    'status.loading': 'Caricamento dei dati più recenti…',
    'status.checked': 'Ultimo controllo: {checked}.',
    'status.updated': 'Ultimo aggiornamento dei dati OMS: {updated}.',
    'status.error.title': 'Non è stato possibile caricare i dati.',
    'status.error.body':
      'Ricarica la pagina per riprovare. Le fonti ufficiali elencate più in basso restano disponibili.',
    'status.reload': 'Ricarica',

    'notice.stale':
      'Gli aggiornamenti automatici non vengono eseguiti dal {checked}. I dati potrebbero non essere aggiornati: consulta le fonti ufficiali più in basso.',
    'notice.sum':
      'La somma dei paesi è {countries}, mentre l’OMS riporta {global} casi nel mondo. La differenza dipende dai dati di origine.',
    'notice.partial':
      'All’ultimo aggiornamento alcune fonti non erano leggibili. Sono mostrati i loro ultimi valori pubblicati.',

    'covid.name': 'COVID-19',
    'covid.tab.summary_one': '{n} caso in 28 giorni',
    'covid.tab.summary_other': '{n} casi in 28 giorni',
    'covid.headline.none': 'Nessun caso di COVID-19 segnalato nel mondo nei 28 giorni fino al {date}',
    'covid.headline_one': '{n} caso di COVID-19 segnalato nel mondo nei 28 giorni fino al {date}',
    'covid.headline_other': '{n} casi di COVID-19 segnalati nel mondo nei 28 giorni fino al {date}',
    'covid.change.up': 'È il {percent} in più rispetto ai 28 giorni precedenti ({previous}).',
    'covid.change.down': 'È il {percent} in meno rispetto ai 28 giorni precedenti ({previous}).',
    'covid.change.same': 'È lo stesso numero dei 28 giorni precedenti.',
    'covid.context.most': 'La maggior parte viene da un solo paese: {country}, con {n} casi ({share}).',
    'covid.context.top': 'La quota più grande viene da un solo paese: {country}, con {n} casi ({share}).',
    'covid.caveat':
      'Molti paesi hanno ridotto test e segnalazioni: questi numeri sono quindi inferiori alle infezioni reali.',
    'covid.notice.old':
      'I dati OMS più recenti su COVID-19 riguardano la settimana conclusa il {week}. Non è stato pubblicato nulla di più nuovo.',
    'covid.curve.caption.cases': 'Casi settimanali di COVID-19 segnalati all’OMS',
    'covid.curve.caption.deaths': 'Decessi settimanali per COVID-19 segnalati all’OMS',
    'covid.curve.what.cases': 'casi di COVID-19',
    'covid.curve.what.deaths': 'decessi per COVID-19',
    'covid.curve.range.all': 'Dal 2020',
    'covid.curve.recent.cases_one': '28 giorni fino al {date}: {n} caso',
    'covid.curve.recent.cases_other': '28 giorni fino al {date}: {n} casi',
    'covid.curve.recent.deaths_one': '28 giorni fino al {date}: {n} decesso',
    'covid.curve.recent.deaths_other': '28 giorni fino al {date}: {n} decessi',
    'covid.curve.note': 'Le settimane più recenti possono ancora cambiare: alcuni paesi inviano i dati in ritardo e l’OMS rivede le cifre.',
    'covid.fig.deaths28': 'Decessi, 28 giorni fino al {date}',
    'covid.fig.prev': '{n} nei 28 giorni precedenti',
    'covid.fig.reporting': 'Paesi che inviano dati',
    'covid.fig.reporting.note': 'su {places} paesi e aree hanno inviato dati all’OMS in questi 28 giorni',
    'covid.fig.cases': 'Casi dal 2020',
    'covid.fig.deaths': 'Decessi dal 2020',
    'covid.fig.exact': '{n} segnalati all’OMS',
    'covid.map.heading': 'Dove vengono segnalati casi di COVID-19',
    'covid.map.label':
      'Mappa del mondo colorata in base al numero di casi di COVID-19 che ciascun paese ha segnalato all’OMS nei 28 giorni fino al {date}. Tutti i dati sono nella tabella che segue.',
    'covid.map.legend': 'Casi segnalati nei 28 giorni fino al {date}',
    'covid.map.bin.5': '100.000 o più',
    'covid.map.bin.4': 'Da 10.000 a 99.999',
    'covid.map.bin.3': 'Da 1.000 a 9.999',
    'covid.map.bin.2': 'Da 100 a 999',
    'covid.map.bin.1': 'Da 1 a 99',
    'covid.map.bin.z': 'Nessun caso segnalato',
    'covid.map.bin.0': 'Nessun dato inviato',
    'covid.map.inset': 'Europa, ingrandita',
    'covid.map.tip.none': 'Nessun dato inviato in questi 28 giorni',
    'covid.map.tip.total': '{n} casi dal 2020',
    'covid.map.note':
      'La mappa mostra ciò che i paesi hanno segnalato, non quanto circola il virus: chi fa più test e invia più dati risulta con più casi.',
    'covid.table.heading': 'COVID-19 per paese',
    'covid.table.recentOnly': 'Solo paesi che hanno inviato dati in questi 28 giorni',
    'covid.table.cases28': 'Casi, 28 giorni',
    'covid.table.deaths28': 'Decessi, 28 giorni',
    'covid.table.cases': 'Casi dal 2020',
    'covid.table.deaths': 'Decessi dal 2020',
    'covid.table.lastReport': 'Ultimo dato inviato',
    'covid.table.rate': 'Per 100.000 abitanti, 28 giorni',
    'covid.table.trend': 'Casi, ultime {weeks} settimane',
    'covid.table.trend.label': 'Settimana con più casi: {n}, conclusa il {week}',
    'covid.table.trend.none': 'Nessun dato inviato in queste settimane',
    'covid.table.count_one': '{n} paese o area',
    'covid.table.count_other': '{n} paesi e aree',
    'covid.table.note':
      'I 28 giorni terminano il {date}. Il trattino indica che l’OMS non ha ricevuto dati per quel periodo. “Ultimo dato inviato” è la fine della settimana più recente con dati, nelle ultime {weeks} settimane.',
    'covid.table.note.trend': 'I piccoli grafici mostrano i casi settimanali in quelle {weeks} settimane, ciascuno con la propria scala; uno spazio vuoto è una settimana senza dati.',
    'covid.table.note.rate': 'I tassi usano i dati sulla popolazione del {year} della Banca Mondiale.',
    'covid.table.unassigned':
      'I totali mondiali includono {cases} casi e {deaths} decessi che l’OMS non attribuisce ad alcun paese.',
    'covid.about.heading': 'Che cos’è il COVID-19',
    'covid.about.1':
      'Il COVID-19 è la malattia causata dal coronavirus SARS-CoV-2, identificato per la prima volta nel dicembre 2019.',
    'covid.about.2':
      'Il virus si trasmette soprattutto per via aerea, attraverso goccioline e particelle più piccole emesse da una persona infetta, più facilmente al chiuso e nei luoghi affollati.',
    'covid.about.3':
      'Nella maggior parte dei casi la malattia è lieve, con sintomi come febbre, tosse, mal di gola o stanchezza, e si guarisce senza cure. Anziani e persone con malattie croniche corrono un rischio maggiore di forme gravi.',
    'covid.about.4':
      'I vaccini riducono il rischio di malattia grave e di morte. Sono le autorità sanitarie di ciascun paese a stabilire a chi offrirli, e quando.',
    'covid.about.5':
      'L’OMS ha dichiarato un’emergenza di sanità pubblica di rilevanza internazionale nel gennaio 2020 e l’ha revocata nel maggio 2023. Il virus continua a circolare.',
    'covid.about.6':
      'Se hai sintomi, tieniti a distanza dagli altri quando puoi e segui le indicazioni della tua autorità sanitaria. Rivolgiti subito a un medico se hai difficoltà a respirare.',
    'covid.about.more': 'Leggi la scheda dell’OMS (in inglese)',

    'mers.headline.none': 'Nessun caso di MERS nel mondo negli ultimi 90 giorni',
    'mers.headline_one': '{n} caso di MERS nel mondo negli ultimi 90 giorni',
    'mers.headline_other': '{n} casi di MERS nel mondo negli ultimi 90 giorni',
    'mers.subline_one': 'Più recente: {country}, {n} caso nella settimana conclusa il {week}.',
    'mers.subline_other': 'Più recenti: {country}, {n} casi nella settimana conclusa il {week}.',
    'mers.curve.caption.cases': 'Casi settimanali di MERS segnalati all’OMS',
    'mers.curve.recent.cases_one': 'Ultimi 90 giorni: {n} caso',
    'mers.curve.recent.cases_other': 'Ultimi 90 giorni: {n} casi',
    'mers.fig.year': 'Casi nel {year}',
    'mers.fig.total': 'Casi dal 2012',
    'mers.fig.deaths': 'Decessi dal 2012',
    'mers.fig.countries': 'Paesi con casi',
    'mers.fig.year.note': '{n} nel {previous}',
    'mers.fig.total.note': 'Primo caso: settimana conclusa il {week}',
    'mers.fig.deaths.note':
      '{share} dei casi segnalati, al {date}. L’OMS precisa che la quota reale è probabilmente più bassa, perché i casi lievi spesso non vengono individuati.',
    'mers.fig.deaths.source': 'Bollettino OMS',
    'mers.fig.deaths.none': 'Non disponibile',
    'mers.fig.countries.note_one': '{n} con casi negli ultimi 12 mesi',
    'mers.fig.countries.note_other': '{n} con casi negli ultimi 12 mesi',
    'mers.map.heading': 'Dove sono stati segnalati casi di MERS',
    'mers.map.label':
      'Mappa del mondo colorata in base al numero di casi di MERS segnalati da ciascun paese dal 2012. Tutti i dati sono nella tabella che segue.',
    'mers.map.inset': 'Penisola arabica, ingrandita',
    'mers.map.legend': 'Casi dal 2012',
    'mers.map.bin.5': '1.000 o più',
    'mers.map.bin.4': 'Da 100 a 999',
    'mers.map.bin.3': 'Da 10 a 99',
    'mers.map.bin.2': 'Da 2 a 9',
    'mers.map.bin.1': '1',
    'mers.map.bin.0': 'Nessuno segnalato',
    'mers.map.recent': 'Casi negli ultimi 12 mesi',
    'mers.map.tip.total_one': '{n} caso dal 2012',
    'mers.map.tip.total_other': '{n} casi dal 2012',
    'mers.map.tip.year': '{n} nel {year}',
    'mers.map.tip.latest': 'Più recente: settimana conclusa il {week}',
    'mers.map.note':
      'I paesi sono quelli che hanno segnalato i casi, non sempre quelli in cui è avvenuto il contagio.',
    'mers.table.recentOnly': 'Solo paesi con casi negli ultimi 12 mesi',
    'mers.table.total': 'Casi dal 2012',
    'mers.table.year': 'Casi nel {year}',
    'mers.table.latest': 'Caso più recente',
    'mers.table.first': 'Primo caso',
    'mers.table.count_one': '{n} paese',
    'mers.table.count_other': '{n} paesi',
    'mers.table.recentMark': 'Casi negli ultimi 12 mesi',
    'mers.table.note': 'Le date indicano la fine della settimana a cui l’OMS attribuisce il caso.',
    'mers.about.heading': 'Che cos’è la MERS',
    'mers.about.1':
      'La sindrome respiratoria mediorientale (MERS) è una malattia respiratoria causata da un coronavirus, il MERS-CoV, identificato per la prima volta nel 2012.',
    'mers.about.2':
      'La maggior parte delle persone si infetta attraverso il contatto con i dromedari. Il virus passa anche da persona a persona nei contatti stretti, soprattutto negli ospedali.',
    'mers.about.3':
      'I sintomi tipici sono febbre, tosse e difficoltà respiratoria. Si va dall’assenza di sintomi alla polmonite grave; anziani e persone con malattie croniche corrono un rischio maggiore.',
    'mers.about.4': 'Non esistono vaccini autorizzati né terapie specifiche. Le cure sono di supporto.',
    'mers.about.5':
      'Per ridurre il rischio, lavati le mani prima e dopo il contatto con animali, evita i dromedari malati e non consumare latte crudo di cammella o carne poco cotta.',
    'mers.about.6':
      'Se entro 14 giorni dal rientro da una zona colpita compaiono febbre, tosse o difficoltà respiratoria, contatta un medico e indica dove sei stato.',
    'mers.about.more': 'Leggi la scheda dell’OMS (in inglese)',
    'mers.name': 'MERS',
    'mers.tab.summary_one': '{n} caso in 90 giorni',
    'mers.tab.summary_other': '{n} casi in 90 giorni',
    'mers.curve.what.cases': 'casi di MERS',
    'mers.curve.range.all': 'Dal 2012',
    'mers.table.heading': 'Casi di MERS per paese',

    'curve.peak.cases': 'Settimana con più casi: {n}, conclusa il {week}',
    'curve.week': 'Settimana conclusa il {week}',
    'curve.year': 'Anno',
    'curve.cases': 'Casi',
    'curve.sofar': '{year}, finora',
    'curve.range.label': 'Periodo',
    'curve.range.year': 'Ultimi 12 mesi',
    'curve.measure.label': 'Dato mostrato',
    'curve.measure.cases': 'Casi',
    'curve.measure.deaths': 'Decessi',
    'curve.label':
      'Grafico settimanale dei {what} segnalati all’OMS dal {from} al {to}. La settimana con il valore più alto è quella conclusa il {peakWeek}, con {peak}. Usa le frecce sinistra e destra per leggere le singole settimane.',
    'curve.peak.deaths': 'Settimana con più decessi: {n}, conclusa il {week}',
    'curve.table': 'Mostra i dati per anno in tabella',
    'curve.deaths': 'Decessi',

    'count.cases_one': '{n} caso',
    'count.cases_other': '{n} casi',
    'count.deaths_one': '{n} decesso',
    'count.deaths_other': '{n} decessi',

    'source.who': 'Fonte: Organizzazione mondiale della sanità.',

    'figures.heading': 'Dati principali',

    'risk.heading': 'Valutazioni ufficiali del rischio',
    'risk.intro': 'Sono le valutazioni delle agenzie. Questo sito non valuta il rischio.',
    'risk.who.scope': 'Nel mondo',
    'risk.who.agency': 'Organizzazione mondiale della sanità',
    'risk.ecdc.scope': 'Unione europea e SEE',
    'risk.ecdc.agency': 'Centro europeo per la prevenzione e il controllo delle malattie',
    'risk.level.very low': 'Molto basso',
    'risk.level.low': 'Basso',
    'risk.level.moderate': 'Moderato',
    'risk.level.high': 'Alto',
    'risk.level.very high': 'Molto alto',
    'risk.meter': 'Livello {step} su 5, in una scala da molto basso a molto alto',
    'risk.who.note': 'Indicato nel bollettino OMS del {date}.',
    'risk.who.assessed': 'Valutazione del {date}.',
    'risk.ecdc.note': 'Indicato nell’aggiornamento ECDC del {date}.',
    'risk.read': 'Leggi',
    'risk.none': 'Non disponibile',

    'recent.heading': 'Ultimi casi nei dati OMS',
    'recent.week': 'Settimana conclusa il',
    'recent.country': 'Paese',
    'recent.added': 'Nuovi casi',
    'recent.total': 'Totale del paese',
    'recent.note': 'L’OMS attribuisce ogni caso a una settimana, che può precedere la data dell’annuncio.',

    'bulletins.heading': 'Bollettini OMS sui focolai',
    'bulletins.note': 'I titoli sono riportati come pubblicati dall’OMS, in inglese.',
    'bulletins.none': 'Nessun bollettino disponibile.',

    'table.search': 'Cerca un paese',
    'table.country': 'Paese',
    'table.region': 'Regione OMS',
    'table.sort': 'Ordina per {column}',
    'table.showing': '{shown} paesi su {total}',
    'table.empty': 'Nessun paese corrisponde alla ricerca.',
    'table.clear': 'Cancella la ricerca',
    'table.showAll': 'Mostra tutti e {n}',
    'table.showFewer': 'Mostra meno',

    'region.AFR': 'Africa',
    'region.AMR': 'Americhe',
    'region.SEAR': 'Sud-est asiatico',
    'region.EUR': 'Europa',
    'region.EMR': 'Mediterraneo orientale',
    'region.WPR': 'Pacifico occidentale',
    'region.none': 'Non assegnata',

    'qa.heading': 'Domande e risposte',
    'qa.covid.now.q': 'Quanti casi di COVID-19 vengono segnalati adesso?',
    'qa.covid.now.a': 'Nei 28 giorni fino al {date} sono stati segnalati all’Organizzazione mondiale della sanità {cases} casi di COVID-19 e {deaths} decessi nel mondo.',
    'qa.covid.now.reporting':
      'In quel periodo solo {reporting} paesi e aree su {places} hanno inviato dati: le infezioni reali sono quindi di più.',
    'qa.covid.where.q': 'Quali paesi segnalano più casi di COVID-19?',
    'qa.covid.where.a': 'Nei 28 giorni fino al {date} i paesi con più casi segnalati sono {list}.',
    'qa.covid.total.q': 'Quanti casi e decessi per COVID-19 ci sono stati in totale?',
    'qa.covid.total.a': 'Dal gennaio 2020 al {date} sono stati segnalati all’OMS {cases} casi e {deaths} decessi.',
    'qa.mers.cases.q': 'Quanti casi di MERS ci sono?',
    'qa.mers.cases.a':
      'Negli ultimi 90 giorni sono stati segnalati nel mondo {recent} casi di MERS, e {thisYear} nel {year}. Dal 2012 i casi segnalati sono {total}, in {countries} paesi.',
    'qa.mers.cases.a.none':
      'Negli ultimi 90 giorni sono stati segnalati nel mondo {recent} casi di MERS; nel {year} finora nessuno. Dal 2012 i casi segnalati sono {total}, in {countries} paesi.',
    'qa.mers.cases.deaths': 'Al {date} i decessi erano {deaths}.',
    'qa.mers.risk.q': 'Quanto è alto il rischio legato alla MERS?',
    'qa.mers.risk.who': 'L’OMS valuta il rischio mondiale come {level}.',
    'qa.mers.risk.ecdc': 'L’ECDC valuta il rischio per l’Unione europea e lo SEE come {level}.',
    'qa.mers.risk.note': 'Sono le valutazioni delle agenzie: questo sito non valuta il rischio.',
    'qa.source.q': 'Da dove vengono questi dati e ogni quanto sono aggiornati?',
    'qa.source.a':
      'Dalle dashboard COVID-19 e MERS-CoV dell’Organizzazione mondiale della sanità. Questo sito le controlla ogni sei ore; l’OMS aggiorna i dati circa una volta alla settimana.',
    'qa.source.checked': 'Ultimo controllo: {checked}.',
    'qa.official.q': 'Questo è un sito ufficiale?',
    'qa.official.a':
      'No. Coronavirus Tracker è un progetto indipendente. Non è affiliato all’OMS, all’ECDC né ad alcuna autorità, e non dà pareri medici.',

    'about.disclaimer': 'Sono informazioni generali, non un parere medico.',

    'links.heading': 'Fonti ufficiali',

    'support.heading': 'Dona',
    'support.cta': 'Dona a {recipient}',
    'support.recipient': 'Le donazioni vanno a {recipient}.',
    'support.external':
      'Il pulsante apre la pagina di donazione del destinatario. Questo sito non gestisce denaro né dati di pagamento.',
    'support.unset':
      'Le donazioni non sono ancora attive. Questo sito non raccoglie denaro né dati di pagamento.',

    'disclaimer.heading': 'Avvertenze',
    'disclaimer.official.t': 'Non è una fonte ufficiale',
    'disclaimer.official.d':
      'Coronavirus Tracker è un progetto indipendente. Non è affiliato all’Organizzazione mondiale della sanità, al Centro europeo per la prevenzione e il controllo delle malattie né ad alcun governo o autorità sanitaria; non è approvato da loro e non opera per loro conto. Queste organizzazioni sono citate solo per indicare le fonti dei dati.',
    'disclaimer.medical.t': 'Non è un parere medico',
    'disclaimer.medical.d':
      'Il sito dà informazioni generali. Non è un parere medico e non sostituisce il medico, il farmacista o l’autorità sanitaria locale. Se non stai bene o pensi di essere stato esposto al virus, contatta un professionista sanitario. In caso di emergenza chiama il numero di emergenza del paese in cui ti trovi.',
    'disclaimer.accuracy.t': 'I dati possono essere in ritardo o sbagliati',
    'disclaimer.accuracy.d':
      'I dati sono copiati in automatico dalle fonti indicate in questa pagina. Possono essere incompleti, non aggiornati, rivisti dalla fonte o letti male dal software. Prima di fare affidamento su un dato, confrontalo con la fonte ufficiale. Se i due non coincidono, vale la fonte ufficiale.',
    'disclaimer.accuracy.report': 'Segnala un errore',
    'disclaimer.warranty.t': 'Nessuna garanzia',
    'disclaimer.warranty.d':
      'Il sito è fornito così com’è, senza alcuna garanzia. Nei limiti consentiti dalla legge, chi lo gestisce non risponde di perdite o danni derivanti dal suo uso o da decisioni prese in base ai suoi contenuti.',
    'disclaimer.links.t': 'Link ad altri siti',
    'disclaimer.links.d':
      'I link portano a siti gestiti da altri. Questo progetto non li controlla e non è responsabile dei loro contenuti.',
    'disclaimer.privacy.t': 'Privacy',
    'disclaimer.privacy.d':
      'Questo sito non usa cookie, non salva nulla nel tuo browser e non usa strumenti di analisi o pubblicità. Il sito è ospitato su GitHub Pages, e GitHub registra gli indirizzi IP dei visitatori per motivi di sicurezza.',
    'disclaimer.privacy.link': 'Informativa sulla privacy di GitHub (in inglese)',
    'disclaimer.publisher.t': 'Chi gestisce il sito',

    'licence.heading': 'Licenza e crediti',
    'licence.data.t': 'Dati sui casi',
    'licence.data.d':
      'Usati con licenza Creative Commons Attribuzione 4.0 e secondo le condizioni dell’OMS per i dataset. I conteggi settimanali e i totali sono dell’OMS. I dati a 28 giorni, a 90 giorni, a 12 mesi e per anno sono calcolati da questo sito a partire da quelli. L’OMS non approva questo sito né i suoi dati.',
    'licence.cc': 'Licenza CC BY 4.0',
    'licence.data.terms': 'Condizioni dell’OMS per i dataset (in inglese)',
    'licence.risk.t': 'Livelli di rischio e bollettini',
    'licence.risk.d':
      'I livelli di rischio e il numero mondiale dei decessi sono letti dai bollettini Disease Outbreak News dell’OMS e dall’aggiornamento mensile dell’ECDC su MERS-CoV. I titoli dei bollettini sono quelli originali dell’OMS. Il materiale dell’ECDC è usato con licenza CC BY 4.0. I livelli di rischio sono tradotti in italiano da questo sito.',
    'licence.risk.who': 'Copyright e licenze dell’OMS (in inglese)',
    'licence.risk.ecdc': 'Nota sul copyright dell’ECDC (in inglese)',
    'licence.code.t': 'Software e testi',
    'licence.code.d':
      'Il software e i testi scritti per questo sito si possono usare, modificare e condividere liberamente con licenza MIT. I dati e i materiali elencati qui mantengono le proprie condizioni.',
    'licence.code.link': 'Leggi la licenza MIT (in inglese)',
    'licence.notice': 'Condizioni per i dati e gli altri materiali (in inglese)',
    'licence.population.t': 'Dati sulla popolazione',
    'licence.population.d':
      'I tassi per 100.000 abitanti usano i dati sulla popolazione del 2025 dei World Development Indicators della Banca Mondiale, con licenza CC BY 4.0.',
    'licence.population.link': 'Dati sulla popolazione della Banca Mondiale (in inglese)',
    'licence.other.t': 'Mappa e carattere',
    'licence.other.d':
      'Mappa di base: Natural Earth, pubblico dominio. Carattere: Atkinson Hyperlegible Next, SIL Open Font License 1.1.',
    'licence.other.font': 'Leggi la licenza del carattere (in inglese)',

    'footer.independent':
      'Coronavirus Tracker è un progetto indipendente. Non è una fonte ufficiale e non dà pareri medici.',
    'footer.pages': 'Pagine',
    'footer.page.covid': 'COVID-19 e quadro generale',
    'footer.page.mers': 'MERS',
    'footer.method': 'Come vengono aggiornati i dati',
    'footer.data': 'Scarica i dati (JSON)',
    'footer.code': 'Codice sorgente',

    'noscript':
      'Questa pagina richiede JavaScript per mostrare i dati. Le fonti ufficiali sono elencate più in basso.',
  },
};
