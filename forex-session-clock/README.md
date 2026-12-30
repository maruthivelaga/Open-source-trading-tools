# Forex Session Clock

Shows which forex sessions are open, how busy your market usually is right now, and what happens next. Works offline, in any time zone.

| Folder | What it holds |
|---|---|
| `extension/` | The Chrome extension. This is the only copy you edit |
| `website/` | The website. Made by `build.py`, so do not edit it by hand |
| `pine/` | The TradingView indicator |
| `store/` | Chrome Web Store text and images |
| `tests/` | Automatic checks |

After any change, run `python3 build.py`. It rebuilds the website and the Chrome Web Store zip.

## Turn on the "Size a trade" button

Open `extension/brand.js` and put the address of your lot size calculator website in `calculator`. Then run `python3 build.py`. The button stays hidden until the address is there, so nobody meets a broken link. It opens the calculator with the market and its average range filled in.

## Try the extension

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this project's `extension` folder.
3. Click the clock icon. **Pin to side** keeps it open beside your chart.

## Put the website on Render

Choose **New > Static Site**, pick the GitHub repository and enter:

- **Root Directory** and **Build Command:** leave empty
- **Publish Directory:** `forex-session-clock/website`

Once you know the final address, run `python3 build.py https://your-address/` so Google gets the right link.

## Add the indicator to TradingView

1. Open `pine/forex_session_clock.pine` and copy everything.
2. In TradingView, open **Pine Editor**, paste, save, and choose **Add to chart**.
3. Use a chart of 1 hour or less, and choose your time zone in the settings.

There are two copies:

- `forex_session_clock.pine` has no brand name. Publish this one on TradingView, because its [House Rules](https://www.tradingview.com/house-rules/) ban website names, logos and company names.
- `forex_session_clock_branded.pine` shows TradingMonsterAI.com in the panel. Share it from your own website, Telegram or Discord. `build.py` makes it, so do not edit it by hand.

## Publish to the Chrome Web Store

Upload `forex-session-clock-extension.zip` in the developer dashboard, then copy the text from `store/LISTING.md`.

## Each December

Bank holidays are stored in `extension/engine.js` under `HOLIDAYS`. London and New York run to 2029. Tokyo and Sydney run to 2027, because their governments have not published later dates. Add the new ones, then update `until`. Until then the clock says that those holidays are not listed yet.

## How it decides

- **Sessions:** Sydney 7 to 16, Tokyo 9 to 18, London 8 to 17, New York 8 to 17, in each city's own time. These are common conventions; forex has no official hours.
- **Busiest:** London and New York both open. For indices, their own stock market's hours.
- **Active:** London, or a home market of either currency, is open.
- **Killzones (New York time):** Asian range 8 pm to midnight, London open 2 to 5 am, New York open 7 to 10 am, London close 10 am to noon. Sources differ slightly on these.
- **Range used:** this session's high minus low, compared with the average the user typed. Below 75% is green, 75% is amber, 100% is red. No averages are built in, because no free source we checked allows republishing them.
- **Toolbar badge:** SYD, TYO, LDN, NY, OVL (London and New York), SPR (spreads may widen), OFF (closed).
- **Spreads often widen:** 4:55 to 6 pm New York.
- **Closed:** weekends, 25 December and 1 January. Gold, oil and indices also close for an hour each day and on Good Friday. Brokers can differ.

## Run the tests

`node --test tests/*.test.js` needs Node and Python 3. `tests/browser.js` explains its own setup in its first lines.
