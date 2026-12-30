# News Severity project: strategy and launch plan

Internal. Do not commit this to the public repository. Research date: 27 December 2026.

## 1. Gap analysis

### TradingView: what exists

| Script | Dates come from | Tiers | Countdown | Past reaction | No-trade buffer |
|---|---|---|---|---|---|
| [Gold News Reaction Map](https://www.tradingview.com/script/ViQyBB5X-Gold-News-Reaction-Map/) | Stored in script, to end of 2027 | No | Yes | **Yes** | No |
| [Catalyst](https://www.tradingview.com/script/5bfCQ1GP-Catalyst-Multi-Asset-Economic-Calendar/) | Companion library, 128 event types | Yes | Yes | No | No |
| [NEWS, Ordinary Trader](https://www.tradingview.com/script/hUrhUhHM-NEWS-Ordinary-Trader/) | Forex Factory data via Pine Seeds | Yes | No | No | No |
| [Economic Calendar Events, jdehorty](https://in.tradingview.com/script/HLYDwa0N-Economic-Calendar-Events-FOMC-CPI-and-more) | Library, release notes stop at 2025 | No | No | No | No |
| [Economic Calendar Events, foosmoo](https://in.tradingview.com/script/lhf5UjZO-Economic-Calendar-Events) | Typed in by the user | No | No | No | No |

Based on the published descriptions of these five scripts, not a full audit of the library.

**What this means.** "Shows past reactions" and "counts down" are no longer unique. Three gaps remain:

1. **Rules.** None of the five offers a prop-firm no-trade window.
2. **Money.** None describes turning a typical move into account currency against a daily loss limit.
3. **Freshness.** Stored dates go stale until the author republishes. A pasteable feed avoids that.

### GitHub and Kaggle

| Existing | Missing |
|---|---|
| [Forex Factory archives on Hugging Face](https://huggingface.co/datasets/Tropstan/Forex_Factory_Calendar): scraped, so rights are unclear | A calendar built only from official sources, with a source link on each row |
| [The Effect of Economic News on Gold Prices](https://www.kaggle.com/datasets/fekihmea/the-effect-of-economic-news-on-gold-prices): calendar plus gold prices, 2019 to 2023 | Reactions by minute window, normalised by ATR and including Nasdaq |
| Paid scraping actors on Apify | A free feed that states which times are estimates |

One round of searching found no direct equivalent. Search again before claiming "first" or "only".

### Our unfair advantage

- Buffer, countdown, measured impact and loss-limit check in one panel.
- A no-trade flag that other strategies can read.
- Sample size always shown, and estimated times labelled.
- One calendar behind the indicator, GitHub and Kaggle, so each links to the others.

## 2. Architecture decisions

**Option A (native data) supplies values. Option B (pipeline) supplies times. The indicator uses both.**

`request.economic()` cannot do the whole job:

- It returns values only. There are no future release times and no consensus, so a true "surprise versus forecast" score is impossible. The score uses the size of the change against its own history.
- On an intraday chart it sees only the loaded bars, which may contain one or two monthly prints. The script therefore requests the underlying `ECONOMICS:US...` ticker on its native timeframe.

```
Fed page (live) ----+
BEA JSON (live) ----+--> fetch_calendar.py --> data/*.csv, *.json
BLS/Census seed ----+    (GitHub Actions)  --> feed text   --> paste into the setting
Weekly rules -------+                      --> .pine block --> republish by hand
```

**The last step is manual.** Pine cannot read a URL. The one official route, Pine Seeds, has [suspended new repositories](https://github.com/tradingview-pine-seeds/docs). GitHub can update the source file, but someone must republish it on TradingView. The feed covers the time in between.

**Sources left out on purpose:**

- **FRED.** Its [terms](https://fred.stlouisfed.org/legal/terms_of_use.html) prohibit storing its content or building it into another database, and a public dataset does both. Linking to FRED charts from the blog is fine with credit.
- **BLS automation.** bls.gov blocks bots. BLS dates are a yearly manual update, and the workflow fails visibly 45 days before they run out.

## 3. Repository

See the README in `tradingmonsterai-news-severity-indicator/`. Suggested GitHub settings:

- **Description:** Open-source TradingView news indicator with prop-firm no-trade buffers, plus a machine-readable US macro calendar (CPI, NFP, FOMC).
- **Topics:** `pine-script`, `pinescript-v6`, `tradingview`, `economic-calendar`, `xauusd`, `nasdaq`, `prop-firm`, `forex`, `algorithmic-trading`, `financial-data`

## 4. Kaggle

Full column definitions are in `docs/shock-log-schema.md`. Sample rows follow. **They are simulated to show the format. Do not publish them.**

| event_id | co_released | tier | release_utc | symbol | range_5m_atr | range_30m_atr | net_30m_atr | retrace_60m_pct | minutes_to_extreme |
|---|---|---|---|---|---|---|---|---|---|
| GDP | CLAIMS | 2 | 2026-01-22T13:30:00Z | SYNTH_GOLD | 0.1571 | 0.3915 | 0.2205 | 112.4 | 15 |
| PCE | | 3 | 2026-01-22T15:00:00Z | SYNTH_GOLD | 0.2570 | 1.1033 | 0.9397 | 33.2 | 30 |
| EIA | | 2 | 2026-01-22T17:00:00Z | SYNTH_GOLD | 0.0348 | 0.4371 | -0.3425 | 39.6 | 25 |

| Chart | Question | Blog section |
|---|---|---|
| 1. Median 30-minute range by event | Which releases move gold and Nasdaq most? | "CPI, NFP or FOMC: which matters most?" |
| 2. Hour by weekday heatmap, news hours removed | When is the market busy anyway? | "Best hours to trade XAUUSD" |
| 3. Share of the 60-minute range done in 5 minutes | Is a 5-minute buffer long enough? | "How long to wait after news" |

Chart 3 is the best link magnet: it tests a rule prop traders argue about.

## 5. SEO: what to expect

- **GitHub README links are `nofollow`,** and Kaggle links should be assumed to be. They bring visitors, brand searches and citations, not direct ranking credit. The valuable links come from bloggers and developers who cite the data.
- **Put the canonical article on your site.** Embed the three charts, link to both datasets, and add schema.org `Dataset` markup so it can appear in Google Dataset Search.
- **Show a real author.** A named author with trading or data experience and a methods page do more for E-E-A-T than extra repositories.
- **On TradingView, no links at all.** The [script rules](https://www.tradingview.com/support/solutions/43000590599-script-publishing-rules/) and [House Rules](https://www.tradingview.com/house-rules/) ban links, website references and company names in titles, descriptions, code and charts. Premium subscribers may use their Signature field.

## 6. Launch order

1. Test the indicator on XAUUSD and US100, 5-minute charts.
2. Export 12 months or more of M5 bars, after checking that your broker's terms allow publishing derived statistics.
3. Run `build_shock_log.py` and review the output against a few known CPI days.
4. Publish the GitHub repository.
5. Publish the Kaggle dataset and notebook.
6. Publish the article with real charts.
7. Publish the script on TradingView using `docs/tradingview-publication.md`.

**Upkeep:** republish the TradingView script each quarter. Add the next year's BLS and Census dates each autumn, when OMB issues its schedule.
