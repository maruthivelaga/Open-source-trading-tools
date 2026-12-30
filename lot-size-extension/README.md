# TradingMonsterAI lot size calculator

A Chrome extension that gives traders the right lot size for forex, gold, indices, crypto and stocks. It works offline and needs no account.

## Try it on your computer

1. Open `chrome://extensions` in Chrome (version 116 or newer).
2. Turn on **Developer mode**, top right.
3. Choose **Load unpacked** and select the `extension` folder.
4. Click the puzzle icon in the toolbar and pin the calculator.
5. Click its icon, or press `Alt+Shift+L`. Enter your account size and choose **Start**.
6. Paste `XAUUSD buy 2650 sl 2640 tp 2670`. With a $10,000 account at 1% risk you should see **0.10 lots** and **$100.00** at risk.
7. Choose **Pin to side** to keep it open beside your charts.

After changing any file, press the reload arrow on the extension's card.

## Set your name and website

- `extension/brand.js`: the name and website shown on screen and at the end of **Copy plan**.
- `extension/manifest.json`: `name`, `short_name`, `description` and `homepage_url`, used by Chrome and the store.

Both are set to TradingMonsterAI. The icons in `extension/icons` were made from the logo on tradingmonsterai.com.

## Put it on your website

Run `python3 build-website.py`. It makes `website/lot-size-calculator` from the extension files. Run it again after every change.

For tradingmonsterai.com, which uses Next.js:

1. Copy the `lot-size-calculator` folder into the site project's `public` folder.
2. In `next.config.js` (or `.ts`/`.mjs`), add this inside the config object. If `rewrites` already exists, add only the inner line to it.

   ```js
   async rewrites() {
     return [
       { source: '/lot-size-calculator', destination: '/lot-size-calculator/index.html' },
     ];
   },
   ```

3. Deploy the site as usual and open `https://tradingmonsterai.com/lot-size-calculator`.
4. Link to the page from your menu or home page, and add it to the sitemap.

### Or use Render

1. Run `python3 build-website.py render`, then commit and push this project to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New > Static Site**, pick the repository and enter:
   - **Branch:** `main`
   - **Root Directory:** leave empty
   - **Build Command:** leave empty
   - **Publish Directory:** `lot-size-extension/website/site`
3. For your own address, open the site in Render, go to **Settings > Custom Domains**, and add `calc.tradingmonsterai.com`. Then add the DNS record Render shows you.
4. Once that address works, run `python3 build-website.py https://calc.tradingmonsterai.com/`, commit and push. This tells Google the final address.

Every push updates the website. The privacy policy is at `/privacy.html`, which you can also use for the Chrome Web Store.

## Publish to the Chrome Web Store

1. Try the extension with a demo account, including **Check my broker**.
2. Make the upload file. The manifest must be at the top level of the zip:
   `cd extension && zip -r ../tradingmonsterai-extension.zip .`
3. Register at <https://chrome.google.com/webstore/devconsole>. There is a one-time registration fee, and Google requires 2-Step Verification.
4. Choose **New item** and upload the zip.
5. Fill in the store listing. The text is in `store/LISTING.md` and the images are in `store`. Do not repeat a keyword more than 5 times, because the store treats that as spam.
6. Fill in the privacy section:
   - **Single purpose:** "Calculates trade position size from the user's account, risk and stop loss."
   - **storage:** "Saves the user's settings and trade log on their own device."
   - **sidePanel:** "Lets the user keep the calculator open beside their charts."
   - **Remote code:** No.
   - **Privacy policy:** put `PRIVACY.md` on your website and enter its address.
7. Submit for review. For each update, raise `version` in the manifest and upload a new zip.

## Files

| File | Purpose |
|---|---|
| `extension/manifest.json` | Name, permissions, popup and side panel |
| `extension/popup.html`, `styles.css` | Screen layout and look |
| `extension/brand.js` | Name and website shown to users |
| `extension/instruments.js` | Symbols, contract sizes, currencies, default rates, prop firm rules |
| `extension/engine.js` | All the math, with no screen code |
| `extension/app.js` | Connects the screen, the math and saved data |
| `tests/engine.test.js` | Tests for each feature |
| `tests/stress.test.js` | Hundreds of thousands of random and broken inputs |
| `tests/symbols.test.js` | Checks 46 markets against separate profit-and-loss math |

Run all tests with `node --test tests/*.test.js`.

## Good to know

- **Stop loss and target can be set six ways:** prices, pips, points, % of price, amount of money, or ATR. Points follow MetaTrader: 10 points = 1 pip on forex and gold.
- **Prop firm rules change.** Only the FTMO presets were read from the firm's own page (27 December 2026). Recheck them before each release and update `verified` in `instruments.js`.
- **Default exchange rates get old.** They keep the tool working offline and are shown as estimates until the user types a rate. Before each release, update `DEFAULT_RATES` in `instruments.js`.
- **Risk % is a share of the balance at the start of the day**, not of the balance after today's profit or loss.
- **Lot sizes always round down**, so a trade never risks more than the user chose.
- **Prop accounts keep 5% of the remaining limit unused** to allow for slippage. Users can change it under Edit, Loss limits.
- **Copy plan leaves out the lot size** unless the user ticks the box, because lot size and risk % together reveal the balance.
- **Turning limit protection off lasts until the next trading day.**
- **Broker settings are saved per account**, because two brokers can use different sizes for the same symbol.
- **Uninstalling the extension deletes its saved data.** Export the trade log first.

## TradingView script

`pine/` holds the lot size calculator for TradingView with its own README and MIT license, ready to be a public GitHub repository. `store/TRADINGVIEW.md` has the text for publishing it on TradingView. `tests/pine.mjs` checks this script and the pip calculator's script; the top of that file shows how to run it.
