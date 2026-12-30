# Trading Psychology Score

A 3-minute discipline test, short daily checks, and a comparison of what a trader says with what they do. It is a separate tool with its own extension, website and Pine Script.

| Folder | What is inside |
|---|---|
| `extension/` | The Chrome extension. Edit the app here only |
| `website/` | The website, made by `build.py`. Do not edit by hand |
| `pine/` | `trading_discipline_panel.pine` to publish on TradingView, and a branded copy to share elsewhere |
| `store/` | Chrome Web Store text and pictures |
| `tests/` | Automatic checks |

## Try it

- **Extension:** open `chrome://extensions`, switch on Developer mode, choose **Load unpacked** and pick the `extension` folder.
- **Pine Script:** paste `pine/trading_discipline_panel.pine` into TradingView's Pine Editor and add it to a chart.
- **Website:** publish the `website` folder. On Render: a Static Site with an empty build command and publish directory `trading-psychology-score/website`.

After any change, run `python3 build.py`, then the tests.

## How the score works

- 20 statements, 4 in each of 5 areas. In every area, 2 are good habits and 2 are bad ones.
- "Always" gives 100 points for a good habit and 0 for a bad one. "Sometimes" gives 50 for both.
- An area score is the average of its 4 statements. The total is the average of all 20.
- The same answer everywhere gives exactly 50, and the app says the result is not reliable.
- 80 and more is "Strong habits", 60 to 79 "Good, with gaps", 40 to 59 "Shaky", and below 40 "High risk of costly mistakes". These levels are our own choice.
- Two extra questions, about money for bills and not being able to stop, are not scored. "Sometimes" or more shows a link to free support.
- "What I say and what I do" needs 5 saved days. "Does keeping my rules pay?" needs 5 days with every rule kept and 5 others.

To change a question, edit `extension/content.js`. Keep 2 good and 2 bad statements in each area.

## What it is based on

The areas come from published research, linked in the app under "What this is based on". The statements are ours and have not been tested as a psychological scale, so never call it a validated or medical test.

## Pine Script

TradingView scripts cannot save answers from day to day, so this one is a panel for the current trade: a checklist, daily limits, a break timer, trading hours, and a late entry warning. The warning compares how far price is from its 20-bar average with the last 500 bars. It is not a signal to trade the other way.

## Tests

    node --test tests/engine.test.js
    PLAYWRIGHT=/path/to/playwright-core CHROMIUM=/path/to/chrome node tests/browser.js ext

`tests/browser.js` also takes `web` or `file`, and `chromium`, `firefox` or `webkit`.
