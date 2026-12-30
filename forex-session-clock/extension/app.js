/* Screen for the session clock. The maths is in engine.js and the wording in text.js. */
(function () {
  'use strict';
  const C = Clock, X = ClockText, $ = (id) => document.getElementById(id);
  const ext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome : null;
  const KEY = 'clock', STEP = 5 * C.MIN;
  const ALERTS = { peak: 'Busiest hours start for my market', bell: 'New York stock market opens (9:30 am there)', london: 'London opens', newyork: 'New York opens', overlap: 'London and New York overlap starts', tokyo: 'Tokyo opens', sydney: 'Sydney opens', rollover: 'Spreads may widen (4:55 pm New York)', weekclose: 'Forex closes for the weekend or a holiday', weekopen: 'Forex reopens', reset: 'My daily loss limit resets' };
  let set = { sym: 'EURUSD', tz: '', h12: null, alerts: {}, lead: 5, reset: 'prague', view: 'sessions', badge: true, avg: {}, today: {} };
  let view = null; // null follows the real time

  /* Extension storage, or the browser's own storage on the website. */
  const store = {
    async load() {
      if (ext) return (await ext.storage.local.get(KEY))[KEY];
      try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
    },
    save() {
      if (ext) return void ext.storage.local.set({ [KEY]: set }).catch(() => toast('Could not save your settings.'));
      try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { toast('Your browser is blocking storage, so settings will not be saved.'); }
    },
    onChange(fn) {
      if (ext) ext.storage.onChanged.addListener((ch, area) => area === 'local' && ch[KEY] && fn(ch[KEY].newValue));
      else addEventListener('storage', (e) => { if (e.key === KEY) try { fn(JSON.parse(e.newValue)); } catch { /* ignore damaged data */ } });
    }
  };
  /* Keeps only { key: 'typed text' } pairs from saved data. */
  const strings = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, x]) => typeof x === 'string' && x.length < 30));
  const num = (s) => { const t = String(s || '').trim().replace(/\s/g, ''); return /^\d*[.,]?\d+$|^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+[.,]$/.test(t) ? Number(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.')) : NaN; };
  function restore(v) {
    if (!v || typeof v !== 'object') return;
    const a = v.alerts && typeof v.alerts === 'object' ? v.alerts : {};
    set = {
      sym: typeof v.sym === 'string' && Object.hasOwn(Markets, v.sym) ? v.sym : 'EURUSD',
      tz: typeof v.tz === 'string' && v.tz && C.isZone(v.tz) ? v.tz : '',
      h12: typeof v.h12 === 'boolean' ? v.h12 : set.h12,
      alerts: Object.fromEntries(Object.keys(ALERTS).filter((k) => a[k]).map((k) => [k, 1])),
      lead: [0, 5, 15, 30].includes(v.lead) ? v.lead : 5,
      view: v.view === 'zones' ? 'zones' : 'sessions', badge: v.badge !== false, avg: strings(v.avg), today: strings(v.today),
      reset: v.reset === 'newyork' ? 'newyork' : 'prague'
    };
  }

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

  /* ---------- drawing ---------- */
  function draw() {
    const now = view === null ? Date.now() : view, tz = X.zone(set), h12 = set.h12, inst = Markets[set.sym];
    const T = (ms) => X.time(ms, tz, h12), W = (ms) => X.when(ms, now, tz, h12);
    const day = C.dayNo(tz, now), start = C.at(tz, day, 0), end = C.at(tz, day + 1, 0), pct = (ms) => ((Math.min(Math.max(ms, start), end) - start) / (end - start)) * 100;

    text('nowTime', T(Date.now()));
    /* Answer */
    const o = C.outlook(inst, now), live = view === null;
    $('hero').className = 'hero ' + o.level;
    text('level', o.label);
    const shut = o.level === 'closed' && o.until;
    $('opens').hidden = !shut;
    if (shut) text('opens', 'Market opens in ' + X.left(o.until - now));
    text('until', shut ? W(o.until) + '. Spreads are often wide at first.' : o.until ? (live ? '' : 'At ' + T(now) + ': ') + (live ? 'Until ' : 'until ') + W(o.until) + (live ? ' (' + X.left(o.until - now) + ' left)' : '') + ', then ' + o.then.label.toLowerCase() + '.' : '');
    text('why', o.why);
    $('best').hidden = !o.best;
    if (o.best) text('best', (o.best.level === 'busy' ? 'Next busiest hours: ' : 'Next active hours: ') + W(o.best.start) + ' to ' + T(o.best.end) + (live ? ', in ' + X.left(o.best.start - now) : '') + '.');

    const kz = set.view === 'zones', bell = C.bells(now, now + 8 * C.DAY)[0];
    document.querySelectorAll('[data-view]').forEach((b) => { const on = b.dataset.view === set.view; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('bell').hidden = !(kz && bell);
    if (bell) text('bell', '🔔 New York stock market opens ' + W(bell) + ', in ' + X.left(bell - now) + '.');

    /* Timeline */
    text('day', X.date(now, tz));
    $('live').hidden = live;
    const bar = (a, b, cls, title) => { const n = el('i', { className: cls, title }); n.style.left = pct(a) + '%'; n.style.width = pct(b) - pct(a) + '%'; return n; };
    const ringing = () => C.bells(start - 1, end - 1).map((t) => { const n = el('s', { title: 'New York stock market opens, ' + T(t) }); n.style.left = pct(t) + '%'; return n; });
    const mark = () => { const n = el('u', {}); n.style.left = pct(now) + '%'; return n; };
    const row = (name, small, sub, bars, cls) => el('div', { className: 'line ' + (cls || '') }, el('span', { className: 'who' }, el('b', { textContent: name }), ' ', el('small', { textContent: small }), el('em', { textContent: sub })), el('div', { className: 'track' }, ...bars, ...(kz ? ringing() : []), mark()));
    const rows = [row(set.sym, '', 'how busy', C.blocks(inst, start, end).map((b) => bar(b.start, b.end, b.level, b.label + ', ' + T(b.start) + ' to ' + T(b.end))), 'rating')];
    if (kz) for (const z of C.ZONES) {
      const cur = C.zones(z.id, now, now + 1)[0], nx = C.zones(z.id, now, now + 6 * C.DAY).find((x) => x.open > now);
      rows.push(row(z.name, '', cur ? 'ends in ' + X.left(cur.close - now) : nx ? (nx.open - now < C.DAY ? 'starts in ' + X.left(nx.open - now) : 'starts ' + X.date(nx.open, tz)) : '', C.zones(z.id, start, end).map((s) => bar(s.open, s.close, 'session', z.name + ' killzone, ' + W(s.open) + ' to ' + W(s.close))), cur ? 'on' : ''));
    } else for (const id of C.IDS) {
      const c = C.CENTRES[id], cur = C.current(id, now), nx = C.next(id, now);
      const sub = cur ? (cur.holiday ? 'bank holiday' : 'closes in ' + X.left(cur.close - now)) : nx ? (nx.open - now < C.DAY ? 'opens in ' + X.left(nx.open - now) : 'opens ' + X.date(nx.open, tz)) : 'closed';
      rows.push(row(c.name, X.time(now, c.tz, h12), sub, C.sessions(id, start, end).map((s) => bar(s.open, s.close, 'session' + (s.holiday ? ' holiday' : ''), c.name + (s.holiday ? ', ' + s.holiday : '') + ', ' + W(s.open) + ' to ' + W(s.close))), cur ? (cur.holiday ? 'off' : 'on') : ''));
    }
    $('rows').replaceChildren(...rows);
    const slide = $('slide'), len = Math.round((end - start) / C.MIN);
    slide.max = len - 5;
    if (document.activeElement !== slide || live) slide.value = Math.floor((now - start) / STEP) * 5;
    slide.setAttribute('aria-valuetext', T(now));
    text('slideTime', live ? 'Slide to plan' : T(now));
    $('hours').replaceChildren(...[0, 6, 12, 18].map((h) => { const t = C.at(tz, day, h * 60), n = el('span', { textContent: h12 ? (h % 12 || 12) + (h < 12 ? ' am' : ' pm') : String(h).padStart(2, '0') + ':00' }); n.style.left = pct(t) + '%'; return n; }));

    drawRange(now, inst);

    /* Notices */
    const notes = [], word = (m) => { const a = Math.abs(m); return a % 60 ? a + ' minutes' : a / 60 + (a === 60 ? ' hour' : ' hours'); };
    const groups = {};
    for (const c of C.clockChanges(tz, now, 14)) (groups[c.shift] = groups[c.shift] || []).push(c);
    for (const g of Object.values(groups)) {
      const first = Math.min(...g.map((c) => c.from)), names = g.map((c) => c.name);
      notes.push('Clock change: from ' + X.date(first, tz) + ', ' + names.join(' and ') + (g.length > 1 ? ' open ' : ' opens ') + word(g[0].shift) + (g[0].shift < 0 ? ' earlier' : ' later') + ' for you' + (g.length === 1 ? ', at ' + T(g[0].from) : '') + '.');
    }
    const hol = {};
    for (const h of C.holidaysAhead(now, 7)) (hol[h.day + h.title] = hol[h.day + h.title] || { ...h, names: [] }).names.push(h.name);
    for (const h of Object.values(hol)) notes.push((h.day === day ? 'Today' : X.date(h.day * C.DAY + C.DAY / 2, 'UTC')) + ': ' + h.title + ' in ' + h.names.join(', ') + '. ' + (/-(12-25|01-01)$/.test(C.iso(h.day)) ? 'Forex is closed.' : 'Expect less trading.'));
    if (/-12-(2[4-9]|3[01])$/.test(C.iso(day))) notes.push('Late December is often thin, even in the usual busiest hours.');
    const unknown = C.IDS.filter((id) => !C.holidaysKnown(id, day)).map((id) => C.CENTRES[id].name);
    if (unknown.length) notes.push('Bank holidays this far ahead are not listed yet for ' + unknown.join(', ') + '.');
    $('notices').hidden = !notes.length;
    if ($('notices').dataset.key !== notes.join()) { $('notices').dataset.key = notes.join(); $('notices').replaceChildren(...notes.map((n) => el('p', { textContent: n }))); }

    /* Coming up */
    const by = new Map();
    const soon = C.events(now, now + 6 * C.DAY, set.alerts.reset ? set.reset : '');
    if (kz) { for (const t of C.bells(now, now + 6 * C.DAY)) soon.push({ t, title: 'New York stock market opens' }); for (const z of C.ZONES) for (const s of C.zones(z.id, now, now + 6 * C.DAY)) if (s.open > now) soon.push({ t: s.open, title: z.name + ' killzone starts' }); soon.sort((a, b) => a.t - b.t); }
    for (const e of soon) { if (e.type === 'close-overlap') continue; if (!by.has(e.t)) { if (by.size === 6) break; by.set(e.t, []); } by.get(e.t).push(e.title); }
    $('events').replaceChildren(...[...by].map(([t, names]) => el('li', {}, el('b', { textContent: W(t) }), el('span', { textContent: names.join(', ') }), el('small', { textContent: 'in ' + X.left(t - now) }))));
    text('tzSum', tz.replace(/_/g, ' ') + (set.tz ? '' : ' (from your device)'));
  }

  /* ---------- range used ---------- */
  let picked = ''; // session chosen by hand; empty follows the clock
  function drawRange(now, inst) {
    const live = C.IDS.map((id) => C.current(id, now)).filter(Boolean).sort((a, b) => b.open - a.open)[0];
    const id = picked || (live ? live.id : 'newyork'), cur = C.current(id, now), city = C.CENTRES[id].name, key = inst.sym + ':' + id;
    // Today's high and low belong to one session only, so yesterday's numbers never carry over.
    const day = cur ? key + ':' + cur.open : key;
    const typed = (k) => set.today[day + ':' + k] || '';
    if (!$('rangeSeg').children.length) $('rangeSeg').append(...C.IDS.map((x) => el('button', { type: 'button', textContent: C.CENTRES[x].name, onclick: () => { picked = x; draw(); } })));
    [...$('rangeSeg').children].forEach((b, i) => { b.classList.toggle('on', C.IDS[i] === id); b.setAttribute('aria-pressed', C.IDS[i] === id); });
    const put = (n, v, k) => { const i = $(n); if (i.dataset.key !== k || document.activeElement !== i) { i.value = v; i.dataset.key = k; } };
    put('rHigh', typed('h'), day + ':h'); put('rLow', typed('l'), day + ':l'); put('rAvg', set.avg[key] || '', key);
    text('rAvgLabel', 'Average (' + inst.unit + ')');
    const average = num(set.avg[key]) * inst.pip, hi = num(typed('h')), lo = num(typed('l')), u = C.rangeUsed(hi, lo, average);
    const n = (v) => String(Number((v / inst.pip).toFixed(1)));
    $('rMeter').hidden = !u; $('rMeter').className = 'meter ' + (u ? u.level : '');
    if (u) $('rMeter').firstElementChild.style.width = Math.min(100, u.pct) + '%';
    text('rangeSum', u ? Math.round(u.pct) + '% of average ' + city : '');
    const bad = hi > 0 && lo > 0 && hi < lo;
    $('rMsg').className = 'msg ' + (bad || (u && u.level === 'over') ? 'over' : u ? u.level : 'hint');
    text('rMsg', bad ? 'The high is below the low. Check both prices.' : u ? n(u.range) + ' of ' + n(average) + ' ' + inst.unit + ': ' + Math.round(u.pct) + '% of the average ' + city + ' range is used.' + (u.level === 'over' ? ' It has already moved more than usual.' : u.level === 'high' ? ' Be careful with breakout entries.' : '')
      : average > 0 ? 'Now type the high and low of this ' + city + ' session.' : 'Get the average once from your own chart. Our TradingView indicator shows it. It is saved for ' + inst.sym + '.');
    const link = $('size');
    link.hidden = !Brand.calculator;
    if (Brand.calculator) { const q = new URL(Brand.calculator); q.searchParams.set('symbol', inst.sym); if (average > 0) { q.searchParams.set('range', String(Number(average.toPrecision(8)))); q.searchParams.set('session', city); } link.href = q.href; }
  }

  /* ---------- copy ---------- */
  function planText(discord) {
    const now = view === null ? Date.now() : view, tz = X.zone(set), day = C.dayNo(tz, now), start = C.at(tz, day, 0), end = C.at(tz, day + 1, 0);
    const t = (ms) => (discord ? '<t:' + ms / 1000 + ':t>' : X.time(ms, tz, set.h12)), out = [];
    out.push(discord ? '🕐 **Forex sessions, <t:' + Math.floor((start + C.DAY / 2) / 1000) + ':D>** (shown in your time)' : '🕐 Forex sessions, ' + X.date(now, tz) + ' (' + tz.replace(/_/g, ' ') + ' time)');
    for (const id of C.IDS) for (const s of C.sessions(id, start, end)) if (s.open >= start) out.push('• ' + C.CENTRES[id].name + ': ' + t(s.open) + ' to ' + t(s.close) + (s.holiday ? ' (' + s.holiday + ')' : ''));
    if (out.length === 1) out.push('• No sessions open on this day');
    // Blocks are read past midnight so a busy period is never cut in half.
    for (const b of C.blocks(Markets[set.sym], start - C.DAY, end + C.DAY)) if (b.level === 'busy' && b.start >= start && b.start < end) out.push('⭐ Busiest for ' + set.sym + ': ' + t(b.start) + ' to ' + t(b.end));
    return out.join('\n') + '\n\nvia ' + Brand.site;
  }
  async function copy(button, value) {
    let ok = true;
    try { await navigator.clipboard.writeText(value); } catch {
      const a = el('textarea', { value }); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove();
    }
    if (!ok) return toast('Your browser blocked copying.');
    const label = button.dataset.label || (button.dataset.label = button.textContent);
    button.textContent = 'Copied!'; clearTimeout(button.t); button.t = setTimeout(() => (button.textContent = label), 1400);
  }

  /* ---------- alerts ---------- */
  const allowed = async () => (ext ? ext.permissions.contains({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const ask = async () => (ext ? ext.permissions.request({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && (await Notification.requestPermission()) === 'granted');
  async function drawAlerts() {
    const n = Object.keys(set.alerts).length, ok = await allowed().catch(() => false), can = ext || typeof Notification !== 'undefined';
    text('alertSum', n ? n + ' on' : 'off');
    $('allow').hidden = !(n && !ok && can);
    text('alertMsg', !n ? '' : !ok ? (can ? 'Your browser needs permission to show these alerts.' : 'This browser cannot show notifications. Alerts will appear on this page.') : ext ? 'Alerts also arrive when the clock is closed, as long as Chrome is running.' : 'Keep this page open to get alerts.');
  }
  function notify(m) {
    try {
      if (ext) return ext.notifications.create('', { type: 'basic', iconUrl: 'icons/icon128.png', title: m.title, message: m.body });
      new Notification(m.title, { body: m.body, icon: 'icons/icon128.png' }); // some phones only allow this from an app
    } catch { /* the message on the page is enough */ }
    toast(m.title);
  }
  let checked = Date.now();
  function webAlerts() { // the extension's background script does this job there
    const now = Date.now();
    const inst = Markets[set.sym];
    for (let a = C.nextAlert(set, checked, inst); a && a.fire <= now; a = C.nextAlert(set, a.fire, inst)) if (now - a.fire < 10 * C.MIN) notify(X.alert(a, set));
    checked = now;
  }

  /* ---------- controls ---------- */
  function fill() {
    $('sym').value = set.sym; $('fmt').value = set.h12 ? '12' : '24'; $('lead').value = String(set.lead); $('reset').value = set.reset;
    $('badge').checked = set.badge; $('tz').value = set.tz; for (const k in ALERTS) $('al-' + k).checked = !!set.alerts[k];
    draw(); drawAlerts();
  }
  const change = (id, fn) => $(id).addEventListener('change', () => { fn($(id).value); store.save(); fill(); });
  function setup() {
    const groups = {};
    for (const m of Object.values(Markets)) (groups[m.group] = groups[m.group] || el('optgroup', { label: m.group })).append(el('option', { value: m.sym, textContent: m.sym }));
    $('sym').append(...Object.values(groups));
    const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    if (set.tz && !zones.includes(set.tz)) zones.unshift(set.tz);
    $('tz').append(el('option', { value: '', textContent: 'From my device' }), ...['UTC', ...zones.filter((z) => z !== 'UTC')].map((z) => el('option', { value: z, textContent: z.replace(/_/g, ' ') })));
    $('reset').append(...Object.entries(C.RESETS).map(([k, r]) => el('option', { value: k, textContent: r.name })));
    $('alertList').append(...Object.entries(ALERTS).map(([k, label]) => el('label', { className: 'check' }, Object.assign(el('input', { type: 'checkbox', id: 'al-' + k }), { onchange: async (e) => {
      if (e.target.checked) set.alerts[k] = 1; else delete set.alerts[k];
      store.save(); // first, because asking for permission can close the popup
      drawAlerts(); draw();
      if (e.target.checked && !(await allowed())) { await ask().catch(() => false); drawAlerts(); }
    } }), label)));
    $('legend').append(...['busy', 'active', 'quiet', 'avoid', 'closed'].map((k) => el('span', {}, el('i', { className: k }), C.LEVELS[k])));

    change('sym', (v) => { set.sym = v; picked = ''; }); change('tz', (v) => (set.tz = v)); change('fmt', (v) => (set.h12 = v === '12'));
    change('lead', (v) => (set.lead = Number(v))); change('reset', (v) => (set.reset = v));
    $('badgeBox').hidden = !ext;
    $('badge').onchange = () => { set.badge = $('badge').checked; store.save(); };
    document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { set.view = b.dataset.view; store.save(); draw(); }));
    for (const [n, box] of [['rHigh', 'today'], ['rLow', 'today'], ['rAvg', 'avg']]) $(n).addEventListener('input', () => {
      const k = $(n).dataset.key, v = $(n).value.trim().slice(0, 20);
      if (v) set[box][k] = v; else delete set[box][k];
      const keys = Object.keys(set.today); for (const old of keys.slice(0, -40)) delete set.today[old]; // keep storage small
      store.save(); draw();
    });
    $('slide').addEventListener('input', () => { const tz = X.zone(set), now = view === null ? Date.now() : view; view = C.at(tz, C.dayNo(tz, now), 0) + Number($('slide').value) * C.MIN; draw(); });
    const move = (n) => () => { const tz = X.zone(set), now = view === null ? Date.now() : view; view = C.at(tz, C.dayNo(tz, now) + n, C.minuteOf(tz, now)); draw(); };
    $('prev').onclick = move(-1); $('next').onclick = move(1); $('live').onclick = () => { view = null; draw(); };
    $('copy').onclick = () => copy($('copy'), planText(false)); $('copyDiscord').onclick = () => copy($('copyDiscord'), planText(true)); $('copyPost').onclick = () => copy($('copyPost'), X.post(view === null ? Date.now() : view));
    $('allow').onclick = async () => { await ask().catch(() => false); drawAlerts(); };
    $('testAlert').onclick = async () => { if (!(await allowed()) && !(await ask().catch(() => false))) { drawAlerts(); return toast('Notifications are blocked. Allow them in your browser settings.'); } notify({ title: 'Test alert', body: 'Your session alerts will look like this.' }); drawAlerts(); };

    const url = new URL(Brand.url); url.searchParams.set('utm_source', 'session-clock');
    $('logo').href = url.href;
    if (!location.hostname.endsWith(url.hostname)) { $('siteLink').href = url.href; $('siteLink').textContent = 'More from ' + Brand.site; $('siteLink').hidden = false; }
  }
  async function place() {
    if (!ext) return document.body.classList.add('panel');
    const popup = !!ext.extension.getViews({ type: 'popup' }).includes(window);
    document.body.classList.toggle('panel', !popup);
    if (popup && ext.sidePanel && ext.sidePanel.open) {
      const w = await ext.windows.getCurrent();
      $('pin').hidden = false;
      $('pin').onclick = () => ext.sidePanel.open({ windowId: w.id }).then(() => window.close()).catch(() => toast('Could not open the side panel.'));
    }
  }
  (async function start() {
    set.h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 !== false;
    restore(await store.load().catch(() => null));
    setup(); fill(); place();
    store.onChange((v) => { restore(v); fill(); });
    let shown = Math.floor(Date.now() / C.MIN);
    setInterval(() => {
      if (!ext) webAlerts();
      const m = Math.floor(Date.now() / C.MIN);
      if (m !== shown && !document.hidden) { shown = m; if (view === null) draw(); else text('nowTime', X.time(Date.now(), X.zone(set), set.h12)); }
    }, 1000);
    document.addEventListener('visibilitychange', () => !document.hidden && draw());
  })();
})();
