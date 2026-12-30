# News Severity Indicator for TradingView: Gold, NASDAQ, US30 and Crude Oil

[![Calendar](https://github.com/tradingmonsterai/tradingmonsterai-news-severity-indicator/actions/workflows/update-calendar.yml/badge.svg)](https://github.com/tradingmonsterai/tradingmonsterai-news-severity-indicator/actions/workflows/update-calendar.yml)

A free, open-source **Pine Script v6 economic calendar indicator** with a prop-firm no-trade buffer. It counts down to CPI, NFP, FOMC and other US releases, and shows how far *your* chart has moved after the same release before. The repository also holds the machine-readable **macro event calendar (CSV and JSON)** behind it, and the Python tools that build it.

Maintained by [Trading Monster AI](https://tradingmonsterai.com). Works on XAUUSD, US100, US30, USOUSD and any other intraday symbol.

## What it does

| Feature | Detail |
|---|---|
| No-trade buffer | 2, 5, 15 or 30 minutes each side of a release, or custom. Shaded on the chart, with an alert when the window opens |
| Live panel | Next event, countdown, severity score, currency, expected move in price and pips |
| Measured impact | Median reaction on the chart's own history, as a share of daily ATR, with the sample size shown |
| Risk check | Expected move times your position size, compared with your daily loss limit |
| Reusable flag | `No-trade flag` (1 or 0) that any strategy can read through `input.source()` |
| Pasteable updates | Refresh the schedule from a text file, with no code change |

## Install on TradingView

1. Open [`pine/news_severity_indicator.pine`](pine/news_severity_indicator.pine) and copy the whole file.
2. In TradingView, open the **Pine Editor**, paste, save, and choose **Add to chart**.
3. Use a 1, 2, 3, 5, 10, 15 or 30 minute chart. The countdown works on any timeframe, but impact statistics need these.
4. Under **No-trade buffer**, pick the window your own firm's rules specify. Rules differ by firm, account type and phase.
5. For alerts, create an alert on the indicator and choose **Any alert() function call**.

**Update the dates without changing the code:** copy the single line in [`feed/tradingview-feed.txt`](feed/tradingview-feed.txt) into the **Schedule feed** setting. It covers about six weeks and replaces the built-in events in that range.

**Add your own event:** append `;epochMinutes|EUR|3|ECB Decision` to the feed. The time is UTC epoch minutes, and the tier runs from 1 (low) to 3 (high).

## How severity is calculated

`Severity (0-100) = 50% event weight + 35% measured reaction + 15% size of the last print's change`

- **Event weight** is an editorial setting per event and asset class. EIA crude stocks score high on oil and low on gold.
- **Measured reaction** is the median range after past releases divided by daily ATR, capped at 0.60.
- **Last print's change** is the z-score of the latest change against the previous 36, from TradingView's own economic data.

If a component is missing, the others are rescaled. The score describes volatility risk, not direction. It does not compare results with a consensus forecast, because TradingView's economic data does not include one.

## Files

| Path | Contents |
|---|---|
| `pine/news_severity_indicator.pine` | The indicator |
| `data/macro-events.csv`, `.json` | US macro release calendar from January 2025, refreshed on weekdays |
| `data/specs/cfd-broker-contract-specs.json` | Futures contract terms and common CFD conventions |
| `data/seed/` | Official BLS and Census dates, event tiers and default buffers |
| `feed/tradingview-feed.txt` | Text to paste into the indicator |
| `scripts/fetch_calendar.py` | Builds the calendar, the feed and the indicator's data block |
| `scripts/build_shock_log.py` | Turns your own price bars into the reaction dataset |
| `kaggle/macro-news-reaction-eda.ipynb` | Three-chart analysis notebook |

## Data dictionary: `macro-events.csv`

| Column | Type | Meaning |
|---|---|---|
| `event_id` | string | `CPI`, `NFP`, `FOMC`, `PCE`, `GDP`, `PPI`, `RETAIL`, `MINUTES`, `EIA`, `CLAIMS` |
| `event_name` | string | Display name |
| `currency` | string | ISO currency most directly affected |
| `tier` | integer | 1 low, 2 medium, 3 high |
| `release_utc` | ISO 8601 | Release time in UTC |
| `release_ny` | datetime | The same moment in New York time |
| `buffer_before_min`, `buffer_after_min` | integer | Suggested no-trade minutes. Your firm's rules take priority |
| `status` | string | `scheduled` (from an official calendar) or `estimated` (from the normal pattern) |
| `source_url` | URL | Agency calendar |

```python
import pandas as pd

url = ("https://raw.githubusercontent.com/tradingmonsterai/"
       "tradingmonsterai-news-severity-indicator/main/data/macro-events.csv")
events = pd.read_csv(url, parse_dates=["release_utc"])
print(events[(events["tier"] == 3) & (events["release_utc"] > pd.Timestamp.now("UTC"))].head())
```

## Build the reaction dataset

The scripts need Python 3.10 or later and no packages. On Windows, also run `pip install tzdata`.

```bash
python scripts/fetch_calendar.py
python scripts/build_shock_log.py --bars XAUUSD=gold_m5.csv US100=nas_m5.csv --tz NYCLOSE
python -m unittest discover -s tests
```

Input is an MT5 bar export or any `time,open,high,low,close` CSV at 1 or 5 minutes. `NYCLOSE` suits MT5 servers whose day ends at 17:00 New York. The output holds only derived ratios, never prices. Columns are described in [`docs/shock-log-schema.md`](docs/shock-log-schema.md).

## Sources and limits

- FOMC dates come from the [Federal Reserve](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm), and PCE and GDP from the [BEA](https://www.bea.gov/news/schedule). BLS and Census dates come from the agencies' calendars and the [OMB 2027 indicator schedule](https://www.whitehouse.gov/wp-content/uploads/2026/10/FY2027-PFEI.pdf).
- Releases delayed or cancelled by the 2025 and 2026 government shutdowns are reflected in the history.
- Jobless claims, EIA crude stocks and unpublished FOMC minutes dates are `estimated`. Check them in holiday weeks.
- Agencies can move a release at short notice. Confirm critical times with the source.
- ISM, consumer sentiment and non-US events are not included.

## More from Trading Monster AI

Guides and research for gold, NASDAQ and prop-firm traders are at [tradingmonsterai.com](https://tradingmonsterai.com).

## Licence and citation

Indicator: MPL 2.0. Python: MIT. Data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Please credit "Trading Monster AI, https://tradingmonsterai.com". GitHub's **Cite this repository** button gives a formatted reference.

*For education and research. Not investment advice. Trading leveraged products carries a high risk of loss.*
