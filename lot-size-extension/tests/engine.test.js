const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../extension/engine.js');
const I = require('../extension/instruments.js');
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const acc = (o) => ({ balance: '10000', todayPL: '', dailyPct: '', maxType: 'none', buffer: 0, ...o });
const plan = (sym, o) => E.plan({ inst: I.INSTRUMENTS[sym], acct: 'USD', account: acc(), riskMode: 'pct', risk: '1', mode: 'price', draft: {}, rates: {}, ...o });

test('number parsing', () => {
  for (const [s, v] of [['10,000', 10000], ['1.0850', 1.085], ['1,0850', 1.085], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['5,00,000', 500000], ['0,125', 0.125], ['$5000', 5000], ['-50', -50]]) near(E.num(s), v);
  for (const s of ['', 'abc', '1.2.3', null]) assert.ok(Number.isNaN(E.num(s)));
});
test('EURUSD 20 pips, 1% of 10k = 0.50 lots', () => {
  const r = plan('EURUSD', { mode: 'pips', draft: { slPips: '20' } });
  assert.equal(r.lots, 0.5); near(r.risk, 100, 1e-6);
  near(r.targets[1].net, 200, 1e-6);
});
test('gold $10 stop, 100 oz', () => {
  const r = plan('XAUUSD', { draft: { entry: '2650', sl: '2640', tp: '2670' } });
  assert.equal(r.lots, 0.1); near(r.risk, 100); near(r.tp.net, 200); near(r.tp.rr, 2); assert.equal(r.dir, 1);
});
test('costs lower the size and never exceed the budget', () => {
  const r = plan('EURUSD', { draft: { entry: '1.1000', sl: '1.0980' }, spread: '1', commission: '7' });
  assert.equal(r.lots, 0.46); // 100 / (200 + 10 + 7)
  assert.ok(r.risk <= 100);
  near(r.breakEven, 1.1 + 0.0001 + 0.00007, 1e-9);
  assert.equal(plan('EURUSD', { draft: { entry: '1.1', sl: '1.098' }, spread: '1', spreadIncluded: true, commission: '7' }).lots, 0.48);
});
test('risk never exceeds budget across many random trades', () => {
  let n = 0;
  for (let i = 0; i < 20000; i++) {
    const entry = 1 + Math.random(), dist = 0.0003 + Math.random() * 0.02;
    const r = plan('EURUSD', { risk: String(0.1 + Math.random() * 3), draft: { entry: String(entry), sl: String(entry - (Math.random() < 0.5 ? -1 : 1) * dist) }, spread: '1.2', commission: '6' });
    if (r.ok) { n++; assert.ok(r.risk <= r.budget * (1 + 1e-7)); assert.ok(r.budget - r.risk <= 0.01 * r.lossPerLot * (1 + 1e-6)); }
  }
  assert.ok(n > 15000);
});
test('USDJPY converts at the stop price', () => {
  const r = plan('USDJPY', { draft: { entry: '150', sl: '149.5' } });
  near(r.lossPerLot, (0.5 * 100000) / 149.5); assert.equal(r.lots, 0.29);
  assert.equal(plan('USDJPY', { mode: 'pips', draft: { slPips: '50' } }).needs, 'price');
});
test('crosses need a market-convention rate', () => {
  assert.equal(plan('EURGBP', { mode: 'pips', draft: { slPips: '20' } }).needs, 'GBPUSD');
  near(plan('EURGBP', { mode: 'pips', draft: { slPips: '20' }, rates: { GBPUSD: { v: '1.25' } } }).lossPerLot, 250);
  assert.equal(plan('GBPJPY', { mode: 'pips', draft: { slPips: '20' } }).needs, 'USDJPY');
  near(plan('GBPJPY', { mode: 'pips', draft: { slPips: '20' }, rates: { USDJPY: { v: '160' } } }).lossPerLot, 125);
  near(E.plan({ inst: I.INSTRUMENTS.XAUUSD, acct: 'INR', account: acc({ balance: '500000' }), riskMode: 'pct', risk: '1', mode: 'price', draft: { entry: '2650', sl: '2640' }, rates: { USDINR: { v: '85' } } }).lossPerLot, 85000);
});
test('short trades, wrong-side TP, ATR mode', () => {
  const s = plan('XAUUSD', { draft: { entry: '2650', sl: '2660', tp: '2670' } });
  assert.equal(s.dir, -1); assert.equal(s.tp, null); assert.equal(s.notes[0].field, 'tp');
  const a = plan('XAUUSD', { mode: 'atr', draft: { atr: '8', mult: '1.5', dir: 'short', entry: '2650', tpR: '2' } });
  near(a.slPrice, 2662); near(a.tp.price, 2626); assert.equal(a.lots, 0.08);
});
test('too small and minimum size', () => {
  const r = plan('XAUUSD', { risk: '0.05', draft: { entry: '2650', sl: '2640' } });
  assert.equal(r.ok, false); near(r.minLoss, 10);
});
test('static, trailing and locked maximum loss', () => {
  const b = { balance: '104000', initial: '100000', dailyPct: '3', dailyOf: 'initial', maxPct: '10' };
  near(E.limits({ ...b, maxType: 'static' }).max.floor, 90000);
  near(E.limits({ ...b, maxType: 'trailing', peak: 106000 }).max.floor, 96000);
  near(E.limits({ ...b, maxType: 'trailing-lock', peak: 115000 }).max.floor, 100000);
  const l = E.limits({ ...b, maxType: 'static', todayPL: '-1000' });
  near(l.daily.left, 2000); near(l.daily.floor, 101000); assert.equal(l.tightest.name, 'daily');
});
test('account limit caps size, keeps buffer, then stops trading', () => {
  const a = (t) => acc({ balance: '100000', initial: '100000', dailyPct: '5', dailyOf: 'initial', maxPct: '10', maxType: 'static', buffer: 10, todayPL: t });
  const d = { mode: 'pips', draft: { slPips: '20' } };
  const r = plan('EURUSD', { ...d, account: a('-4500') });
  assert.equal(r.cappedBy, 'daily'); near(r.budget, 450); assert.ok(r.risk <= 450);
  assert.equal(plan('EURUSD', { ...d, account: a('0') }).cappedBy, null);
  assert.equal(plan('EURUSD', { ...d, account: a('-5000') }).stopTrading, true);
});
test('three-loss streak', () => {
  near(plan('EURUSD', { mode: 'pips', draft: { slPips: '20' } }).streakEquity, 9702.99, 0.001);
});
test('scale-in average, total risk, fit', () => {
  const o = { inst: I.INSTRUMENTS.XAUUSD, acct: 'USD', equity: 10000, dir: 'long', legs: [{ price: '2650', lots: '0.1' }, { price: '2640', lots: '0.3' }, { price: '', lots: '' }], sl: '2630', tp: '2662.5', rates: {} };
  const r = E.scaleIn(o);
  near(r.avg, 2642.5); near(r.lots, 0.4); near(r.risk, 500); near(r.steps[0], 200); near(r.tp, 800); near(r.rr, 1.6);
  assert.deepEqual(E.fitLegs(o, 250), [0.05, 0.15, null]);
  assert.match(E.scaleIn({ ...o, sl: '2645' }).problem, /below/);
});
test('broker check from lots, distance and profit', () => {
  const c = (sym, lots, distance, profit, acct = 'USD', rates = {}) => E.calibrate({ inst: I.INSTRUMENTS[sym], acct, lots, distance, profit, rates });
  assert.equal(c('US100', '0.5', '50.5', '252.50').contract, 10);
  assert.equal(c('US100', '0.5', '21000 - 21050.5', '252.50').contract, 10);
  assert.equal(c('XAUUSD', '0.02', '-6.79', '-13.58').contract, 100);
  assert.equal(c('USDJPY', '0.1', '150-150.5', '33.22').contract, 100000);
  assert.equal(c('USDJPY', '0.1', '0.5', '32.10', 'USD', { USDJPY: { v: '161.95', est: true } }).contract, 100000); // rate drift
  assert.equal(c('GER40', '1', '40', '41.90', 'USD', { EURUSD: { v: '1.05' } }).contract, 1);
  assert.equal(c('GER40', '1', '40', '42').needs, 'EURUSD');
  assert.match(c('EURUSD', '1', '20', '200').problem, /looks like pips.*0\.0020/i);
  assert.equal(c('XAUUSD', '1', '100', '1000').maybePips, true);
  assert.equal(c('US100', '1', '0', '5').ok, false);
  assert.equal(c('US100', '', '5', '5').ok, false);
});
test('smart paste: real-world formats', () => {
  const p = (s) => E.parseSignal(s, I.INSTRUMENTS, I.ALIASES);
  const has = (s, o) => { const r = p(s); for (const k in o) assert.deepEqual(r[k], o[k], `${JSON.stringify(s)} -> ${k}: ${JSON.stringify(r[k])}`); };
  has('XAUUSD buy 2650 sl 2640 tp 2670', { sym: 'XAUUSD', dir: 'long', entry: 2650, sl: 2640, tp: 2670, zone: null });
  has('GOLD BUY NOW 2650-2653\nSL: 2640\nTP1: 2660\nTP2: 2670', { sym: 'XAUUSD', entry: 2653, zone: [2650, 2653], sl: 2640, tp: 2660, tps: [2660, 2670] });
  has('gold sell zone 2650 - 2653 sl 2660 TP1 2640 TP2 2625 TP3 2600', { dir: 'short', entry: 2650, zone: [2650, 2653], sl: 2660, tps: [2640, 2625, 2600] });
  has('Sell Limit EUR/USD @ 1.0850 stop loss 1.0880 target 1.0790', { sym: 'EURUSD', dir: 'short', entry: 1.085, sl: 1.088, tp: 1.079 });
  has('BUY STOP NAS100 21,050.5 SL 21,000 TP 21,200', { sym: 'US100', entry: 21050.5, sl: 21000, tp: 21200 });
  has('US30 short 44000 sl 44100', { sym: 'US30', dir: 'short', entry: 44000, sl: 44100, tp: null });
  has('GBPJPY.m long 190.50 sl 30 pips tp 60 pips risk 1%', { sym: 'GBPJPY', entry: 190.5, slPips: 30, tpPips: 60, sl: null });
  has('XAUUSDm sell 2650-53 sl2660 tp2630', { sym: 'XAUUSD', entry: 2650, sl: 2660, tp: 2630 });
  for (const [a, s] of [['NAS', 'US100'], ['NASDAQ', 'US100'], ['USTEC', 'US100'], ['US 100', 'US100'], ['DOW', 'US30'], ['DJ30', 'US30'], ['US 30', 'US30']]) has(a + ' buy 21000 sl 20900', { sym: s, entry: 21000, sl: 20900 });
  has('GU long 1.2700 sl 1.2670', { sym: 'GBPUSD', entry: 1.27, sl: 1.267 });
  has('EU short 1.0850 SL 1.0870', { sym: 'EURUSD' });
  has('UJ buy 155.20 sl 154.80 tp 156', { sym: 'USDJPY', entry: 155.2, sl: 154.8, tp: 156 });
  has('EU session idea: GOLD buy 2650 sl 2640', { sym: 'XAUUSD' });
  has('🔥 #XAUUSD 🔥\n\n🟢 BUY @ 2650 / 2647\n\n🛑 SL ➡️ 2640\n✅ TP1️⃣ 2660\n✅ TP2️⃣ 2675\n✅ TP3️⃣ OPEN', { sym: 'XAUUSD', dir: 'long', entry: 2650, zone: [2647, 2650], sl: 2640, tps: [2660, 2675] });
  has('𝗚𝗢𝗟𝗗 𝗕𝗨𝗬 2650 𝗦𝗟 2640 𝗧𝗣 2660', { sym: 'XAUUSD', dir: 'long', entry: 2650, sl: 2640, tp: 2660 });
  has('**XAU USD** Sell now\nEntry: 2650\nStop-Loss: 2658\nTake Profit 1: 2640\nTake Profit 2: 2630', { sym: 'XAUUSD', dir: 'short', entry: 2650, sl: 2658, tps: [2640, 2630] });
  has('BTC/USDT LONG 10x\nEntry 1: 97,500\nEntry 2: 96,800\nTargets: 98,500 - 99,900 - 102,000\nSL: 95,900', { sym: 'BTCUSD', entry: 97500, sl: 95900, tps: [98500, 99900, 102000] });
  has('Signal #12 EURUSD buy 1.0850 tp 1.0880/1.0900 sl 1.0830 0.5 lots', { entry: 1.085, sl: 1.083, tps: [1.088, 1.09] });
  has('sell gold between 2650 and 2653, stop 2660, targets 2640 & 2630', { entry: 2650, zone: [2650, 2653], sl: 2660, tps: [2640, 2630] });
  has('EURUSD buy 1,0850 sl 1,0830 tp 1,0900', { entry: 1.085, sl: 1.083, tp: 1.09 });
  has('SL 2640 TP 2670 BUY GOLD 2650', { dir: 'long', entry: 2650, sl: 2640, tp: 2670 });
  has('Gold buy 2650 SL:\n2640\nTP:\n2660', { entry: 2650, sl: 2640, tp: 2660 });
  has('M15 GOLD buy 2650 sl 2640', { entry: 2650 });
  has('gold buy 2650 sl 40 tp 60', { entry: 2650, sl: null, tp: null, unclear: ['stop loss 40', 'take profit 60'] });
  assert.equal(p('XAUUSD buy 2650 sl 2660').conflict, true);
  const none = p('hello there, great call today');
  assert.equal(none.sym || none.entry || none.sl, null);
});
test('estimated rates keep cross pairs working offline and are flagged', () => {
  const rates = I.estimatedRates();
  assert.equal(rates.USDJPY.v, '161.95'); assert.equal(rates.USDCAD.v, '1.4364'); near(E.num(rates.EURUSD.v), 1 / 0.93502, 1e-4);
  const d = { mode: 'pips', draft: { slPips: '20' }, rates };
  for (const s of ['USDJPY', 'USDCAD', 'EURGBP', 'GBPJPY', 'GER40']) { const r = plan(s, d); assert.equal(r.ok, true, s); assert.ok(r.estimated, s); }
  near(plan('EURGBP', d).lossPerLot, 20 * 10 / 0.78278, 0.02);
  assert.equal(plan('USDJPY', { draft: { entry: '150', sl: '149' }, rates }).estimated, null); // own price beats the estimate
  assert.equal(plan('EURUSD', d).estimated, null);
  for (const acct of Object.keys(I.CURRENCIES)) for (const s of Object.keys(I.INSTRUMENTS)) {
    const r = E.plan({ inst: I.INSTRUMENTS[s], acct, account: acc({ balance: '10000000' }), riskMode: 'pct', risk: '1', mode: 'pips', draft: { slPips: '20' }, rates });
    assert.equal(r.ok, true, acct + ' ' + s); assert.ok(r.risk <= r.budget * 1.0000001);
  }
});
test('override lifts the limit but still reports it', () => {
  const account = acc({ balance: '10000', dailyPct: '5', dailyOf: 'start', buffer: 0, todayPL: '-440' }); // $60 left
  const o = { mode: 'pips', draft: { slPips: '20' }, account, riskMode: 'money', risk: '100' };
  const on = plan('EURUSD', o), off = plan('EURUSD', { ...o, override: true });
  assert.equal(on.lots, 0.3); near(on.reducedPct, 40); assert.equal(on.fullLots, 0.5);
  assert.equal(off.lots, 0.5); assert.equal(off.cappedBy, null); assert.equal(off.overLimit, true); near(off.excess, 40);
  const gone = { ...o, account: { ...account, todayPL: '-500' } };
  assert.equal(plan('EURUSD', gone).stopTrading, true);
  const r = plan('EURUSD', { ...gone, override: true }); assert.equal(r.ok, true); assert.equal(r.lossesLeft, 0); near(r.excess, 100);
});
test('trading day and rollover', () => {
  const at = (s) => new Date(s);
  assert.equal(E.dayKey('cet', at('2026-01-10T22:30:00Z')), '2026-01-10');
  assert.equal(E.dayKey('cet', at('2026-01-10T23:30:00Z')), '2026-01-11');
  assert.equal(E.dayKey('ny5', at('2026-07-10T20:59:00Z')), '2026-07-10');
  assert.equal(E.dayKey('ny5', at('2026-07-10T21:01:00Z')), '2026-07-11');
  const a = E.rollDay({ reset: 'utc', day: '2026-01-09', balance: '10000', todayPL: '-200', peak: 10100 }, at('2026-01-10T01:00:00Z'));
  assert.equal(a.balance, '9800'); assert.equal(a.todayPL, ''); assert.equal(a.peak, 10100);
});
test('csv is escaped and safe', () => {
  assert.equal(E.toCSV([['a,b', 'x"y', -5, NaN, '=SUM(A1)']]), '"a,b","x""y",-5,,\'=SUM(A1)');
});

/* ===== Acceptance cases supplied by the product owner ===== */
const sig = (s) => E.parseSignal(s, I.INSTRUMENTS, I.ALIASES);
const SIGNALS = [
  ['GOLD BUY NOW 2650-2653 SL 2640 TP1 2665 TP2 2680', 'XAUUSD', 'long', 2653, 2640, 2665],
  ['SELL XAU/USD @ 2685.50 | Stop Loss: 2692.00 | Target: 2665.00', 'XAUUSD', 'short', 2685.5, 2692, 2665],
  ['NAS100 LONG 21420 sl 21370 tp 21570', 'US100', 'long', 21420, 21370, 21570],
  ['Short USTEC at 21500, SL 21560, TP1 21400, TP2 21300', 'US100', 'short', 21500, 21560, 21400],
  ['GU SELL 1.2710 SL 1.2745 TP 1.2620', 'GBPUSD', 'short', 1.271, 1.2745, 1.262],
  ['USDJPY BUY 154.800 SL 154.300 TP 155.800', 'USDJPY', 'long', 154.8, 154.3, 155.8],
  ['DOW JONES / US30 BUY 43800 - 43850 SL: 43650 TP: 44250', 'US30', 'long', 43850, 43650, 44250],
  ['🔥 VIP SIGNAL 🔥\nPair: GBP/JPY\nAction: SELL LIMIT\nEntry: 195.40\nSL: 196.00\nTP: 194.00', 'GBPJPY', 'short', 195.4, 196, 194],
  ['🔥 VIP SIGNAL 🔥\\nPair: GBP/JPY\\nAction: SELL LIMIT\\nEntry: 195.40\\nSL: 196.00\\nTP: 194.00', 'GBPJPY', 'short', 195.4, 196, 194],
  ['BTCUSD LONG 96500 SL 95000 TP 101000', 'BTCUSD', 'long', 96500, 95000, 101000],
  ['GER40 (DAX) BUY 19950 SL 19900 TP 20100', 'GER40', 'long', 19950, 19900, 20100],
  ['XAUUSD BUY 2650 SL 2645 (No TP given)', 'XAUUSD', 'long', 2650, 2645, null]
];
SIGNALS.forEach(([s, sym, dir, entry, sl, tp]) => test('signal: ' + s.slice(0, 40).replace(/\n/g, ' '), () => {
  const r = sig(s);
  assert.deepEqual([r.sym, r.dir, r.entry, r.sl, r.tp], [sym, dir, entry, sl, tp]);
  const p = plan(sym, { draft: { entry: String(entry), sl: String(sl), tp: tp ? String(tp) : '', stated: dir }, account: acc({ balance: '100000' }), rates: I.estimatedRates() });
  assert.ok(p.ok && p.lots > 0 && p.dir === (dir === 'long' ? 1 : -1));
  if (sym === 'USDJPY') near(p.slPips, 50, 1e-6);
}));
test('signal: pips for stop and target', () => {
  const r = sig('buy eu 1.0845 sl 25 pips tp 75 pips');
  assert.deepEqual([r.sym, r.dir, r.entry, r.slPips, r.tpPips], ['EURUSD', 'long', 1.0845, 25, 75]);
  near(plan('EURUSD', { mode: 'pips', draft: { dir: 'long', entry: '1.0845', slPips: '25' } }).slPrice, 1.082, 1e-9);
});
test('signal: inverted stop and zero stop are refused', () => {
  assert.equal(sig('XAUUSD BUY 2650 SL 2665').conflict, true);
  const inv = plan('XAUUSD', { draft: { entry: '2650', sl: '2665', stated: 'long' } });
  assert.equal(inv.ok, false); assert.equal(inv.invalid, true); assert.equal(inv.lots, 0); assert.match(inv.problem, /above the entry/);
  const z = sig('EURUSD SELL 1.0850 SL 1.0850');
  const zero = plan('EURUSD', { draft: { entry: String(z.entry), sl: String(z.sl), stated: 'short' } });
  assert.equal(zero.ok, false); assert.equal(zero.invalid, true); assert.equal(zero.lots, 0);
});
test('signal: ordinary chat is not a trade', () => {
  for (const s of ['Good morning team! London opens in 15 mins, watch DXY.', 'GOLD opens in 15 today', 'EU session starts at 8']) {
    const r = sig(s); assert.equal(r.isTrade, false, s); assert.equal(r.entry, null, s);
  }
});
const sized = (sym, contract, o) => plan(sym, { inst: { ...I.INSTRUMENTS[sym], contract }, ...o });
test('contract sizes: gold 100, US100 at 1, 10 and 100', () => {
  assert.equal(sized('XAUUSD', 100, { draft: { entry: '2650', sl: '2645' } }).lots, 0.2);
  for (const [c, lots] of [[1, 2], [10, 0.2], [100, 0.02]]) assert.equal(sized('US100', c, { mode: 'pips', draft: { slPips: '50' } }).lots, lots);
});
test('reverse broker check with a loss', () => {
  const r = E.calibrate({ inst: I.INSTRUMENTS.US100, acct: 'USD', lots: '0.50', distance: '20', profit: '-100', rates: {} });
  assert.equal(r.contract, 10); assert.equal(r.valuePerPoint, 10);
});
test('fees: 0.8197 lots rounds down to 0.81, because 0.82 would lose $100.04', () => {
  const r = plan('EURUSD', { mode: 'pips', draft: { slPips: '10' }, spread: '1.5', commission: '7' });
  near(r.lossPerLot, 122, 1e-6); near(r.rawLots, 0.819672, 1e-5); assert.equal(r.lots, 0.81); near(r.risk, 98.82, 1e-6);
});
test('auto-shrink: $4,200 lost of $5,000 caps a $1,000 risk at $800', () => {
  const account = acc({ balance: '100000', initial: '100000', dailyPct: '5', dailyOf: 'initial', todayPL: '-4200' });
  const o = { mode: 'pips', draft: { slPips: '20' }, account };
  const on = plan('EURUSD', o), off = plan('EURUSD', { ...o, override: true });
  near(on.planned, 1000); near(on.risk, 800); near(on.reducedPct, 20); assert.equal(on.lots, 4); assert.equal(off.lots, 5); near(off.risk, 1000);
  assert.equal(plan('EURUSD', { ...o, account: { ...account, todayPL: '-5000' } }).stopTrading, true);
});
test('prop accounts keep 5% back, so slippage cannot break the limit', () => {
  for (const [k, p] of Object.entries(I.RULE_PRESETS)) assert.equal(p.buffer, p.kind === 'prop' ? 5 : 0, k);
  const account = acc({ balance: '100000', initial: '100000', dailyPct: '5', dailyOf: 'initial', todayPL: '-4200', buffer: '5' });
  const r = plan('EURUSD', { mode: 'pips', draft: { slPips: '20' }, account });
  assert.equal(r.lots, 3.8); near(r.risk, 760); near(r.reducedPct, 24); assert.ok(r.risk * 1.05 <= 800);
});
