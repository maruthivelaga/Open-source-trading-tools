/* Times and sentences, shared by the page and the background alerts. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), { site: 'TradingMonsterAI.com' });
  else root.NewsText = factory(root.News, root.Brand);
})(typeof self !== 'undefined' ? self : this, function (N, Brand) {
  'use strict';
  const cache = new Map();
  const device = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const zone = (set) => (set && set.tz && N.isZone(set.tz) ? set.tz : device());
  function time(ms, tz, h12) {
    const m = N.minuteOf(tz, ms), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
    return h12 ? (h % 12 || 12) + ':' + mm + (h < 12 ? ' am' : ' pm') : String(h).padStart(2, '0') + ':' + mm;
  }
  function date(ms, tz) {
    if (!cache.has(tz)) cache.set(tz, new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }));
    return cache.get(tz).format(ms).replace(',', '');
  }
  function left(ms) {
    const m = Math.max(1, Math.ceil(ms / N.MIN)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    const join = (a, b) => (b[0] === '0' ? a : a + ' ' + b);
    return d ? join(d + 'd', h + 'h') : h ? join(h + 'h', (m % 60) + 'm') : m + 'm';
  }
  const when = (ms, from, tz, h12) => (N.dayNo(tz, ms) === N.dayNo(tz, from) ? '' : date(ms, tz) + ', ') + time(ms, tz, h12);
  const names = (events) => [...new Set(events.map((e) => e.type.name))].join(' and ');
  const LEVEL = { 3: 'High', 2: 'Medium', 1: 'Low' };

  /* The usual reaction in one sentence. `dir` is 1 when the result is above the forecast, -1 when below, 0 when equal. */
  function meaning(type, read, dir, inst) {
    const r = type.reads[read] || type.reads[0], say = (mood, head, body) => ({ mood, head, body });
    if (type.kind === 'text') return say('flat', 'No steady pattern', 'There is no single number to compare. Watch how the price reacts first.');
    const what = type.reads.length > 1 ? r[0] : 'A result';
    if (!dir) return say('flat', 'Usually a smaller move', what + ' in line with the forecast is mostly in the price already.' + (type.kind === 'rate' ? ' The statement and any press conference often matter more.' : ' Revisions and details can still move it.'));
    const e = N.effect(type, read, dir, inst), side = dir > 0 ? 'above' : 'below', strong = dir * r[1] > 0;
    if (e === null) return say('flat', inst.sym + ' is not directly affected', 'This release is about ' + (type.id === 'EIA' ? 'oil' : 'the ' + type.ccy) + '. ' + inst.sym + ' can still move with the wider market.');
    if (!e) return say('flat', 'No steady pattern for ' + inst.sym, inst.sym + ' has moved both ways after results like this. Expect a fast move, but do not guess the side.');
    const start = what + ' coming in ' + side + ' the forecast usually ';
    const why = type.kind === 'oil' ? start + (strong ? 'means more oil is available than expected, which weighs on' : 'means less oil is available than expected, which supports') + ' the oil price.'
      : inst.group === 'Forex' ? start + (strong ? 'lifts' : 'weakens') + ' the ' + type.ccy + ', so ' + inst.sym + ' tends to ' + (e > 0 ? 'rise' : 'fall') + '.'
      : inst.group === 'Metals' ? start + (strong ? 'lifts the dollar and US interest rates, which weighs on ' : 'weakens the dollar and US interest rates, which supports ') + inst.name.toLowerCase() + '.'
      : start + (strong ? 'points to higher interest rates, which weighs on shares.' : 'points to lower interest rates, which supports shares.');
    return say(e > 0 ? 'up' : 'down', inst.sym + ' tends to go ' + (e > 0 ? 'up' : 'down') + ' at first', why);
  }

  /* Two releases at one moment can pull in different directions. */
  const clash = (events) => (events.length > 1 ? 'Two or more releases come out together, so the first move can be mixed.' : '');

  function alert(a, set, inst) {
    const lead = a.events[0].t - a.fire, w = N.windows(inst, set, a.events[0].t, a.events[0].t)[0], tz = zone(set), h12 = set.h12 !== false;
    return { title: names(a.events) + (lead ? ' in ' + left(lead) : ' now'), body: time(a.events[0].t, tz, h12) + (a.events.some((e) => e.est) ? ' (usual time)' : '') + '. Matters for ' + inst.sym + '.' + (w ? ' No-trade time: ' + time(w.start, tz, h12) + ' to ' + time(w.end, tz, h12) + '.' : '') };
  }

  /* Week plan for a chat. Discord shows each reader their own time. */
  function plan(events, set, inst, discord) {
    const tz = zone(set), out = [], days = new Map();
    for (const e of events) { const d = N.dayNo(tz, e.t); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
    out.push((discord ? '🗓️ **News this week' : '🗓️ News this week') + (inst ? ' for ' + inst.sym : '') + (discord ? '** (shown in your time)' : ' (' + tz.replace(/_/g, ' ') + ' time)'));
    for (const [, list] of days) {
      if (!discord) out.push('', date(list[0].t, tz));
      for (const e of list) out.push((N.tier(e.type, inst) === 3 ? '🔴 ' : N.tier(e.type, inst) === 2 ? '🟠 ' : '⚪ ') + (discord ? '<t:' + e.t / 1000 + ':F>' : time(e.t, tz, set.h12)) + ' ' + e.type.name + (e.est ? ' (usual time)' : ''));
    }
    if (!events.length) out.push('No releases in this calendar.');
    return out.join('\n') + '\n\nvia ' + Brand.site;
  }
  /* One post of at most 280 characters for X; a link counts as 23. Only the highest-impact releases, times in UTC and New York. */
  function post(events, inst) {
    const head = '🔴 Big news for ' + inst.sym + ' (UTC | New York)', tail = Brand.site, rows = [];
    let used = head.length + 23 + 2, more = 0;
    for (const e of events.filter((x) => N.tier(x.type, inst) === 3)) {
      const row = date(e.t, 'UTC') + ' ' + time(e.t, 'UTC', false) + ' | ' + time(e.t, 'America/New_York', false) + ' ' + e.type.name.replace(/ \(.*\)/, '') + (e.est ? '*' : '');
      if (more || used + row.length + 1 > 262) more++; else { rows.push(row); used += row.length + 1; }
    }
    return [head, ...(rows.length ? rows : ['Nothing big in the next 7 days.']), ...(more ? ['+' + more + ' more'] : []), tail].join('\n');
  }

  /* Calendar file for Google, Apple or Outlook calendars. */
  function ics(events, now, lead) {
    const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), esc = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
    const bytes = (s) => new TextEncoder().encode(s).length;
    const fold = (s) => { const out = []; let line = ''; for (const ch of s) { if (bytes(line + ch) > 74) { out.push(line); line = ' '; } line += ch; } return [...out, line].join('\r\n'); };
    const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TradingMonsterAI//Economic News Guide//EN', 'CALSCALE:GREGORIAN'];
    for (const e of events) rows.push('BEGIN:VEVENT', 'UID:' + (e.own ? 'own-' + encodeURIComponent(e.type.name).slice(0, 40) : e.type.id) + '-' + e.t / N.MIN + '@tradingmonsterai.com', 'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(e.t), 'DTEND:' + stamp(e.t + 15 * N.MIN),
      'SUMMARY:' + esc(e.type.name), 'DESCRIPTION:' + esc(LEVEL[e.type.tier] + ' impact. ' + e.type.what + (e.est ? ' The time shown is the usual one, not an official time.' : '') + (e.type.url ? ' Official source: ' + e.type.url : '')),
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.type.name), 'TRIGGER:-PT' + lead + 'M', 'END:VALARM', 'END:VEVENT');
    return [...rows, 'END:VCALENDAR', ''].map(fold).join('\r\n');
  }
  return { device, zone, time, date, left, when, names, LEVEL, clash, meaning, alert, plan, post, ics };
});
