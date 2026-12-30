/* Pip maths. No screen code, no network. Money is in the account currency. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./instruments.js'));
  else root.Pips = factory(root.Instruments);
})(typeof self !== 'undefined' ? self : this, function (I) {
  'use strict';
  const KEY = 'pips', LIST = I.INSTRUMENTS, ORDER = I.PAIR_ORDER, WEEK = 7 * 864e5;
  const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0, tidy = (v) => Number(v.toPrecision(12)); // removes 0.30000000000000004

  /* "10,000", "1.0850", "1,0850", "5,00,000" and "1.234,56" to a number; NaN when it is not one clear number. */
  function num(text) {
    let s = String(text === null || text === undefined ? '' : text).replace(/[\s$€£₹¥]/g, '').replace(/\u2212/g, '-');
    if (s.length > 24) return NaN;
    const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
    if (comma > -1 && dot > -1) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (comma > -1) s = /^-?[1-9]\d{0,2}(,\d{2,3})*,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }

  /* Sizes people call "1 pip". Forex is settled; for everything else brokers differ. */
  const pipSizes = (i) => (i.group === 'Forex' ? [i.pip] : [i.pip / 10, i.pip, i.pip * 10].map(tidy));
  /* A market with the user's own pip and lot size filled in. */
  function spec(sym, set) {
    const i = LIST[sym], pip = set.pipOf[sym], contract = set.contract[sym];
    return { ...i, pip: pipSizes(i).includes(pip) ? pip : i.pip, contract: pos(contract) ? contract : i.contract, own: pos(contract), checked: !!set.checked[sym] };
  }

  const pairFor = (a, b) => (ORDER.indexOf(a) < ORDER.indexOf(b) ? a + b : b + a);
  /* What one unit of the quote currency is worth in the account currency. */
  function rate(quote, set, now) {
    if (quote === set.acct) return { rate: 1, pair: null };
    const pair = pairFor(quote, set.acct), typed = set.rates[pair], v = typed ? typed.v : num(I.estimatedRates()[pair].v);
    return { rate: pair.startsWith(quote) ? v : 1 / v, pair, value: v, est: !typed, old: !!typed && now - typed.t > WEEK };
  }
  /* Money for a price move of `move`, for `lots`. */
  const money = (s, lots, move, r) => tidy(move * s.contract * lots * r);
  const pipValue = (s, lots, r) => money(s, lots, s.pip, r);

  /* From one price to another. dir: 1 buy, -1 sell. */
  function between(s, set, lots, dir, from, to, now) {
    if (!pos(from) || !pos(to)) return null;
    const move = tidy(to - from), r = s.base === set.acct ? 1 / to : rate(s.quote, set, now).rate; // USDJPY on a dollar account: the closing price is the exchange rate
    return { move, pips: tidy(move / s.pip) * dir, points: tidy(move / (s.point || s.pip)) * dir, money: pos(lots) ? money(s, lots, move, r) * dir : NaN, usesPrice: s.base === set.acct };
  }
  const pipsFor = (s, lots, r, amount) => tidy(amount / (s.contract * lots * r * s.pip));

  /* Units in one lot, from a closed trade. Snaps to a round number when the result is within 1%. */
  function lotFrom(lots, from, to, result, r) {
    const move = Math.abs(to - from);
    if (![lots, from, to, r].every(pos) || !Number.isFinite(result) || !result || move < 1e-12) return NaN;
    const raw = Math.abs(result) / (move * lots * r), ten = 10 ** Math.floor(Math.log10(raw)), near = [1, 2, 2.5, 5, 10].map((n) => n * ten).sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw))[0];
    return Math.abs(near - raw) / raw <= 0.01 ? tidy(near) : Number(raw.toPrecision(4));
  }

  /* Where the pip sits inside a price, for showing it: [before, digit, after]. */
  function mark(price, pip, digits) {
    const p = Math.round(Math.log10(pip)), show = Math.max(digits, p < 0 ? -p : 0), t = price.toFixed(show), dot = t.indexOf('.') < 0 ? t.length : t.indexOf('.');
    const at = p < 0 ? dot - p : dot - 1 - p;
    return at < 0 || at >= t.length ? [t, '', ''] : [t.slice(0, at), t[at], t.slice(at + 1)];
  }

  function clean(v) {
    const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), o = obj(v), keep = (x, ok) => Object.fromEntries(Object.entries(obj(x)).filter(([k, y]) => Object.hasOwn(LIST, k) && ok(y, k)));
    const pairs = I.estimatedRates();
    return {
      sym: typeof o.sym === 'string' && Object.hasOwn(LIST, o.sym) ? o.sym : 'EURUSD', acct: ORDER.includes(o.acct) ? o.acct : 'USD',
      lots: typeof o.lots === 'string' && pos(num(o.lots)) ? o.lots.slice(0, 20) : '1',
      rates: Object.fromEntries(Object.entries(obj(o.rates)).filter(([k, r]) => Object.hasOwn(pairs, k) && r && pos(r.v) && r.v < 1e7 && r.v > 1e-7 && Number.isFinite(r.t)).map(([k, r]) => [k, { v: r.v, t: r.t }])),
      pipOf: keep(o.pipOf, (p, k) => pipSizes(LIST[k]).includes(p)), contract: keep(o.contract, (c) => pos(c) && c <= 1e9 && c >= 1e-6), checked: keep(o.checked, (c) => c === true)
    };
  }
  return { KEY, LIST, num, pos, tidy, pipSizes, spec, pairFor, rate, money, pipValue, between, pipsFor, lotFrom, mark, clean };
});
