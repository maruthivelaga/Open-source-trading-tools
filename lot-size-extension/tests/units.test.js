/* The same trade entered by price, pips, points, % and amount must give the same answer. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../extension/engine.js');
const I = require('../extension/instruments.js');
const RATES = I.estimatedRates();
const PRICE = { JPY: 160, Metals: 3000, Indices: 20000, Energy: 70, Crypto: 500 };
const near = (a, b, rel, what) => assert.ok(Math.abs(a - b) <= rel * Math.max(1e-9, Math.abs(b)), `${what}: ${a} vs ${b}`);

test('every market, account currency, side and cost setting', () => {
  let n = 0;
  for (const inst of Object.values(I.INSTRUMENTS)) for (const acct of Object.keys(I.CURRENCIES)) for (const side of ['long', 'short']) for (const [spread, commission] of [['0', '0'], ['1.2', '6']]) {
    const what = [inst.sym, acct, side, spread].join(' ');
    const entry = (inst.quote === 'JPY' && inst.base ? PRICE.JPY : PRICE[inst.group]) || 1.25, dist = entry * 0.004, s = side === 'long' ? 1 : -1;
    const go = (mode, d) => E.plan({ inst, acct, account: { balance: '50000000', maxType: 'none' }, riskMode: 'pct', risk: '1', mode, draft: { dir: side, entry: String(entry), ...d }, spread, commission, rates: RATES });
    const a = go('price', { sl: String(entry - s * dist), tp: String(entry + s * 2 * dist) });
    assert.ok(a.ok, what);
    const same = (r, m, tol = 1e-6) => { assert.ok(r.ok, what + ' ' + m + ' ' + r.problem); near(r.lots, a.lots, 1e-3, what + m + ' lots'); near(r.slPrice, a.slPrice, tol, what + m + ' stop'); near(r.risk, a.risk, 1e-3, what + m + ' risk'); if (m === 'amount' && a.tp.net <= 0) { assert.equal(r.tp, null, what + ' no profit goal'); return; } near(r.tp.price, a.tp.price, tol, what + m + ' target'); near(r.tp.net, a.tp.net, 1e-3, what + m + ' profit'); };
    const pt = inst.point || inst.pip;
    same(go('pips', { slPips: String(dist / inst.pip), tpPips: String((2 * dist) / inst.pip) }), 'pips');
    same(go('points', { slPts: String(dist / pt), tpPts: String((2 * dist) / pt) }), 'points');
    same(go('pct', { slPct: '0.4', tpPct: '0.8' }), 'pct');
    const m = go('amount', { lotsAmt: a.lots.toFixed(2), slAmt: String(a.risk), tpAmt: String(a.tp.net) });
    same(m, 'amount'); assert.ok(m.risk <= a.risk * (1 + 1e-7)); assert.equal(m.lots, a.lots, what + ' keeps the lot size typed');
    n++;
  }
  assert.ok(n > 1500, String(n));
});
test('known answers', () => {
  const go = (sym, mode, draft, x) => E.plan({ inst: I.INSTRUMENTS[sym], acct: 'USD', account: { balance: '10000', maxType: 'none' }, riskMode: 'pct', risk: '1', mode, draft, rates: RATES, ...x });
  assert.equal(go('EURUSD', 'points', { slPts: '200' }).lots, 0.5); // 200 points = 20 pips
  assert.equal(go('XAUUSD', 'points', { slPts: '1000' }).lots, 0.1); // $10
  assert.equal(go('US100', 'points', { slPts: '50' }).lots, 2);
  assert.equal(go('BTCUSD', 'pct', { entry: '100000', slPct: '2' }).lots, 0.05); // $2,000 move
  const r = go('XAUUSD', 'amount', { dir: 'long', entry: '2650', lotsAmt: '0.10', slAmt: '50', tpAmt: '150' });
  assert.equal(r.lots, 0.1); near(r.slPrice, 2645, 1e-9, 'stop'); near(r.tp.price, 2665, 1e-9, 'target');
  const c = go('EURUSD', 'amount', { dir: 'short', entry: '1.1', lotsAmt: '1', slAmt: '122' }, { spread: '1.5', commission: '7' });
  near(c.slPrice, 1.101, 1e-9, 'costs come out of the amount');
});
test('mistakes get a clear message, not a number', () => {
  const go = (mode, draft, x) => E.plan({ inst: { ...I.INSTRUMENTS.EURUSD, max: 50 }, acct: 'USD', account: { balance: '10000', maxType: 'none' }, riskMode: 'pct', risk: '1', mode, draft, rates: RATES, ...x });
  for (const [m, d, f] of [['points', {}, 'slPts'], ['pct', { entry: '1.1' }, 'slPct'], ['pct', { slPct: '1' }, 'entry'], ['pct', { entry: '1.1', slPct: '100' }, 'slPct'], ['amount', {}, 'lotsAmt'], ['amount', { lotsAmt: '1' }, 'slAmt'], ['amount', { lotsAmt: '0.001', slAmt: '5' }, 'lotsAmt'], ['amount', { lotsAmt: '0.155', slAmt: '5' }, 'lotsAmt'], ['amount', { lotsAmt: '60', slAmt: '5' }, 'lotsAmt']]) {
    const r = go(m, d); assert.equal(r.ok, false); assert.equal(r.field, f, m + JSON.stringify(d)); assert.equal(r.lots, 0);
  }
  assert.match(go('amount', { lotsAmt: '1', slAmt: '5' }, { commission: '7' }).problem, /already cost/);
});
test('account limits still apply in amount mode', () => {
  const r = E.plan({ inst: I.INSTRUMENTS.EURUSD, acct: 'USD', account: { balance: '10000', dailyPct: '5', dailyOf: 'start', maxType: 'none', todayPL: '-400', buffer: '0' }, riskMode: 'pct', risk: '1', mode: 'amount', draft: { entry: '1.1', lotsAmt: '1', slAmt: '200' }, rates: RATES });
  assert.equal(r.cappedBy, 'daily'); assert.equal(r.lots, 0.5); assert.ok(r.risk <= 100.0001);
});
test('pasted pips and points are told apart', () => {
  const p = (s) => E.parseSignal(s, I.INSTRUMENTS, I.ALIASES);
  let r = p('EURUSD buy 1.1000 sl 200 points tp 40 pips'); assert.deepEqual([r.slPips, r.slUnit, r.tpPips, r.tpUnit], [200, 'points', 40, 'pips']);
  r = p('US30 sell 44000 sl 100 pts'); assert.equal(r.slUnit, 'points');
  r = p('EU buy 1.1 sl 20 pips'); assert.equal(r.slUnit, 'pips');
});
