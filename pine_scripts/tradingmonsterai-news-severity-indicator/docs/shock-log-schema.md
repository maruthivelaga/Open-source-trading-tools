# Reaction dataset schema

Built by `scripts/build_shock_log.py`. `ATR` is the mean true range of the 14 sessions before the event. Sessions roll at 17:00 New York.

## macro-news-gold-nasdaq-shock-log.csv

One row per release moment and symbol.

| Column | Type | Meaning |
|---|---|---|
| `event_id` | string | Highest-tier release at that minute |
| `co_released` | string, nullable | Other releases at the same minute, joined with `+` |
| `tier` | int | 1 low, 2 medium, 3 high |
| `release_utc` | datetime | Release time, UTC |
| `symbol` | string | Instrument |
| `weekday` | string | New York weekday |
| `range_5m_atr` ... `range_60m_atr` | float | High-low range in the first 5, 15, 30 and 60 minutes / ATR |
| `net_30m_atr` | float | Signed open-to-close move over 30 minutes / ATR |
| `up_30m_atr`, `down_30m_atr` | float | Largest move above and below the release price in 30 minutes / ATR |
| `retrace_60m_pct` | float | Share of the 30-minute extreme given back by minute 60. Over 100 means full reversal; negative means it extended |
| `minutes_to_extreme` | int | Minutes until the 30-minute extreme, rounded up to the bar |
| `shock_ratio_30m` | float, nullable | 30-minute range / median for the same clock time on up to 20 earlier days without a release. Blank below 10 days |

## session-volatility-matrix.csv

One row per symbol, weekday, hour and news flag.

| Column | Type | Meaning |
|---|---|---|
| `symbol` | string | Instrument |
| `weekday`, `ny_hour` | string, int | New York weekday and hour (0-23) |
| `has_news` | int | 1 if a tier 2 or 3 release fell in that hour |
| `hours` | int | Observations |
| `median_range_atr`, `p90_range_atr` | float | Hourly range / ATR |
