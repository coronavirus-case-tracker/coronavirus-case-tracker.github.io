# Coronavirus Tracker

An independent, self-updating overview of two coronaviruses, COVID-19 and MERS: the latest reported cases and deaths, weekly trends, a map and a table by country, the official risk assessments for MERS, links to institutions and a donation button. English by default, with Italian as a second language.

The site is a static page with no runtime dependencies. A scheduled GitHub Actions workflow fetches the official figures, checks them, commits `data/covid.json` and `data/mers.json` when something changes, and publishes the site.

This project is not affiliated with, or endorsed by, WHO, ECDC or any other institution. It gives general information, not medical advice.

## Put it online

1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions → Update data and publish → Run workflow**.

The site is then served at `https://<owner>.github.io/<repository>/`, or at `https://<owner>.github.io/` if the repository itself is named `<owner>.github.io`. From there the workflow runs by itself every six hours. Until Pages is switched on, the workflow still updates the data but skips publishing. Only the `main` branch is published.

No address is written in the code. When the site is published, `scripts/build-site.mjs` works out the site's address and the link to its source from the repository it runs in, so the project can be moved to another account or organisation, or renamed, without editing anything. Two settings in `site.config.json` override that:

- `"siteUrl"`: `"auto"`, or the full address of a custom domain.
- `"repository"`: `"auto"`, an address of your choice, or `""` to leave out the links to the source code.

## Search engines and AI assistants

The site is built as four pages, each with its own address, title and description: `/` (COVID-19 and overview), `/mers/`, `/it/` and `/it/mers/`. Switching virus or language on the page moves between these addresses.

`scripts/build-site.mjs` writes the latest figures into each page's HTML: the headline, a set of questions and answers, and the background text. Search engines and AI assistants that do not run scripts therefore read the real numbers, with their dates and source. The sentences come from `assets/content.js`, which the page uses too, so both always say the same thing.

The build also writes:

- `sitemap.xml` and `robots.txt`, which lets every crawler in;
- structured data (schema.org) in each page: the site, the page, the two datasets with their licence and source, and the questions answered;
- `llms.txt`, a plain summary with the current figures for AI assistants. This is a young convention and not every assistant reads it;
- a key file for [IndexNow](https://www.indexnow.org/). After the site is published with new figures or changes, the workflow tells IndexNow, which passes it on to Bing and other search engines. The key is `indexNowKey` in `site.config.json`; it is public by design. Remove it to switch this off.

Two things only the owner of the site can do, and they matter most for a new site: add it to [Google Search Console](https://search.google.com/search-console) and to [Bing Webmaster Tools](https://www.bing.com/webmasters), and submit `sitemap.xml` in both.

Both ask you to prove the site is yours by publishing a small file they give you. Put that file in `public/`: everything in that folder is published at the root of the site as it is.

## Set up donations

Edit `site.config.json`:

```json
"donation": {
  "url": "https://example.org/donate",
  "recipient": { "en": "Example Organisation", "it": "Organizzazione Esempio" },
  "purpose":   { "en": "What the money is used for.", "it": "A cosa servono i fondi." },
  "button":    { "en": "Donate on Example", "it": "Dona su Example" }
}
```

The button opens `url` and the page always states who receives the money. The site itself never handles payments. While `url` or `recipient` is empty, the donation section says donations are not set up yet. `button` is optional: without it the button reads "Donate to" followed by the recipient. `url` must start with `https://`.

Say plainly who the recipient is. If it is a person and not an organisation, say so in `purpose`, so that nobody takes the button for a donation to a charity or to the health agencies the site cites.

The list of institutional links lives in the same file. A link with `"for": "covid"` or `"for": "mers"` is shown only with that virus; a link without `for` is always shown.

## How the data is updated

`scripts/update.mjs` reads these sources on every run:

| What | Source | How |
| --- | --- | --- |
| COVID-19: weekly cases and deaths worldwide since 2020, the same per country for the last 26 weeks, and totals per country | [WHO COVID-19 dashboard](https://data.who.int/dashboards/covid19) | The public data service the dashboard uses (`xmart-api-public.who.int`, table `RELAY_COVID`). |
| MERS: cases per country and per week since 2012 | [WHO MERS-CoV dashboard](https://data.who.int/dashboards/mers) | The same service, table `RELAY_MERS`. |
| MERS: global deaths, WHO risk level, list of bulletins | [WHO Disease Outbreak News](https://www.who.int/emergencies/disease-outbreak-news) | The `www.who.int` content API. WHO publishes no machine-readable MERS death counts, so the death toll and the risk level are read from the text of the newest bulletin that states them. |
| MERS: risk level for the EU/EEA | [ECDC monthly MERS-CoV update](https://www.ecdc.europa.eu/en/public-health-events/2012-EIP-00049) | The newest update page. |

Everything on the page is derived from those. For COVID-19, "28 days" means the four newest weeks in WHO's data, and the change is measured against the four weeks before them. Each country's weekly cases for the newest 26 weeks are kept too, for the small charts in the table; a week without a report is stored as `null`, never as zero. For MERS, yearly and 90-day figures come from the weekly cumulative totals. A week counts in the year in which it ends.

The two viruses are updated independently. If one cannot be read or fails its checks, its published file stays as it is and the other is still updated and published.

### Checks before anything is published

- The case data must be complete and readable. If it is not, that virus keeps its last good data.
- COVID-19: the weekly series must be unbroken and at least 300 weeks long, with at least 200 countries and areas. A fall of more than 0.5% in the world totals, or a rise of more than 5 million cases between two runs, stops the update until a person confirms it.
- MERS: a drop of more than 10, or a rise of more than 500, in the global total between two runs stops the update in the same way.
- To confirm a large change, run the workflow by hand with **allow_large_change**.
- A MERS death toll is only accepted from a sentence whose case figure matches WHO's global total, so country-level or single-year sentences cannot be mistaken for it. It can never go down by itself.
- If bulletins or the ECDC page cannot be read, their last published values are kept and the page says so.
- If country figures do not add up to WHO's world total, the page says so.

When a run fails, in whole or for one virus, the workflow opens an issue in this repository and closes it again once everything updates. If a virus has not been updated for 48 hours, the page shows a notice with it.

### Health endpoints

Three small JSON files say whether the data is being kept up to date. They are for monitoring tools, and are rewritten every time the site is published, normally every six hours:

- `/health.json`: the whole site;
- `/health/covid.json` and `/health/mers.json`: one virus each.

`status` is the first field of each:

| Status | Meaning |
| --- | --- |
| `ok` | The last update worked and the data is current. |
| `degraded` | The site still shows data, but the last update failed (`update-failed`) or the newest week is more than 45 days old (`data-old`). The reason is in `problems`. |
| `down` | There is no data to show (`data-missing`). For the whole site: no virus has data. |

The site as a whole is `ok` only when both viruses are. The reports for one virus also give `lastCheck` (`ok`, `failed`, or `unknown` when the site was built without running the updater), `checkedAt`, `latestWeek`, `dataAgeDays` and the codes of any `warnings`. Warnings are the notices the page shows, for example that the ECDC page could not be read; they do not change the status.

A static file cannot change by itself, so each report carries `builtAt` and `validUntil`, 13 hours later: two scheduled runs and an hour, because GitHub starts scheduled runs late and sometimes skips one. If the current time is past `validUntil`, the updater has stopped and the status no longer holds.

To be warned when something breaks, point an uptime monitor at `/health.json` and have it look for the exact text `"status": "ok"`, which appears only when all is well. That catches a site that is unreachable and an update that failed. Catching an updater that has stopped altogether takes a monitor that can compare `validUntil` with the current time. GitHub Pages keeps files for up to ten minutes, so a report can be that much behind.

### Limits worth knowing

- WHO refreshes its data about once a week, and its COVID-19 figures run two to three weeks behind. Checking every six hours does not make the figures newer than WHO's.
- Many countries no longer test for or report every COVID-19 case, and many send no reports at all. A country without a report is shown with a dash, never with a zero.
- The COVID-19 map shows reported cases, not rates per inhabitant. The country table gives cases per 100,000 people, from a snapshot of World Bank population figures in `assets/population.json` that is not refreshed automatically; about twenty small territories have no figure there and show no rate.
- A rate per inhabitant does not make countries comparable either: it still depends on how much each country tests and reports.
- WHO dates each MERS case to a week, which can be earlier than the day the case was announced.
- MERS deaths are available worldwide only, not per country.
- Reading MERS deaths and risk levels from text depends on WHO's and ECDC's wording. A change of wording does not produce a wrong number: the old value stays, flagged as such.
- GitHub pauses scheduled workflows in repositories with no activity for 60 days. The workflow therefore commits the data files at least every 25 days even when nothing changed.

## Work on it locally

Requires Node.js 20 or later. Nothing needs installing to run the site, the update or the tests.

```sh
npm run serve                                    # builds the site, then http://localhost:8080
npm test                                         # parser and pipeline tests
npm run update                                   # fetch live data into data/
node scripts/update.mjs --only covid             # one virus: covid or mers
node scripts/update.mjs --dry-run                # fetch and check, write nothing
node scripts/update.mjs --fixtures test/fixtures # run without network access
```

`npm install` is only needed to rebuild the base map (`npm run build:map`).

## Where things are

```
index.html            page structure and English text; the template for the four pages
assets/app.js         rendering, table, map, charts
assets/format.js      numbers, dates and text for one language
assets/content.js     sentences made from the data: headlines, questions and answers
assets/i18n.js        interface text in English and Italian
assets/styles.css     styles, light and dark
assets/world.json     pre-projected country outlines (built by scripts/build-map.mjs)
assets/population.json  population per country, for rates per 100,000 people (World Bank snapshot)
site.config.json      donation details, institutional links, who runs the site
data/covid.json       the published data (written by the workflow)
data/mers.json
scripts/              update script, its sources and checks; health reports; site assembly and local server
test/                 tests and recorded responses
public/               files published as they are at the root of the site (ownership checks for search engines)
.github/workflows/    schedule, checks and publishing
LICENSE.txt           MIT licence for the software and the text written for it
NOTICE.md             terms of the WHO and ECDC data and of the map and typeface
```

To add a language, translate the `en` block in `assets/i18n.js` and add a button to the language switch in `index.html`.

## Licence

- **Software and text written for this project:** MIT licence, in [`LICENSE.txt`](LICENSE.txt). You may use, change and share it, including commercially, as long as the licence text stays with it.
- **Data and third-party material keep their own terms.** The COVID-19 and MERS case data is the World Health Organization's, under CC BY 4.0 with WHO's terms for datasets; MERS risk levels come from WHO and ECDC publications; the base map is from Natural Earth and the typeface is Atkinson Hyperlegible Next. [`NOTICE.md`](NOTICE.md) says what each asks of anyone who reuses this project.

## Disclaimer

Coronavirus Tracker is an independent project. It is not an official source, it is not affiliated with or endorsed by WHO, ECDC or any authority, and it does not give medical advice. Figures are copied automatically and can be late, incomplete or wrong; where they differ from the official sources, the official sources are right. The site is provided as it is, without warranty.

The full text is shown on the site under "Disclaimer", in English and Italian (`disclaimer.*` in `assets/i18n.js`). The data files carry a short version in their `notice` field.

### Naming who runs the site

The disclaimer names no one. Some countries require a website to say who is responsible for it (an imprint, "Impressum" or "Offenlegung"), and a disclaimer does not replace that. If it applies to you, fill in `publisher` in `site.config.json`:

```json
"publisher": {
  "en": "Name, town and country. Contact: address@example.org",
  "it": "Nome, città e paese. Contatto: address@example.org"
}
```

The line then appears in the disclaimer under "Who runs this site". Left empty, nothing is shown.
