#!/usr/bin/env python3
"""Turns data/releases.json and data/us-events.csv into extension/calendar.js and the dates in the Pine script.

To add or correct a date: edit releases.json (or the CSV for US releases), run this, then run build.py.
"""
import csv, datetime as dt, json, pathlib, re
from zoneinfo import ZoneInfo

root = pathlib.Path(__file__).resolve().parent.parent
src = json.loads((root / 'data/releases.json').read_text(encoding='utf-8'))
START = dt.datetime(2026, 12, 28, tzinfo=dt.timezone.utc)
minutes = lambda t: int(t.timestamp() // 60)

us = {}
for r in csv.DictReader(open(root / 'data/us-events.csv', encoding='utf-8')):
    t = dt.datetime.fromisoformat(r['release_utc'].replace('Z', '+00:00'))
    us.setdefault(r['event_id'], []).append((t, r['status'] != 'scheduled'))

types, events, past = [], [], {}
for i, t in enumerate(src['types']):
    if 'csv' in t:
        rows = us[t['csv']]
        if t['csv'] == 'GDP':  # the first estimate comes out in January, April, July and October
            rows = [x for x in rows if (x[0].month in (1, 4, 7, 10)) == (t['id'] == 'GDPA') or (x[0] < START and t['id'] == 'GDP')]
            rows = [x for x in rows if not (x[0] < START and t['id'] == 'GDPA')]
    else:
        h, m = map(int, t['time'].split(':'))
        rows = [(dt.datetime.combine(dt.date.fromisoformat(d), dt.time(h, m), ZoneInfo(t['tz'])).astimezone(dt.timezone.utc), bool(t.get('est'))) for d in t['dates'].split()]
    assert rows == sorted(rows), t['id']
    # A release type is "known" up to its last listed date; after that the tool says so instead of showing an empty day.
    until = minutes(dt.datetime.fromisoformat(t['until'] + 'T00:00+00:00')) if 'until' in t else minutes(max(x[0] for x in rows))
    if t['id'] == 'GDPA': until = minutes(max(x[0] for x in us['GDP']))
    past[t['id']] = [minutes(x[0]) for x in rows]
    events += [[minutes(x[0]), i, 1 if x[1] else 0] for x in rows if x[0] >= START]
    types.append({'id': t['id'], 'name': t['name'], 'ccy': t['ccy'], 'tier': t['tier'], 'ftmo': bool(t.get('ftmo')), 'kind': t['kind'],
                  'reads': [] if t['kind'] == 'text' else t.get('reads') or [['Result', 1, t.get('unit', '')]], 'follow': t.get('follow'), 'what': t['what'], 'url': t['url'], 'until': until})
events.sort()
js = '''/* Made by data/make_calendar.py. Do not edit by hand. Events: [minutes since 1970 (UTC), type number, 1 if the time is estimated]. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calendar = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return { checked: '%s',
    types: [
      %s
    ],
    events: %s
  };
});
''' % (src['checked'], ',\n      '.join(json.dumps(t, ensure_ascii=False) for t in types), json.dumps(events, separators=(',', ':')))
(root / 'extension/calendar.js').write_text(js, encoding='utf-8')

pine = root / 'pine/economic_news_guide.pine'
if pine.exists():
    code = pine.read_text(encoding='utf-8')
    lines = []
    for t in types:
        inverse = t['reads'] and t['reads'][0][1] < 0
        lines.append('    add("%s", "%s", %d, "%s", %s, "%s")' % (t['name'], t['ccy'], t['tier'], t['kind'], 'true' if inverse else 'false', ','.join(map(str, past[t['id']]))))
    est = [str(e[0]) for e in events if e[2] and types[e[1]]['id'] not in ('CLAIMS', 'EIA')]
    block = '\n'.join(lines) + '\n    estimated := "' + ','.join(est) + '"'
    new, n = re.subn(r'(// <DATES>\n).*?(\n    // </DATES>)', lambda m: m[1] + block + m[2], code, flags=re.S)
    assert n == 1
    pine.write_text(new, encoding='utf-8')
print(len(types), 'release types,', len(events), 'dates from', START.date())
