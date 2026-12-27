/*
 * Checks every supported market against a separate profit-and-loss calculation.
 * It does not reuse the engine's formulas: contract sizes and prices are written out here,
 * and each result is replayed as a trade that opens at the entry and closes at the stop or target.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../extension/engine.js');
const I = require('../extension/instruments.js');

// symbol: [units per lot, size of 1 pip or point, sample entry, sample stop distance]
const M = {
  EURUSD: [100000, 0.0001, 1.0695, 0.002], GBPUSD: [100000, 0.0001, 1.2775, 0.0025], AUDUSD: [100000, 0.0001, 0.6517, 0.0018], NZDUSD: [100000, 0.0001, 0.5386, 0.0015],
  USDJPY: [100000, 0.01, 161.95, 0.35], USDCHF: [100000, 0.0001, 0.8648, 0.0021], USDCAD: [100000, 0.0001, 1.4364, 0.0032],
  EURGBP: [100000, 0.0001, 0.8372, 0.0014], EURJPY: [100000, 0.01, 173.21, 0.42], EURCHF: [100000, 0.0001, 0.9249, 0.0017], EURAUD: [100000, 0.0001, 1.6411, 0.0045], EURCAD: [100000, 0.0001, 1.5362, 0.0038], EURNZD: [100000, 0.0001, 1.9855, 0.0055],
  GBPJPY: [100000, 0.01, 206.89, 0.55], GBPCHF: [100000, 0.0001, 1.1048, 0.0027], GBPAUD: [100000, 0.0001, 1.9603, 0.0052], GBPCAD: [100000, 0.0001, 1.835, 0.0047], GBPNZD: [100000, 0.0001, 2.3717, 0.0068],
  AUDJPY: [100000, 0.01, 105.54, 0.31], AUDCHF: [100000, 0.0001, 0.5636, 0.0013], AUDCAD: [100000, 0.0001, 0.9361, 0.0019], AUDNZD: [100000, 0.0001, 1.2098, 0.0023],
  NZDJPY: [100000, 0.01, 87.23, 0.28], NZDCHF: [100000, 0.0001, 0.4658, 0.0012], NZDCAD: [100000, 0.0001, 0.7737, 0.0016], CADJPY: [100000, 0.01, 112.75, 0.33], CADCHF: [100000, 0.0001, 0.6021, 0.0015], CHFJPY: [100000, 0.01, 187.27, 0.47],
  XAUUSD: [100, 0.1, 3637.03, 8.5], XAGUSD: [5000, 0.01, 41.25, 0.35],
  BTCUSD: [1, 1, 96500, 1500], ETHUSD: [1, 1, 3400, 65], LTCUSD: [1, 0.01, 104.35, 2.4], XRPUSD: [1, 0.0001, 2.1845, 0.0515], BCHUSD: [1, 0.01, 455.2, 9.8], SOLUSD: [1, 0.01, 189.4, 4.25],
  BNBUSD: [1, 0.01, 690.5, 12.4], ADAUSD: [1, 0.0001, 0.8875, 0.0231], DOGEUSD: [1, 0.0001, 0.3215, 0.0085], AVAXUSD: [1, 0.01, 37.42, 0.96], DOTUSD: [1, 0.001, 6.915, 0.184], LINKUSD: [1, 0.01, 22.35, 0.61],
  US100: [1, 1, 21420, 50], US30: [1, 1, 43850, 200], SPX500: [1, 1, 5990.5, 18.5], US2000: [1, 1, 2240.4, 14.2]
};
const FIAT = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'AED', 'INR', 'JPY'];
const per = { USD: 1, EUR: 0.935, GBP: 0.783, AUD: 1.534, NZD: 1.857, CAD: 1.436, CHF: 0.865, AED: 3.6725, INR: 92.9, JPY: 162 };
const RATES = {};
FIAT.forEach((a, i) => FIAT.slice(i + 1).forEach((b) => (RATES[a + b] = { v: String(per[b] / per[a]) })));

// What a broker books, in account currency, for closing `lots` at `exit`.
function booked(sym, acct, lots, side, entry, exit, commission) {
  const quote = sym.length === 6 && FIAT.includes(sym.slice(0, 3)) ? sym.slice(3) : 'USD';
  const inQuote = (side === 'long' ? exit - entry : entry - exit) * M[sym][0] * lots;
  const inAcct = quote === acct ? inQuote : sym.slice(0, 3) === acct ? inQuote / exit : (inQuote / per[quote]) * per[acct];
  return inAcct - commission * lots;
}
const near = (a, b, rel, what) => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

for (const [sym, [contract, pip, entry, dist]] of Object.entries(M)) {
  test(sym, () => {
    const inst = I.INSTRUMENTS[sym];
    assert.ok(inst, 'missing');
    assert.equal(inst.contract, contract); assert.equal(inst.pip, pip);
    for (const acct of FIAT) for (const side of ['long', 'short']) for (const mode of ['price', 'pips', 'atr']) for (const [spread, commission] of [[0, 0], [1.5, 7]]) for (const risk of [0.25, 1, 2]) {
      const what = [sym, acct, side, mode, spread, risk].join(' ');
      const s = side === 'long' ? 1 : -1, sl = entry - s * dist, tp = entry + s * 2 * dist;
      const balance = 1e6 * per[acct], budget = (balance * risk) / 100;
      const draft = mode === 'price' ? { entry: String(entry), sl: String(sl), tp: String(tp) }
        : mode === 'pips' ? { dir: side, entry: String(entry), slPips: String(dist / pip), tpPips: String((2 * dist) / pip) }
          : { dir: side, entry: String(entry), atr: String(dist / 1.6), mult: '1.6', tpR: '2' };
      const r = E.plan({ inst, acct, account: { balance: String(balance), maxType: 'none' }, riskMode: 'pct', risk: String(risk), mode, draft, spread: String(spread), commission: String(commission), rates: RATES });
      assert.equal(r.ok, true, what + ' ' + r.problem);
      near(r.slPips, dist / pip, 1e-6, what + ' pips');
      // Replay: the spread makes the exit worse by that distance.
      const gap = s * spread * pip;
      const lossMove = booked(sym, acct, r.lots, side, entry, sl, commission);
      const fxSl = booked(sym, acct, 1, 'long', sl - 1, sl, 0), fxTp = booked(sym, acct, 1, 'long', tp - 1, tp, 0);
      const loss = -(lossMove - Math.abs(gap) * fxSl * r.lots);
      const gain = booked(sym, acct, r.lots, side, entry, tp, commission) - Math.abs(gap) * fxTp * r.lots;
      near(r.risk, loss, 1e-6, what + ' loss');
      near(r.tp.net, gain, 1e-6, what + ' profit');
      assert.ok(loss <= budget * (1 + 1e-7), what + ' over budget');
      assert.ok(loss + (0.01 * loss) / r.lots > budget * (1 - 1e-7), what + ' could be one step larger');
      if (E.pos(r.breakEven)) {
        const be = r.breakEven, fxE = booked(sym, acct, 1, 'long', entry - 1, entry, 0);
        near(s * (be - entry) * fxE, Math.abs(gap) * fxE + commission, 1e-6, what + ' break-even');
      }
    }
  });
  test(sym + ' pasted and broker check', () => {
    const inst = I.INSTRUMENTS[sym], d = inst.digits, sl = (entry - dist).toFixed(d), tp = (entry + 2 * dist).toFixed(d);
    const base = sym.replace(/USD$|JPY$|CHF$|CAD$|AUD$|NZD$|GBP$/, ''), quote = sym.slice(base.length);
    const names = [sym, sym + 'm', sym.toLowerCase()].concat(quote ? [base + '/' + quote, base + ' ' + quote, base + '-' + quote] : []);
    for (const n of names) {
      const r = E.parseSignal(`Buy ${n} ${entry.toFixed(d)} sl ${sl} tp ${tp}`, I.INSTRUMENTS, I.ALIASES);
      assert.deepEqual([r.sym, r.dir, r.entry, r.sl, r.tp], [sym, 'long', +entry.toFixed(d), +sl, +tp], n);
    }
    // A statement shows profit rounded to cents. The check must still find the exact size.
    for (const k of [0.1, 1, 10, 100]) {
      const lots = 2, move = 10 * dist;
      const profit = ((contract * k * move * lots) / per[inst.quote]).toFixed(2);
      if (+profit < 5) continue; // too little profit to measure
      const c = E.calibrate({ inst, acct: 'USD', lots: String(lots), distance: String(move), profit: '-' + profit, rates: RATES });
      assert.equal(c.ok, true, sym + ' x' + k); near(c.contract, contract * k, 1e-6, sym + ' x' + k);
    }
  });
}
test('names used for the same market, and ordinary words', () => {
  const p = (s) => E.parseSignal(s, I.INSTRUMENTS, I.ALIASES);
  assert.equal(Object.keys(M).length, 46);
  for (const [n, sym] of [['NAS100', 'US100'], ['DOGE/USDT', 'DOGEUSD'], ['AVAX-USDT', 'AVAXUSD'], ['LINKUSDT.P', 'LINKUSD'], ['LINK', 'LINKUSD'], ['DOT', 'DOTUSD'], ['US 2000', 'US2000'], ['US500', 'SPX500']]) assert.equal(p(`${n} long 20 sl 19 tp 22`).sym, sym, n);
  const r = p('Link in bio! GOLD buy 3637 sl 3628'); assert.equal(r.sym, 'XAUUSD'); assert.equal(r.entry, 3637);
  assert.equal(p('Join with this link').sym, null);
  const d = p('DOGE buy .3215 sl .3130 tp .3385'); assert.deepEqual([d.sym, d.entry, d.sl, d.tp], ['DOGEUSD', 0.3215, 0.313, 0.3385]);
});
