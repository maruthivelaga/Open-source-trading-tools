# Pip Calculator

Shows what one pip is worth, counts pips between two prices, and turns pips into money. 52 markets, 10 account currencies, works offline.

| Folder | What is inside |
|---|---|
| `extension/` | The Chrome extension. **Only edit this copy.** |
| `website/` | The same calculator as a website. Made by `build.py`. |
| `pine/` | The TradingView script with its own README and MIT license, ready to be a public GitHub repository |
| `store/TRADINGVIEW.md` | Text for publishing the script on TradingView. `store/pip_ruler_branded.pine` shows your website in the panel: share it yourself, never on TradingView |
| `store/` | Chrome Web Store text and pictures |
| `tests/` | Automatic checks |

## Try it

- **Extension:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/`.
- **Quick check:** EURUSD, 1 lot, USD account shows **$10.00**. XAUUSD shows **$10.00** with a 0.10 pip and **$1.00** with a 0.01 pip.
- **TradingView:** paste `pine/pip_ruler.pine` into the Pine Editor and add it to a chart. Set the entry and exit price in its settings to draw the ruler.

TradingView does not allow website or company names in published scripts, so publish only the clean version.

## After any change

```
python3 build.py
node --test tests/engine.test.js
```

`build.py` rebuilds the website, the branded script and `pip-calculator-extension.zip`. Add the website address, once you have it, so Google sees it: `python3 build.py https://your-address/`. The on-screen checks are in `tests/browser.js`; the top of that file shows how to run them.

## Put it online

- **Render:** New > Static Site, publish directory `pip-calculator/website`, build command empty.
- **Chrome Web Store:** upload `pip-calculator-extension.zip`, then use the text and pictures in `store/`. The privacy policy is at `/privacy.html` on the website.

## Keep it right

- **Exchange rates:** `DEFAULT_RATES` in `extension/instruments.js` are European Central Bank rates with a date. They are only a starting point and the screen says so. Refresh them, and the date, before each release. The values in `tests/browser.js` for INR and JPY change with them.
- **Lot sizes:** gold, silver, indices, oil and crypto differ between brokers. The calculator uses common sizes and asks the user to check with one closed trade.
