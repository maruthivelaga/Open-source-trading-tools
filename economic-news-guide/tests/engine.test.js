/* Run: node --test tests/   (one test also needs python3) */
const test = require('node:test'), eq = require('node:assert/strict'), { execFileSync } = require('child_process'), path = require('path');
const N = require('../extension/engine.js'), X = require('../extension/text.js'), M = require('../extension/markets.js'), S = require('../extension/settings.js'), Cal = require('../extension/calendar.js');
const at = (s) => Date.parse(s), set = (o) => S.clean({ tz: 'UTC', h12: false, ...o });
const FTMO = set({ rule: 'ftmo' });

test('every date matches a separate Python calculation from the source file', () => {
  const py = `
import json,csv,datetime as d,sys
from zoneinfo import ZoneInfo
out=[]
for t in json.load(open('data/releases.json'))['types']:
    for x in t.get('dates','').split():
        y,m,dd=map(int,x.split('-')); h,mi=map(int,t['time'].split(':'))
        out.append([t['id'],int(d.datetime(y,m,dd,h,mi,tzinfo=ZoneInfo(t['tz'])).timestamp())])
for r in csv.DictReader(open('data/us-events.csv')):
    ny=d.datetime.strptime(r['release_ny'],'%Y-%m-%d %H:%M').replace(tzinfo=ZoneInfo('America/New_York'))
    if ny.timestamp()>=1798416000:
        i=r['event_id']; i='GDPA' if i=='GDP' and ny.month in(1,4,7,10) else i
        out.append([i,int(ny.timestamp())])
print(json.dumps(out))`;
  const want = JSON.parse(execFileSync('python3', ['-c', py], { cwd: path.join(__dirname, '..') })).map(([i, t]) => i + t).sort();
  const got = N.list(0, Infinity).map((e) => e.type.id + e.t / 1000).sort();
  eq.deepEqual(got, want); eq.equal(new Set(got).size, got.length);
});
test('known official times', () => {
  const first = (id) => new Date(N.list(at('2027-01-01'), Infinity).find((e) => e.type.id === id).t).toISOString().slice(0, 16);
  eq.deepEqual(['NFP', 'CPI', 'FOMC', 'ECB', 'BOE', 'BOJ', 'SNB', 'BOC', 'RBA', 'RBNZ', 'CAJOBS', 'UKCPI', 'AUJOBS', 'NZCPI'].map(first),
    ['2027-01-08T13:30', '2027-01-13T13:30', '2027-01-27T19:00', '2027-02-04T13:15', '2027-02-04T12:00', '2027-01-22T03:00', '2027-03-18T08:30', '2027-01-27T14:45', '2027-02-09T03:30', '2027-02-10T01:00', '2027-01-08T13:30', '2027-01-20T07:00', '2027-01-21T00:30', '2027-01-26T21:45']);
  for (const e of N.list(0, Infinity)) eq.ok(N.isWeekday(N.dayNo('America/New_York', e.t + 7 * N.HOUR)), e.type.id + new Date(e.t).toISOString());
  eq.equal(N.list(at('2027-01-01'), at('2028-01-01')).filter((e) => e.type.id === 'FOMC').length, 7); // October 2027 is a strategy meeting
});

test('FTMO: every release type against every market, from its published table', () => {
  const usd = ['FOMC', 'NFP', 'GDPA', 'MINUTES', 'CPI'], ccy = { EUR: ['ECB'], GBP: ['BOE', 'UKCPI'], CAD: ['BOC', 'CACPI', 'CAJOBS'], AUD: ['RBA', 'AUJOBS', 'AUCPI', 'AUGDP'], NZD: ['RBNZ', 'NZJOBS', 'NZCPI', 'NZGDP'], CHF: ['SNB'], USD: usd };
  for (const m of Object.values(M)) for (const t of Cal.types) {
    let want = false;
    if (m.group === 'Forex') want = [m.sym.slice(0, 3), m.sym.slice(3)].some((c) => (ccy[c] || []).includes(t.id));
    else if (['XAUUSD', 'US2000', 'SPX500', 'US100', 'US30'].includes(m.sym)) want = usd.includes(t.id);
    else if (['USOIL', 'UKOIL'].includes(m.sym)) want = t.id === 'EIA';
    eq.equal(N.blocked({ type: t }, m, FTMO), want, m.sym + ' ' + t.id);
  }
});
test('FTMO example from its own page: during US jobs, EURGBP and AUDNZD are fine, USDJPY and GBPUSD are not', () => {
  const t = at('2027-01-08T13:30:00Z'), st = (s) => N.status(M[s], FTMO, t).state;
  eq.deepEqual([st('EURGBP'), st('AUDNZD'), st('USDJPY'), st('GBPUSD')], ['clear', 'clear', 'stop', 'stop']);
});
test('window edges, to the second', () => {
  const t = at('2027-01-13T13:30:00Z'), st = (d) => N.status(M.XAUUSD, FTMO, t + d * 1000).state;
  eq.deepEqual([-3721, -3720, -121, -120, 0, 120, 121].map(st), ['clear', 'soon', 'soon', 'stop', 'stop', 'stop', 'clear']);
  const own = set({ before: 0, after: 0 });
  eq.equal(N.status(M.XAUUSD, own, t).state, 'stop'); eq.equal(N.status(M.XAUUSD, own, t + 1000).state, 'clear');
});
test('close releases join into one window', () => {
  const w = N.windows(M.EURGBP, set({ before: 60, after: 60 }), at('2027-02-04T00:00Z'), at('2027-02-05T00:00Z'));
  eq.equal(w.length, 1); eq.deepEqual(w[0].events.map((e) => e.type.id), ['BOE', 'ECB']);
  eq.equal(w[0].end - w[0].start, 195 * N.MIN);
});
test('windows never overlap, are sorted, and agree with a plain minute-by-minute check', () => {
  let seed = 7; const rnd = (n) => ((seed = (seed * 48271) % 2147483647), seed % n), all = Object.values(M);
  for (let k = 0; k < 4000; k++) {
    const m = all[rnd(all.length)], s = set({ rule: rnd(3) ? 'own' : 'ftmo', before: rnd(241), after: rnd(241), min: 1 + rnd(3) }), r = N.rule(s);
    const hits = N.list(0, Infinity).filter((e) => N.blocked(e, m, s));
    const near = hits.length && rnd(2) ? hits[rnd(hits.length)].t + (rnd(500) - 250) * N.MIN : at('2026-12-28') + rnd(500 * 1440) * N.MIN;
    const inside = hits.some((e) => near >= e.t - r.before * N.MIN && near <= e.t + r.after * N.MIN), st = N.status(m, s, near);
    eq.equal(st.state === 'stop', inside, m.sym + ' ' + new Date(near).toISOString());
    const next = hits.find((e) => e.t + r.after * N.MIN >= near);
    if (next && next.t - near < 390 * N.DAY) eq.equal(st.window.events.includes(next), true); else if (!next) eq.equal(st.window, null);
    const hold = rnd(3000), c = N.check(m, s, near, hold), end = near + hold * N.MIN, hit = (t) => hits.some((e) => t >= e.t - r.before * N.MIN && t <= e.t + r.after * N.MIN);
    eq.equal(!!c.entry, hit(near)); eq.equal(!!c.exit, hold > 0 && hit(end));
    const safe = N.nextClear(m, s, near); eq.equal(hit(safe), false); eq.ok(safe >= near);
    const any = hits.some((e) => e.t + r.after * N.MIN >= near && e.t - r.before * N.MIN <= end); eq.equal(!!(c.entry || c.exit || c.during.length), any);
  }
});
test('a time beyond the listed dates is never called clear without a warning', () => {
  eq.deepEqual(N.check(M.GBPUSD, set(), at('2027-04-21T06:00Z'), 60).unknown.map((t) => t.id), ['UKCPI']);
  eq.deepEqual(N.check(M.EURUSD, set(), at('2027-04-21T06:00Z'), 60).unknown, []);
  for (const m of Object.values(M)) if (m.sym !== 'USDINR') eq.ok(N.check(m, set(), at('2029-01-02T12:00Z'), 60).unknown.length, m.sym);
  eq.deepEqual(N.unknown(M.USOIL, FTMO, at('2027-06-01')), []);
});

test('reading numbers', () => {
  for (const [a, b] of [['3.2%', 3.2], ['256K', 256000], ['-0.1', -0.1], ['+0.3 %', 0.3], ['1,250', 1250], ['0,3', 0.3], ['.5', 0.5], ['\u22120.2%', -0.2], ['1.2M', 1200000], ['1,250,000', 1250000], [' 4 ', 4]]) eq.equal(N.num(a), b, a);
  for (const a of ['', 'abc', '3.2.1', '1,2,3', '--1', '3 4', 'K', '1e5', null, undefined, '<b>', 'Infinity']) eq.ok(Number.isNaN(N.num(a)), String(a));
  eq.equal(N.compare('256', '250K'), 1); eq.equal(N.compare('0.3%', '0.30'), 0); eq.equal(N.compare('-2.1M', '-1.5M'), -1); eq.equal(N.compare('0.1', '-0.1'), 1); eq.equal(N.compare('x', '1'), null); eq.equal(N.compare('-256', '250K'), -1);
});
test('usual direction, spelled out', () => {
  const f = (type, sym, read, dir) => N.effect(N.TYPES[type], read || 0, dir === undefined ? 1 : dir, M[sym]);
  for (const [t, s, want, read] of [['CPI', 'EURUSD', -1], ['CPI', 'USDJPY', 1], ['CPI', 'XAUUSD', -1], ['CPI', 'XAGUSD', -1], ['CPI', 'US100', -1], ['CPI', 'BTCUSD', 0], ['CPI', 'EURGBP', null], ['CPI', 'USOIL', 0],
    ['NFP', 'XAUUSD', -1], ['NFP', 'USDCAD', 1], ['NFP', 'US30', 0], ['NFP', 'XAUUSD', 1, 1], ['NFP', 'USDJPY', -1, 1], ['NFP', 'USDJPY', 1, 2], ['CLAIMS', 'EURUSD', 1], ['CLAIMS', 'XAUUSD', 1],
    ['ECB', 'EURUSD', 1], ['ECB', 'EURGBP', 1], ['ECB', 'GER40', -1], ['ECB', 'XAUUSD', null], ['BOE', 'EURGBP', -1], ['BOE', 'GBPJPY', 1], ['BOE', 'UK100', 0], ['BOJ', 'USDJPY', -1], ['BOJ', 'CHFJPY', -1], ['BOJ', 'JP225', -1],
    ['SNB', 'USDCHF', -1], ['SNB', 'CHFJPY', 1], ['BOC', 'USDCAD', -1], ['BOC', 'CADJPY', 1], ['CAJOBS', 'USDCAD', 1, 1], ['RBA', 'AUDUSD', 1], ['RBA', 'EURAUD', -1], ['RBNZ', 'AUDNZD', -1], ['RBNZ', 'NZDUSD', 1], ['EIA', 'USOIL', -1], ['EIA', 'USDCAD', null], ['MINUTES', 'EURUSD', 0], ['CPI', 'USDINR', 1]]) {
    eq.equal(f(t, s, read), want, t + ' ' + s); if (want) eq.equal(f(t, s, read, -1), -want); eq.equal(f(t, s, read, 0) || 0, 0);
  }
});
test('every sentence agrees with the direction, for every release, number and market', () => {
  for (const m of Object.values(M)) for (const t of Cal.types) for (let r = 0; r < Math.max(1, t.reads.length); r++) for (const d of [-1, 0, 1]) {
    const x = X.meaning(t, r, d, m), e = d && t.kind !== 'text' ? N.effect(t, r, d, m) : 0;
    eq.equal(x.mood, e > 0 ? 'up' : e < 0 ? 'down' : 'flat', m.sym + t.id); eq.doesNotMatch(x.head + x.body, /undefined|NaN|null/);
    if (e) { eq.match(x.head, e > 0 ? / up / : / down /); if (m.group === 'Forex') eq.match(x.body, e > 0 ? /tends to rise\.$/ : /tends to fall\.$/); if (['Metals', 'Energy', 'Indices'].includes(m.group)) eq.match(x.body, e > 0 ? /supports/ : /weighs/); }
  }
});

test('badge countdown changes exactly when it says it will', () => {
  const s = set({ before: 5, after: 5 }); let now = at('2027-01-12T10:00:10Z'), seen = [], last;
  while (now < at('2027-01-13T14:00Z')) { const b = N.badge(M.XAUUSD, s, now); eq.ok(b.next > now); eq.notEqual(b.text, last); if (b.next - now > 2) eq.equal(N.badge(M.XAUUSD, s, b.next - 1).text, b.text); seen.push(b.text); last = b.text; now = b.next; }
  eq.deepEqual(seen.slice(0, 4), ['', '24h', '23h', '22h']); eq.deepEqual(seen.slice(22, 28), ['3h', '2h', '1h', '60m', '59m', '58m']); eq.deepEqual(seen.slice(-3, -1), ['1m', 'NEWS']);
});
test('alerts: every wanted release fires once, in order', () => {
  const s = set({ alerts: true, lead: 15, alertMin: 3 }), got = []; let t = at('2027-01-01');
  for (let a; (a = N.nextAlert(s, t, M.XAUUSD)) && a.fire < at('2027-12-31'); t = a.fire) got.push(a.fire + 15 * N.MIN);
  const want = [...new Set(N.list(at('2027-01-01') + 15 * N.MIN + 1, at('2027-12-31') + 15 * N.MIN - 1, { inst: M.XAUUSD, min: 3 }).map((e) => e.t))];
  eq.deepEqual(got, want); eq.equal(N.nextAlert(set(), t, M.XAUUSD), null);
  eq.deepEqual(X.alert(N.nextAlert(s, at('2027-01-08T10:00Z'), M.XAUUSD), s, M.XAUUSD), { title: 'US jobs report (NFP) in 15m', body: '13:30. Matters for XAUUSD. No-trade time: 13:25 to 13:35.' });
});
test('own releases count as high impact on their currency only', () => {
  const t = at('2027-01-12T15:00Z'), s = set({ own: [{ t, name: 'Fed speech', ccy: 'USD' }] });
  eq.equal(N.status(M.XAUUSD, s, t).state, 'stop'); eq.equal(N.status(M.EURGBP, s, t).state, 'clear');
  eq.equal(N.status(M.USDJPY, { ...s, rule: 'ftmo' }, t).state, 'stop');
  eq.equal(N.nextAlert({ ...s, alerts: true }, t - N.HOUR, M.XAUUSD).events[0].type.name, 'Fed speech');
});
test('damaged settings are repaired', () => {
  for (const bad of [null, 5, 'x', [], { sym: '__proto__', tz: 'Mars', before: -3, after: 1e9, min: '3', own: 'no', lead: 7 }, { sym: 'constructor', own: [null, { t: 'x' }, { t: NaN, name: 'a', ccy: 'USD' }, { t: 1, name: ' ', ccy: 'USD' }, { t: 1, name: 'a', ccy: 'XXX' }] }]) {
    const s = S.clean(bad); eq.equal(s.sym, 'XAUUSD'); eq.equal(s.before, 5); eq.equal(s.after, 5); eq.equal(s.min, 3); eq.deepEqual(s.own, []); eq.ok(N.status(M[s.sym], s, at('2027-01-08')));
  }
});
test('posts always fit in 280 characters and calendar files are well formed', () => {
  for (const m of Object.values(M)) for (let w = 0; w < 60; w++) {
    const from = at('2026-12-28') + w * 7 * N.DAY, ev = N.list(from, from + 7 * N.DAY - 1, { inst: m }), p = X.post(ev, m), size = [...p.replace('TradingMonsterAI.com', 'x'.repeat(23))].reduce((n, c) => n + (c.codePointAt(0) > 0x10ff ? 2 : 1), 0);
    eq.ok(size <= 280, m.sym + size);
    const f = X.ics(ev, from, 15); for (const l of f.split('\r\n')) eq.ok(Buffer.byteLength(l) <= 75, l);
    eq.equal(f.split('BEGIN:VEVENT').length - 1, ev.length); eq.doesNotMatch(f.replace(/\r\n/g, ''), /[\r\n]/);
  }
  const f = X.ics(N.list(at('2027-01-13'), at('2027-01-14'), { set: set({ own: [{ t: at('2027-01-13T10:00Z'), name: 'A; b, c\\d\u2764', ccy: 'USD' }] }) }), 0, 5);
  eq.match(f, /SUMMARY:A\\; b\\, c\\\\d\u2764/); eq.match(f, /DTSTART:20270113T133000Z/);
});
