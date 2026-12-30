import csv
import re
import sys
import tempfile
import unittest
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "tests")]
import build_shock_log as shock  # noqa: E402
import fetch_calendar as cal  # noqa: E402

FED = """<h4><a>2027 FOMC Meetings</a></h4>
<div class="fomc-meeting__month col"><strong>March</strong></div><div class="fomc-meeting__date">16-17*</div><div></div>
<div class="fomc-meeting__month col"><strong>October</strong></div><div>26-27</div><div>Monetary Policy Strategy Meeting</div>
<h4><a>2025 FOMC Meetings</a></h4>
<div class="fomc-meeting__month col"><strong>August</strong></div><div>22 (notation vote)</div>
<div class="fomc-meeting__month col"><strong>December</strong></div><div>9-10*</div><div>Minutes (Released December 30, 2025)</div>
<h4><a>2024 FOMC Meetings</a></h4>
<div class="fomc-meeting__month col"><strong>Apr/May</strong></div><div>30-1</div><div>(Released May 22, 2024)</div>"""


class Calendar(unittest.TestCase):
    def test_dst(self):
        self.assertEqual(cal.at_ny(date(2027, 1, 13), "08:30").hour, 13)
        self.assertEqual(cal.at_ny(date(2027, 7, 14), "08:30").hour, 12)

    def test_fomc(self):
        rows = [(r["event_id"], r["when"].date().isoformat(), r["status"]) for r in cal.parse_fomc(FED)]
        self.assertEqual(rows, [
            ("FOMC", "2027-03-17", "scheduled"), ("MINUTES", "2027-04-07", "estimated"),
            ("FOMC", "2025-12-10", "scheduled"), ("MINUTES", "2025-12-30", "scheduled"),
            ("FOMC", "2024-05-01", "scheduled"), ("MINUTES", "2024-05-22", "scheduled")])

    def test_weekly_rules(self):
        rows = {(r["event_id"], r["when"].astimezone(cal.NY).strftime("%Y-%m-%d %H:%M"))
                for r in cal.from_rules(2025, 2027)}
        self.assertIn(("EIA", "2026-11-12 12:00"), rows)      # Veterans Day week, per EIA notice
        self.assertIn(("EIA", "2025-10-16 12:00"), rows)      # Columbus Day week, per EIA schedule
        self.assertIn(("CLAIMS", "2026-11-25 08:30"), rows)   # Thanksgiving week
        self.assertNotIn(("CLAIMS", "2025-10-23 08:30"), rows)

    def test_committed_schedule(self):
        with open(ROOT / "data/macro-events.csv", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), len({(r["event_id"], r["release_utc"]) for r in rows}))
        for event_id in ("CPI", "NFP", "PPI", "RETAIL", "PCE", "GDP"):
            n = sum(r["event_id"] == event_id and r["release_ny"][:4] == "2027" for r in rows)
            self.assertGreaterEqual(n, 10, event_id)  # agencies can move a release
        self.assertGreaterEqual(sum(r["event_id"] == "FOMC" and r["release_ny"][:4] == "2027" for r in rows), 6)
        self.assertTrue(all(datetime.fromisoformat(r["release_ny"]).weekday() < 5 for r in rows))

    def test_pine_matches_csv(self):
        text = (ROOT / "pine/news_severity_indicator.pine").read_text()
        with open(ROOT / "data/macro-events.csv", newline="") as f:
            rows = list(csv.DictReader(f))
        for event_id in cal.load_types():
            stamps = re.search(rf'D_{event_id} = "([\d,]*)"', text).group(1).split(",")
            self.assertEqual([int(s) for s in stamps],
                             [cal.epoch_min(r) for r in rows if r["event_id"] == event_id])
        self.assertNotRegex(text.lower(), r"tradingmonster|github\.com|\.com/(?!mpl)")

    def test_feed_limits(self):
        feed = (ROOT / "feed/tradingview-feed.txt").read_text().strip()
        self.assertLess(len(feed), 4000)
        self.assertTrue(feed.startswith("SPAN|"))
        self.assertTrue(all(len(r.split("|")) == 4 for r in feed.split(";")[1:]))


class ShockLog(unittest.TestCase):
    def test_timestamps(self):
        want = datetime(2026, 1, 13, 13, 30, tzinfo=timezone.utc)
        self.assertEqual(shock.to_utc("2026.01.13 15:30:00", "NYCLOSE"), want)
        self.assertEqual(shock.to_utc("2026-01-13T13:30:00Z", "Asia/Tokyo"), want)

    def test_metrics_by_hand(self):
        from datetime import timedelta
        t = datetime(2026, 1, 13, 13, 30, tzinfo=timezone.utc)
        bars = {t + timedelta(minutes=5 * i): (100, 101, 99, 100) for i in range(12)}
        bars[t] = (100, 110, 98, 108)
        bars[t + timedelta(minutes=55)] = (100, 101, 99, 105)
        ev = {t: [{"event_id": "CPI", "tier": "3"}]}
        r = shock.shocks("X", bars, 5, {shock.session(t): 20.0}, ev)[0]
        self.assertEqual((r["range_5m_atr"], r["up_30m_atr"], r["down_30m_atr"]), ("0.6000", "0.5000", "0.1000"))
        self.assertEqual((r["retrace_60m_pct"], r["minutes_to_extreme"], r["shock_ratio_30m"]), ("50.0", 5, ""))

    def test_synthetic_end_to_end(self):
        from synthetic import write_bars
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "b.csv"
            write_bars(p, 4000, 2.0, 1, days=90)
            bars = shock.read_bars(p, "UTC")
            events, atrs = shock.load_events(), shock.atr_before(bars)
            rows = shock.shocks("SYNTH", bars, shock.bar_minutes(bars), atrs, events)
            self.assertGreater(len(rows), 15)
            top = [float(r["shock_ratio_30m"]) for r in rows if r["tier"] == "3" and r["shock_ratio_30m"]]
            self.assertGreater(sorted(top)[len(top) // 2], 1.5)
            self.assertTrue(all(float(r["range_5m_atr"]) <= float(r["range_60m_atr"]) for r in rows))
            self.assertTrue(shock.sessions("SYNTH", bars, 5, atrs, events))


if __name__ == "__main__":
    unittest.main()
