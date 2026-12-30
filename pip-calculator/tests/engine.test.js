/* Run: node --test tests/engine.test.js   (the cross-check also needs python3) */
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { execFileSync } = require('child_process');
const I = require('../extension/instruments.js'), P = require('../extension/engine.js');
const near = (a, b, m) => assert.ok(Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9), (m || '') + ' got ' + a + ' want ' + b), S = (o) => P.clean({ ...o });
const one = (sym, acct, lots, o) => { const s = S({ acct, ...o }), x = P.spec(sym, s); return P.pipValue(x, lots, P.rate(x.quote, s, 0).rate); };

test('known pip values', () => {
  near(one('EURUSD', 'USD', 1), 10); near(one('EURUSD', 'USD', 0.01), 0.1); near(one('XAUUSD', 'USD', 1), 10); near(one('XAGUSD', 'USD', 1), 50); near(one('US100', 'USD', 1), 1); near(one('USOIL', 'USD', 1), 10); near(one('EURGBP', 'GBP', 1), 10);
  near(one('USDJPY', 'USD', 1, { rates: { USDJPY: { v: 160, t: 0 } } }), 6.25); near(one('XAUUSD', 'USD', 1, { pipOf: { XAUUSD: 0.01 } }), 1); near(one('XAUUSD', 'USD', 1, { pipOf: { XAUUSD: 1 } }), 100); near(one('GER40', 'INR', 1, { rates: { EURINR: { v: 100, t: 0 } } }), 100); near(one('EURGBP', 'USD', 1, { rates: { GBPUSD: { v: 1.25, t: 0 } } }), 12.5);
});
test('every market in every currency matches separate Python sums', () => {
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, cases = [], got = [];
  for (const m of Object.values(P.LIST)) for (const acct of I.PAIR_ORDER) for (const pip of P.pipSizes(m)) for (let k = 0; k < 6; k++) {
    const set = S({ acct, pipOf: { [m.sym]: pip } }), s = P.spec(m.sym, set), start = m.group === 'Forex' ? P.num(I.estimatedRates()[m.sym].v) : 100, lots = [0.01, 0.07, 0.1, 1, 2.35, 50][k], dir = k % 2 ? 1 : -1;
    const from = Number((start * (0.95 + rnd() * 0.1)).toFixed(m.digits)), to = Number((start * (0.95 + rnd() * 0.1)).toFixed(m.digits)), b = P.between(s, set, lots, dir, from, to, 0);
    cases.push({ quote: m.quote, base: m.base, acct, contract: m.contract, pip, lots, from, to, dir }); got.push([P.pipValue(s, lots, P.rate(m.quote, set, 0).rate), b.pips, b.money]);
  }
  const want = JSON.parse(execFileSync('python3', [path.join(__dirname, 'check.py')], { input: JSON.stringify({ perUSD: I.DEFAULT_RATES.perUSD, order: I.PAIR_ORDER, cases }), maxBuffer: 1e8 }));
  assert.ok(cases.length === 5880); want.forEach((w, i) => w.forEach((v, j) => near(got[i][j], v, JSON.stringify(cases[i]) + ' #' + j)));
});
test('pip size changes the count, never the money', () => {
  for (const m of Object.values(P.LIST)) { const r = P.pipSizes(m).map((pip) => { const set = S({ pipOf: { [m.sym]: pip } }); return P.between(P.spec(m.sym, set), set, 1, 1, 100, 103, 0); }); r.forEach((x) => near(x.money, r[0].money)); if (r[1]) near(r[0].pips, r[1].pips * 10); }
});
test('pips to money and back', () => { for (const m of Object.values(P.LIST)) { const s = P.spec(m.sym, S({})), v = P.pipValue(s, 0.37, 1.23); near(P.pipsFor(s, 0.37, 1.23, v * 42.5), 42.5); } });
test('buy and sell are opposite, same price is zero', () => { const set = S({}), s = P.spec('XAUUSD', set); assert.equal(P.between(s, set, 1, 1, 2650, 2653.3, 0).pips, 33); assert.equal(P.between(s, set, 1, -1, 2650, 2653.3, 0).money, -330); near(P.between(s, set, 1, 1, 2650, 2650, 0).money, 0); });
test('converts at the exit price when the account is the base currency', () => { const set = S({}), s = P.spec('USDJPY', set), r = P.between(s, set, 1, 1, 150, 151, 0); near(r.money, 100000 / 151); assert.ok(r.usesPrice); });
test('a closed trade gives the lot size back', () => {
  for (const c of [1, 10, 100, 5000, 100000, 0.1, 25]) for (const res of [1, -1]) near(P.lotFrom(0.5, 100, 103, res * 3 * 0.5 * c, 1), c);
  near(P.lotFrom(0.1, 2650, 2660, 99.6, 1), 100); assert.equal(P.lotFrom(1, 100, 110, 370, 1), 37); for (const bad of [[0, 1, 2, 3, 1], [1, 1, 1, 3, 1], [1, 1, 2, 0, 1], [1, 1, 2, NaN, 1], [1, -1, 2, 3, 1]]) assert.ok(Number.isNaN(P.lotFrom(...bad)));
});
test('typed rates replace the stored ones and go old after a week', () => { const s = S({ acct: 'EUR', rates: { EURUSD: { v: 1.1, t: 0 } } }); near(P.rate('USD', s, 0).rate, 1 / 1.1); assert.equal(P.rate('USD', s, 6 * 864e5).old, false); assert.equal(P.rate('USD', s, 8 * 864e5).old, true); assert.equal(P.rate('JPY', s, 0).est, true); });
test('reads numbers people type', () => {
  for (const [t, v] of [['1,000', 1000], ['1.0850', 1.085], ['1,0850', 1.085], ['0,01', 0.01], ['1.234,56', 1234.56], ['5,00,000', 500000], ['$2,650.50', 2650.5], ['-100', -100], ['\u2212100', -100], ['.5', 0.5]]) assert.equal(P.num(t), v, t);
  for (const t of ['', 'abc', '1e9', '1.2.3', '--1', '1/2', null, undefined, '9'.repeat(30)]) assert.ok(Number.isNaN(P.num(t)), String(t));
});
test('marks the right digit', () => { assert.deepEqual(P.mark(1.08453, 0.0001, 5), ['1.084', '5', '3']); assert.deepEqual(P.mark(154.823, 0.01, 3), ['154.8', '2', '3']); assert.deepEqual(P.mark(2650.55, 0.1, 2), ['2650.', '5', '5']); assert.deepEqual(P.mark(21420.5, 1, 2), ['2142', '0', '.50']); assert.deepEqual(P.mark(0.5, 10, 2), ['0.50', '', '']); });
test('damaged saved data is repaired', () => {
  const d = P.clean(null); for (const v of [undefined, 5, 'x', [], {}, { sym: '__proto__', acct: 'XXX', lots: '-1', rates: { EURUSD: { v: -1, t: 0 }, X: 1, USDJPY: null }, pipOf: { XAUUSD: 7, constructor: 1 }, contract: { XAUUSD: Infinity, US100: '10' }, checked: { US100: 1 } }]) assert.deepEqual(P.clean(v), d);
  const good = { sym: 'XAUUSD', acct: 'INR', lots: '0.5', rates: { USDINR: { v: 90, t: 5 } }, pipOf: { XAUUSD: 0.01 }, contract: { US100: 10 }, checked: { US100: true } }; assert.deepEqual(P.clean(JSON.parse(JSON.stringify(good))), good);
});
