/* Session clock maths: no screen code, no network. All times are UTC milliseconds.
 *
 * Every session is stored in its own city's time and converted with the browser's
 * time zone data, so clock changes in any country are followed automatically.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Clock = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const NY = 'America/New_York';

  /* Usual desk hours. Forex has no official session times; these are the common convention. */
  const CENTRES = {
    sydney: { name: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16 },
    tokyo: { name: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18 },
    london: { name: 'London', tz: 'Europe/London', open: 8, close: 17 },
    newyork: { name: 'New York', tz: NY, open: 8, close: 17 }
  };
  const IDS = Object.keys(CENTRES);

  /* Bank holidays that fall on weekdays. Sources: gov.uk, Cabinet Office of Japan, nsw.gov.au,
   * Federal Reserve (all read 29 December 2026). `until` is the last year published there. */
  const list = (text) => Object.fromEntries(text.trim().split(/\s*;\s*/).map((x) => [x.slice(0, 10), x.slice(11)]));
  const HOLIDAYS = {
    london: { until: 2029, days: list(`2026-12-25 Christmas Day;2026-12-28 Boxing Day (observed);2027-01-01 New Year's Day;2027-03-26 Good Friday;2027-03-29 Easter Monday;2027-05-03 Early May bank holiday;2027-05-31 Spring bank holiday;2027-08-30 Summer bank holiday;2027-12-27 Christmas Day (observed);2027-12-28 Boxing Day (observed);2028-01-03 New Year's Day (observed);2028-04-14 Good Friday;2028-04-17 Easter Monday;2028-05-01 Early May bank holiday;2028-05-29 Spring bank holiday;2028-08-28 Summer bank holiday;2028-12-25 Christmas Day;2028-12-26 Boxing Day;2029-01-01 New Year's Day;2029-03-30 Good Friday;2029-04-02 Easter Monday;2029-05-07 Early May bank holiday;2029-05-28 Spring bank holiday;2029-08-27 Summer bank holiday;2029-12-25 Christmas Day;2029-12-26 Boxing Day`) },
    newyork: { until: 2029, days: list(`2026-12-25 Christmas Day;2027-01-01 New Year's Day;2027-01-18 Martin Luther King Jr. Day;2027-02-15 Presidents' Day;2027-05-31 Memorial Day;2027-07-05 Independence Day (observed);2027-09-06 Labor Day;2027-10-11 Columbus Day;2027-11-11 Veterans Day;2027-11-25 Thanksgiving;2028-01-17 Martin Luther King Jr. Day;2028-02-21 Presidents' Day;2028-05-29 Memorial Day;2028-06-19 Juneteenth;2028-07-04 Independence Day;2028-09-04 Labor Day;2028-10-09 Columbus Day;2028-11-23 Thanksgiving;2028-12-25 Christmas Day;2029-01-01 New Year's Day;2029-01-15 Martin Luther King Jr. Day;2029-02-19 Presidents' Day;2029-05-28 Memorial Day;2029-06-19 Juneteenth;2029-07-04 Independence Day;2029-09-03 Labor Day;2029-10-08 Columbus Day;2029-11-12 Veterans Day (observed);2029-11-22 Thanksgiving;2029-12-25 Christmas Day`) },
    tokyo: { until: 2027, days: list(`2026-12-31 Year-end bank holiday;2027-01-01 New Year's Day;2027-01-11 Coming of Age Day;2027-02-11 National Foundation Day;2027-02-23 Emperor's Birthday;2027-03-22 Vernal Equinox Day (observed);2027-04-29 Showa Day;2027-05-03 Constitution Day;2027-05-04 Greenery Day;2027-05-05 Children's Day;2027-07-19 Marine Day;2027-08-11 Mountain Day;2027-09-20 Respect for the Aged Day;2027-09-23 Autumnal Equinox Day;2027-10-11 Sports Day;2027-11-03 Culture Day;2027-11-23 Labour Thanksgiving Day;2027-12-31 Year-end bank holiday`) },
    sydney: { until: 2027, days: list(`2026-12-25 Christmas Day;2026-12-28 Boxing Day (observed);2027-01-01 New Year's Day;2027-01-26 Australia Day;2027-03-26 Good Friday;2027-03-29 Easter Monday;2027-04-26 Anzac Day (observed);2027-06-14 King's Birthday;2027-08-02 NSW bank holiday;2027-10-04 Labour Day;2027-12-27 Christmas Day (observed);2027-12-28 Boxing Day (observed)`) }
  };
  /* Days the New York Stock Exchange is closed (nyse.com). Differs from US bank holidays. */
  const NYSE = '2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24 2028-01-17 2028-02-21 2028-04-14 2028-05-29 2028-06-19 2028-07-04 2028-09-04 2028-11-23 2028-12-25'.split(' ');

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

  function easter(y) { // Gregorian; returns the day number of Easter Sunday
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1) / DAY;
  }
  const goodFriday = (day) => day === easter(new Date(day * DAY).getUTCFullYear()) - 2;

  /* ---------- markets ---------- */
  const kindOf = (inst) => ({ Forex: 'fx', Metals: 'metal', Energy: 'energy', Indices: 'index', Crypto: 'crypto' })[inst && inst.group] || 'fx';

  /* A trading day runs from 5 pm to 5 pm New York. Gold, oil and indices also pause from 5 to 6 pm. */
  function tradingDay(day, kind) {
    const md = iso(day).slice(5);
    return isWeekday(day) && md !== '12-25' && md !== '01-01' && !(kind !== 'fx' && goodFriday(day));
  }
  function marketWindow(day, kind) {
    return tradingDay(day, kind) ? [at(NY, day - 1, kind === 'fx' ? 1020 : 1080), at(NY, day, 1020)] : null;
  }
  function marketOpen(ms, kind) {
    if (kind === 'crypto') return true;
    const d = dayNo(NY, ms + 7 * HOUR);
    return [d - 1, d, d + 1].some((x) => { const w = marketWindow(x, kind); return w && ms >= w[0] && ms < w[1]; });
  }

  const holiday = (id, day) => HOLIDAYS[id].days[iso(day)] || null;
  const holidaysKnown = (id, day) => new Date(day * DAY).getUTCFullYear() <= HOLIDAYS[id].until;

  /* The city's session on one of its own dates, cut to the hours the forex market is really open.
   * Without the cut, Sydney would "open" on Monday two hours before any broker does. */
  const cache = new Map();
  function sessionOn(id, day) {
    const key = id + day;
    if (!cache.has(key)) { if (cache.size > 5000) cache.clear(); cache.set(key, findSession(id, day)); }
    return cache.get(key);
  }
  function findSession(id, day) {
    if (!isWeekday(day)) return null;
    const c = CENTRES[id], open = at(c.tz, day, c.open * 60), close = at(c.tz, day, c.close * 60);
    for (let d = dayNo(NY, open) - 1; d <= dayNo(NY, close) + 1; d++) {
      const w = marketWindow(d, 'fx');
      if (!w) continue;
      let end = w[1];
      for (let n = d + 1; end < close; n++) { const more = marketWindow(n, 'fx'); if (!more || more[0] !== end) break; end = more[1]; }
      const a = Math.max(open, w[0]), b = Math.min(close, end);
      if (b > a) return { id, open: a, close: b, holiday: holiday(id, day), known: holidaysKnown(id, day) };
    }
    return null;
  }
  function sessions(id, from, to) {
    const out = [], tz = CENTRES[id].tz;
    for (let d = dayNo(tz, from) - 1; d <= dayNo(tz, to) + 1; d++) {
      const s = sessionOn(id, d);
      if (s && s.close > from && s.open < to) out.push(s);
    }
    return out;
  }
  const current = (id, ms) => sessions(id, ms, ms + 1)[0] || null;
  const next = (id, ms) => sessions(id, ms, ms + 12 * DAY).find((s) => s.open > ms) || null;

  /* ---------- how busy one instrument usually is ---------- */
  const HOME = { USD: 'newyork', CAD: 'newyork', EUR: 'london', GBP: 'london', CHF: 'london', JPY: 'tokyo', AUD: 'tokyo', NZD: 'tokyo' };
  const CASH = {
    US100: 'us', US30: 'us', SPX500: 'us', US2000: 'us',
    GER40: { tz: 'Europe/Berlin', open: 540, close: 1050, name: 'Frankfurt', off: (d) => goodFriday(d) || goodFriday(d - 3) || /-(05-01|12-24|12-25|12-26|12-31)$/.test(iso(d)) },
    UK100: { tz: 'Europe/London', open: 480, close: 990, name: 'London', off: (d) => !!holiday('london', d) },
    JP225: { tz: 'Asia/Tokyo', open: 540, close: 930, name: 'Tokyo', off: (d) => !!holiday('tokyo', d) || /-01-0[23]$/.test(iso(d)) }
  };
  const US = { tz: NY, open: 570, close: 960, name: 'New York', off: (d) => NYSE.includes(iso(d)) };
  const cashOf = (inst) => (CASH[inst.sym] === 'us' ? US : CASH[inst.sym] || US);

  const LEVELS = { closed: 'Closed', avoid: 'Spreads often widen', quiet: 'Usually quiet', active: 'Active', busy: 'Busiest hours' };

  /* 4:55 to 6 pm New York: banks roll trades over and few quote prices. */
  const inRollover = (ms) => { const m = minuteOf(NY, ms); return m >= 1015 && m < 1080; };

  function rate(inst, ms) {
    const kind = kindOf(inst), say = (level, why) => ({ level, label: LEVELS[level], why });
    if (!marketOpen(ms, kind)) {
      const d = dayNo(NY, ms + 7 * HOUR), md = iso(d).slice(5);
      if (isWeekday(d) && md === '12-25') return say('closed', 'Closed for Christmas Day.');
      if (isWeekday(d) && md === '01-01') return say('closed', "Closed for New Year's Day.");
      if (kind !== 'fx' && goodFriday(d)) return say('closed', 'Usually closed on Good Friday.');
      if (isWeekday(d) && kind !== 'fx' && minuteOf(NY, ms) >= 1020 && minuteOf(NY, ms) < 1080 && tradingDay(d, kind) && tradingDay(d - 1, kind)) return say('closed', 'Daily one-hour break at most brokers.');
      return say('closed', 'Closed for the weekend.');
    }
    if (kind !== 'crypto' && inRollover(ms)) return say('avoid', 'The New York day is ending. Spreads often jump until about 6 pm there.');

    const open = {}, off = [];
    for (const id of IDS) { const s = current(id, ms); if (s && s.holiday) off.push(CENTRES[id].name); open[id] = !!s && !s.holiday; }
    const both = open.london && open.newyork;
    const quietDay = off.length ? ' Bank holiday in ' + off.join(' and ') + '.' : '';

    if (kind === 'index') {
      const c = cashOf(inst), d = dayNo(c.tz, ms), m = minuteOf(c.tz, ms), inHours = isWeekday(d) && m >= c.open && m < c.close;
      if (inHours && c.off(d)) return say('quiet', 'The ' + c.name + ' stock market is closed for a holiday.');
      if (inHours) return say('busy', 'The ' + c.name + ' stock market is open.');
      if (open.london || open.newyork) return say('active', 'The ' + c.name + ' stock market is closed, but ' + (both ? 'London and New York are' : open.london ? 'London is' : 'New York is') + ' trading.' + quietDay);
      return say('quiet', 'The ' + c.name + ' stock market is closed.' + quietDay);
    }
    if (inst.sym === 'USDINR') {
      const d = dayNo('Asia/Kolkata', ms), m = minuteOf('Asia/Kolkata', ms);
      return isWeekday(d) && m >= 540 && m < 1020 ? say('active', 'Mumbai is trading. Indian holidays are not checked.') : say('quiet', 'Mumbai is closed.');
    }
    if (both) return say('busy', 'London and New York are both trading.');
    if (kind === 'crypto' && !marketOpen(ms, 'fx')) return say('quiet', 'Crypto stays open, but banks are closed, so trading is often thinner.');
    const homes = kind === 'fx' ? [inst.base, inst.quote].map((c) => HOME[c]).filter(Boolean) : ['newyork'];
    const live = IDS.filter((id) => open[id] && (id === 'london' || homes.includes(id)));
    if (live.length) return say('active', live.map((id) => CENTRES[id].name).join(' and ') + (live.length > 1 ? ' are' : ' is') + ' trading.' + quietDay);
    const awake = IDS.filter((id) => open[id]).map((id) => CENTRES[id].name);
    return say('quiet', (awake.length ? 'Only ' + awake.join(' and ') + (awake.length > 1 ? ' are' : ' is') + ' trading, and ' + inst.sym + ' usually moves less then.' : 'The main centres for ' + inst.sym + ' are not trading.') + quietDay);
  }

  /* Every moment the rating could change. */
  function edges(inst, from, to) {
    const t = new Set(), add = (x) => x > from && x < to && t.add(x), kind = kindOf(inst);
    for (const id of IDS) for (const s of sessions(id, from, to)) { add(s.open); add(s.close); }
    for (let d = dayNo(NY, from) - 1; d <= dayNo(NY, to) + 1; d++) {
      [1015, 1020, 1080].forEach((m) => add(at(NY, d, m)));
      if (kind !== 'crypto') { const w = marketWindow(d, kind); if (w) w.forEach(add); }
    }
    const extra = kind === 'index' ? cashOf(inst) : inst.sym === 'USDINR' ? { tz: 'Asia/Kolkata', open: 540, close: 1020 } : null;
    if (extra) for (let d = dayNo(extra.tz, from) - 1; d <= dayNo(extra.tz, to) + 1; d++) { add(at(extra.tz, d, extra.open)); add(at(extra.tz, d, extra.close)); }
    return [...t].sort((a, b) => a - b);
  }
  /* The period split into blocks of one level each. */
  function blocks(inst, from, to) {
    const out = [];
    for (const t of [from, ...edges(inst, from, to)]) {
      const r = rate(inst, t), last = out[out.length - 1];
      if (last && last.level === r.level) continue;
      if (last) last.end = t;
      out.push({ start: t, end: to, level: r.level, label: r.label });
    }
    return out;
  }
  function outlook(inst, ms) {
    const now = rate(inst, ms), b = blocks(inst, ms, ms + 12 * DAY);
    const best = b.find((x) => x.level === 'busy') || b.find((x) => x.level === 'active') || null;
    return { ...now, until: b.length > 1 ? b[0].end : null, then: b[1] || null, best: best && best.start > ms ? best : null };
  }

  /* ---------- what happens next ---------- */
  const RESETS = {
    prague: { name: 'Midnight in Prague (FTMO)', tz: 'Europe/Prague', minute: 0 },
    newyork: { name: '5 pm in New York', tz: NY, minute: 1020 }
  };
  function events(from, to, reset) {
    const out = [], add = (t, type, title, note) => t > from && t <= to && out.push({ t, type, title, note: note || '' });
    const all = {};
    for (const id of IDS) {
      all[id] = sessions(id, from - DAY, to);
      for (const s of all[id]) {
        const n = CENTRES[id].name, h = s.holiday ? s.holiday + ' there, so expect less trading.' : '';
        add(s.open, id, n + ' opens', h); add(s.close, 'close-' + id, n + ' closes');
      }
    }
    for (const l of all.london) for (const n of all.newyork) {
      const a = Math.max(l.open, n.open), b = Math.min(l.close, n.close);
      if (a < b && !l.holiday && !n.holiday) { add(a, 'overlap', 'London and New York overlap starts', 'Usually the busiest hours of the day.'); add(b, 'close-overlap', 'London and New York overlap ends'); }
    }
    for (let d = dayNo(NY, from) - 1; d <= dayNo(NY, to) + 1; d++) {
      const w = marketWindow(d, 'fx'), after = marketWindow(d + 1, 'fx'), before = marketWindow(d - 1, 'fx');
      if (w && after) add(at(NY, d, 1015), 'rollover', 'Spreads may widen', 'The New York day ends at 5 pm there.');
      if (w && !after) add(w[1], 'weekclose', weekday(d) === 5 && tradingDay(d + 3, 'fx') ? 'Forex closes for the weekend' : 'Forex closes for a holiday', 'Prices can jump before it reopens.');
      if (w && !before) add(w[0], 'weekopen', 'Forex reopens', 'Spreads are often wide in the first hour.');
    }
    const r = RESETS[reset];
    if (r) for (let d = dayNo(r.tz, from) - 1; d <= dayNo(r.tz, to) + 1; d++) if (isWeekday(r.minute ? d : d - 1) || isWeekday(d)) add(at(r.tz, d, r.minute), 'reset', 'Daily loss limit resets', r.name + '.');
    return out.sort((a, b) => a.t - b.t);
  }
  /* Killzones: short windows many price-action traders use, in New York time. Sources differ slightly on them. */
  const ZONES = [
    { id: 'asia', name: 'Asian range', open: 1200, close: 1440 },
    { id: 'lonopen', name: 'London open', open: 120, close: 300 },
    { id: 'nyopen', name: 'New York open', open: 420, close: 600 },
    { id: 'lonclose', name: 'London close', open: 600, close: 720 }
  ];
  function zones(id, from, to) {
    const z = ZONES.find((x) => x.id === id), out = [];
    for (let d = dayNo(NY, from) - 1; d <= dayNo(NY, to) + 1; d++) {
      const open = at(NY, d, z.open), close = at(NY, d, z.close);
      if (close > from && open < to && marketOpen(open, 'fx')) out.push({ id, open, close });
    }
    return out;
  }
  /* 9:30 am bells of the New York stock market, skipping its holidays. */
  function bells(from, to) {
    const out = [];
    for (let d = dayNo(NY, from) - 1; d <= dayNo(NY, to) + 1; d++) { const t = at(NY, d, 570); if (t > from && t <= to && isWeekday(d) && !NYSE.includes(iso(d))) out.push(t); }
    return out;
  }

  /* Short status for the toolbar icon. */
  const BADGES = { OFF: '#4B5563', SPR: '#DC2626', OVL: '#16A34A', NY: '#B45309', LDN: '#2563EB', TYO: '#7C3AED', SYD: '#0F766E' };
  function badge(ms) {
    const say = (text, title) => ({ text, color: BADGES[text] || '', title });
    if (!marketOpen(ms, 'fx')) return say('OFF', 'Forex is closed');
    if (inRollover(ms)) return say('SPR', 'Spreads often widen now');
    const on = (id) => { const s = current(id, ms); return s && !s.holiday; };
    if (on('london') && on('newyork')) return say('OVL', 'London and New York are both open');
    for (const [id, text] of [['newyork', 'NY'], ['london', 'LDN'], ['tokyo', 'TYO'], ['sydney', 'SYD']]) if (on(id)) return say(text, CENTRES[id].name + ' is open');
    return say('', 'Bank holiday in the open cities');
  }

  /* How much of the usual session range is already used. All values are prices. */
  function rangeUsed(high, low, average) {
    if (![high, low, average].every(Number.isFinite) || low <= 0 || high < low || average <= 0) return null;
    const pct = ((high - low) / average) * 100;
    return { range: high - low, pct, level: pct >= 100 ? 'over' : pct >= 75 ? 'high' : 'ok' };
  }

  /* The next alert time after `after`, with everything due at that moment. */
  function nextAlert(set, after, inst) {
    const on = (set && set.alerts) || {}, lead = (Number(set && set.lead) || 0) * MIN;
    const a = after + lead, b = a + 12 * DAY, due = events(a, b, on.reset ? (RESETS[set.reset] ? set.reset : 'prague') : '').filter((e) => on[e.type]);
    if (on.bell) for (const t of bells(a, b)) due.push({ t, type: 'bell', title: 'New York stock market opens', note: 'US indices and gold can move sharply.' });
    if (on.peak && inst) for (const x of blocks(inst, a - 1, b)) if (x.level === 'busy' && x.start > a) due.push({ t: x.start, type: 'peak', title: inst.sym + ' busiest hours start', note: '' });
    due.sort((x, y) => x.t - y.t);
    if (!due.length) return null;
    return { fire: due[0].t - lead, events: due.filter((e) => e.t === due[0].t) };
  }

  /* Sessions that will open at a different time for this viewer within the next `days` days. */
  function clockChanges(tz, ms, days) {
    const out = [];
    for (const id of IDS) {
      const c = CENTRES[id], d0 = dayNo(c.tz, ms), base = minuteOf(tz, at(c.tz, d0, c.open * 60));
      for (let i = 1; i <= (days || 14); i++) {
        const t = at(c.tz, d0 + i, c.open * 60);
        let diff = minuteOf(tz, t) - base;
        if (!diff || !isWeekday(d0 + i)) continue;
        diff = ((diff + 2160) % 1440) - 720;
        out.push({ id, name: c.name, from: t, shift: diff });
        break;
      }
    }
    return out;
  }
  /* Bank holidays in the next `days` days. */
  function holidaysAhead(ms, days) {
    const out = [];
    for (const id of IDS) { const d0 = dayNo(CENTRES[id].tz, ms); for (let d = d0; d <= d0 + days; d++) { const h = isWeekday(d) && holiday(id, d); if (h) out.push({ id, name: CENTRES[id].name, day: d, title: h }); } }
    return out.sort((a, b) => a.day - b.day);
  }

  return { MIN, HOUR, DAY, NY, CENTRES, IDS, HOLIDAYS, LEVELS, RESETS, offset, isZone, dayNo, minuteOf, at, iso, weekday, isWeekday, easter, goodFriday, kindOf, marketOpen, sessions, current, next, rate, edges, blocks, outlook, events, ZONES, zones, bells, BADGES, badge, rangeUsed, nextAlert, clockChanges, holidaysAhead, holidaysKnown };
});
