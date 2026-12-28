/*
 * Pure calculation engine. No DOM, no storage, no network, so it can be tested
 * on its own. All money results are in the account currency.
 */
(function (root) {
  'use strict';

  const PAIR_ORDER = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'AED', 'INR', 'JPY'];

  /* ---------- Numbers ---------- */

  // Accepts "10,000", "1.0850", "1,0850" and "1.234,56". Returns NaN when empty or invalid.
  function num(text) {
    if (typeof text === 'number') return text;
    let s = String(text == null ? '' : text).replace(/[\s$€£₹¥%_]/g, '');
    if (!s) return NaN;
    const comma = s.lastIndexOf(',');
    const dot = s.lastIndexOf('.');
    if (comma > -1 && dot > -1) {
      s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (comma > -1) {
      // Also covers Indian grouping such as 5,00,000.
      s = /^-?[1-9]\d{0,2}(,\d{2,3})*,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    }
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }

  const pos = (v) => Number.isFinite(v) && v > 0;
  const nonNeg = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

  function decimals(step) {
    const s = Number(step).toFixed(8).replace(/0+$/, '');
    return Math.max(0, s.length - s.indexOf('.') - 1);
  }

  // Always rounds down, so rounding can never add risk.
  function floorToStep(value, step) {
    return Number((Math.floor(value / step + 1e-9) * step).toFixed(8));
  }

  /* ---------- Currency conversion ---------- */

  function pairFor(a, b) {
    return PAIR_ORDER.indexOf(a) < PAIR_ORDER.indexOf(b) ? a + b : b + a;
  }

  // Value of 1 unit of the quote currency in the account currency.
  // needs: 'price' (the pair's own price is enough) or a pair name such as 'GBPUSD'.
  function fx(inst, acct, price, rates) {
    if (inst.quote === acct) return { rate: 1 };
    if (inst.base === acct && pos(price)) return { rate: 1 / price };
    const pair = pairFor(inst.quote, acct);
    const saved = rates && rates[pair];
    const r = saved ? num(saved.v) : NaN;
    if (!pos(r)) return { rate: NaN, needs: inst.base === acct ? 'price' : pair };
    return { rate: pair.startsWith(inst.quote) ? r : 1 / r, pair, est: !!saved.est };
  }

  /* ---------- Account limits ---------- */

  function limits(a) {
    const balance = num(a.balance);
    const today = Number.isFinite(num(a.todayPL)) ? num(a.todayPL) : 0;
    const equity = balance + today;
    const initial = pos(num(a.initial)) ? num(a.initial) : balance;
    const out = { equity, balance, today, initial, daily: null, max: null, tightest: null };

    const dp = num(a.dailyPct);
    if (pos(dp)) {
      const amount = ((a.dailyOf === 'initial' ? initial : balance) * dp) / 100;
      out.daily = { name: 'daily', amount, floor: balance - amount, left: equity - (balance - amount) };
    }
    const mp = num(a.maxPct);
    if (a.maxType !== 'none' && pos(mp)) {
      const amount = (initial * mp) / 100;
      let floor = initial - amount;
      if (a.maxType !== 'static') {
        const high = Math.max(initial, balance, nonNeg(num(a.peak)));
        floor = high - amount;
        if (a.maxType === 'trailing-lock') floor = Math.min(floor, initial);
      }
      out.max = { name: 'max', amount, floor, left: equity - floor };
    }
    [out.daily, out.max].forEach((l) => {
      if (l && (!out.tightest || l.left < out.tightest.left)) out.tightest = l;
    });
    return out;
  }

  /* ---------- Trade plan ---------- */

  /*
   * o = { inst, acct, account, riskMode:'pct'|'money', risk, mode:'price'|'pips'|'points'|'pct'|'amount'|'atr',
   *       draft:{dir,entry,sl,tp,slPips,tpPips,slPts,tpPts,slPct,tpPct,lotsAmt,slAmt,tpAmt,atr,mult,tpR}, spread, spreadIncluded, commission, rates,
   *       override: true to ignore the account limits for this trade }
   */
  function plan(o) {
    const { inst, acct, draft: d, rates } = o;
    const lim = limits(o.account);
    const res = { ok: false, lots: 0, limits: lim, needs: null, problem: null, field: null, notes: [] };
    const fail = (problem, field, extra) => Object.assign(res, { problem, field }, extra);

    if (!pos(lim.balance)) return fail('Enter your account balance.', 'balance');
    // In amount mode the loss amount is the risk, so the risk setting is not used.
    const byAmount = o.mode === 'amount';
    const riskVal = num(byAmount ? d.slAmt : o.risk);
    if (!byAmount && !pos(riskVal)) return fail('Enter how much you want to risk.', 'risk');
    if (!pos(lim.equity)) return fail("Today's loss is bigger than your balance.", 'todayPL');
    if (!pos(inst.contract) || !pos(inst.pip) || !pos(inst.step) || !pos(inst.min)) return fail('Check the broker settings for ' + inst.sym + '.', 'contract', { invalid: true });
    if (pos(inst.max) && inst.max < inst.min) return fail('In broker settings, the largest lot is smaller than the smallest lot.', 'lotMax', { invalid: true });

    /* Stop distance and direction */
    const entry = num(d.entry);
    const point = inst.point || inst.pip;
    const spreadDist = o.spreadIncluded ? 0 : nonNeg(num(o.spread)) * inst.pip;
    const commission = nonNeg(num(o.commission));
    let dir = d.dir === 'short' ? -1 : 1;
    let slDist;
    let slPrice = NaN;
    if (o.mode === 'price') {
      if (!pos(entry)) return fail('Enter your entry price.', 'entry');
      slPrice = num(d.sl);
      if (!pos(slPrice)) return fail('Enter your stop-loss price.', 'sl');
      if (slPrice === entry) return fail('Stop loss and entry are the same price. Move the stop loss.', 'sl', { invalid: true });
      dir = slPrice < entry ? 1 : -1;
      // A pasted idea says buy or sell. Refuse to size it when the stop is on the wrong side.
      if (d.stated && d.stated !== (dir > 0 ? 'long' : 'short')) {
        return fail('This idea says ' + (d.stated === 'long' ? 'BUY, but the stop loss is above' : 'SELL, but the stop loss is below') + ' the entry. Check the prices.', 'sl', { invalid: true });
      }
      slDist = Math.abs(entry - slPrice);
    } else {
      if (o.mode === 'pips') {
        if (!pos(num(d.slPips))) return fail('Enter your stop distance in ' + inst.pipName + '.', 'slPips');
        slDist = num(d.slPips) * inst.pip;
      } else if (o.mode === 'points') {
        if (!pos(num(d.slPts))) return fail('Enter your stop distance in points.', 'slPts');
        slDist = num(d.slPts) * point;
      } else if (o.mode === 'pct') {
        if (!pos(num(d.slPct))) return fail('Enter how far away your stop is, as a % of the price.', 'slPct');
        if (!pos(entry)) return fail('Enter your entry price. The % is measured from it.', 'entry');
        slDist = (entry * num(d.slPct)) / 100;
      } else if (byAmount) {
        const size = num(d.lotsAmt);
        if (!pos(size)) return fail('Enter the ' + (inst.unit === 'lots' ? 'lot size' : 'number of shares') + ' you want to trade.', 'lotsAmt');
        if (size < inst.min - 1e-12) return fail('The smallest size you can trade is ' + inst.min + '.', 'lotsAmt', { invalid: true });
        if (Math.abs(size / inst.step - Math.round(size / inst.step)) > 1e-6) return fail('Sizes must go up in steps of ' + inst.step + '.', 'lotsAmt', { invalid: true });
        if (pos(inst.max) && size > inst.max) return fail('Your broker allows ' + inst.max + ' per order.', 'lotsAmt', { invalid: true });
        if (!pos(riskVal)) return fail('Enter the most you want to lose.', 'slAmt');
        const c = fx(inst, acct, entry, rates);
        if (c.needs) return fail(c.needs === 'price' ? 'Enter the ' + inst.sym + ' price.' : 'Enter the ' + c.needs + ' rate.', c.needs === 'price' ? 'entry' : 'rate', { needs: c.needs });
        const perLot = riskVal / size - commission; // what the price move may cost per lot
        // USDJPY on a USD account converts at the stop price itself, so solve for it.
        slDist = inst.base === acct && pos(entry)
          ? (perLot * entry - spreadDist * inst.contract) / (inst.contract + dir * perLot)
          : perLot / (inst.contract * c.rate) - spreadDist;
        if (!pos(slDist)) return fail('Spread and commission already cost that much. Use a bigger amount or a smaller size.', 'slAmt', { invalid: true });
      } else {
        if (!pos(num(d.atr))) return fail('Enter the ATR value shown on your chart.', 'atr');
        if (!pos(num(d.mult))) return fail('Enter an ATR multiplier, for example 1.5.', 'mult');
        slDist = num(d.atr) * num(d.mult);
      }
      if (pos(entry)) {
        slPrice = entry - dir * slDist;
        if (slPrice <= 0) return fail('That stop is further away than the price itself.', { pips: 'slPips', points: 'slPts', pct: 'slPct', amount: 'slAmt' }[o.mode] || 'atr', { invalid: true });
      }
    }
    Object.assign(res, { dir, entry, slDist, slPrice, slPips: slDist / inst.pip });

    /* What one lot loses at the stop, converted at the price where the loss happens */
    const conv = fx(inst, acct, slPrice, rates);
    if (conv.needs === 'price') return fail('Enter the ' + inst.sym + ' price. It is needed to convert ' + inst.quote + ' to ' + acct + '.', 'entry', { needs: 'price' });
    if (conv.needs) return fail('Enter the ' + conv.needs + ' rate. It is needed to convert ' + inst.quote + ' to ' + acct + '.', 'rate', { needs: conv.needs });
    const value = (price) => inst.contract * fx(inst, acct, price, rates).rate; // money per 1.00 move per lot
    const v = value(slPrice);
    const stopPerLot = slDist * v;
    const spreadPerLot = spreadDist * v;
    const lossPerLot = stopPerLot + spreadPerLot + commission;

    /* Budget: planned risk, unless an account limit is tighter */
    const planned = byAmount || o.riskMode === 'money' ? riskVal : (lim.balance * riskVal) / 100;
    const buffer = Math.min(90, nonNeg(num(o.account.buffer))) / 100;
    let budget = planned;
    let cappedBy = null;
    if (lim.tightest) {
      const usable = Math.max(0, lim.tightest.left * (1 - buffer));
      if (usable < planned) {
        res.overLimit = true; // the limit matters for this trade, whether or not it is applied
        if (!o.override) { budget = usable; cappedBy = lim.tightest.name; }
      }
    }
    Object.assign(res, { planned, budget, cappedBy, bufferPct: buffer * 100, stopPerLot, spreadPerLot, commission, lossPerLot, valuePerUnit: v, fxRate: conv.rate, estimated: conv.est ? conv.pair : null });
    if (!o.override && lim.tightest && lim.tightest.left <= 0) {
      return fail(lim.tightest.name === 'daily' ? 'Daily limit reached. Stop trading for today.' : 'Maximum loss limit reached. Stop trading this account.', 'todayPL', { stopTrading: true });
    }

    const raw = budget / lossPerLot;
    let lots = floorToStep(raw, inst.step);
    if (lots < inst.min - 1e-12) lots = 0;
    res.rawLots = raw;
    const wanted = lots;
    // The broker's largest order. The trader is told, because the trade then risks less than planned.
    if (pos(inst.max) && lots > inst.max) { lots = Math.max(inst.min, floorToStep(inst.max, inst.step)); res.maxedFrom = wanted; }
    if (!lots) return fail('Too small to trade safely. The smallest size loses more than your risk.', 'risk', { minLoss: inst.min * lossPerLot });

    /* Results */
    const risk = lots * lossPerLot;
    const costPerLotAt = (price) => spreadDist * value(price) + commission;
    const target = (dist) => {
      const price = pos(entry) ? entry + dir * dist : NaN;
      if (pos(entry) && price <= 0) return null;
      const ref = pos(price) ? price : slPrice;
      const net = lots * (dist * value(ref) - costPerLotAt(ref));
      return { price, dist, net, gross: dist / slDist, rr: net / risk };
    };
    Object.assign(res, {
      ok: true, lots, risk,
      units: lots * inst.contract,
      unused: Math.max(0, budget - risk),
      fullLots: Math.max(lots, floorToStep(planned / lossPerLot, inst.step)),
      reducedPct: cappedBy ? (1 - budget / planned) * 100 : 0,
      excess: lim.tightest ? Math.max(0, risk - Math.max(0, lim.tightest.left)) : 0,
      riskPct: (risk / lim.balance) * 100,
      targets: [1, 2, 3].map((k) => target(k * slDist)),
      streakEquity: byAmount || o.riskMode === 'money' ? lim.equity - 3 * risk : lim.equity * Math.pow(1 - risk / lim.balance, 3),
      dailyUsedPct: lim.daily ? (risk / lim.daily.amount) * 100 : null,
      lossesLeft: lim.tightest ? Math.max(0, Math.floor(lim.tightest.left / risk + 1e-9)) : null,
      breakEven: pos(entry) ? entry + dir * (spreadDist + commission / value(entry)) : NaN,
      notional: inst.base === acct ? lots * inst.contract : pos(entry) ? lots * entry * value(entry) : NaN
    });

    /* Optional take profit */
    let tpDist = NaN;
    if (o.mode === 'price' && pos(num(d.tp))) {
      tpDist = (num(d.tp) - entry) * dir;
      if (tpDist <= 0) { res.notes.push({ field: 'tp', text: 'Take profit is on the wrong side of your entry.' }); tpDist = NaN; }
    } else if (o.mode === 'pips' && pos(num(d.tpPips))) tpDist = num(d.tpPips) * inst.pip;
    else if (o.mode === 'points' && pos(num(d.tpPts))) tpDist = num(d.tpPts) * point;
    else if (o.mode === 'pct' && pos(num(d.tpPct))) tpDist = (entry * num(d.tpPct)) / 100;
    else if (byAmount && pos(num(d.tpAmt))) {
      const perLot = num(d.tpAmt) / num(d.lotsAmt) + commission; // profit wanted after costs
      if (inst.base === acct && pos(entry)) {
        const room = inst.contract - dir * perLot;
        tpDist = room > 0 ? (perLot * entry + spreadDist * inst.contract) / room : NaN;
      } else tpDist = perLot / value(entry) + spreadDist;
    } else if (o.mode === 'atr' && pos(num(d.tpR))) tpDist = num(d.tpR) * slDist;
    res.tp = pos(tpDist) ? target(tpDist) : null;
    if (!res.tp && ['points', 'pct', 'amount', 'pips'].includes(o.mode) && pos(num(d[{ pips: 'tpPips', points: 'tpPts', pct: 'tpPct', amount: 'tpAmt' }[o.mode]]))) res.notes.push({ field: { pips: 'tpPips', points: 'tpPts', pct: 'tpPct', amount: 'tpAmt' }[o.mode], text: 'That target is further than the price can fall.' });
    return res;
  }

  /* ---------- Scale-in ---------- */

  // o = { inst, acct, equity, dir, legs:[{price,lots}], sl, tp, spread, spreadIncluded, commission, rates }
  function scaleIn(o) {
    const { inst, acct, rates } = o;
    const dir = o.dir === 'short' ? -1 : 1;
    const legs = o.legs.map((l) => ({ price: num(l.price), lots: num(l.lots) })).filter((l) => pos(l.price) && pos(l.lots));
    if (!legs.length) return { ok: false, problem: 'Enter a price and lot size for each order.' };
    const lots = legs.reduce((s, l) => s + l.lots, 0);
    const avg = legs.reduce((s, l) => s + l.price * l.lots, 0) / lots;
    const res = { ok: true, avg, lots, count: legs.length, risk: null, tp: null, breakEven: NaN };
    const commission = nonNeg(num(o.commission));
    const spreadDist = o.spreadIncluded ? 0 : nonNeg(num(o.spread)) * inst.pip;
    const at = (price) => inst.contract * fx(inst, acct, price, rates).rate;

    const need = fx(inst, acct, avg, rates).needs;
    if (need) return Object.assign(res, { problem: 'Enter the ' + need + ' rate to see money values.', needs: need });
    res.breakEven = avg + dir * (spreadDist + commission / at(avg));

    const sl = num(o.sl);
    if (!pos(sl)) return Object.assign(res, { problem: 'Enter a stop loss to see your total risk.' });
    if (legs.some((l) => (l.price - sl) * dir <= 0)) {
      return Object.assign(res, { problem: 'Stop loss must be ' + (dir > 0 ? 'below' : 'above') + ' every entry price.' });
    }
    let total = 0;
    res.steps = legs.map((l) => (total += l.lots * (((l.price - sl) * dir + spreadDist) * at(sl) + commission)));
    res.risk = total;
    res.riskPct = pos(o.equity) ? (total / o.equity) * 100 : NaN;
    const tp = num(o.tp);
    if (pos(tp)) {
      const gain = (tp - avg) * dir;
      if (gain <= 0) res.problem = 'Take profit is on the wrong side of your average entry.';
      else { res.tp = lots * ((gain - spreadDist) * at(tp) - commission); res.rr = res.tp / total; }
    }
    return res;
  }

  // Resizes every order by the same factor so the full position risks at most `budget`.
  function fitLegs(o, budget) {
    const r = scaleIn(o);
    if (!r.risk || !pos(budget)) return null;
    const k = budget / r.risk;
    const legs = o.legs.map((l) => {
      const lots = num(l.lots);
      return pos(num(l.price)) && pos(lots) ? floorToStep(Math.min(lots * k, pos(o.inst.max) ? o.inst.max : Infinity), o.inst.step) : null;
    });
    return legs.some((l) => l !== null && l < o.inst.min - 1e-12) ? null : legs;
  }

  /* ---------- Broker calibration ---------- */

  // Accepts a price distance ("50.5", "-6.79") or the two prices ("21000 - 21050.5").
  function distance(text) {
    const one = num(text);
    if (Number.isFinite(one)) return { dist: Math.abs(one), close: NaN };
    const m = String(text || '').match(/^\s*([\d.,]+)\s*[-–—]\s*([\d.,]+)\s*$/);
    const a = m ? num(m[1]) : NaN, b = m ? num(m[2]) : NaN;
    return { dist: Math.abs(a - b), close: b };
  }

  /*
   * Works out units per lot from lots, price distance and profit of one closed trade.
   * profit is before commission and swap; its sign does not matter.
   */
  function calibrate(o) {
    const lots = num(o.lots), profit = Math.abs(num(o.profit)), d = distance(o.distance);
    if (!pos(lots) || !pos(profit) || !Number.isFinite(d.dist)) return { ok: false, problem: 'Fill in all three numbers from one closed trade.' };
    if (!pos(d.dist)) return { ok: false, problem: 'The price must have moved between open and close.' };
    const conv = fx(o.inst, o.acct, d.close, o.rates);
    if (conv.needs) return { ok: false, needs: conv.needs, problem: 'Enter the exchange rate too.' };
    const exact = profit / (d.dist * lots * conv.rate);
    // Broker sizes are round numbers; statement rounding and rate drift are not.
    const mag = Math.pow(10, Math.floor(Math.log10(exact)));
    const nice = [1, 2, 2.5, 5, 10].map((n) => n * mag).reduce((a, b) => (Math.abs(b - exact) < Math.abs(a - exact) ? b : a));
    const snapped = Math.abs(nice - exact) / exact <= (conv.est ? 0.08 : 0.02);
    const contract = Number((snapped ? nice : exact).toPrecision(6));
    // A distance typed in pips makes the result too small by exactly the pip size.
    const pipLike = o.inst.pip < 1 && Math.abs(contract / o.inst.contract / o.inst.pip - 1) < 0.05;
    if (pipLike && o.inst.group === 'Forex') return { ok: false, problem: 'That looks like pips. Enter the price difference instead, for example ' + (d.dist * o.inst.pip).toFixed(o.inst.digits) + '.' };
    return { ok: true, contract, exact, snapped, valuePerPoint: contract * conv.rate, maybePips: pipLike, unclear: conv.est && !snapped };
  }

  /* ---------- Smart paste ---------- */

  // One price: "21,050.5", "1,0850", "190,50", "2650.5"
  const PRICE = '(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?(?![\\d])|\\d{1,3},(?:\\d{4,5}|\\d{1,2})(?!\\d)|\\d+(?:\\.\\d+)?)';
  // What may stand between a label and its number: symbols, emoji, line breaks, "at".
  const GAP = '(?:[^0-9A-Z.]|\\.(?!\\d)|AT\\b|IS\\b|PRICE\\b|LEVEL\\b|ZONE\\b|AREA\\b|NOW\\b|AROUND\\b){0,12}';
  const UNIT = '(?:\\s*(PIPS?|POINTS?|PTS?)\\b)?';

  /*
   * Reads trade ideas as people write them in Telegram and Discord.
   * out.zone    = [low, high] when an entry range was given; out.entry is the end with more risk
   * out.tps     = every take profit found, in order; out.tp is the first
   * out.unclear = labels whose number could not be a price for this trade
   */
  function parseSignal(input, known, aliases) {
    const out = { sym: null, dir: null, entry: null, zone: null, sl: null, tp: null, tps: [], slPips: null, tpPips: null, slUnit: 'pips', tpUnit: 'pips', unclear: [] };
    const lookup = (w) => (known[w] ? w : aliases[w] || null);
    const val = (s) => num(s);

    // NFKC turns "fancy" bold letters into plain ones; the second step drops keycap marks.
    // Real trade ideas are short. The cut keeps an accidental huge paste from freezing the panel.
    let t = String(input || '').slice(0, 3000).replace(/\\r?\\?n/g, '\n').normalize('NFKC').toUpperCase().replace(/[\uFE0F\u20E3\u200B-\u200D*_`~]/g, '');
    t = t.replace(/(^|[\s:@])\.(?=\d)/g, (all, a) => a + '0.'); // ".3215"
    // Join "EUR/USD", "DOGE-USDT", "EUR USD". Step word by word, so "BUY EUR USD" is not read as "BUY EUR".
    const PAIR = /\b([A-Z]{3,4})\s?[\/\-\s]\s?([A-Z]{3,4})\b/g;
    for (let m; (m = PAIR.exec(t)); ) {
      if (lookup(m[1] + m[2])) t = t.slice(0, m.index) + m[1] + m[2] + t.slice(m.index + m[0].length);
      PAIR.lastIndex = m.index + m[1].length;
    }
    t = t.replace(/\b(US|NAS|NASDAQ|GER|DE|DAX|SPX|SP|UK|JP|DJ|WS)\s(30|40|100|225|500|2000)\b/g, (all, a, b) => (lookup(a + b) ? a + b : all));

    /* Symbol: full names first, then broker suffixes (XAUUSDm), then shorthand (GU, LINK) */
    const words = t.match(/[A-Z][A-Z0-9]+/g) || [];
    const weak = (w) => w.length === 2 || w === 'LINK' || w === 'DOT'; // also ordinary words, so used last
    let hit = words.find((w) => !weak(w) && lookup(w));
    if (hit) out.sym = lookup(hit);
    if (!hit) {
      const names = Object.keys(known).concat(Object.keys(aliases)).filter((n) => n.length >= 4 && /USD|JPY|\d/.test(n) || n.length >= 6).sort((a, b) => b.length - a.length);
      for (const w of words) {
        const base = names.find((n) => w.startsWith(n) && w.length - n.length <= 4);
        if (base) { out.sym = lookup(base); hit = w; break; }
      }
    }
    if (!hit) { hit = words.find((w) => weak(w) && lookup(w)); if (hit) out.sym = lookup(hit); }
    if (hit) t = t.replace(new RegExp('\\b' + hit + '\\b', 'g'), ' ');

    /* Direction: the first one written */
    t = t.replace(/\b(BUY|SELL)\s+(?:STOP|LIMIT)\b(?!\s*LOSS)/g, '$1');
    const dir = t.match(/\b(BUY|LONG|SELL|SHORT)(?=\d|\b)|\b(BUYING|SELLING)\b/);
    if (dir) out.dir = /^(BUY|LONG)/.test(dir[0]) ? 'long' : 'short';

    /* Tidy labels, then remove numbers that are never prices */
    t = t.replace(/\b(BUY|SELL|LONG|SHORT|SL|TP)(?=\d{2})/g, '$1 ').replace(/\b(SL|TP)\.(?=\d)/g, '$1 ').replace(/\bS\.\s?L\.?|\bS\/L\b/g, 'SL ').replace(/\bT\.\s?P\.?|\bT\/P\b/g, 'TP ');
    t = t.replace(/\b(ENTRY|ENTER)\s*[1-9](?=\s*[:.)\-]|\s+\d)/g, '$1');
    t = t.replace(/\d[\d.,]*\s*(?:%|LOTS?\b|X\b|MINS?\b|MINUTES?\b|HOURS?\b|HRS?\b|DAYS?\b)/g, ' ').replace(/\b(?:RISK|LOTS?|LEVERAGE|SIGNAL|RR|R:R)\b[^0-9A-Z\n]{0,4}#?[\d.]+(?::[\d.]+)?/g, ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ');

    /* Stop loss: first one wins */
    const sl = t.match(new RegExp('\\b(?:STOP\\s*-?\\s*LOSS|SL|STOP)' + GAP + '(' + PRICE + ')' + UNIT));
    let rawSl = NaN, slIsPips = false;
    if (sl) { rawSl = val(sl[1]); slIsPips = !!sl[2]; if (sl[2] && !/^PIP/.test(sl[2])) out.slUnit = 'points'; t = t.replace(sl[0], ' ; '); }

    /* Take profits: "TP1 2660 TP2 2675", "TP 2660/2675", "TARGETS: 2660, 2675" */
    const rawTps = [];
    let tpIsPips = false;
    const TP = new RegExp('\\b(?:TAKE\\s*-?\\s*PROFITS?|TARGETS?|TPS?)(?:\\s?[1-9](?=\\s*[^0-9.,\\s]|\\s+\\d))?' + GAP + '(' + PRICE + '(?:[ \\t]*(?:[,/|&+-]|–|—|AND\\b)?[ \\t]*' + PRICE + ')*)' + UNIT, 'g');
    t = t.replace(TP, (all, list, u) => {
      if (u) { tpIsPips = true; if (!/^PIP/.test(u)) out.tpUnit = 'points'; }
      (list.match(new RegExp(PRICE, 'g')) || []).forEach((x) => rawTps.push(val(x)));
      return ' ; ';
    });

    /* Entry: a price or a zone, close to the stop or target when one is known */
    const anchor = sl && !slIsPips ? rawSl : rawTps.length && !tpIsPips ? rawTps[0] : NaN;
    const close = (v, ref) => pos(v) && v / ref > 0.5 && v / ref < 2;
    const entries = [];
    const EN = new RegExp('(?<![A-Z0-9.,#])(' + PRICE + ')(?:\\s*(?:-|–|—|/|&|\\bTO\\b|\\bAND\\b)\\s*(' + PRICE + '))?(?![A-Z0-9])' + '(?!\\s*(?:PIPS?|POINTS?|PTS?)\\b)', 'g');
    for (const m of t.matchAll(EN)) {
      const a = val(m[1]);
      let b = m[2] ? val(m[2]) : a;
      if (m[2] && b < a / 2) b = val(m[1].slice(0, Math.max(0, m[1].length - m[2].length)) + m[2]); // "2650-53"
      if (pos(a)) entries.push([a, close(b, a) ? b : a]);
    }
    const near = entries.find((x) => close(x[0], anchor));
    const pick = near || (pos(anchor) && entries.length === 1 ? entries[0] : !pos(anchor) ? entries[0] : null);
    if (pick) {
      const lo = Math.min(...pick), hi = Math.max(...pick);
      const short = out.dir === 'short' || (out.dir === null && pos(rawSl) && !slIsPips && rawSl > hi);
      out.entry = short ? lo : hi; // the end further from the stop, so the size is never too big
      if (lo !== hi) out.zone = [lo, hi];
    }

    /* Keep only numbers that make sense next to the entry. "SL 40" could be pips or 2640: ask. */
    const ref = out.entry || (rawTps.length > 1 && !tpIsPips ? rawTps[0] : null);
    if (pos(rawSl)) {
      if (slIsPips) out.slPips = rawSl;
      else if (!ref || close(rawSl, ref)) out.sl = rawSl;
      else out.unclear.push('stop loss ' + rawSl);
    }
    if (tpIsPips) { if (pos(rawTps[0])) out.tpPips = rawTps[0]; }
    else {
      const base = out.entry || out.sl;
      out.tps = rawTps.filter((v, i) => pos(v) && rawTps.indexOf(v) === i && (!base || close(v, base)));
      if (rawTps.length && !out.tps.length) out.unclear.push('take profit ' + rawTps[0]);
      out.tp = out.tps.length ? out.tps[0] : null;
    }
    // Chat such as "GOLD opens in 15" is not a trade: it has no direction, stop or target.
    out.isTrade = !!(out.sl || out.slPips || (out.entry && (out.dir || out.tp)));
    if (!out.isTrade) {
      out.entry = out.zone = null;
      if (hit && weak(hit)) out.sym = null;
    }
    out.conflict = !!(out.dir && out.entry && out.sl && (out.dir === 'long') !== (out.sl < out.entry));
    return out;
  }

  /* ---------- Trading day ---------- */

  const RESETS = {
    local: { label: 'Midnight, your time' },
    cet: { label: 'Midnight, Central Europe (CE(S)T)', tz: 'Europe/Prague' },
    utc: { label: 'Midnight UTC', tz: 'UTC' },
    ny5: { label: '5 pm New York', tz: 'America/New_York', shift: 7 }
  };
  function dayKey(reset, now) {
    const r = RESETS[reset] || RESETS.local;
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: r.tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).reduce((o, x) => ((o[x.type] = x.value), o), {});
    // Shift on the wall clock, so daylight saving changes cannot move the reset.
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour + (r.shift || 0))).toISOString().slice(0, 10);
  }

  // Moves yesterday's result into the balance when a new trading day starts.
  function rollDay(a, now) {
    const key = dayKey(a.reset, now);
    if (a.day === key) return a;
    const balance = num(a.balance) + (num(a.todayPL) || 0);
    const next = Object.assign({}, a, { day: key });
    if (a.day && Number.isFinite(balance)) {
      next.balance = String(Number(balance.toFixed(2)));
      next.todayPL = '';
      next.peak = Math.max(nonNeg(num(a.peak)), balance);
    }
    return next;
  }

  /* ---------- CSV ---------- */

  function toCSV(rows) {
    const cell = (v) => {
      let s = v == null || (typeof v === 'number' && !Number.isFinite(v)) ? '' : String(v);
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running text as a formula
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return rows.map((r) => r.map(cell).join(',')).join('\r\n');
  }

  const api = { num, pos, decimals, floorToStep, pairFor, fx, limits, plan, scaleIn, fitLegs, calibrate, distance, parseSignal, dayKey, rollDay, RESETS, toCSV };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
