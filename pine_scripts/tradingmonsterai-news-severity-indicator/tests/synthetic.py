"""SYNTHETIC random-walk bars for tests and demos. Never publish output built from these."""
import csv
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_shock_log import NY, load_events  # noqa: E402


def write_bars(path, start_price, vol, seed, start="2026-01-01", days=360):
    rng = random.Random(seed)
    boost = {}
    for t, group in load_events().items():
        for k in range(12):
            boost[t + timedelta(minutes=5 * k)] = {3: 6, 2: 3, 1: 1.3}[int(group[0]["tier"])] / (1 + k / 2) + 1
    t = datetime.fromisoformat(start).replace(tzinfo=timezone.utc)
    price = start_price
    with open(path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["time", "open", "high", "low", "close"])
        for _ in range(days * 288):
            local = t.astimezone(NY)
            shifted = local + timedelta(hours=7)
            if shifted.weekday() < 5 and local.hour != 17:
                s = vol * (1.8 if 8 <= local.hour < 12 else 1) * boost.get(t, 1)
                o, c = price, price + rng.gauss(0, s)
                w.writerow([t.isoformat(), o, max(o, c) + abs(rng.gauss(0, s / 2)),
                            min(o, c) - abs(rng.gauss(0, s / 2)), c])
                price = c
            t += timedelta(minutes=5)
