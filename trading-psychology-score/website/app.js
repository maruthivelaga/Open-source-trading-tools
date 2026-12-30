/* Screen for the psychology score. Scoring is in engine.js and the wording in content.js. */
(function () {
  'use strict';
  const P = Psy, C = Content, $ = (id) => document.getElementById(id);
  const ext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome : null;
  let s = P.clean(null), tab = 'score', test = null, pre = [], post = {}, result = '', month = 0, today = '';
  const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 !== false;

  /* Extension storage, or the browser's own storage on the website. */
  const store = {
    async load() {
      if (ext) return (await ext.storage.local.get(P.KEY))[P.KEY];
      try { return JSON.parse(localStorage.getItem(P.KEY)); } catch { return null; }
    },
    save() {
      if (ext) return void ext.storage.local.set({ [P.KEY]: s }).catch(() => toast('Could not save.'));
      try { localStorage.setItem(P.KEY, JSON.stringify(s)); } catch { toast('Your browser is blocking storage, so nothing will be saved.'); }
    },
    onChange(fn) {
      if (ext) ext.storage.onChanged.addListener((ch, area) => area === 'local' && ch[P.KEY] && fn(ch[P.KEY].newValue));
      else addEventListener('storage', (e) => { if (e.key === P.KEY || e.key === null) try { fn(JSON.parse(e.newValue)); } catch { /* ignore damaged data */ } });
    }
  };
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  const show = (id, on) => { $(id).hidden = !on; };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const area = (id) => C.AREAS.find((a) => a.id === id);
  const bar = (n, cls) => { const i = el('i', { className: cls }); i.style.width = n + '%'; return el('div', { className: 'bar' }, i); };
  const clock = (ms) => new Date(ms).toLocaleTimeString(h12 ? 'en-US' : 'en-GB', { hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm');
  const longDay = (key) => new Date(key + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
  /* Today's record, created the first time something is saved in it. */
  function day() { const k = P.dayKey(Date.now(), s.start); return (s.days[k] = s.days[k] || P.blank()); }
  const save = () => { store.save(); draw(); };

  /* ---------- drawing ---------- */
  function draw() {
    const k = P.dayKey(Date.now(), s.start);
    if (k !== today) { today = k; pre = []; post = {}; result = ''; month = 0; }
    document.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    for (const t of ['score', 'today', 'progress']) show('v-' + t, t === tab);
    if (tab === 'score') drawScore(); else if (tab === 'today') drawToday(); else drawProgress();
    text('limitSum', plural(s.maxTrades, 'trade') + ', ' + plural(s.maxLosses, 'loss', 'losses') + ', ' + s.breakMin + ' min break');
    for (const id of ['maxTrades', 'maxLosses', 'breakMin']) if (document.activeElement !== $(id)) $(id).value = s[id];
    for (const id of ['start', 'preAt', 'postAt']) if (document.activeElement !== $(id)) $(id).value = s[id];
    $('badge').checked = s.badge; $('remind').checked = s.remind;
    drawReminders();
  }

  function drawScore() {
    const last = s.quiz[s.quiz.length - 1];
    show('intro', !test && (!last || drawScore.intro)); show('backToResult', !!last); show('question', !!test); show('result', !test && !!last && !drawScore.intro);
    if (test) {
      const n = test.i, care = n >= C.QUIZ.length, all = C.QUIZ.length + C.CARE.length;
      text('qNo', care ? 'Two more, not part of the score' : n + 1 + ' of ' + C.QUIZ.length); $('qBar').style.width = (n / all) * 100 + '%';
      text('qText', care ? C.CARE[n - C.QUIZ.length] : C.QUIZ[n][1]); text('qBack', n ? 'Back' : 'Stop');
      const given = care ? test.c[n - C.QUIZ.length] : test.a[n];
      $('answers').replaceChildren(...C.ANSWERS.map((w, v) => el('button', { type: 'button', className: 'btn' + (given === v ? ' on' : ''), textContent: w, onclick: () => answer(v) })));
      return;
    }
    if (!last || drawScore.intro) return;
    const r = P.quizScore(last.a), prev = s.quiz.length > 1 ? P.quizScore(s.quiz[s.quiz.length - 2].a) : null, w = area(r.weak), round = 2 * Math.PI * 42;
    text('ringText', String(r.total)); $('ring').setAttribute('aria-label', 'Score ' + r.total + ' out of 100');
    $('ringFill').setAttribute('class', 'fillring ' + P.level(r.total)); $('ringFill').setAttribute('stroke-dasharray', (round * r.total) / 100 + ' ' + round); $('ringFill').style.visibility = r.total ? 'visible' : 'hidden';
    text('band', P.band(r.total));
    const when = new Date(last.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), diff = prev ? r.total - prev.total : 0;
    text('change', 'Taken ' + when + '.' + (prev ? (diff ? ' ' + Math.abs(diff) + (diff > 0 ? ' points higher' : ' points lower') : ' The same') + (diff ? ' than last time.' : ' as last time.') : ''));
    show('careless', r.careless);
    $('areas').replaceChildren(...C.AREAS.map((a) => { const n = Math.round(r.areas[a.id]); return el('div', { className: 'area' }, el('div', {}, el('span', { textContent: a.name }), el('b', { textContent: String(n) })), bar(n, P.level(n))); }));
    show('care', P.needsCare(last.c));
    text('weakName', w.leak.toLowerCase()); text('weakWhy', w.why);
    if ($('plans').dataset.id !== w.id + s.plan) {
      $('plans').dataset.id = w.id + s.plan;
      $('plans').replaceChildren(...w.plans.map((p) => el('label', { className: 'pick' }, el('input', { type: 'radio', name: 'plan', value: p, checked: p === s.plan, onchange: () => ($('planText').value = '') }), p)));
      $('planText').value = w.plans.includes(s.plan) ? '' : s.plan;
    }
  }
  function answer(v) {
    const n = test.i;
    if (n < C.QUIZ.length) test.a[n] = v; else test.c[n - C.QUIZ.length] = v;
    test.i++;
    if (test.i === C.QUIZ.length + C.CARE.length) { s.quiz = [...s.quiz, { t: Date.now(), a: test.a, c: test.c }].slice(-60); test = null; drawScore.intro = false; save(); document.querySelector('main').scrollTop = 0; return; }
    draw(); $('qText').focus({ preventScroll: true });
  }

  const yesNo = (label, value, set, third) => el('div', { className: 'ask' }, el('span', { textContent: label }), el('div', { className: 'seg', role: 'group', ariaLabel: label }, ...[['Yes', 1, 'yes'], ['No', 0, 'no'], ...(third ? [['n/a', 2, '']] : [])].map(([w, v, cls]) => { const b = el('button', { type: 'button', textContent: w, className: value === v ? 'on ' + cls : '', title: v === 2 ? 'It did not come up today' : '', onclick: () => set(v) }); b.setAttribute('aria-pressed', value === v); return b; })));
  const HEAD = { check: 'Check yourself first', ready: 'You are ready', careful: 'Go carefully', wait: 'Better to wait', break: 'Take a break', limit: 'Stop for today', done: 'Done for today' };
  function drawToday() {
    const now = Date.now(), d = P.dayOf(s, now), x = P.status(s, now), run = P.lossRun(d.trades);
    // "check" is already the style of tick boxes, so that state uses another name.
    $('hero').className = 'card hero ' + (x.state === 'check' ? 'first' : x.state); text('state', HEAD[x.state]);
    show('stateBig', x.state === 'break');
    if (x.state === 'break') { const left = Math.ceil((x.until - now) / 1000); text('stateBig', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')); }
    const score = P.dayScore(d);
    text('stateText', { check: 'Answer six quick questions before your first trade.', ready: 'Keep to your setup and your limits.', careful: 'One thing is not right yet:', wait: 'Sort this out before you trade:', break: 'You lost a trade. Step away until ' + (x.until ? clock(x.until) : '') + '.',
      limit: x.why === 'trades' ? 'You reached your limit of ' + plural(s.maxTrades, 'trade') + '.' : 'You reached your limit of ' + plural(s.maxLosses, 'loss', 'losses') + ' in a row.', done: x.why === 'none' ? 'You did not trade. Waiting is part of the job.' : score === null ? 'Your day is saved.' : 'Your day is saved: ' + score + '% of your rules kept.' + (score === 100 ? ' Well done.' : ' Tomorrow is a new day.') }[x.state]);
    show('tips', !!(x.advice && x.advice.length)); $('tips').replaceChildren(...(x.advice || []).map((t) => el('li', { textContent: t })));
    show('planLine', !!s.plan && x.state !== 'done'); text('planLine', s.plan);

    const shown = d.pre || pre;
    $('preList').replaceChildren(...(d.pre ? [el('p', { className: 'hint', textContent: 'Done. ' + plural(d.pre.filter(Boolean).length, 'yes', 'yes') + ', ' + plural(d.pre.filter((v) => !v).length, 'no', 'no') + '.' })] : C.PRE.map((q, i) => yesNo(q.q, shown[i] === undefined ? undefined : Number(shown[i]), (v) => {
      pre[i] = !!v;
      if (C.PRE.every((_, k) => pre[k] !== undefined)) { day().pre = [...pre]; pre = []; save(); document.querySelector('main').scrollTop = 0; } else draw();
    }))));
    show('preDone', !!d.pre);

    text('tradeCount', plural(d.trades.length, 'trade') + ' of ' + s.maxTrades); text('lossCount', run ? plural(run, 'loss', 'losses') + ' in a row' : '');
    $('dots').replaceChildren(...Array.from({ length: Math.max(s.maxTrades > 20 ? 0 : s.maxTrades, d.trades.length) }, (_, i) => el('i', { className: d.trades[i] ? d.trades[i][1] : '' })));
    show('undo', d.trades.length > 0); show('endBreak', x.state === 'break');
    text('breakHint', 'Tap after each trade closes. A loss starts a ' + s.breakMin + '-minute break.');

    const sure = P.known(s, d), val = (id) => (d.post ? d.post[id] : post[id] !== undefined ? post[id] : sure[id]);
    $('postList').replaceChildren(...C.AREAS.map((a) => yesNo(a.day, val(a.id), (v) => { if (d.post) day().post = { ...d.post, [a.id]: v }; else post[a.id] = v; if (d.post) save(); else draw(); }, true)));
    document.querySelectorAll('[data-result]').forEach((b) => { const on = b.dataset.result === (d.post ? d.result : result); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    show('savePost', !d.post); show('noTrades', !d.post && !d.trades.length); text('noTrades', d.none ? 'I did trade today' : 'I did not trade today');
    show('postHint', !d.post && !d.none && Object.keys(sure).length > 0);
    show('postList', !d.none); show('savePost', !d.post && !d.none);
  }

  function drawProgress() {
    const days = P.logged(s), last = days.slice(-30), kept = last.length ? Math.round(last.reduce((n, d) => n + d.score, 0) / last.length) : null;
    text('stDays', String(days.length)); text('stKept', kept === null ? '–' : kept + '%'); text('stStreak', String(P.streak(s)));
    const g = P.saidDid(s), ready = g.filter((x) => x.gap !== null), worst = ready.filter((x) => x.gap <= -15).sort((a, b) => a.gap - b.gap)[0], best = ready.filter((x) => x.gap >= 15).sort((a, b) => b.gap - a.gap)[0];
    text('gapText', !s.quiz.length ? 'Take the test on “My score” first. Then save your trading days here to compare.' : !ready.length ? 'Save at least ' + P.NEED + ' trading days to see this. You have ' + days.length + '.'
      : worst ? 'Your biggest gap is “' + worst.name + '”. You scored yourself ' + worst.said + ', but your days show ' + worst.did + '%.' : best ? 'You are doing better than you think at “' + best.name + '”: ' + best.did + '% of days, against a score of ' + best.said + '.' : 'What you do is close to what you say. That is a good sign.');
    $('gaps').replaceChildren(...(ready.length ? g : []).map((x) => el('div', { className: 'area' }, el('div', {}, el('span', { textContent: x.name })), el('div', { className: 'two-bars' }, 'My score', bar(x.said, 'said'), el('b', { textContent: String(x.said) }), 'My days', x.did === null ? el('span', { textContent: 'too few days' }) : bar(x.did, P.level(x.did)), el('b', { textContent: x.did === null ? '' : x.did + '%' })))));
    const y = P.pays(s), up = (v) => v.up + ' of ' + v.days;
    text('paysText', y.enough ? 'Days when you kept every rule: up on ' + up(y.kept) + '. Other days: up on ' + up(y.broke) + '. This is your own history, not proof.' : 'Choose Up, Even or Down when you save a day. You need ' + y.need + ' days with every rule kept and ' + y.need + ' other days. So far: ' + y.kept.days + ' and ' + y.broke.days + '.');

    const [ty, tm] = today.split('-').map(Number), first = new Date(Date.UTC(ty, tm - 1 + month, 1)), n = new Date(Date.UTC(ty, tm + month, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
    text('mName', first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })); $('mNext').disabled = month >= 0;
    $('month').replaceChildren(...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((t) => el('span', { textContent: t })), ...Array.from({ length: lead }, () => el('span', {})), ...Array.from({ length: n }, (_, i) => {
      const key = first.toISOString().slice(0, 8) + String(i + 1).padStart(2, '0'), d = s.days[key], sc = d ? P.dayScore(d) : null;
      if (!d) return el('em', { textContent: String(i + 1) });
      const b = el('button', { type: 'button', textContent: String(i + 1), className: sc === null ? 'none' : sc === 100 ? 'full' : sc >= 50 ? 'part' : 'low', onclick: () => info(key) }); if (key === today) b.classList.add('now'); return b;
    }));
    text('dayInfo', 'Tap a coloured day to see it.');
  }
  function info(key) {
    const d = s.days[key], sc = P.dayScore(d), broke = d.post ? C.AREAS.filter((a) => d.post[a.id] === 0).map((a) => a.name.toLowerCase()) : [];
    text('dayInfo', longDay(key) + ': ' + (d.none ? 'no trades.' : (d.trades.length ? plural(d.trades.length, 'trade') + '. ' : '') + (sc === null ? 'The day was not saved.' : sc + '% of rules kept.') + (broke.length ? ' To work on: ' + broke.join(', ') + '.' : '') + (d.result ? ' Day ended ' + d.result + '.' : '')));
  }

  /* ---------- share ---------- */
  function flash(button, label) { const was = button.dataset.label || (button.dataset.label = button.textContent); button.textContent = label; clearTimeout(button.t); button.t = setTimeout(() => (button.textContent = was), 1400); }
  async function copy(button, value) {
    let ok = true;
    try { await navigator.clipboard.writeText(value); } catch { const a = el('textarea', { value }); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
    if (ok) flash(button, 'Copied!'); else toast('Your browser blocked copying.');
  }
  function download(blob, name) { const url = URL.createObjectURL(blob), a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
  const current = () => P.quizScore(s.quiz[s.quiz.length - 1].a);
  function shareText() {
    const r = current(), dots = (n) => '🟩'.repeat(Math.round(n / 20)) + '⬜'.repeat(5 - Math.round(n / 20));
    return ['🧠 My trading psychology score: ' + r.total + '/100', '', ...C.AREAS.map((a) => dots(r.areas[a.id]) + ' ' + a.name), '', 'Working on: ' + area(r.weak).leak.toLowerCase(), 'What is yours? ' + Brand.site].join('\n');
  }
  function picture() {
    const r = current(), c = el('canvas', { width: 1200, height: 630 }), g = c.getContext('2d'), font = (w, n) => (g.font = w + ' ' + n + 'px system-ui, "Segoe UI", Roboto, sans-serif'), color = (n) => ({ good: '#10B981', ok: '#F59E0B', care: '#F59E0B', bad: '#EF4444' })[P.level(n)];
    const box = (x, y, w, h, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
    g.fillStyle = '#0D1015'; g.fillRect(0, 0, 1200, 630); g.fillStyle = '#F59E0B'; g.fillRect(0, 0, 1200, 8);
    g.fillStyle = '#EDF1F5'; font(700, 46); g.fillText('My Trading Psychology Score', 70, 100);
    g.lineWidth = 34; g.strokeStyle = '#1F262F'; g.beginPath(); g.arc(250, 335, 150, 0, 7); g.stroke();
    if (r.total) { g.strokeStyle = color(r.total); g.lineCap = 'round'; g.beginPath(); g.arc(250, 335, 150, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * r.total) / 100); g.stroke(); }
    g.textAlign = 'center'; font(700, 110); g.fillText(String(r.total), 250, 375); g.fillStyle = '#A3AFBC'; font(400, 28); g.fillText('out of 100', 250, 415); g.textAlign = 'left';
    C.AREAS.forEach((a, i) => { const y = 185 + i * 68, n = Math.round(r.areas[a.id]); g.fillStyle = '#EDF1F5'; font(500, 28); g.fillText(a.name, 520, y); g.textAlign = 'right'; g.fillText(String(n), 1130, y); g.textAlign = 'left'; box(520, y + 14, 610, 14, '#1F262F'); if (n) box(520, y + 14, Math.max(14, 6.1 * n), 14, color(n)); });
    g.fillStyle = '#F59E0B'; font(700, 34); g.fillText(Brand.site, 70, 580); g.fillStyle = '#A3AFBC'; font(400, 26); g.textAlign = 'right'; g.fillText('Take the free 3-minute test', 1130, 580);
    c.toBlob((b) => { if (!b) return toast('Your browser could not make the picture.'); download(b, 'my-trading-psychology-score.png'); flash($('saveCard'), 'Saved!'); });
  }

  /* ---------- reminders ---------- */
  const allowed = async () => (ext ? ext.permissions.contains({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const ask = async () => (ext ? ext.permissions.request({ permissions: ['notifications'] }) : typeof Notification !== 'undefined' && (await Notification.requestPermission()) === 'granted');
  async function drawReminders() {
    const ok = await allowed().catch(() => false), can = ext || typeof Notification !== 'undefined';
    text('remindSum', s.remind ? 'on' : 'off'); show('allow', s.remind && !ok && can);
    text('alertMsg', !s.remind ? '' : !ok ? (can ? 'Your browser needs permission to show reminders.' : 'This browser cannot show notifications. Reminders will appear on this page.') : ext ? 'You also get a message when a break ends.' : 'Keep this page open to get reminders.');
  }
  let checked = Date.now();
  function webAlerts() { // the extension's background script does this job there
    const now = Date.now();
    for (let a = P.nextAlert(s, checked); a && a.t <= now; a = P.nextAlert(s, a.t)) {
      const m = P.alertText(s, a);
      if (!m || now - a.t > 30 * P.MIN) continue;
      try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(m.title, { body: m.body, icon: 'icons/icon128.png' }); } catch { /* the message on the page is enough */ }
      toast(m.title);
    }
    checked = now;
  }

  /* ---------- controls ---------- */
  function setup() {
    $('start').append(...Array.from({ length: 24 }, (_, h) => el('option', { value: h, textContent: h ? (h12 ? (h % 12 || 12) + (h < 12 ? ' am' : ' pm') : String(h).padStart(2, '0') + ':00') : 'Midnight' })));
    $('sources').append(...C.SOURCES.map(([t, u]) => el('li', {}, el('a', { href: u, target: '_blank', rel: 'noopener', textContent: t }))));
    $('careLink').href = $('helpLink').href = C.HELP;
    document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); document.querySelector('main').scrollTop = 0; }));
    $('begin').onclick = () => { test = { i: 0, a: [], c: [] }; draw(); }; $('again').onclick = () => { drawScore.intro = true; draw(); }; $('backToResult').onclick = () => { drawScore.intro = false; draw(); };
    $('qBack').onclick = () => { if (test.i) test.i--; else test = null; draw(); };
    $('savePlan').onclick = () => { const own = $('planText').value.trim(), pick = document.querySelector('input[name=plan]:checked'), v = own || (pick && pick.value) || ''; if (!v) return toast('Choose a plan or write your own.'); s.plan = v.slice(0, 200); save(); toast('Saved. You will see it on “Today”.'); };
    $('planText').oninput = () => { if ($('planText').value.trim()) document.querySelectorAll('input[name=plan]').forEach((i) => (i.checked = false)); };
    $('copyScore').onclick = () => copy($('copyScore'), shareText()); $('saveCard').onclick = picture;

    $('preAgain').onclick = () => { day().pre = null; pre = []; save(); };
    document.querySelectorAll('[data-trade]').forEach((b) => (b.onclick = () => {
      const now = Date.now(), d = day(), over = d.trades.length >= s.maxTrades || P.lossRun(d.trades) >= s.maxLosses;
      d.none = false; d.trades.push([now, b.dataset.trade]); s.cool = b.dataset.trade === 'L' ? now + s.breakMin * P.MIN : s.cool; save(); if (over) toast('This trade was past your limit.');
    }));
    $('undo').onclick = () => { const d = day(), t = d.trades.pop(); if (t && t[1] === 'L') s.cool = 0; save(); };
    $('endBreak').onclick = () => { s.cool = 0; save(); };
    document.querySelectorAll('[data-result]').forEach((b) => (b.onclick = () => { const d = P.dayOf(s, Date.now()), v = b.dataset.result; if (d.post) { day().result = d.result === v ? '' : v; save(); } else { result = result === v ? '' : v; draw(); } }));
    $('savePost').onclick = () => {
      const d = P.dayOf(s, Date.now()), all = { ...P.known(s, d), ...post }, open = C.AREAS.filter((a) => all[a.id] === undefined).length;
      text('postMsg', open ? 'Answer ' + plural(open, 'more question') + ' first.' : '');
      if (open) return;
      if (C.AREAS.every((a) => all[a.id] === 2)) return text('postMsg', 'If nothing came up, choose “I did not trade today”.');
      const t = day(); t.post = Object.fromEntries(C.AREAS.map((a) => [a.id, all[a.id]])); t.result = result; t.none = false; post = {}; result = ''; save(); document.querySelector('main').scrollTop = 0;
    };
    $('noTrades').onclick = () => { const d = day(); d.none = !d.none; text('postMsg', ''); save(); };

    $('mPrev').onclick = () => { month--; draw(); }; $('mNext').onclick = () => { month++; draw(); };
    $('csv').onclick = () => { if (!Object.keys(s.days).length) return toast('Nothing to download yet.'); download(new Blob([P.csv(s)], { type: 'text/csv' }), 'trading-discipline.csv'); flash($('csv'), 'Saved!'); };
    $('wipe').onclick = () => { const b = $('wipe'); if (b.dataset.sure) { clearTimeout(b.t); delete b.dataset.sure; b.textContent = 'Delete everything'; s = P.clean(null); test = null; pre = []; post = {}; result = ''; save(); return toast('Everything is deleted.'); } b.dataset.sure = 1; b.textContent = 'Tap again to delete'; b.t = setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete everything'; }, 4000); };

    for (const [id, max] of [['maxTrades', 100], ['maxLosses', 100], ['breakMin', 240]]) { $(id).oninput = () => { const v = $(id).value; if (/^\d+$/.test(v) && +v >= 1 && +v <= max) { s[id] = +v; save(); } }; $(id).onblur = () => ($(id).value = s[id]); }
    $('start').onchange = () => { s.start = +$('start').value; save(); };
    for (const id of ['preAt', 'postAt']) $(id).onchange = () => { if ($(id).value) s[id] = $(id).value.slice(0, 5); save(); };
    $('badgeBox').hidden = !ext; $('badge').onchange = () => { s.badge = $('badge').checked; save(); };
    $('remind').onchange = async () => { s.remind = $('remind').checked; save(); if (s.remind && !(await allowed())) { await ask().catch(() => false); drawReminders(); } }; // saved first, because asking can close the popup
    $('allow').onclick = async () => { await ask().catch(() => false); drawReminders(); };

    const url = new URL(Brand.url); url.searchParams.set('utm_source', 'psychology-score'); $('logo').href = url.href;
    if (!location.hostname.endsWith(url.hostname)) { $('siteLink').href = url.href; $('siteLink').textContent = 'More from ' + Brand.site; $('siteLink').hidden = false; }
  }
  async function place() {
    if (!ext) return document.body.classList.add('panel');
    const popup = !!ext.extension.getViews({ type: 'popup' }).includes(window);
    document.body.classList.toggle('panel', !popup);
    if (popup && ext.sidePanel && ext.sidePanel.open) {
      const w = await ext.windows.getCurrent(); $('pin').hidden = false;
      $('pin').onclick = () => ext.sidePanel.open({ windowId: w.id }).then(() => window.close()).catch(() => toast('Could not open the side panel.'));
    }
  }
  (async function start() {
    s = P.clean(await store.load().catch(() => null));
    if (s.quiz.length || Object.keys(s.days).length) tab = 'today';
    setup(); draw(); place();
    store.onChange((v) => { s = P.clean(v); draw(); });
    let state = '';
    setInterval(() => {
      if (!ext) webAlerts();
      if (document.hidden) return;
      const x = P.status(s, Date.now()), key = x.state + P.dayKey(Date.now(), s.start);
      if (tab === 'today' && (x.state === 'break' || key !== state)) { if (x.state === 'break' && key === state) { const n = Math.ceil((x.until - Date.now()) / 1000); text('stateBig', Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')); } else draw(); }
      state = key;
    }, 500);
    document.addEventListener('visibilitychange', () => !document.hidden && draw());
  })();
})();
