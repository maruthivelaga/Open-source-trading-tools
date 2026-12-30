/* Session clock. The expected times come from Python's own time zone code, not from ours. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const C = require('../extension/engine.js');
const I = require('../extension/markets.js');
const T = (s) => Date.parse(s);
const level = (sym, s) => C.rate(I[sym], T(s)).level;

const PY = `
import json
from datetime import datetime, timedelta, date, timezone
from zoneinfo import ZoneInfo as Z
U=timezone.utc; NY=Z('America/New_York')
def ms(d): return int(d.timestamp()*1000)
def market(t):
    n=t.astimezone(NY); d=n.date()+(timedelta(1) if n.hour>=17 else timedelta(0))
    return d.weekday()<5 and (d.month,d.day) not in((12,25),(1,1))
out={}
for k,tz,o,c in(('sydney','Australia/Sydney',7,16),('tokyo','Asia/Tokyo',9,18),('london','Europe/London',8,17),('newyork','America/New_York',8,17)):
    r=[]; d=date(2026,12,20)
    while d<date(2030,1,5):
        if d.weekday()<5:
            a=datetime(d.year,d.month,d.day,o,tzinfo=Z(tz)).astimezone(U); b=datetime(d.year,d.month,d.day,c,tzinfo=Z(tz)).astimezone(U)
            t=a; on=[]
            while t<b:
                if market(t): on.append(t)
                t+=timedelta(minutes=15)
            if on: r.append([ms(on[0]),ms(on[-1]+timedelta(minutes=15))])
        d+=timedelta(1)
    out[k]=r
m=[]; t=datetime(2026,12,20,tzinfo=U)
while t<datetime(2030,1,5,tzinfo=U): m.append(1 if market(t) else 0); t+=timedelta(minutes=30)
out['market']=m
print(json.dumps(out))`;
const ref = JSON.parse(execFileSync('python3', ['-c', PY], { maxBuffer: 1e8 }));

test('every session for three years matches Python', () => {
  let n = 0;
  for (const id of C.IDS) {
    const mine = C.sessions(id, T('2026-12-20'), T('2030-01-05')).map((s) => [s.open, s.close]);
    const theirs = ref[id].filter(([a, b]) => b > T('2026-12-20') && a < T('2030-01-05'));
    assert.deepEqual(mine, theirs, id); n += mine.length;
  }
  assert.ok(n > 3000, String(n));
});
test('market open or closed matches Python every half hour for three years', () => {
  ref.market.forEach((v, i) => { const t = T('2026-12-20') + i * 30 * C.MIN; assert.equal(C.marketOpen(t, 'fx'), !!v, new Date(t).toISOString()); });
});
test('London and New York overlap is 4 hours, and 5 while the clocks disagree', () => {
  const hours = (day) => { const e = C.events(T(day), T(day) + C.DAY).filter((x) => /overlap/.test(x.type)); return (e[1].t - e[0].t) / C.HOUR; };
  assert.equal(hours('2027-01-13'), 4); assert.equal(hours('2027-03-17'), 5); assert.equal(hours('2027-03-31'), 4); assert.equal(hours('2027-07-14'), 4); assert.equal(hours('2027-11-03'), 5); assert.equal(hours('2027-11-10'), 4);
});
test('weekend, rollover, holidays', () => {
  assert.equal(level('EURUSD', '2027-01-09T12:00Z'), 'closed'); // Saturday
  assert.equal(level('EURUSD', '2027-01-10T21:59Z'), 'closed'); assert.equal(level('EURUSD', '2027-01-10T22:00Z'), 'avoid');
  assert.equal(level('EURUSD', '2027-01-08T21:59Z'), 'avoid'); assert.equal(level('EURUSD', '2027-01-08T22:00Z'), 'closed');
  assert.equal(level('EURUSD', '2027-01-06T14:00Z'), 'busy'); assert.equal(level('EURUSD', '2027-01-06T09:00Z'), 'active'); assert.equal(level('EURUSD', '2027-01-06T03:00Z'), 'quiet');
  assert.equal(level('USDJPY', '2027-01-06T03:00Z'), 'active'); assert.equal(level('AUDUSD', '2027-01-06T03:00Z'), 'active');
  assert.equal(level('USDJPY', '2027-01-11T03:00Z'), 'quiet'); // Tokyo holiday
  assert.equal(level('EURUSD', '2027-01-01T14:00Z'), 'closed'); assert.equal(level('EURUSD', '2027-01-03T22:30Z'), 'avoid');
  assert.equal(level('EURUSD', '2027-01-18T14:00Z'), 'active'); // US holiday: no overlap
  assert.equal(level('EURUSD', '2027-03-26T14:00Z'), 'active'); assert.equal(level('XAUUSD', '2027-03-26T14:00Z'), 'closed'); // Good Friday
  assert.equal(level('XAUUSD', '2027-01-06T22:30Z'), 'closed'); assert.match(C.rate(I.XAUUSD, T('2027-01-06T22:30Z')).why, /break/); assert.equal(level('XAUUSD', '2027-01-06T23:00Z'), 'quiet');
  assert.match(C.rate(I.XAUUSD, T('2027-01-08T22:30Z')).why, /weekend/);
});
test('indices follow their own stock market', () => {
  assert.equal(level('US100', '2027-01-06T14:29Z'), 'active'); assert.equal(level('US100', '2027-01-06T14:30Z'), 'busy'); assert.equal(level('US100', '2027-01-06T21:00Z'), 'active');
  assert.equal(level('US100', '2027-06-18T15:00Z'), 'quiet'); // NYSE closed, US banks open
  assert.equal(level('GER40', '2027-01-06T08:00Z'), 'busy'); assert.equal(level('GER40', '2027-07-07T07:00Z'), 'busy'); assert.equal(level('GER40', '2027-03-29T09:00Z'), 'quiet');
  assert.equal(level('JP225', '2027-01-06T00:00Z'), 'busy'); assert.equal(level('JP225', '2027-01-06T06:30Z'), 'quiet');
});
test('crypto never closes', () => { for (let t = T('2026-12-24'); t < T('2027-01-10'); t += C.HOUR) assert.notEqual(C.rate(I.BTCUSD, t).level, 'closed'); });
test('blocks agree with a minute-by-minute check for every market', () => {
  const starts = ['2026-12-30', '2027-03-12', '2027-03-26', '2027-10-29'];
  for (const inst of Object.values(I)) for (const s of [starts[inst.sym.length % 4], starts[(inst.sym.charCodeAt(0) + 1) % 4]]) {
    const a = T(s), b = a + 5 * C.DAY, bl = C.blocks(inst, a, b); let k = 0;
    assert.equal(bl[0].start, a); assert.equal(bl.at(-1).end, b);
    for (let t = a; t < b; t += 5 * C.MIN) { while (t >= bl[k].end) k++; assert.equal(C.rate(inst, t).level, bl[k].level, inst.sym + ' ' + new Date(t).toISOString()); }
  }
});
test('the outlook always knows what comes next', () => {
  for (const sym of ['EURUSD', 'XAUUSD', 'US100', 'BTCUSD', 'USDINR']) for (let t = T('2026-12-23T00:07Z'); t < T('2027-12-31'); t += 37 * C.HOUR) {
    const o = C.outlook(I[sym], t); assert.ok(o.until > t, sym + new Date(t).toISOString()); assert.notEqual(o.then.level, o.level); assert.ok(o.best || o.level === 'busy' || (o.level === 'active' && sym === 'USDINR'), sym);
  }
});
test('clock change warnings', () => {
  const w = (tz, d) => C.clockChanges(tz, T(d), 14).map((x) => [x.id, x.shift, C.iso(C.dayNo(tz, x.from))].join(' '));
  assert.deepEqual(w('Asia/Kolkata', '2027-03-08T06:00Z'), ['newyork -60 2027-03-15']);
  assert.deepEqual(w('Asia/Kolkata', '2027-01-08T06:00Z'), []);
  assert.deepEqual(w('Europe/London', '2027-03-22T06:00Z').sort(), ['newyork 60 2027-03-29', 'sydney 60 2027-03-28', 'tokyo 60 2027-03-29'].sort());
  assert.deepEqual(w('Asia/Kolkata', '2027-10-25T06:00Z'), ['london 60 2027-11-01', 'newyork 60 2027-11-08']);
});
test('alerts: nothing missed, nothing twice, lead time kept', () => {
  const set = { alerts: { london: 1, newyork: 1, overlap: 1, rollover: 1, weekclose: 1, reset: 1 }, lead: 5, reset: 'prague' };
  let t = T('2026-12-28T00:00Z'); const end = T('2027-04-10T00:00Z'), got = [];
  while (true) { const a = C.nextAlert(set, t); if (!a || a.fire > end) break; assert.ok(a.fire > t); got.push(...a.events.map((e) => e.t + e.type)); t = a.fire; }
  const want = C.events(T('2026-12-28T00:05Z'), end + 5 * C.MIN, 'prague').filter((e) => set.alerts[e.type]).map((e) => e.t + e.type);
  assert.deepEqual(got, want); assert.equal(new Set(got).size, got.length); assert.ok(got.length > 300);
  assert.equal(C.nextAlert({ alerts: {} }, t), null); assert.equal(C.nextAlert(null, t), null);
});
test('FTMO reset is midnight in Prague, summer and winter', () => {
  const r = (d) => C.events(T(d), T(d) + C.DAY, 'prague').filter((e) => e.type === 'reset').map((e) => new Date(e.t).toISOString().slice(11, 16));
  assert.deepEqual(r('2027-01-13'), ['23:00']); assert.deepEqual(r('2027-07-14'), ['22:00']);
});
test('holiday tables only hold weekdays, and Easter is right', () => {
  for (const h of Object.values(C.HOLIDAYS)) for (const d of Object.keys(h.days)) assert.ok(C.isWeekday(Date.parse(d) / C.DAY), d);
  for (const d of ['2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2038-04-25']) assert.equal(C.iso(C.easter(+d.slice(0, 4))), d);
});
test('skipped and repeated wall-clock times', () => {
  const day = Date.parse('2027-03-14') / C.DAY; assert.equal(new Date(C.at(C.NY, day, 150)).toISOString(), '2027-03-14T07:30:00.000Z');
  assert.equal(new Date(C.at(C.NY, Date.parse('2027-11-07') / C.DAY, 90)).toISOString().slice(0, 10), '2027-11-07');
  for (const tz of Intl.supportedValuesOf('timeZone')) for (const d of ['2027-01-15', '2027-03-28', '2027-07-01', '2027-10-31']) { const n = Date.parse(d) / C.DAY, t = C.at(tz, n, 720); assert.equal(C.dayNo(tz, t), n, tz); assert.equal(C.minuteOf(tz, t), 720, tz); }
});
