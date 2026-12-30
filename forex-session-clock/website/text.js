/* Times and sentences, shared by the page and the background alerts. */
(function (root) {
  'use strict';
  const C = root.Clock, cache = new Map();
  const device = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const zone = (set) => (set && set.tz && C.isZone(set.tz) ? set.tz : device());
  function part(tz, opts, ms) {
    const key = tz + JSON.stringify(opts);
    if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts }));
    return cache.get(key).format(ms);
  }
  function time(ms, tz, h12) {
    const m = C.minuteOf(tz, ms), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
    return h12 ? (h % 12 || 12) + ':' + mm + (h < 12 ? ' am' : ' pm') : String(h).padStart(2, '0') + ':' + mm;
  }
  const date = (ms, tz) => part(tz, { weekday: 'short', day: 'numeric', month: 'short' }, ms).replace(',', '');
  function left(ms) {
    const m = Math.max(1, Math.ceil(ms / C.MIN)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    const join = (a, b) => (b[0] === '0' ? a : a + ' ' + b);
    return d ? join(d + 'd', h + 'h') : h ? join(h + 'h', (m % 60) + 'm') : m + 'm';
  }
  /* "6:30 pm", with the day in front when it is not the same day as `from`. */
  const when = (ms, from, tz, h12) => (C.dayNo(tz, ms) === C.dayNo(tz, from) ? '' : date(ms, tz) + ', ') + time(ms, tz, h12);
  function alert(a, set) {
    const lead = a.events[0].t - a.fire, notes = [...new Set(a.events.map((e) => e.note).filter(Boolean))];
    return { title: a.events.map((e) => e.title).join('. ') + (lead ? ' (in ' + left(lead) + ')' : ''), body: [time(a.events[0].t, zone(set), set && set.h12) + '.', ...notes].join(' ') };
  }
  /* One short post for Telegram or X. X allows 280 characters and counts any link as 23. */
  const POST_ZONES = [['UTC', () => 'UTC'], ['America/New_York', (o) => (o === -4 ? 'EDT' : 'EST')], ['Europe/London', (o) => (o ? 'BST' : 'GMT')], ['Asia/Kolkata', () => 'IST'], ['Asia/Dubai', () => 'GST']];
  function post(ms) {
    const day = C.dayNo(C.NY, ms + 7 * C.HOUR), noon = C.at(C.NY, day, 720), from = C.at(C.NY, day - 1, 900), to = C.at(C.NY, day, 1020);
    let early = false;
    const line = (name, t) => name + ' ' + POST_ZONES.map(([tz]) => { const before = C.dayNo(tz, t) < day; early = early || before; return time(t, tz, false) + (before ? '*' : ''); }).join('|');
    const rows = [];
    for (const [id, name] of [['sydney', 'Sydney'], ['tokyo', 'Tokyo'], ['london', 'London'], ['newyork', 'New York']]) for (const s of C.sessions(id, from, to)) if (C.dayNo(C.CENTRES[id].tz, s.open) === day) rows.push(line(name + (s.holiday ? ' (holiday)' : ''), s.open));
    const head = '🕐 Forex opens, ' + date(day * C.DAY + C.DAY / 2, 'UTC');
    if (!C.marketOpen(noon, 'fx')) return head + '\nForex is closed.\n\n' + root.Brand.site;
    const labels = POST_ZONES.map(([tz, f]) => f(C.offset(tz, noon) / C.HOUR)).join('|');
    return [head, labels, ...rows, ...(early ? ['*day before'] : []), root.Brand.site].join('\n');
  }
  root.ClockText = { post, device, zone, time, date, left, when, alert };
})(typeof self !== 'undefined' ? self : this);
