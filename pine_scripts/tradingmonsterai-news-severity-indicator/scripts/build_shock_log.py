#!/usr/bin/env python3
"""Turn your own intraday bars into derived, price-free research tables. Standard library only.

  python scripts/build_shock_log.py --bars XAUUSD=gold_m5.csv US100=nas_m5.csv --tz NYCLOSE

Input: 1- or 5-minute OHLC, either an MT5 "Export Bars" file or a CSV with
time,open,high,low,close. --tz is the time zone of the stamps: any IANA name, or NYCLOSE for
MT5 servers whose day ends at 17:00 New York (GMT+2 winter, GMT+3 US summer).

Output (no raw prices, only multiples of the prior 14-session ATR):
  data/macro-news-gold-nasdaq-shock-log.csv   one row per event and symbol
  data/session-volatility-matrix.csv          one row per symbol, weekday, NY hour, news flag
"""
from __future__ import annotations

import argparse
import csv
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from statistics import median, quantiles
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
NY = ZoneInfo("America/New_York")
UTC = timezone.utc
WINDOWS = (5, 15, 30, 60)
ATR_LEN = 14
BASELINE_DAYS = 20
MIN_BASELINE = 10
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
SHOCK_FIELDS = (["event_id", "co_released", "tier", "release_utc", "symbol", "weekday"]
                + [f"range_{w}m_atr" for w in WINDOWS]
                + ["net_30m_atr", "up_30m_atr", "down_30m_atr", "retrace_60m_pct",
                   "minutes_to_extreme", "shock_ratio_30m"])
SESSION_FIELDS = ["symbol", "weekday", "ny_hour", "has_news", "hours", "median_range_atr", "p90_range_atr"]


def to_utc(stamp: str, tz: str) -> datetime:
    stamp = stamp.strip().replace(".", "-", 2).replace("T", " ")
    dt = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    if dt.tzinfo:
        return dt.astimezone(UTC)
    if tz == "NYCLOSE":
        return (dt - timedelta(hours=7)).replace(tzinfo=NY).astimezone(UTC)
    return dt.replace(tzinfo=ZoneInfo(tz)).astimezone(UTC)


def read_bars(path: Path, tz: str) -> dict[datetime, tuple]:
    with open(path, newline="", encoding="utf-8-sig") as f:
        head = f.readline()
        f.seek(0)
        rows = csv.DictReader(f, delimiter="\t" if "\t" in head else ",")
        bars = {}
        for row in rows:
            r = {k.strip("<> ").lower(): v for k, v in row.items() if k}
            stamp = f"{r['date']} {r['time']}" if "date" in r else r["time"]
            bars[to_utc(stamp, tz)] = tuple(float(r[k]) for k in ("open", "high", "low", "close"))
    if len(bars) < 2:
        raise SystemExit(f"{path}: no usable bars")
    return dict(sorted(bars.items()))


def bar_minutes(bars: dict) -> int:
    times = list(bars)
    step = min(int((b - a).total_seconds() // 60) for a, b in zip(times, times[1:]))
    if step not in (1, 5):
        raise SystemExit(f"need 1- or 5-minute bars, found {step}-minute spacing")
    return step


def session(t: datetime) -> date:
    """Trading day that rolls at 17:00 New York."""
    return (t.astimezone(NY) + timedelta(hours=7)).date()


def atr_before(bars: dict) -> dict[date, float]:
    """Mean true range of the previous ATR_LEN sessions, so nothing leaks from the event day."""
    days: dict[date, list] = {}
    for t, (o, h, l, c) in bars.items():
        d = days.setdefault(session(t), [h, l, c])
        d[0], d[1], d[2] = max(d[0], h), min(d[1], l), c
    out, ranges, prev = {}, [], None
    for day, (h, l, c) in days.items():
        if len(ranges) >= ATR_LEN:
            out[day] = sum(ranges[-ATR_LEN:]) / ATR_LEN
        ranges.append(h - l if prev is None else max(h, prev) - min(l, prev))
        prev = c
    return out


def window(bars: dict, start: datetime, minutes: int, step: int) -> list[tuple] | None:
    out = [bars.get(start + timedelta(minutes=m)) for m in range(0, minutes, step)]
    return None if None in out else out


def span(rows: list[tuple]) -> float:
    return max(r[1] for r in rows) - min(r[2] for r in rows)


def load_events() -> dict[datetime, list[dict]]:
    groups = defaultdict(list)
    with open(ROOT / "data/macro-events.csv", newline="") as f:
        for r in csv.DictReader(f):
            groups[datetime.fromisoformat(r["release_utc"].replace("Z", "+00:00"))].append(r)
    for rows in groups.values():
        rows.sort(key=lambda r: -int(r["tier"]))
    return groups


def shocks(symbol: str, bars: dict, step: int, atrs: dict, events: dict) -> list[dict]:
    out = []
    event_clock = {(t.astimezone(NY).date(), t.astimezone(NY).time()) for t in events}
    for t, group in sorted(events.items()):
        atr = atrs.get(session(t))
        rows = window(bars, t, max(WINDOWS), step)
        if not atr or not rows:
            continue
        first = rows[: 30 // step]
        o, end = first[0][0], first[-1][3]
        hi, lo = max(r[1] for r in first), min(r[2] for r in first)
        up, down = hi - o, o - lo
        extreme = max(up, down)
        idx = next(i for i, r in enumerate(first) if (r[1] == hi if up >= down else r[2] == lo))
        close60 = rows[-1][3]
        given_back = (hi - close60) if up >= down else (close60 - lo)
        # Same clock time on earlier days that had no release at that minute.
        base, local = [], t.astimezone(NY)
        for k in range(1, 61):
            day = local - timedelta(days=k)
            if (day.date(), day.time()) in event_clock:
                continue
            b_atr = atrs.get(session(day.astimezone(UTC)))
            b = window(bars, day.astimezone(UTC), 30, step)
            if b and b_atr:
                base.append(span(b) / b_atr)
            if len(base) == BASELINE_DAYS:
                break
        baseline = median(base) if len(base) >= MIN_BASELINE else 0
        range30 = span(first) / atr
        row = {"event_id": group[0]["event_id"],
               "co_released": "+".join(e["event_id"] for e in group[1:]),
               "tier": group[0]["tier"], "release_utc": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
               "symbol": symbol, "weekday": DAYS[local.weekday()],
               "net_30m_atr": f"{(end - o) / atr:.4f}", "up_30m_atr": f"{up / atr:.4f}",
               "down_30m_atr": f"{down / atr:.4f}",
               "retrace_60m_pct": f"{100 * given_back / extreme:.1f}" if extreme else "",
               "minutes_to_extreme": (idx + 1) * step,
               "shock_ratio_30m": f"{range30 / baseline:.2f}" if baseline else ""}
        row.update({f"range_{w}m_atr": f"{span(rows[: w // step]) / atr:.4f}" for w in WINDOWS})
        out.append(row)
    return out


def sessions(symbol: str, bars: dict, step: int, atrs: dict, events: dict) -> list[dict]:
    news_hours = {t.replace(minute=0) for t, g in events.items() if int(g[0]["tier"]) >= 2}
    hours = defaultdict(list)
    for t, b in bars.items():
        hours[t.replace(minute=0)].append(b)
    cells = defaultdict(list)
    for t, rows in hours.items():
        atr = atrs.get(session(t))
        if atr and len(rows) == 60 // step:
            local = t.astimezone(NY)
            cells[(local.weekday(), local.hour, t in news_hours)].append(span(rows) / atr)
    out = []
    for (wd, hour, news), v in sorted(cells.items()):
        p90 = quantiles(v, n=10, method="inclusive")[-1] if len(v) > 1 else v[0]
        out.append({"symbol": symbol, "weekday": DAYS[wd], "ny_hour": hour, "has_news": int(news),
                    "hours": len(v), "median_range_atr": f"{median(v):.4f}", "p90_range_atr": f"{p90:.4f}"})
    return out


def write(path: Path, fields: list[str], rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"{path}: {len(rows)} rows")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bars", nargs="+", required=True, metavar="SYMBOL=FILE")
    ap.add_argument("--tz", default="UTC", help="IANA zone of the bar stamps, or NYCLOSE (default UTC)")
    ap.add_argument("--out", type=Path, default=ROOT / "data")
    args = ap.parse_args()
    events, shock_rows, session_rows = load_events(), [], []
    for item in args.bars:
        symbol, sep, path = item.partition("=")
        if not sep:
            ap.error(f"expected SYMBOL=FILE, got {item}")
        bars = read_bars(Path(path), args.tz)
        step, atrs = bar_minutes(bars), atr_before(bars)
        shock_rows += shocks(symbol, bars, step, atrs, events)
        session_rows += sessions(symbol, bars, step, atrs, events)
    if not shock_rows:
        raise SystemExit("no events matched: check --tz and that the bars cover 2025 or later")
    write(args.out / "macro-news-gold-nasdaq-shock-log.csv", SHOCK_FIELDS, shock_rows)
    write(args.out / "session-volatility-matrix.csv", SESSION_FIELDS, session_rows)


if __name__ == "__main__":
    main()
