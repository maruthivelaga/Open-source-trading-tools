/* Economic news maths: no screen code, no network. All times are UTC milliseconds. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./calendar.js'), require('./markets.js'));
  else root.News = factory(root.Calendar, root.Markets);
})(typeof self !== 'undefined' ? self : this, function (Calendar, Markets) {
  'use strict';

  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

  /* ---------- time zones ---------- */
  const fmts = new Map(), offs = new Map();
  function offset(tz, ms) {
    const slot = Math.floor(ms / (15 * MIN)), key = tz + slot;
    let v = offs.get(key);
    if (v === undefined) {
      let f = fmts.get(tz);
      if (!f) fmts.set(tz, (f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })));
      const t = slot * 15 * MIN, p = {};
      for (const x of f.formatToParts(t)) p[x.type] = Number(x.value);
      v = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
      if (offs.size > 60000) offs.clear();
      offs.set(key, v);
    }
    return v;
  }
  const isZone = (tz) => { try { offset(tz, 0); return true; } catch { return false; } };
  /* Wall-clock day number (days since 1970) and minute of the day in a zone. */
  const dayNo = (tz, ms) => Math.floor((ms + offset(tz, ms)) / DAY);
  const minuteOf = (tz, ms) => Math.floor((((ms + offset(tz, ms)) % DAY) + DAY) % DAY / MIN);
  /* UTC moment of a wall-clock time. A time skipped by a clock change moves forward by the gap. */
  function at(tz, day, minutes) {
    const wall = day * DAY + minutes * MIN;
    const a = wall - offset(tz, wall - offset(tz, wall));
    const b = wall - offset(tz, a);
    return a + offset(tz, a) === wall ? a : b + offset(tz, b) === wall ? b : Math.max(a, b);
  }
  const iso = (day) => new Date(day * DAY).toISOString().slice(0, 10);
  const weekday = (day) => (((day + 4) % 7) + 7) % 7; // 0 = Sunday
  const isWeekday = (day) => weekday(day) > 0 && weekday(day) < 6;

  /* ---------- releases ---------- */
  const TYPES = Object.fromEntries(Calendar.types.map((t) => [t.id, t]));
  const BUILT_IN = Calendar.events.map(([m, i, est]) => ({ t: m * MIN, type: Calendar.types[i], est: !!est }));
  const LAST = Math.max(...BUILT_IN.map((e) => e.t));
  /* Releases the user typed in, shaped like the built-in ones. */
  const own = (set) => ((set && set.own) || []).map((o) => ({ t: o.t, est: false, own: true, type: { id: 'own', name: o.name, ccy: o.ccy, tier: 3, ftmo: false, kind: 'text', reads: [], follow: null, what: 'You added this one.', url: '' } }));

  /* Currencies whose news matters most for a market. Stocks, metals, oil and crypto also follow the dollar. */
  const EXTRA = { GER40: ['EUR'], UK100: ['GBP'], JP225: ['JPY'] };
  const isFx = (inst) => inst.group === 'Forex';
  const currencies = (inst) => (isFx(inst) ? [inst.base, inst.quote] : [...(EXTRA[inst.sym] || []), 'USD']);
  const relevant = (type, inst) => (type.id === 'EIA' ? inst.group === 'Energy' : currencies(inst).includes(type.ccy));
  const tier = (type, inst) => (type.id === 'EIA' && inst && inst.group === 'Energy' ? 3 : type.tier);

  /* Releases from `from` to `to` (both included), optionally for one market and from one importance level up. */
  function list(from, to, opts) {
    const o = opts || {}, all = o.set && o.set.own && o.set.own.length ? [...BUILT_IN, ...own(o.set)].sort((a, b) => a.t - b.t) : BUILT_IN;
    return all.filter((e) => e.t >= from && e.t <= to && (!o.inst || relevant(e.type, o.inst)) && tier(e.type, o.inst) >= (o.min || 1));
  }

  /* ---------- no-trade windows ---------- */
  /* FTMO's published list for funded Standard accounts (ftmo.com/en/faq/can-i-trade-news, read 29 December 2026):
   * no trade may be opened or closed from 2 minutes before to 2 minutes after these releases, on these symbols only. */
  const FTMO_USD = ['XAUUSD', 'US2000', 'SPX500', 'US100', 'US30'];
  const ftmoHits = (type, inst) => type.ftmo && (type.id === 'EIA' ? inst.group === 'Energy' : isFx(inst) ? [inst.base, inst.quote].includes(type.ccy) : type.ccy === 'USD' && FTMO_USD.includes(inst.sym));
  const rule = (set) => (set.rule === 'ftmo' ? { ftmo: true, before: 2, after: 2 } : { ftmo: false, before: set.before, after: set.after });
  const blocked = (e, inst, set) => (e.own ? relevant(e.type, inst) : set.rule === 'ftmo' ? ftmoHits(e.type, inst) : relevant(e.type, inst) && tier(e.type, inst) >= set.min);

  /* Windows touching the period, joined when they overlap. The first and last minute both count as inside. */
  function windows(inst, set, from, to) {
    const r = rule(set), out = [];
    for (const e of list(from - r.after * MIN, to + r.before * MIN, { set })) {
      if (!blocked(e, inst, set)) continue;
      const start = e.t - r.before * MIN, end = e.t + r.after * MIN, last = out[out.length - 1];
      if (last && start <= last.end) { last.end = Math.max(last.end, end); last.events.push(e); } else out.push({ start, end, events: [e] });
    }
    return out;
  }

  const SOON = 60 * MIN;
  function status(inst, set, now) {
    const w = windows(inst, set, now, now + 400 * DAY)[0] || null;
    if (w && now >= w.start && now <= w.end) return { state: 'stop', window: w };
    if (w && w.start - now <= SOON) return { state: 'soon', window: w };
    return { state: 'clear', window: w };
  }

  /* Release types that matter for this market but whose dates are not published (or not listed) for the time asked about. */
  function unknown(inst, set, t) {
    return Calendar.types.filter((x) => t > x.until * MIN + DAY && (set.rule === 'ftmo' ? ftmoHits(x, inst) : relevant(x, inst) && tier(x, inst) >= set.min));
  }

  /* Is a planned trade clear of news? `hold` is in minutes. */
  function check(inst, set, start, hold) {
    const end = start + hold * MIN, all = windows(inst, set, start, end);
    const at = (t) => all.find((w) => t >= w.start && t <= w.end) || null;
    const entry = at(start), exit = hold > 0 ? at(end) : null;
    return { end, entry, exit, during: all.filter((w) => w !== entry && w !== exit), unknown: unknown(inst, set, end) };
  }
  /* First moment from `t` on that is outside every window. */
  function nextClear(inst, set, t) {
    for (const w of windows(inst, set, t, t + 30 * DAY)) if (t >= w.start && t <= w.end) t = w.end + MIN;
    return t;
  }

  /* ---------- what a result usually means ---------- */
  /* "3.2%", "256K", "-0.1", "1,250" to a number. Returns NaN when it is not one clear number. */
  function num(v) {
    let s = String(v === undefined || v === null ? '' : v).trim().replace(/\u2212/g, '-').replace(/%$/, '').trim();
    const m = /^([+-]?)(\d[\d,]*(?:\.\d+)?|\.\d+|\d+,\d+)\s*([kmb]?)$/i.exec(s);
    if (!m) return NaN;
    let d = m[2];
    if (d.includes(',')) { if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(d)) d = d.replace(/,/g, ''); else if (/^\d+,\d{1,2}$/.test(d)) d = d.replace(',', '.'); else return NaN; }
    return (m[1] === '-' ? -1 : 1) * Number(d) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[3].toLowerCase()] || 1);
  }
  /* 256 typed next to 250K means 256K: when only one number has K, M or B, the other uses it too. */
  function compare(actual, forecast) {
    const tail = (v) => (/([kmb])\s*$/i.exec(String(v || '')) || [])[1] || '', a = tail(actual), f = tail(forecast);
    const x = num(actual + (a ? '' : f)), y = num(forecast + (f ? '' : a));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)) ? 0 : x > y ? 1 : -1;
  }

  /* Usual first reaction of a market when a reading is above (dir 1) or below (dir -1) the forecast.
   * 1 up, -1 down, 0 no steady pattern, null not directly affected. */
  function effect(type, read, dir, inst) {
    if (!relevant(type, inst)) return null;
    if (type.kind === 'text' || !dir) return 0;
    const money = dir * (type.reads[read] || type.reads[0])[1]; // 1 when the result normally lifts the currency
    if (type.kind === 'oil') return -money;
    if (isFx(inst)) return inst.base === type.ccy ? money : -money;
    if (inst.group === 'Metals') return -money;
    if (['rate', 'inflation'].includes(type.kind)) {
      if (['US100', 'US30', 'SPX500', 'US2000'].includes(inst.sym)) return -money;
      if ((inst.sym === 'GER40' && type.ccy === 'EUR') || (inst.sym === 'JP225' && type.ccy === 'JPY')) return -money;
    }
    return 0;
  }

  /* ---------- toolbar and alerts ---------- */
  function badge(inst, set, now) {
    const s = status(inst, set, now), w = s.window;
    if (s.state === 'stop') return { text: 'NEWS', color: '#DC2626', next: w.end + 1 };
    if (!w) return { text: '', color: '', next: now + DAY };
    const left = Math.ceil((w.start - now) / MIN);
    if (left <= 60) return { text: left + 'm', color: '#B45309', next: w.start - (left - 1) * MIN };
    if (left <= 1440) { const h = Math.floor(left / 60); return { text: h + 'h', color: '#4B5563', next: h === 1 ? w.start - 60 * MIN : w.start - (h * 60 - 1) * MIN }; }
    return { text: '', color: '', next: w.start - DAY };
  }
  /* The next alert after `after`: `lead` minutes before a release that matters for the market. */
  function nextAlert(set, after, inst) {
    if (!set || !set.alerts) return null;
    const lead = set.lead * MIN, due = list(after + lead + 1, after + lead + 400 * DAY, { inst, min: set.alertMin, set });
    return due.length ? { fire: due[0].t - lead, events: due.filter((e) => e.t === due[0].t) } : null;
  }

  return { MIN, HOUR, DAY, TYPES, LAST, checked: Calendar.checked, offset, isZone, dayNo, minuteOf, at, iso, weekday, isWeekday, currencies, relevant, tier, list, rule, blocked, windows, status, unknown, check, nextClear, num, compare, effect, badge, nextAlert };
});
