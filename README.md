# MERS Tracker

An independent, self-updating overview of MERS-CoV: recent cases, a table and map of cases by country, the official WHO and ECDC risk assessments, links to institutions and a donation button. English by default, with Italian as a second language.

The site is a static page with no runtime dependencies. A scheduled GitHub Actions workflow fetches the official figures, checks them, commits `data/mers.json` when something changes, and publishes the site.

This project is not affiliated with, or endorsed by, WHO, ECDC or any other institution. It gives general information, not medical advice.

## Put it online

1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions → Update data and publish → Run workflow**.

The site is then served at `https://<owner>.github.io/<repository>/`, or at `https://<owner>.github.io/` if the repository itself is named `<owner>.github.io`. From there the workflow runs by itself every six hours. Until Pages is switched on, the workflow still updates the data but skips publishing.

No address is written in the code. When the site is published, `scripts/build-site.mjs` works out the site's address and the link to its source from the repository it runs in, so the project can be moved to another account or organisation, or renamed, without editing anything. Two settings in `site.config.json` override that:

- `"siteUrl"`: `"auto"`, or the full address of a custom domain.
- `"repository"`: `"auto"`, an address of your choice, or `""` to leave out the links to the source code.

## Set up donations

Edit `site.config.json`:

```json
"donation": {
  "url": "https://example.org/donate",
  "recipient": { "en": "Example Organisation", "it": "Organizzazione Esempio" },
  "purpose":   { "en": "What the money is used for.", "it": "A cosa servono i fondi." }
}
```

The button opens `url` and the page always states who receives the money. The site itself never handles payments. While `url` or `recipient` is empty, the donation section says donations are not set up yet.

The list of institutional links lives in the same file.

## How the data is updated

`scripts/update.mjs` reads three sources on every run:

| What | Source | How |
| --- | --- | --- |
| Cases per country and per week since 2012 | [WHO MERS-CoV dashboard](https://data.who.int/dashboards/mers) | The same public data service the dashboard uses (`xmart-api-public.who.int`, table `RELAY_MERS`). |
| Global deaths, WHO risk level, list of bulletins | [WHO Disease Outbreak News](https://www.who.int/emergencies/disease-outbreak-news) | The `www.who.int` content API. WHO publishes no machine-readable death counts, so the death toll and the risk level are read from the text of the newest bulletin that states them. |
| Risk level for the EU/EEA | [ECDC monthly MERS-CoV update](https://www.ecdc.europa.eu/en/public-health-events/2012-EIP-00049) | The newest update page. |

Everything on the page is derived from those: yearly and 90-day figures come from the weekly cumulative totals, with each week counted in the year in which it ends.

### Checks before anything is published

- The case data must be complete and readable. If it is not, the run fails and the site keeps its last good data.
- A drop of more than 10, or a rise of more than 500, in the global total between two runs stops the update until a person confirms it (run the workflow by hand with **allow_large_change**).
- A death toll is only accepted from a sentence whose case figure matches WHO's global total, so country-level or single-year sentences cannot be mistaken for it. It can never go down by itself.
- If bulletins or the ECDC page cannot be read, their last published values are kept and the page says so.
- If the country figures do not add up to WHO's global total, the page says so.

When a run fails, the workflow opens an issue in this repository and closes it again once an update succeeds. If no update has succeeded for 48 hours, the page itself shows a notice.

### Limits worth knowing

- WHO refreshes its case data about once a week, so checking every six hours does not make the figures newer than WHO's.
- WHO dates each case to a week, which can be earlier than the day the case was announced.
- Deaths are available worldwide only, not per country.
- Reading deaths and risk levels from text depends on WHO's and ECDC's wording. A change of wording does not produce a wrong number: the old value stays, flagged as such.
- GitHub pauses scheduled workflows in repositories with no activity for 60 days. The workflow therefore commits the data file at least every 25 days even when nothing changed.

## Work on it locally

Requires Node.js 20 or later. Nothing needs installing to run the site, the update or the tests.

```sh
npm run serve                                    # http://localhost:8080
npm test                                         # parser and pipeline tests
npm run update                                   # fetch live data into data/mers.json
node scripts/update.mjs --dry-run                # fetch and check, write nothing
node scripts/update.mjs --fixtures test/fixtures # run without network access
```

`npm install` is only needed to rebuild the base map (`npm run build:map`).

## Where things are

```
index.html            page structure and English text
assets/app.js         rendering, table, map, charts
assets/i18n.js        interface text in English and Italian
assets/styles.css     styles, light and dark
assets/world.json     pre-projected country outlines (built by scripts/build-map.mjs)
site.config.json      donation details and institutional links
data/mers.json        the published data (written by the workflow)
scripts/              update script, its sources and checks; site assembly
test/                 tests and recorded responses
.github/workflows/    schedule, checks and publishing
```

To add a language, translate the `en` block in `assets/i18n.js` and add a button to the language switch in `index.html`.

## Credits and terms

- Case data: World Health Organization. Risk statements: WHO and ECDC. Check each organisation's terms of use before reusing their data beyond this site.
- Base map: [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas).
- Typeface: Atkinson Hyperlegible Next, SIL Open Font License (`assets/fonts/OFL.txt`).
