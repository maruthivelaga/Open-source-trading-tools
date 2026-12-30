# Economic News Guide

Shows the next economic release that matters for a market, what a higher or lower result usually means, and when not to trade. It is a separate tool with its own extension, website and Pine Script.

| Folder | What is inside |
|---|---|
| `extension/` | The Chrome extension. Edit the app here only |
| `website/` | The website, made by `build.py`. Do not edit by hand |
| `pine/` | `economic_news_guide.pine` to publish on TradingView, and a branded copy to share elsewhere |
| `data/` | The release dates and their official sources |
| `store/` | Chrome Web Store text and pictures |
| `tests/` | Automatic checks |

## Try it

- **Extension:** open `chrome://extensions`, switch on Developer mode, choose **Load unpacked** and pick the `extension` folder.
- **Pine Script:** paste `pine/economic_news_guide.pine` into TradingView's Pine Editor and add it to a chart. Use a chart of 30 minutes or lower to see how far price moved after past releases.
- **Website:** publish the `website` folder. On Render: a Static Site with an empty build command and publish directory `economic-news-guide/website`.

## Keep the dates up to date

The tool works offline, so its dates are only as new as the last version. Every two or three months:

1. Check the official pages linked in `data/releases.json`. Add new dates there, and change `checked` to today's date. US dates are in `data/us-events.csv`.
2. Run `python3 data/make_calendar.py`, then `python3 build.py`.
3. Run the tests, raise `version` in `extension/manifest.json`, and publish again.

These need new dates first in 2027:

| Release | Listed until |
|---|---|
| New Zealand inflation, jobs, growth | 27 January, 3 February, 18 March |
| Australian inflation and jobs | 24 and 25 March |
| Australian growth (GDP) | Not dated yet; expected in March |
| UK inflation and growth | 24 and 25 March |

After the last date the app shows "Some dates missing" instead of "Clear".

## What the rules are based on

- **Dates:** official calendars, read on 29 December 2026. Times marked "usual time" are not officially fixed: Bank of Japan decisions, euro flash inflation (the day comes from the European Central Bank's calendar), Fed minutes, weekly US jobless claims and oil stocks.
- **FTMO rule:** FTMO's page "Can I trade news?", read on 29 December 2026. Only funded accounts that are not Swing are restricted.
- **Usual direction:** published research on currencies and gold. Share indices get a direction only for interest rate and inflation news, and crypto gets none, because results are mixed.

## Tests

    node --test tests/engine.test.js
    PLAYWRIGHT=/path/to/playwright-core CHROMIUM=/path/to/chrome node tests/browser.js ext

`tests/browser.js` also takes `web` or `file`, and `chromium`, `firefox` or `webkit`.
