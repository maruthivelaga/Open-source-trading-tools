#!/usr/bin/env python3
"""Build the macro event schedule from official calendars. Standard library only.

Sources
  BEA      release_dates.json (live)       -> PCE, GDP
  Fed      FOMC calendar page (live)       -> FOMC, MINUTES
  Seed CSV BLS / Census / OMB calendars    -> CPI, NFP, PPI, RETAIL
  Rules    weekly cadence + US holidays    -> CLAIMS, EIA (status "estimated")

Outputs
  data/macro-events.csv, data/macro-events.json
  feed/tradingview-feed.txt                (paste into the indicator's feed input)
  pine/news_severity_indicator.pine        (only the generated DATA block changes)

If a live source fails, that source's rows from the last committed CSV are kept.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
import urllib.request
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
NY = ZoneInfo("America/New_York")
UTC = timezone.utc
BEA_URL = "https://apps.bea.gov/API/signup/release_dates.json"
FED_URL = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
CLAIMS_URL = "https://www.dol.gov/ui/data.pdf"
EIA_URL = "https://www.eia.gov/petroleum/supply/weekly/schedule.php"
FIRST_YEAR = 2025
FEED_DAYS = 45
MIN_SEED_DAYS = 45
MAX_PINE_STRING = 4000
# Weekly claims were not published during the autumn 2025 appropriations lapse.
CLAIMS_LAPSE = (date(2025, 10, 2), date(2025, 11, 13))
FIELDS = ["event_id", "event_name", "currency", "tier", "release_utc", "release_ny",
          "buffer_before_min", "buffer_after_min", "status", "source_url"]
MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


def load_types() -> dict:
    return json.loads((ROOT / "data/seed/event_types.json").read_text())


def at_ny(d: date, hhmm: str) -> datetime:
    """New York wall-clock time to UTC, DST-aware."""
    h, m = map(int, hhmm.split(":"))
    return datetime.combine(d, time(h, m), NY).astimezone(UTC)


def get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "macro-calendar-builder/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8")


def raw(event_id: str, when: datetime, status: str, url: str) -> dict:
    return {"event_id": event_id, "when": when, "status": status, "source_url": url}


# ---------- sources ----------

def from_seed() -> list[dict]:
    with open(ROOT / "data/seed/official_schedule.csv", newline="") as f:
        return [raw(r["event_id"], at_ny(date.fromisoformat(r["date_et"]), r["time_et"]),
                    "scheduled", r["source_url"]) for r in csv.DictReader(f)]


def parse_bea(text: str) -> list[dict]:
    data = json.loads(text)
    out = []
    for key, event_id in (("Personal Income and Outlays", "PCE"), ("Gross Domestic Product", "GDP")):
        for stamp in sorted(set(data[key]["release_dates"])):
            out.append(raw(event_id, datetime.fromisoformat(stamp).astimezone(UTC), "scheduled", BEA_URL))
    return out


def parse_fomc(text: str) -> list[dict]:
    """Decisions at 14:00 ET on the last meeting day; minutes at 14:00 ET."""
    out = []
    heads = list(re.finditer(r"(20\d\d) FOMC Meetings", text))
    for i, head in enumerate(heads):
        year = int(head.group(1))
        end = heads[i + 1].start() if i + 1 < len(heads) else len(text)
        starts = [m.start() for m in re.finditer(r'fomc-meeting__month', text[head.start():end])]
        section = text[head.start():end]
        for j, s in enumerate(starts):
            chunk = section[s:starts[j + 1] if j + 1 < len(starts) else len(section)]
            plain = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", chunk)))
            m = re.search(r'>\s*([A-Za-z/]+)\s+(\d{1,2})(?:-(\d{1,2}))?\*?(.*)', plain)
            if not m:
                continue
            row_text = m.group(4).split("* ")[0].lower()
            if not m.group(3) or any(w in row_text[:80] for w in
                                     ("notation", "unscheduled", "cancel", "strategy meeting")):
                continue
            month = MONTHS[m.group(1).split("/")[-1][:3].lower()]
            decision = date(year, month, int(m.group(3)))
            out.append(raw("FOMC", at_ny(decision, "14:00"), "scheduled", FED_URL))
            rel = re.search(r"Released ([A-Z][a-z]+) (\d{1,2}), (20\d\d)", plain)
            if rel:
                minutes = date(int(rel.group(3)), MONTHS[rel.group(1)[:3].lower()], int(rel.group(2)))
                out.append(raw("MINUTES", at_ny(minutes, "14:00"), "scheduled", FED_URL))
            else:
                out.append(raw("MINUTES", at_ny(decision + timedelta(days=21), "14:00"),
                               "estimated", FED_URL))
    return out


def nth_weekday(y: int, m: int, weekday: int, n: int) -> date:
    first = date(y, m, 1)
    return first + timedelta(days=(weekday - first.weekday()) % 7 + 7 * (n - 1))


def us_holidays(y: int) -> set[date]:
    last_may = date(y, 5, 31)
    days = {nth_weekday(y, 1, 0, 3), nth_weekday(y, 2, 0, 3),
            last_may - timedelta(days=last_may.weekday()),
            nth_weekday(y, 9, 0, 1), nth_weekday(y, 10, 0, 2), nth_weekday(y, 11, 3, 4)}
    for m, d in ((1, 1), (6, 19), (7, 4), (11, 11), (12, 25)):
        h = date(y, m, d)
        days.add(h - timedelta(days=1) if h.weekday() == 5 else
                 h + timedelta(days=1) if h.weekday() == 6 else h)
    return days


def from_rules(first: int, last: int) -> list[dict]:
    holidays = set().union(*(us_holidays(y) for y in range(first, last + 2)))
    out = []
    d = date(first, 1, 1)
    while d <= date(last, 12, 31):
        if d.weekday() == 3 and not CLAIMS_LAPSE[0] <= d <= CLAIMS_LAPSE[1]:
            rel = d
            while rel in holidays:
                rel -= timedelta(days=1)
            out.append(raw("CLAIMS", at_ny(rel, "08:30"), "estimated", CLAIMS_URL))
        if d.weekday() == 2:
            # A Mon-Wed holiday normally pushes the Wednesday report back a day.
            if any(d - timedelta(days=k) in holidays for k in range(3)):
                rel = d + timedelta(days=1)
                while rel in holidays or rel.weekday() > 4:
                    rel += timedelta(days=1)
                out.append(raw("EIA", at_ny(rel, "12:00"), "estimated", EIA_URL))
            else:
                out.append(raw("EIA", at_ny(d, "10:30"), "estimated", EIA_URL))
        d += timedelta(days=1)
    return out


# ---------- assembly ----------

def previous(ids: set[str]) -> list[dict]:
    path = ROOT / "data/macro-events.csv"
    if not path.exists():
        return []
    with open(path, newline="") as f:
        return [raw(r["event_id"], datetime.fromisoformat(r["release_utc"].replace("Z", "+00:00")),
                    r["status"], r["source_url"]) for r in csv.DictReader(f) if r["event_id"] in ids]


def live(name: str, url: str, parser, ids: set[str], now: datetime, minimum: int) -> list[dict]:
    """Fetch and sanity-check a live source, else keep the last committed rows."""
    try:
        rows = parser(get(url))
        for event_id in ids:
            n = sum(r["event_id"] == event_id and r["when"] > now for r in rows)
            if n < minimum:
                raise ValueError(f"only {n} future {event_id} rows")
        return rows
    except Exception as exc:  # any source failure must fall back, never publish a gap
        kept = previous(ids)
        print(f"::warning::{name} source failed ({exc}); keeping {len(kept)} committed rows")
        if not kept:
            raise SystemExit(f"{name}: no live data and no committed fallback")
        return kept


def assemble(rows: list[dict], types: dict) -> list[dict]:
    seen, out = set(), []
    for r in sorted(rows, key=lambda r: (r["when"], r["event_id"])):
        key = (r["event_id"], r["when"])
        if key in seen or r["when"].astimezone(NY).year < FIRST_YEAR:
            continue
        seen.add(key)
        t = types[r["event_id"]]
        out.append({"event_id": r["event_id"], "event_name": t["name"], "currency": t["currency"],
                    "tier": t["tier"], "release_utc": r["when"].strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "release_ny": r["when"].astimezone(NY).strftime("%Y-%m-%d %H:%M"),
                    "buffer_before_min": t["buffer_before_min"],
                    "buffer_after_min": t["buffer_after_min"],
                    "status": r["status"], "source_url": r["source_url"]})
    return out


def epoch_min(row: dict) -> int:
    return int(datetime.fromisoformat(row["release_utc"].replace("Z", "+00:00")).timestamp()) // 60


def build_feed(events: list[dict], now: datetime) -> str:
    """SPAN|from|to replaces embedded events in that range; other records are events."""
    monday = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    lo = int(monday.timestamp()) // 60
    hi = lo + FEED_DAYS * 1440
    parts = [f"SPAN|{lo}|{hi}"]
    parts += [f"{epoch_min(e)}|{e['currency']}|{e['tier']}|{e['event_name']}"
              for e in events if lo <= epoch_min(e) < hi]
    return ";".join(parts) + "\n"


def build_pine_block(events: list[dict], types: dict) -> str:
    lines = ["// <DATA:BEGIN> generated by scripts/fetch_calendar.py; release times in epoch minutes (UTC)"]
    for event_id in types:
        text = ",".join(str(epoch_min(e)) for e in events if e["event_id"] == event_id)
        if len(text) > MAX_PINE_STRING:
            raise SystemExit(f"{event_id}: Pine string too long; raise FIRST_YEAR")
        lines.append(f'const string D_{event_id} = "{text}"')
    # The schedule is only complete until the shortest-covered event type runs out.
    end = min(max(epoch_min(e) for e in events if e["event_id"] == t) for t in types)
    lines += [f"const int D_END_MIN = {end}", "// <DATA:END>"]
    return "\n".join(lines)


def inject(path: Path, block: str) -> None:
    text = path.read_text()
    new, n = re.subn(r"// <DATA:BEGIN>.*?// <DATA:END>", lambda _: block, text, flags=re.S)
    if n != 1:
        raise SystemExit(f"{path}: expected exactly one DATA block, found {n}")
    path.write_text(new)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--offline", action="store_true", help="reuse committed Fed and BEA rows")
    args = ap.parse_args()
    now = datetime.now(UTC)
    types = load_types()

    seed = from_seed()
    if args.offline:
        official = previous({"PCE", "GDP", "FOMC", "MINUTES"})
    else:
        # January's calendar can list few remaining dates, so require one future row, not a full year.
        official = live("BEA", BEA_URL, parse_bea, {"PCE", "GDP"}, now, 1)
        official += live("Fed", FED_URL, parse_fomc, {"FOMC", "MINUTES"}, now, 1)
    last_year = max(r["when"].astimezone(NY).year for r in seed)
    events = assemble(seed + official + from_rules(FIRST_YEAR, last_year), types)

    with open(ROOT / "data/macro-events.csv", "w", newline="") as f:
        w = csv.DictWriter(f, FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows(events)
    (ROOT / "data/macro-events.json").write_text(json.dumps(events, indent=1) + "\n")
    (ROOT / "feed/tradingview-feed.txt").write_text(build_feed(events, now))
    inject(ROOT / "pine/news_severity_indicator.pine", build_pine_block(events, types))

    upcoming = [e for e in events if epoch_min(e) * 60 > now.timestamp()]
    print(f"{len(events)} events, {len(upcoming)} upcoming; next: "
          + "; ".join(f"{e['event_name']} {e['release_ny']} ET" for e in upcoming[:3]))
    for event_id in sorted({r["event_id"] for r in seed}):
        left = (max(r["when"] for r in seed if r["event_id"] == event_id) - now).days
        if left < MIN_SEED_DAYS:
            print(f"::error::{event_id} seed ends in {left} days; add next year's dates to "
                  "data/seed/official_schedule.csv")
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
