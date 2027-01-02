# Terms for data and third-party material

The MIT licence in [`LICENSE.txt`](LICENSE.txt) covers what was written for this project: the software, the tests, the workflow and the text of the page with its Italian translation.

It does not cover the data and the material listed here. Each keeps its own terms, and anyone who reuses this project has to follow them too.

## Case data: World Health Organization

`data/covid.json` and `data/mers.json` are built from the datasets behind WHO's COVID-19 and MERS-CoV dashboards.

- **Licence:** Creative Commons Attribution 4.0 International ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), together with WHO's [terms and conditions for datasets](https://data.who.int/redirect-pages/footer/learn-more/terms-and-conditions).
- **Credit** them in the form WHO asks for, with the year and the date on which you accessed the data:

  > World Health Organization 2026 data.who.int, WHO Coronavirus (COVID-19) dashboard [Dashboard]. https://data.who.int/dashboards/covid19 (Accessed on 25 December 2026)
  >
  > World Health Organization 2026 data.who.int, Middle East respiratory syndrome coronavirus (MERS-CoV) Dashboard [Dashboard]. https://data.who.int/dashboards/mers (Accessed on 25 December 2026)

  The site prints these lines with the date of its latest check.
- **What this project changes:** WHO's weekly counts and totals are kept as they are. For COVID-19, the 28-day sums, the yearly figures, the peak weeks, the number of places reporting and the cases not assigned to a place are calculated from them. For MERS, the yearly, 90-day and 12-month figures, the first, latest and peak weeks and the list of recent cases are calculated from the weekly cumulative totals. Country names on the page come from the reader's browser, not from WHO.
- **No endorsement:** do not state or suggest that WHO endorses you, your site or your figures, and do not use WHO's name or emblem beyond crediting the source.
- WHO provides the data without warranty and can change or withdraw the data, the way to access it or its terms at any time.

The files in `test/fixtures` whose names start with `covid_`, and `ref_country.json`, are WHO data recorded on 25 December 2026 and fall under the same terms.

## Bulletins and risk levels: WHO and ECDC

- The list of bulletins shows the titles of WHO Disease Outbreak News items and links to them. The global number of MERS deaths and WHO's risk level are facts read from those bulletins. WHO publishes its material under CC BY-NC-SA 3.0 IGO unless it says otherwise, which allows non-commercial reuse only; see WHO's page on [copyright and licensing](https://www.who.int/copyright). Reusing more than titles and facts, for example the text of a bulletin, needs to meet those terms.
- The MERS risk level for the EU/EEA is read from ECDC's monthly MERS-CoV update. ECDC licenses the material it owns under CC BY 4.0 on three conditions: name ECDC as the creator, link to the licence and say if you changed the material. This project takes only the risk level, and the Italian page shows it in translation. See ECDC's [copyright notice](https://www.ecdc.europa.eu/en/copyright).

No text from WHO or ECDC publications is stored in this repository. The sentences in `test/fixtures/don.json` and the two ECDC pages there are stand-ins written for the tests.

## Population figures: World Bank

`assets/population.json` holds the population of each country for 2025, copied on 2 January 2027 from the World Bank's World Development Indicators ([Population, total](https://data.worldbank.org/indicator/SP.POP.TOTL), indicator `SP.POP.TOTL`). The site uses it to express COVID-19 cases per 100,000 people.

- **Licence:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the World Bank as the source and link to the licence.
- **What this project changes:** the figures are copied as they are, for the countries and territories in WHO's data. The World Bank does not list about twenty small territories; the site shows no rate for them.
- The file is a snapshot, not refreshed by the workflow. Population changes slowly, and the page says which year the figures are for.

## Base map

`assets/world.json` holds country outlines from [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain, taken from the `world-atlas` package and projected by `scripts/build-map.mjs`. `world-atlas` is under the ISC licence:

> Copyright 2013-2019 Michael Bostock
>
> Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
>
> THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

The borders and names shown on the map do not express any opinion of this project on the legal status of any country or territory.

## Typeface

Atkinson Hyperlegible Next, in `assets/fonts/`, is under the SIL Open Font License 1.1. The licence text is in [`assets/fonts/OFL.txt`](assets/fonts/OFL.txt) and has to stay with the font files.

## Not legal advice

This file describes how the project understands these terms. It is not legal advice. The organisations' own pages are what counts.
