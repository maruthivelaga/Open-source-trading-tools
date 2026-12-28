/* Random and hostile input. Nothing here may crash, freeze, return NaN, or risk more than allowed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../extension/engine.js');
const I = require('../extension/instruments.js');

// Repeatable random numbers, so a failure can be reproduced.
let seed = 20261227;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + rnd() * (b - a);
const RATES = I.estimatedRates(), SYMS = Object.values(I.INSTRUMENTS), CCY = Object.keys(I.CURRENCIES);

test('300,000 random valid trades obey every limit', () => {
  let sized = 0, capped = 0, maxed = 0;
  for (let i = 0; i < 300000; i++) {
    const step = pick([0.01, 0.001, 0.1, 1]);
    const inst = { ...pick(SYMS), step, min: step * pick([1, 1, 5, 10]), max: pick([0, 0, 5, 50, 100]) || undefined };
    if (rnd() < 0.3) inst.contract *= pick([0.1, 10, 100]);
    const entry = 10 ** between(-1, 5), dist = entry * 10 ** between(-4, -1.05), side = pick([1, -1]);
    const account = { balance: String(10 ** between(2, 7)), dailyPct: pick(['', '3', '5']), dailyOf: 'start', maxPct: '10', maxType: pick(['none', 'static', 'trailing', 'trailing-lock']), buffer: pick(['0', '5', '10']) };
    account.initial = account.balance; account.todayPL = String(-E.num(account.balance) * between(0, 0.06));
    const r = E.plan({ inst, acct: pick(CCY), account, riskMode: 'pct', risk: String(between(0.05, 5)), mode: 'price', draft: { entry: String(entry), sl: String(entry - side * dist), tp: String(entry + side * dist * 2) }, spread: String(between(0, 3)), commission: String(between(0, 10)), rates: RATES });
    if (!r.ok) { assert.ok(r.problem); assert.equal(r.lots, 0); continue; }
    sized++; if (r.cappedBy) capped++; if (r.maxedFrom) maxed++;
    assert.ok(r.risk <= r.planned * (1 + 1e-6) && r.risk <= r.budget * (1 + 1e-6), 'over risk');
    if (r.limits.tightest) assert.ok(r.risk <= r.limits.tightest.left * (1 + 1e-6), 'over limit');
    assert.ok(r.lots >= inst.min - 1e-9 && (!inst.max || r.lots <= inst.max + 1e-9), 'outside broker lots');
    const steps = r.lots / step; assert.ok(Math.abs(steps - Math.round(steps)) < 1e-4, 'not on lot step');
    if (!r.maxedFrom) assert.ok((r.lots + step) * r.lossPerLot > r.budget * (1 - 1e-6), 'could be larger');
    for (const v of [r.risk, r.riskPct, r.breakEven, r.unused, r.units, r.streakEquity]) assert.ok(Number.isFinite(v), 'not a number');
  }
  assert.ok(sized > 100000 && capped > 5000 && maxed > 5000, [sized, capped, maxed].join());
});
test('exact answers are not rounded one step too low', () => {
  for (let n = 1; n <= 20000; n++) { // risk chosen so the right answer is exactly n × 0.01 lots
    const r = E.plan({ inst: I.INSTRUMENTS.XAUUSD, acct: 'USD', account: { balance: '100000000', maxType: 'none' }, riskMode: 'money', risk: String(n * 10), mode: 'pips', draft: { slPips: '100' }, rates: {} });
    assert.equal(r.lots, n / 100);
  }
});
test('garbage in any field never crashes or gives a false size', () => {
  const junk = ['', ' ', 'abc', '-5', '0', '1e9', '٣', '1.2.3', ',', '.', '--', 'NaN', 'Infinity', '9'.repeat(400), '0.0000000001', null, undefined, '<b>1</b>', '1/0', '1,2,3', '$', '1 000', '100', '1.5', '2650'];
  for (let i = 0; i < 100000; i++) {
    const j = () => pick(junk);
    const o = { inst: { ...pick(SYMS), contract: pick([100, NaN, 0, -1]), max: pick([undefined, 50, NaN, 0]) }, acct: pick(CCY), account: { balance: j(), todayPL: j(), initial: j(), dailyPct: j(), dailyOf: pick(['start', 'initial']), maxPct: j(), maxType: pick(['none', 'static', 'trailing']), buffer: j(), peak: j() },
      riskMode: pick(['pct', 'money']), risk: j(), mode: pick(['price', 'pips', 'points', 'pct', 'amount', 'atr']), draft: { dir: pick(['long', 'short']), entry: j(), sl: j(), tp: j(), slPips: j(), tpPips: j(), slPts: j(), tpPts: j(), slPct: j(), tpPct: j(), lotsAmt: j(), slAmt: j(), tpAmt: j(), atr: j(), mult: j(), tpR: j() }, spread: j(), commission: j(), rates: pick([RATES, {}, { USDJPY: { v: 'x' } }]), override: rnd() < 0.3 };
    const r = E.plan(o);
    if (r.ok) assert.ok(Number.isFinite(r.lots) && r.lots > 0 && Number.isFinite(r.risk) && r.risk > 0 && r.risk <= r.budget * (1 + 1e-6)); else assert.equal(r.lots, 0);
    const s = E.scaleIn({ inst: pick(SYMS), acct: pick(CCY), equity: E.num(j()), dir: pick(['long', 'short']), legs: [{ price: j(), lots: j() }, { price: j(), lots: j() }], sl: j(), tp: j(), spread: j(), commission: j(), rates: RATES });
    if (s.ok) assert.ok(Number.isFinite(s.avg) && s.avg > 0);
    const c = E.calibrate({ inst: pick(SYMS), acct: pick(CCY), lots: j(), distance: j(), profit: j(), rates: RATES });
    if (c.ok) assert.ok(Number.isFinite(c.contract) && c.contract > 0);
  }
});
test('20,000 scrambled messages and very long text parse quickly', () => {
  const bits = ['BUY', 'sell', 'GOLD', 'XAU/USD', 'EURUSD', 'link', 'SL', 'TP', 'TP1', 'TP2:', 'stop', 'loss', '2650', '2,650.5', '1.0850', '.32', '-', '–', '/', '\n', '🔥', '1️⃣', '@', 'pips', '30', '%', '0.5', 'lots', '(', ')', '$', '\\', '[', '*', 'entry', '1:', 'to', ','];
  for (let i = 0; i < 20000; i++) {
    const r = E.parseSignal(Array.from({ length: Math.floor(between(0, 25)) }, () => pick(bits)).join(pick([' ', '', '  '])), I.INSTRUMENTS, I.ALIASES);
    for (const k of ['entry', 'sl', 'tp', 'slPips', 'tpPips']) assert.ok(r[k] === null || (Number.isFinite(r[k]) && r[k] > 0), k);
  }
  for (const s of ['TP 2650 ', 'SL ', '1,000,', 'BUY GOLD 2650-2653 ', ' ', '9', 'TP1', 'EUR USD ', '- ']) {
    const t0 = performance.now(); E.parseSignal(s.repeat(5000), I.INSTRUMENTS, I.ALIASES);
    assert.ok(performance.now() - t0 < 1500, JSON.stringify(s) + ' took ' + Math.round(performance.now() - t0) + ' ms');
  }
});
test('broker minimum and maximum lot', () => {
  const go = (x, risk) => E.plan({ inst: { ...I.INSTRUMENTS.EURUSD, ...x }, acct: 'USD', account: { balance: '10000000', maxType: 'none' }, riskMode: 'money', risk, mode: 'pips', draft: { slPips: '20' }, rates: {} });
  const m = go({ max: 50 }, '15000'); assert.equal(m.lots, 50); assert.equal(m.maxedFrom, 75); assert.equal(Math.round(m.risk), 10000); assert.equal(Math.round(m.unused), 5000);
  assert.equal(go({ max: 50 }, '10000').maxedFrom, undefined);
  assert.match(go({ min: 0.1 }, '15').problem, /Too small/); assert.equal(go({ min: 0.1 }, '30').lots, 0.15);
  assert.equal(go({ min: 1, max: 0.5 }, '500').invalid, true);
});
