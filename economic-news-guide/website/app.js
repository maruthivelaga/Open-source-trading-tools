/* Screen for the news guide. The maths is in engine.js and the wording in text.js. */
(function () {
  'use strict';
  const N = News, X = NewsText, KEY = NewsSettings.KEY, $ = (id) => document.getElementById(id);
  const ext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome : null;
  let set = NewsSettings.clean(null), guess12 = true;
  let week = 0;       // 0 is the 7 days from today
  let picked = '';    // release chosen by hand in the guide; empty follows the next one
  let read = 0;       // which number of the release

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
  function restore(v) { set = NewsSettings.clean(v); if (set.h12 === null) set.h12 = guess12; }

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }
  const inst = () => Markets[set.sym], tz = () => X.zone(set);
  const T = (ms) => X.time(ms, tz(), set.h12), W = (ms) => X.when(ms, Date.now(), tz(), set.h12);
  const press = (sel, key, value) => document.querySelectorAll(sel).forEach((b) => { const on = b.dataset[key] === String(value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  /* Date boxes hold wall-clock time in the chosen time zone, which may not be the device's. */
  const toBox = (ms) => { const z = tz(), m = N.minuteOf(z, ms); return N.iso(N.dayNo(z, ms)) + 'T' + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  function fromBox(v) {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(v || '');
    return m ? N.at(tz(), Date.UTC(+m[1], m[2] - 1, +m[3]) / N.DAY, m[4] * 60 + +m[5]) : NaN;
  }

  /* ---------- drawing ---------- */
  function draw() {
    const now = Date.now(), i = inst(), s = N.status(i, set, now), w = s.window, gaps = N.unknown(i, set, now), unsure = s.state === 'clear' && gaps.length > 0;
    text('nowTime', T(now));
    $('hero').className = 'hero ' + (unsure ? 'soon' : w ? s.state : '');
    text('state', s.state === 'stop' ? 'No-trade time' : s.state === 'soon' ? 'News soon' : unsure ? 'Some dates missing' : w ? 'Clear for now' : 'No news listed');
    if (w) {
      const first = w.events.find((e) => e.t > now) || w.events[w.events.length - 1], same = w.events.filter((e) => e.t === first.t), usual = same.some((e) => e.est) ? ' (usual time)' : '';
      text('nextup', X.names(same));
      text('until', s.state === 'stop' ? (first.t > now ? 'Comes out in ' + X.left(first.t - now) + '. ' : 'Came out at ' + T(first.t) + '. ') + 'Wait until after ' + T(w.end) + '.' : W(first.t) + usual + ', in ' + X.left(first.t - now));
      const follow = same.map((e) => e.type.follow).find(Boolean);
      text('note', [s.state === 'stop' ? '' : 'No-trade time: ' + T(w.start) + ' to ' + T(w.end) + '.', follow ? 'A ' + follow[1] + ' follows at ' + T(first.t + follow[0] * N.MIN) + ' and can move prices again.' : '', X.clash(same)].filter(Boolean).join(' '));
    } else { text('nextup', ''); text('until', set.rule === 'ftmo' ? "Nothing on FTMO's restricted list affects " + set.sym + '.' : 'No dates are listed for ' + set.sym + ' at this importance.'); text('note', ''); }

    const old = now > N.LAST || now - Date.parse(N.checked) > 200 * N.DAY;
    const warn = [old ? 'These dates were checked on ' + X.date(Date.parse(N.checked), 'UTC') + ' ' + N.checked.slice(0, 4) + '. Update to the latest version.' : '', gaps.length ? 'Dates are not listed yet for: ' + gaps.map((g) => g.name).join(', ') + '. Check these yourself.' : '', i.sym === 'USDINR' ? 'Indian releases are not included.' : ''].filter(Boolean).join(' ');
    $('notice').hidden = !warn; text('notice', warn);

    drawGuide(now); drawCheck(); drawList(now);
    text('ruleSum', set.rule === 'ftmo' ? 'FTMO: 2 minutes each side' : set.before + ' min before, ' + set.after + ' min after');
    text('ownSum', set.own.length ? set.own.length + ' added' : '');
    text('tzSum', tz().replace(/_/g, ' ') + (set.tz ? '' : ' (from your device)'));
  }

  function drawGuide(now) {
    const i = inst(), up = N.list(now - 60 * N.MIN, now + 400 * N.DAY, { inst: i, min: 2 }).find((e) => e.type.kind !== 'text');
    const id = picked || (up ? up.type.id : 'CPI'), type = N.TYPES[id];
    if ($('release').value !== id) $('release').value = id;
    if (read >= type.reads.length) read = 0;
    const nx = N.list(now + 1, now + 700 * N.DAY).find((e) => e.type === type);
    text('what', type.what + (nx ? ' Next: ' + W(nx.t) + (nx.est ? ' (usual time).' : '.') : ' The next date is not listed yet.'));
    $('reads').hidden = type.reads.length < 2;
    if ($('reads').dataset.id !== id) { $('reads').dataset.id = id; $('reads').replaceChildren(...type.reads.map((r, k) => el('button', { type: 'button', textContent: r[0], onclick: () => { read = k; draw(); } }))); $('forecast').value = ''; $('actual').value = ''; }
    [...$('reads').children].forEach((b, k) => { b.classList.toggle('on', k === read); b.setAttribute('aria-pressed', k === read); });
    const written = type.kind === 'text';
    $('ways').hidden = $('numbers').hidden = written;
    const word = (e) => (e === null ? 'Not directly affected' : e ? i.sym + (e > 0 ? ' ↑ up' : ' ↓ down') : 'No steady pattern'), mood = (e) => (e > 0 ? 'up' : e < 0 ? 'down' : 'flat');
    if (!written) for (const [box, dir] of [['wayUp', 1], ['wayDown', -1]]) { const e = N.effect(type, read, dir, i); text(box, word(e)); $(box).className = mood(e); }
    const f = $('forecast').value.trim(), a = $('actual').value.trim(), dir = f && a ? N.compare(a, f) : undefined, v = $('verdict');
    v.hidden = !written && dir === undefined;
    if (v.hidden) return;
    const m = dir === null ? { mood: 'flat', head: 'Check both numbers', body: 'Type them like 3.2%, 256K or -0.1.' } : X.meaning(type, read, dir || 0, i);
    v.firstElementChild.className = m.mood; v.firstElementChild.textContent = m.head; v.lastElementChild.textContent = m.body;
  }

  function drawCheck() {
    const t = fromBox($('entry').value), box = $('safe'), i = inst();
    box.hidden = !Number.isFinite(t);
    if (box.hidden) return;
    const hold = Number($('hold').value), r = N.check(i, set, t, hold), list = (w) => X.names(w.events) + ' at ' + T(w.events[0].t), ftmo = set.rule === 'ftmo';
    let cls = 'good', head = 'Clear of listed news', body = 'No listed news that matters for ' + i.sym + ' in this time.';
    if (r.entry) { const c = N.nextClear(i, set, t); cls = 'bad'; head = 'Do not enter then'; body = list(r.entry) + ' is too close. The next clear time is ' + X.when(c, t, tz(), set.h12) + '.'; }
    else if (r.exit) { cls = 'bad'; head = 'Your exit is too close to news'; body = list(r.exit) + ' is close to when you plan to close.' + (r.during.length ? ' ' + list(r.during[0]) + ' also comes out while you are in the trade.' : ''); }
    else if (r.during.length) { cls = 'care'; head = 'News comes out while you are in the trade'; body = r.during.map(list).join('. ') + '.' + (ftmo ? ' Holding is allowed, but a stop loss or target that fills in the no-trade time breaks the rule.' : ' Prices can jump past your stop loss.'); }
    else if (r.unknown.length) { cls = 'care'; head = 'Not sure'; body = 'Nothing is listed, but dates this far ahead are missing for: ' + r.unknown.map((x) => x.name).join(', ') + '.'; }
    if (r.unknown.length && (r.entry || r.exit || r.during.length)) body += ' Dates are also missing for: ' + r.unknown.map((x) => x.name).join(', ') + '.';
    if (t < Date.now() - N.MIN) body += ' This time is in the past.';
    box.className = 'verdict ' + cls; box.firstElementChild.textContent = head; box.lastElementChild.textContent = body;
  }

  const span = () => { const z = tz(), d = N.dayNo(z, Date.now()) + week * 7; return [N.at(z, d, 0), N.at(z, d + 7, 0) - 1]; };
  const shown = () => N.list(...span(), { inst: set.mine ? inst() : null, min: set.show, set });
  function drawList(now) {
    const [from, to] = span(), z = tz(), events = shown(), out = [];
    text('week', week ? X.date(from, z) + ' to ' + X.date(to, z) : 'Next 7 days');
    $('prev').disabled = week <= 0; $('next').disabled = from + 7 * N.DAY > N.LAST;
    $('mineBtn').textContent = set.sym; press('[data-mine]', 'mine', set.mine ? 1 : 0); press('[data-show]', 'show', set.show);
    let day = null;
    for (const e of events) {
      const d = N.dayNo(z, e.t);
      if (d !== day) { day = d; out.push(el('h3', { textContent: d === N.dayNo(z, now) ? 'Today' : X.date(e.t, z) })); }
      const level = N.tier(e.type, set.mine ? inst() : null);
      out.push(el('button', { type: 'button', className: 'ev' + (e.t < now ? ' past' : ''), title: X.LEVEL[level] + ' impact. Tap to see what it means.', onclick: () => { if (e.own) return toast('You added this one, so there is no guide for it.'); picked = e.type.id; read = 0; draw(); $('guide').scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        el('time', { textContent: T(e.t) + (e.est ? '*' : '') }), el('i', { className: 't' + level }), el('span', { textContent: e.type.name }), el('small', { textContent: e.type.ccy })));
    }
    if (events.some((e) => e.est)) out.push(el('p', { className: 'hint', textContent: '* Usual time, not an official one.' }));
    if (!events.length) out.push(el('p', { className: 'hint', textContent: 'Nothing listed for these 7 days.' }));
    $('list').replaceChildren(...out);
  }

  /* ---------- share ---------- */
  function flash(button, label) {
    const was = button.dataset.label || (button.dataset.label = button.textContent);
    button.textContent = label; clearTimeout(button.t); button.t = setTimeout(() => (button.textContent = was), 1400);
  }
  async function copy(button, value) {
    let ok = true;
    try { await navigator.clipboard.writeText(value); } catch {
      const a = el('textarea', { value }); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove();
    }
    if (ok) flash(button, 'Copied!'); else toast('Your browser blocked copying.');
  }
  function saveFile() {
    const events = shown().filter((e) => e.t > Date.now());
    if (!events.length) return toast('No upcoming releases in this list.');
    const url = URL.createObjectURL(new Blob([X.ics(events, Date.now(), set.lead)], { type: 'text/calendar' })), a = el('a', { href: url, download: 'news-' + N.iso(N.dayNo(tz(), span()[0])) + '.ics' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); flash($('ics'), 'Saved!');
  }

  /* ---------- alerts ---------- */
  const allowed = async () => (ext ? ext.permissions.contains({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const ask = async () => (ext ? ext.permissions.request({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && (await Notification.requestPermission()) === 'granted');
  async function drawAlerts() {
    const ok = await allowed().catch(() => false), can = ext || typeof Notification !== 'undefined';
    text('alertSum', set.alerts ? 'on' : 'off');
    $('allow').hidden = !(set.alerts && !ok && can);
    text('alertMsg', !set.alerts ? '' : !ok ? (can ? 'Your browser needs permission to show these alerts.' : 'This browser cannot show notifications. Alerts will appear on this page.') : ext ? 'Alerts also arrive when the guide is closed, as long as Chrome is running.' : 'Keep this page open to get alerts.');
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
    const now = Date.now(), i = inst();
    for (let a = N.nextAlert(set, checked, i); a && a.fire <= now; a = N.nextAlert(set, a.fire, i)) if (now - a.fire < 10 * N.MIN) notify(X.alert(a, set, i));
    checked = now;
  }

  /* ---------- controls ---------- */
  function fill() {
    $('sym').value = set.sym; $('fmt').value = set.h12 ? '12' : '24'; $('tz').value = set.tz; $('badge').checked = set.badge;
    for (const k of ['lead', 'alertMin', 'min']) $(k).value = String(set[k]);
    for (const k of ['before', 'after']) if (document.activeElement !== $(k)) $(k).value = set[k];
    $('alertOn').checked = set.alerts; press('[data-rule]', 'rule', set.rule); $('ownRule').hidden = set.rule !== 'own'; $('ftmoRule').hidden = set.rule !== 'ftmo';
    $('ownList').replaceChildren(...set.own.map((o, k) => el('div', { className: 'mine' }, el('span', { textContent: W(o.t) + ', ' + o.name + ' (' + o.ccy + ')' }), el('button', { type: 'button', className: 'btn', textContent: 'Remove', onclick: () => { set.own.splice(k, 1); store.save(); fill(); } }))));
    $('coverList').replaceChildren(...Object.values(N.TYPES).map((t) => { const known = N.list(Date.parse(N.checked), Infinity).some((e) => e.type === t), d = new Date(t.until * N.MIN); return el('li', {}, el('a', { href: t.url, target: '_blank', rel: 'noopener', textContent: t.name }), el('small', { textContent: known ? 'to ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz() }) : 'no date yet' })); }));
    draw(); drawAlerts();
  }
  const change = (id, fn) => $(id).addEventListener('change', () => { fn($(id).value); store.save(); fill(); });
  function setup() {
    const groups = {};
    for (const m of Object.values(Markets)) (groups[m.group] = groups[m.group] || el('optgroup', { label: m.group })).append(el('option', { value: m.sym, textContent: m.sym }));
    $('sym').append(...Object.values(groups));
    const by = {};
    for (const t of Object.values(N.TYPES)) (by[t.ccy] = by[t.ccy] || el('optgroup', { label: t.ccy })).append(el('option', { value: t.id, textContent: t.name }));
    $('release').append(...Object.values(by));
    $('hold').append(...[[0, 'Entry only'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'], [480, '8 hours'], [1440, '1 day'], [4320, '3 days'], [10080, '1 week']].map(([v, l]) => el('option', { value: v, textContent: l })));
    $('hold').value = '60';
    $('ownCcy').append(...NewsSettings.CCY.map((c) => el('option', { value: c, textContent: c })));
    const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    if (set.tz && !zones.includes(set.tz)) zones.unshift(set.tz);
    $('tz').append(el('option', { value: '', textContent: 'From my device' }), ...['UTC', ...zones.filter((z) => z !== 'UTC')].map((z) => el('option', { value: z, textContent: z.replace(/_/g, ' ') })));
    text('coverNote', 'Dates come from the official sources linked below and were last checked on ' + X.date(Date.parse(N.checked), 'UTC') + ' ' + N.checked.slice(0, 4) + '. Speeches, surveys such as ISM and PMI, and countries not listed are not included.');

    change('sym', (v) => { set.sym = v; picked = ''; }); change('tz', (v) => (set.tz = v)); change('fmt', (v) => (set.h12 = v === '12'));
    for (const k of ['lead', 'alertMin', 'min']) change(k, (v) => (set[k] = Number(v)));
    for (const k of ['before', 'after']) { $(k).addEventListener('input', () => { const v = $(k).value; if (/^\d+$/.test(v) && Number(v) <= 240) { set[k] = Number(v); store.save(); draw(); } }); $(k).addEventListener('blur', () => ($(k).value = set[k])); }
    $('release').onchange = () => { picked = $('release').value; read = 0; draw(); };
    for (const k of ['forecast', 'actual']) $(k).addEventListener('input', () => { picked = $('release').value; drawGuide(Date.now()); }); // keep the release while numbers are typed
    for (const k of ['entry', 'hold']) for (const ev of ['input', 'change']) $(k).addEventListener(ev, drawCheck);
    $('badgeBox').hidden = !ext;
    $('badge').onchange = () => { set.badge = $('badge').checked; store.save(); };
    document.querySelectorAll('[data-rule]').forEach((b) => (b.onclick = () => { set.rule = b.dataset.rule; store.save(); fill(); }));
    document.querySelectorAll('[data-mine]').forEach((b) => (b.onclick = () => { set.mine = b.dataset.mine === '1'; store.save(); draw(); }));
    document.querySelectorAll('[data-show]').forEach((b) => (b.onclick = () => { set.show = Number(b.dataset.show); store.save(); draw(); }));
    $('prev').onclick = () => { week--; draw(); }; $('next').onclick = () => { week++; draw(); };
    $('copy').onclick = () => copy($('copy'), X.plan(shown(), set, set.mine ? inst() : null, false));
    $('copyDiscord').onclick = () => copy($('copyDiscord'), X.plan(shown(), set, set.mine ? inst() : null, true));
    $('copyPost').onclick = () => copy($('copyPost'), X.post(N.list(...span(), { inst: inst(), set }), inst()));
    $('ics').onclick = saveFile;
    $('alertOn').onchange = async () => {
      set.alerts = $('alertOn').checked; store.save(); drawAlerts(); // saved first, because asking for permission can close the popup
      if (set.alerts && !(await allowed())) { await ask().catch(() => false); drawAlerts(); }
    };
    $('allow').onclick = async () => { await ask().catch(() => false); drawAlerts(); };
    $('testAlert').onclick = async () => { if (!(await allowed()) && !(await ask().catch(() => false))) { drawAlerts(); return toast('Notifications are blocked. Allow them in your browser settings.'); } notify({ title: 'Test alert', body: 'Your news alerts will look like this.' }); drawAlerts(); };
    $('ownAdd').onclick = () => {
      const name = $('ownName').value.trim(), t = fromBox($('ownTime').value);
      const bad = !name ? 'Type a name first.' : !Number.isFinite(t) ? 'Choose the date and time.' : t < Date.now() ? 'That time has already passed.' : set.own.length >= 50 ? 'You can add up to 50. Remove an old one first.' : '';
      text('ownMsg', bad);
      if (bad) return;
      set.own = [...set.own.filter((o) => o.t > Date.now() - 7 * N.DAY), { t, name, ccy: $('ownCcy').value }].sort((a, b) => a.t - b.t);
      store.save(); $('ownName').value = ''; $('ownTime').value = ''; fill();
      if (!N.currencies(inst()).includes($('ownCcy').value)) text('ownMsg', 'Added. It counts for markets with ' + $('ownCcy').value + ', not for ' + set.sym + '.');
    };

    const url = new URL(Brand.url); url.searchParams.set('utm_source', 'news-guide');
    $('logo').href = url.href;
    if (!location.hostname.endsWith(url.hostname)) { $('siteLink').href = url.href; $('siteLink').textContent = 'More from ' + Brand.site; $('siteLink').hidden = false; }
    const soon = Math.ceil((Date.now() + 5 * N.MIN) / (15 * N.MIN)) * 15 * N.MIN;
    $('entry').value = toBox(soon);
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
    guess12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 !== false;
    restore(await store.load().catch(() => null));
    setup(); fill(); place();
    store.onChange((v) => { restore(v); fill(); });
    let minute = Math.floor(Date.now() / N.MIN);
    setInterval(() => {
      if (!ext) webAlerts();
      const m = Math.floor(Date.now() / N.MIN);
      if (m !== minute && !document.hidden) { minute = m; draw(); }
    }, 1000);
    document.addEventListener('visibilitychange', () => !document.hidden && draw());
  })();
})();
