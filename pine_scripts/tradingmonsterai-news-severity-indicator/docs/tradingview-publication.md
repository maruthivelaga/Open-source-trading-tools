# TradingView publication text

TradingView does not allow links, website names or company names in a script's title, description, code, chart or release notes. Keep all of them out.

**Title:** Macro News Severity and No-Trade Buffer

**Description:**

This indicator helps intraday traders avoid being caught by scheduled US releases. It answers three questions: what is the next event, how long until it, and how far has this chart moved after the same event before.

How it works. Official release times for CPI, NFP, FOMC, PCE, GDP, PPI, retail sales, FOMC minutes, crude stocks and jobless claims are stored in the script. When a bar opens exactly at a release, the script records the high-low range over the reaction window and divides it by the prior day's 14-day ATR. The panel shows the median of those values, scaled to today's ATR, together with the sample size.

The severity score from 0 to 100 combines an event weight for the asset class (50%), the measured reaction (35%) and the size of the latest change in the economic series against its previous 36 changes (15%). It estimates volatility, not direction.

How to use it. Use a 1 to 30 minute chart. Choose a buffer that matches the rules you trade under. The background is shaded while the window is open, and an alert can fire when it opens. Enter your position size and point value to compare the typical move with your daily loss limit. Other scripts can read the "No-trade flag" output as a source.

Limits. Statistics use only the history loaded on your chart, so samples can be small. Times marked "est." follow the normal weekly pattern and can shift in holiday weeks. Agencies sometimes reschedule releases. The schedule can be updated through the feed input. There is no comparison with consensus forecasts.
