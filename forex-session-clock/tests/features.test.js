/* Badge, killzones, opening bell, range used, alerts for one market, and the Telegram / X post. */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../extension/engine.js'), I = require('../extension/markets.js');
globalThis.self = globalThis; globalThis.Clock = C;
for (const f of ['brand.js', 'text.js']) require('node:vm').runInThisContext(require('node:fs').readFileSync(__dirname + '/../extension/' + f, 'utf8'));
const X = globalThis.ClockText, T = Date.parse;

test('badge at known moments', () => {
  const b = (s) => C.badge(T(s)).text;
  assert.deepEqual(['2027-01-05T22:30Z', '2027-01-05T23:30Z', '2027-01-06T03:00Z', '2027-01-06T10:00Z', '2027-01-06T14:00Z', '2027-01-06T19:00Z', '2027-01-06T21:55Z', '2027-01-09T12:00Z', '2027-01-01T12:00Z'].map(b), ['SPR', 'SYD', 'TYO', 'LDN', 'OVL', 'NY', 'SPR', 'OFF', 'OFF']);
  assert.equal(b('2027-01-18T14:00Z'), 'LDN'); assert.equal(b('2027-01-18T19:00Z'), ''); // US holiday
});
test('badge only changes at moments the background script wakes for', () => {
  for (const d of ['2026-12-24', '2027-03-12', '2027-03-26', '2027-10-29']) { const a = T(d), e = new Set(C.edges(I.EURUSD, a, a + 7 * C.DAY)); let p = C.badge(a).text; for (let t = a + 5 * C.MIN; t < a + 7 * C.DAY; t += 5 * C.MIN) { const n = C.badge(t).text; if (n !== p) assert.ok(e.has(t), new Date(t).toISOString()); p = n; } }
});
test('killzones follow New York time and skip weekends and holidays', () => {
  const z = (id, d) => C.zones(id, T(d), T(d) + C.DAY).map((x) => new Date(x.open).toISOString().slice(5, 16) + '/' + (x.close - x.open) / C.HOUR);
  assert.deepEqual(z('lonopen', '2027-01-06'), ['01-06T07:00/3']); assert.deepEqual(z('lonopen', '2027-07-07'), ['07-07T06:00/3']); assert.deepEqual(z('nyopen', '2027-01-06'), ['01-06T12:00/3']); assert.deepEqual(z('lonclose', '2027-01-06'), ['01-06T15:00/2']);
  for (const x of C.ZONES) { assert.equal(C.zones(x.id, T('2027-01-09T06:00Z'), T('2027-01-10T21:00Z')).length, 0); assert.equal(C.zones(x.id, T('2027-01-01T06:00Z'), T('2027-01-01T21:00Z')).length, 0); }
  assert.deepEqual(z('asia', '2027-01-11'), ['01-11T01:00/4']); // Sunday 8 pm in New York
});
test('opening bell: 9:30 New York, never on a stock market holiday', () => {
  const b = C.bells(T('2027-01-01'), T('2028-01-01')).map((t) => new Date(t).toISOString());
  assert.equal(b.length, 251); // 261 weekdays less 10 closures
  assert.ok(b.includes('2027-01-06T14:30:00.000Z')); assert.ok(b.includes('2027-07-07T13:30:00.000Z')); for (const d of ['2027-01-18', '2027-03-26', '2027-06-18', '2027-12-24']) assert.ok(!b.some((x) => x.startsWith(d)), d);
});
test('range used', () => {
  assert.equal(C.rangeUsed(2667, 2650, 18).level, 'high'); assert.ok(Math.abs(C.rangeUsed(2667, 2650, 18).pct - 94.444) < 0.001);
  assert.equal(C.rangeUsed(1.105, 1.1, 0.01).level, 'ok'); assert.equal(C.rangeUsed(1.12, 1.1, 0.0165).level, 'over');
  for (const bad of [[1, 2, 1], [NaN, 1, 1], [2, 1, 0], [2, 1, -1], [2, 0, 1], [2, 1, NaN], [Infinity, 1, 1]]) assert.equal(C.rangeUsed(...bad), null);
});
test('alerts for my market and the bell', () => {
  const all = (inst, on) => { let t = T('2027-01-04'), out = []; for (;;) { const a = C.nextAlert({ alerts: on, lead: 5 }, t, inst); if (!a || a.fire > T('2027-01-09')) return out; out.push(...a.events.map((e) => new Date(a.fire).toISOString().slice(8, 16) + ' ' + e.type)); t = a.fire; } };
  assert.deepEqual(all(I.EURUSD, { peak: 1 }), ['04', '05', '06', '07', '08'].map((d) => d + 'T12:55 peak'));
  assert.deepEqual(all(I.US100, { peak: 1, bell: 1 }), ['04', '05', '06', '07', '08'].flatMap((d) => [d + 'T14:25 bell', d + 'T14:25 peak']));
  assert.equal(C.nextAlert({ alerts: { peak: 1 }, lead: 0 }, T('2027-01-06T13:00Z') - 1, I.EURUSD).fire, T('2027-01-06T13:00Z'));
  assert.equal(C.nextAlert({ alerts: { peak: 1 }, lead: 0 }, T('2027-01-06T13:00Z'), I.EURUSD).fire, T('2027-01-07T13:00Z'));
});
test('Telegram / X post: right times, and always short enough for X', () => {
  assert.equal(X.post(T('2027-07-07T14:00Z')), '🕐 Forex opens, Wed 7 Jul\nUTC|EDT|BST|IST|GST\nSydney 21:00*|17:00*|22:00*|02:30|01:00\nTokyo 00:00|20:00*|01:00|05:30|04:00\nLondon 07:00|03:00|08:00|12:30|11:00\nNew York 12:00|08:00|13:00|17:30|16:00\n*day before\nTradingMonsterAI.com');
  assert.match(X.post(T('2027-03-17T14:00Z')), /UTC\|EDT\|GMT\|IST\|GST/); assert.match(X.post(T('2027-01-09T14:00Z')), /Forex is closed/);
  for (let t = T('2026-12-28'); t < T('2030-01-01'); t += C.DAY) { let n = 0; for (const c of X.post(t).replace('TradingMonsterAI.com', 'x'.repeat(23))) n += c.codePointAt(0) <= 4351 ? 1 : 2; assert.ok(n <= 280, n + ' ' + new Date(t).toISOString()); }
});
