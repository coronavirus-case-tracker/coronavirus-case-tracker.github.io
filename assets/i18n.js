// Interface text. English is the default; Italian is the second language.
// To add a language, copy the `en` block, translate it, and add a button with
// a matching data-lang attribute to the language switch in index.html.

export const LANGUAGES = ['en', 'it'];
export const DEFAULT_LANGUAGE = 'en';

export const messages = {
  en: {
    'meta.title': 'MERS Tracker – Latest MERS-CoV Cases and Map by Country',
    'meta.description':
      'Independent, automatically updated overview of MERS-CoV: cases by country, map, latest reports and the official WHO and ECDC risk assessments.',

    'skip': 'Skip to content',
    'brand.note': 'Independent overview of MERS-CoV, built on official data',
    'lang.label': 'Language',
    'nav.donate': 'Donate',

    'status.loading': 'Loading the latest data…',
    'status.checked': 'Last checked {checked}.',
    'status.updated': 'WHO data last updated {updated}.',
    'status.error.title': 'The data could not be loaded.',
    'status.error.body':
      'Reload the page to try again. The official sources listed below are not affected.',
    'status.reload': 'Reload',
    'notice.stale':
      'Automatic updates have not run since {checked}. Figures may be out of date; check the official sources below.',
    'notice.sum':
      'Country figures add up to {countries}, while WHO reports {global} worldwide. The difference comes from the source data.',
    'notice.partial':
      'Some sources could not be read at the last update. Their most recent published values are shown.',

    'headline.none': 'No MERS cases worldwide in the last 90 days',
    'headline_one': '{n} MERS case worldwide in the last 90 days',
    'headline_other': '{n} MERS cases worldwide in the last 90 days',
    'subline.latest_one': 'Most recent: {country}, {n} case in the week ending {week}.',
    'subline.latest_other': 'Most recent: {country}, {n} cases in the week ending {week}.',

    'curve.caption': 'Weekly MERS cases reported to WHO since 2012',
    'curve.label':
      'Chart of weekly MERS cases reported to WHO from {from} to {to}. The highest week was the one ending {peakWeek}, with {peak} cases. Use the left and right arrow keys to read individual weeks.',
    'curve.peak': 'Highest week: {n} cases, week ending {week}',
    'curve.recent_one': 'Last 90 days: {n} case',
    'curve.recent_other': 'Last 90 days: {n} cases',
    'curve.week': 'Week ending {week}',
    'curve.cases_one': '{n} case',
    'curve.cases_other': '{n} cases',
    'curve.table': 'Show cases by year as a table',
    'curve.year': 'Year',
    'curve.cases': 'Cases',
    'curve.sofar': '{year}, so far',
    'source.who': 'Source: World Health Organization.',

    'figures.heading': 'Key figures',
    'figures.year': 'Cases in {year}',
    'figures.total': 'Cases since 2012',
    'figures.deaths': 'Deaths since 2012',
    'figures.countries': 'Countries with cases',
    'figures.year.note': '{n} in {previous}',
    'figures.total.note': 'First case: week ending {week}',
    'figures.deaths.note':
      '{share} of reported cases, as of {date}. WHO notes the true share is likely lower, because mild cases often go undetected.',
    'figures.deaths.source': 'WHO bulletin',
    'figures.deaths.none': 'Not available',
    'figures.countries.note_one': '{n} with cases in the last 12 months',
    'figures.countries.note_other': '{n} with cases in the last 12 months',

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

    'map.heading': 'Where cases have been reported',
    'map.label':
      'World map coloured by the number of MERS cases each country has reported since 2012. Every figure is in the table that follows.',
    'map.inset': 'Arabian Peninsula, enlarged',
    'map.legend': 'Cases since 2012',
    'map.bin.5': '1,000 or more',
    'map.bin.4': '100 to 999',
    'map.bin.3': '10 to 99',
    'map.bin.2': '2 to 9',
    'map.bin.1': '1',
    'map.bin.0': 'None reported',
    'map.recent': 'Cases in the last 12 months',
    'map.tip.total_one': '{n} case since 2012',
    'map.tip.total_other': '{n} cases since 2012',
    'map.tip.year': '{n} in {year}',
    'map.tip.latest': 'Most recent: week ending {week}',
    'map.note': 'Countries are shown by where cases were reported, which is not always where the infection happened.',

    'table.heading': 'Cases by country',
    'table.search': 'Search countries',
    'table.recentOnly': 'Only countries with cases in the last 12 months',
    'table.country': 'Country',
    'table.region': 'WHO region',
    'table.total': 'Cases since 2012',
    'table.year': 'Cases in {year}',
    'table.latest': 'Most recent case',
    'table.first': 'First case',
    'table.sort': 'Sort by {column}',
    'table.count_one': '{n} country',
    'table.count_other': '{n} countries',
    'table.showing': 'Showing {shown} of {total} countries',
    'table.empty': 'No country matches your search.',
    'table.clear': 'Clear search',
    'table.recentMark': 'Cases in the last 12 months',
    'table.weeks': 'Dates are the end of the week WHO assigns to a case.',
    'region.AFR': 'Africa',
    'region.AMR': 'Americas',
    'region.SEAR': 'South-East Asia',
    'region.EUR': 'Europe',
    'region.EMR': 'Eastern Mediterranean',
    'region.WPR': 'Western Pacific',
    'region.none': 'Not assigned',

    'about.heading': 'What MERS is',
    'about.1':
      'Middle East respiratory syndrome (MERS) is a respiratory illness caused by a coronavirus, MERS-CoV, first identified in 2012.',
    'about.2':
      'Most people are infected through contact with dromedary camels. The virus also passes between people in close contact, mainly in hospitals.',
    'about.3':
      'Typical symptoms are fever, cough and shortness of breath. Illness ranges from none at all to severe pneumonia; older people and those with chronic conditions are at higher risk.',
    'about.4': 'There is no licensed vaccine or specific treatment. Care supports the patient through the illness.',
    'about.5':
      'To lower the risk, wash your hands before and after touching animals, avoid contact with sick camels, and do not consume raw camel milk or undercooked camel meat.',
    'about.6':
      'If you develop fever, cough or breathing difficulty within 14 days of visiting an affected area, contact a doctor and mention where you have been.',
    'about.more': 'Read the WHO fact sheet',
    'about.disclaimer': 'This is general information, not medical advice.',

    'links.heading': 'Official sources',

    'support.heading': 'Donate',
    'support.cta': 'Donate to {recipient}',
    'support.recipient': 'Donations go to {recipient}.',
    'support.external':
      'The button opens the recipient’s own donation page. This site does not handle money or payment details.',
    'support.unset':
      'Donations are not set up yet. This site does not collect money or payment details.',

    'footer.independent':
      'MERS Tracker is an independent project. It is not affiliated with, or endorsed by, the World Health Organization, the European Centre for Disease Prevention and Control or any other institution.',
    'footer.advice':
      'Information on this site is general and does not replace advice from a health professional.',
    'footer.method': 'How the data is updated',
    'footer.data': 'Download the data (JSON)',
    'footer.code': 'Source code',
    'footer.credits':
      'Case data: World Health Organization. Base map: Natural Earth. Typeface: Atkinson Hyperlegible Next.',
    'noscript':
      'This page needs JavaScript to show the figures. The official sources are listed below.',
  },

  it: {
    'meta.title': 'MERS Tracker – Casi di MERS-CoV per paese, mappa e dati',
    'meta.description':
      'Quadro indipendente e aggiornato automaticamente su MERS-CoV: casi per paese, mappa, ultime segnalazioni e valutazioni ufficiali del rischio di OMS ed ECDC.',

    'skip': 'Vai al contenuto',
    'brand.note': 'Quadro indipendente su MERS-CoV, basato su dati ufficiali',
    'lang.label': 'Lingua',
    'nav.donate': 'Dona',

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

    'headline.none': 'Nessun caso di MERS nel mondo negli ultimi 90 giorni',
    'headline_one': '{n} caso di MERS nel mondo negli ultimi 90 giorni',
    'headline_other': '{n} casi di MERS nel mondo negli ultimi 90 giorni',
    'subline.latest_one': 'Più recente: {country}, {n} caso nella settimana conclusa il {week}.',
    'subline.latest_other': 'Più recenti: {country}, {n} casi nella settimana conclusa il {week}.',

    'curve.caption': 'Casi settimanali di MERS segnalati all’OMS dal 2012',
    'curve.label':
      'Grafico dei casi settimanali di MERS segnalati all’OMS dal {from} al {to}. La settimana con più casi è quella conclusa il {peakWeek}, con {peak} casi. Usa le frecce sinistra e destra per leggere le singole settimane.',
    'curve.peak': 'Settimana con più casi: {n}, conclusa il {week}',
    'curve.recent_one': 'Ultimi 90 giorni: {n} caso',
    'curve.recent_other': 'Ultimi 90 giorni: {n} casi',
    'curve.week': 'Settimana conclusa il {week}',
    'curve.cases_one': '{n} caso',
    'curve.cases_other': '{n} casi',
    'curve.table': 'Mostra i casi per anno in tabella',
    'curve.year': 'Anno',
    'curve.cases': 'Casi',
    'curve.sofar': '{year}, finora',
    'source.who': 'Fonte: Organizzazione mondiale della sanità.',

    'figures.heading': 'Dati principali',
    'figures.year': 'Casi nel {year}',
    'figures.total': 'Casi dal 2012',
    'figures.deaths': 'Decessi dal 2012',
    'figures.countries': 'Paesi con casi',
    'figures.year.note': '{n} nel {previous}',
    'figures.total.note': 'Primo caso: settimana conclusa il {week}',
    'figures.deaths.note':
      '{share} dei casi segnalati, al {date}. L’OMS precisa che la quota reale è probabilmente più bassa, perché i casi lievi spesso non vengono individuati.',
    'figures.deaths.source': 'Bollettino OMS',
    'figures.deaths.none': 'Non disponibile',
    'figures.countries.note_one': '{n} con casi negli ultimi 12 mesi',
    'figures.countries.note_other': '{n} con casi negli ultimi 12 mesi',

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
    'recent.note':
      'L’OMS attribuisce ogni caso a una settimana, che può precedere la data dell’annuncio.',
    'bulletins.heading': 'Bollettini OMS sui focolai',
    'bulletins.note': 'I titoli sono riportati come pubblicati dall’OMS, in inglese.',
    'bulletins.none': 'Nessun bollettino disponibile.',

    'map.heading': 'Dove sono stati segnalati casi',
    'map.label':
      'Mappa del mondo colorata in base al numero di casi di MERS segnalati da ciascun paese dal 2012. Tutti i dati sono nella tabella che segue.',
    'map.inset': 'Penisola arabica, ingrandita',
    'map.legend': 'Casi dal 2012',
    'map.bin.5': '1.000 o più',
    'map.bin.4': 'Da 100 a 999',
    'map.bin.3': 'Da 10 a 99',
    'map.bin.2': 'Da 2 a 9',
    'map.bin.1': '1',
    'map.bin.0': 'Nessuno segnalato',
    'map.recent': 'Casi negli ultimi 12 mesi',
    'map.tip.total_one': '{n} caso dal 2012',
    'map.tip.total_other': '{n} casi dal 2012',
    'map.tip.year': '{n} nel {year}',
    'map.tip.latest': 'Più recente: settimana conclusa il {week}',
    'map.note': 'I paesi sono quelli che hanno segnalato i casi, non sempre quelli in cui è avvenuto il contagio.',

    'table.heading': 'Casi per paese',
    'table.search': 'Cerca un paese',
    'table.recentOnly': 'Solo paesi con casi negli ultimi 12 mesi',
    'table.country': 'Paese',
    'table.region': 'Regione OMS',
    'table.total': 'Casi dal 2012',
    'table.year': 'Casi nel {year}',
    'table.latest': 'Caso più recente',
    'table.first': 'Primo caso',
    'table.sort': 'Ordina per {column}',
    'table.count_one': '{n} paese',
    'table.count_other': '{n} paesi',
    'table.showing': '{shown} paesi su {total}',
    'table.empty': 'Nessun paese corrisponde alla ricerca.',
    'table.clear': 'Cancella la ricerca',
    'table.recentMark': 'Casi negli ultimi 12 mesi',
    'table.weeks': 'Le date indicano la fine della settimana a cui l’OMS attribuisce il caso.',
    'region.AFR': 'Africa',
    'region.AMR': 'Americhe',
    'region.SEAR': 'Sud-est asiatico',
    'region.EUR': 'Europa',
    'region.EMR': 'Mediterraneo orientale',
    'region.WPR': 'Pacifico occidentale',
    'region.none': 'Non assegnata',

    'about.heading': 'Che cos’è la MERS',
    'about.1':
      'La sindrome respiratoria mediorientale (MERS) è una malattia respiratoria causata da un coronavirus, il MERS-CoV, identificato per la prima volta nel 2012.',
    'about.2':
      'La maggior parte delle persone si infetta attraverso il contatto con i dromedari. Il virus passa anche da persona a persona nei contatti stretti, soprattutto negli ospedali.',
    'about.3':
      'I sintomi tipici sono febbre, tosse e difficoltà respiratoria. Si va dall’assenza di sintomi alla polmonite grave; anziani e persone con malattie croniche corrono un rischio maggiore.',
    'about.4': 'Non esistono vaccini autorizzati né terapie specifiche. Le cure sono di supporto.',
    'about.5':
      'Per ridurre il rischio, lavati le mani prima e dopo il contatto con animali, evita i dromedari malati e non consumare latte crudo di cammella o carne poco cotta.',
    'about.6':
      'Se entro 14 giorni dal rientro da una zona colpita compaiono febbre, tosse o difficoltà respiratoria, contatta un medico e indica dove sei stato.',
    'about.more': 'Leggi la scheda dell’OMS (in inglese)',
    'about.disclaimer': 'Sono informazioni generali, non un parere medico.',

    'links.heading': 'Fonti ufficiali',

    'support.heading': 'Dona',
    'support.cta': 'Dona a {recipient}',
    'support.recipient': 'Le donazioni vanno a {recipient}.',
    'support.external':
      'Il pulsante apre la pagina di donazione del destinatario. Questo sito non gestisce denaro né dati di pagamento.',
    'support.unset':
      'Le donazioni non sono ancora attive. Questo sito non raccoglie denaro né dati di pagamento.',

    'footer.independent':
      'MERS Tracker è un progetto indipendente. Non è affiliato né approvato dall’Organizzazione mondiale della sanità, dal Centro europeo per la prevenzione e il controllo delle malattie o da altre istituzioni.',
    'footer.advice':
      'Le informazioni di questo sito sono generali e non sostituiscono il parere di un professionista sanitario.',
    'footer.method': 'Come vengono aggiornati i dati',
    'footer.data': 'Scarica i dati (JSON)',
    'footer.code': 'Codice sorgente',
    'footer.credits':
      'Dati sui casi: Organizzazione mondiale della sanità. Mappa di base: Natural Earth. Carattere: Atkinson Hyperlegible Next.',
    'noscript':
      'Questa pagina richiede JavaScript per mostrare i dati. Le fonti ufficiali sono elencate più in basso.',
  },
};
