/* Screen for Feed the Monster. Rules and memory are in engine.js, the creature is in monster.js. */
(function () {
  'use strict';
  const L = Life, C = Content, $ = (id) => document.getElementById(id), BREATHS = 6, IN = 4, OUT = 6;
  const ext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome : null, calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = L.clean(null), pet = null, tab = 'home', view = '', meal = null, taps = 0, awake = 0, urge = null, breathRaf = 0, sayT = 0, faceKey = '', opened = '', lastKey = '';

  const store = {
    async load() { if (ext) return (await ext.storage.local.get(L.KEY))[L.KEY]; try { return JSON.parse(localStorage.getItem(L.KEY)); } catch { return null; } },
    save() { if (ext) return void ext.storage.local.set({ [L.KEY]: s }).catch(() => toast('Could not save. Is your disk full?')); try { localStorage.setItem(L.KEY, JSON.stringify(s)); } catch { toast('Your browser is blocking storage, so nothing will be saved.'); } },
    onChange(fn) { if (ext) ext.storage.onChanged.addListener((ch, area) => area === 'local' && ch[L.KEY] && fn(ch[L.KEY].newValue)); else addEventListener('storage', (e) => { if (e.key === L.KEY) try { fn(JSON.parse(e.newValue)); } catch { /* ignore damaged data */ } }); }
  };
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }, text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2800); }
  const now = () => Date.now(), key = () => L.today(s, now()), dayOf = (k) => s.days[k] || {};
  function speak(t, keep) { const b = $('bubble'); clearTimeout(sayT); if (!t) { b.hidden = true; return; } b.hidden = true; b.textContent = t; void b.offsetWidth; b.hidden = false; if (!keep) sayT = setTimeout(() => (b.hidden = true), 2600 + t.length * 60); }
  const chip = (label, on, fn) => { const b = el('button', { type: 'button', className: 'chip' + (on ? ' on' : ''), textContent: label }); b.setAttribute('aria-pressed', !!on); b.onclick = () => fn(b); return b; };

  /* ---------- sound: made on the spot, off until asked for ---------- */
  let audio = null;
  function sound(kind) {
    if (!s.sound) return; try {
      audio = audio || new AudioContext(); const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination);
      const tone = (type, f0, f1, at, len, vol) => { const o = audio.createOscillator(), v = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len); v.gain.setValueAtTime(0.0001, t + at); v.gain.linearRampToValueAtTime(vol, t + at + len * .2); v.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(v).connect(g); o.start(t + at); o.stop(t + at + len); };
      if (kind === 'purr') for (let i = 0; i < 14; i++) tone('triangle', 62, 48, i * .055, .05, .10); else if (kind === 'good') [523, 659, 784].forEach((f, i) => tone('sine', f, f * 1.01, i * .07, .18, .06)); else if (kind === 'bad') tone('sawtooth', 160, 70, 0, .3, .03); else if (kind === 'tap') tone('triangle', 320, 120, 0, .09, .12); else if (kind === 'grow') [392, 523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, i * .1, .35, .06));
    } catch { /* no sound on this device */ }
  }

  /* ---------- the monster ---------- */
  function wearing() { const o = L.occasion(s, now()); return o ? o.wear : s.wear ? [s.wear] : []; }
  function dress(mood) {
    if (!pet) return; const look = s.born ? L.look(s) : { stage: view === 'setup' ? 1 : 0, seed: s.seed }, m = mood || (s.born ? (now() < awake ? 'happy' : L.mood(s, now())) : 'happy');
    pet.set({ ...look, mood: m, wear: s.born ? wearing() : [] });
  }
  /* The toolbar shows this very monster: three small pictures the background page can switch between. */
  function saveFace() {
    if (!ext || !pet || !s.born || pet.busy()) return; const k = JSON.stringify([L.look(s), wearing()]); if (k === faceKey) return; faceKey = k;
    const n = 48, raw = (mood) => { const d = pet.picture(n, n, { close: true, mood }).getContext('2d').getImageData(0, 0, n, n).data; let t = ''; for (const v of d) t += String.fromCharCode(v); return btoa(t); };
    try { ext.storage.local.set({ [L.FACE]: { seed: s.seed, size: n, awake: raw('happy'), sleep: raw('sleep'), sad: raw('hungry'), big: pet.picture(128, 128, { close: true, mood: 'happy' }).toDataURL('image/png') } }).catch(() => {}); } catch { /* the normal icon stays */ }
  }
  function touch() {
    const c = $('canvas'); let px = 0, py = 0, stroke = 0, saidAt = 0, down = null;
    const at = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
    c.addEventListener('pointermove', (e) => {
      const [x, y] = at(e), dx = x - px, dy = y - py; px = x; py = y; if (!pet || Math.abs(dx) > .8) return; pet.point(x, y, dx, dy);
      if (s.born && !urge && Math.abs(x) < .6 && y < .75 && y > -.8) { stroke += Math.hypot(dx, dy); if (stroke > 3.2 && now() - saidAt > 6500 && L.mood(s, now()) !== 'sleep') { stroke = 0; saidAt = now(); pet.act('love', 2); sound('purr'); speak(L.say(s, 'pet', now())); } }
    });
    c.addEventListener('pointerdown', (e) => { down = at(e); });
    c.addEventListener('click', (e) => {
      const [x, y] = at(e); if (view === 'egg') return tapEgg(); if (!s.born || urge || !pet) return; if (down && Math.hypot(x - down[0], y - down[1]) > .15) return;
      if (L.mood(s, now()) === 'sleep' && now() > awake) { awake = now() + 3500; dress('calm'); speak(L.say(s, 'poke', now())); setTimeout(() => dress(), 3600); return; }
      const spot = pet.spot(x, y); pet.act('love', 1.4); sound('purr'); speak(L.say(s, spot, now()));
    });
  }

  /* ---------- hatching ---------- */
  function tapEgg() {
    if (view !== 'egg') return; taps++; sound('tap'); if (pet) pet.crack(Math.min(1, taps / 4));
    if (taps < 5) { speak(['It moved!', 'A crack! Keep going.', 'I can hear breathing.', 'One more tap!'][taps - 1], true); return; }
    speak(''); show('setup'); dress('happy'); if (pet) pet.hatch(); sound('grow'); text('born', 'It chose you. ' + (pet ? pet.dna().words : Monster.dna(s.seed).words) + '.'); setTimeout(() => view === 'setup' && speak('Hello! Are you my trader?', true), 900);
  }
  let pickRules = {}, pickFest = [];
  function drawSetup() {
    pickRules = Object.fromEntries(C.RULES.map((r) => [r.id, ['calm', 'risk', 'stop'].includes(r.id)])); pickFest = ['world'];
    $('setupRules').replaceChildren(...C.RULES.map((r) => { const i = el('input', { type: 'checkbox', checked: pickRules[r.id], id: 'pick-' + r.id }); i.onchange = () => (pickRules[r.id] = i.checked); return el('div', { className: 'rule' }, i, el('span', {}, el('label', { htmlFor: i.id, className: 'plainlabel', textContent: r.rule }), el('small', { textContent: r.part }))); }));
    const f = () => $('setupFest').replaceChildren(...C.GROUPS.map(([id, n]) => chip(n, pickFest.includes(id), () => { pickFest = pickFest.includes(id) ? pickFest.filter((x) => x !== id) : [...pickFest, id]; f(); }))); f();
  }
  $('setup').onsubmit = (e) => {
    e.preventDefault(); const rules = C.RULES.map((r) => r.id).filter((id) => pickRules[id]); if (!rules.length) return toast('Choose at least one rule.');
    s = L.clean({ ...s, born: now(), name: $('inName').value || 'Goldie', you: $('inYou').value, rules, fest: pickFest }); store.save(); show(''); draw(); if (pet) pet.act('love', 2.5); sound('good'); speak(L.fill(s, 'I am {me}! Come back tonight and tell me about your day, {you}.'));
  };

  /* ---------- feeding ---------- */
  function openMeal(k) { const d = dayOf(k); meal = { k, kept: { ...(d.kept || {}) }, feel: d.feel || '', first: !L.fed(d) }; $('note').value = d.note || ''; awake = now() + 36e5; show('meal'); dress('happy'); drawMeal(); speak(k === key() ? 'Which rules did we keep? I like green ones.' : 'Tell me about yesterday.', true); }
  function drawMeal() {
    text('mealTitle', meal.k === key() ? 'Did you keep your rules today?' : 'Did you keep your rules yesterday?');
    $('mealRules').replaceChildren(...s.rules.map((id, i) => { const b = (v, t, c) => { const n = el('button', { type: 'button', textContent: t, className: c + (meal.kept[id] === v ? ' on' : '') }); n.setAttribute('aria-pressed', meal.kept[id] === v); n.setAttribute('aria-label', t + ': ' + L.text(s, id)); n.onclick = () => { if (meal.kept[id] === v) return; meal.kept[id] = v; if (pet) pet.feed(!!v, i % 2 ? .7 : -.7, () => sound(v ? 'good' : 'bad')); drawMeal(); text('mealMsg', ''); const again = $('mealRules').children[i].querySelector('.' + c); if (again) again.focus(); }; return n; }; return el('div', { className: 'rule' }, el('span', { textContent: L.text(s, id) }), el('div', { className: 'yn' }, b(1, 'Yes', 'yes'), b(0, 'No', 'no'))); }));
    $('mealFeel').replaceChildren(...C.FEEL.map(([id, n]) => chip(n, meal.feel === id, () => { meal.feel = meal.feel === id ? '' : id; drawMeal(); })));
  }
  $('meal').onsubmit = (e) => { e.preventDefault(); const left = s.rules.filter((id) => !(id in meal.kept)).length; if (left) return text('mealMsg', left === 1 ? 'One rule is still open.' : left + ' rules are still open.'); const kept = Object.fromEntries(s.rules.map((id) => [id, meal.kept[id]])), v = Object.values(kept), sum = v.reduce((a, b) => a + b, 0); finish(meal.k, { kept, feel: meal.feel, note: $('note').value }, sum === v.length ? 'all' : sum ? 'some' : 'none0'); };
  function finish(k, data, kind) {
    const before = L.stage(s), d = dayOf(k), next = { urges: d.urges || [], ...data }; s = L.clean({ ...s, days: { ...s.days, [k]: next } }); const after = L.stage(s), grew = after > Math.max(before, s.grown); if (after > s.grown) s.grown = after; store.save(); meal = null; awake = now() + (grew ? 9000 : 5500); show(''); draw(); dress('happy');
    if (pet) grew ? pet.grow() : pet.act(kind === 'some' ? 'happy' : kind === 'none0' ? 'uneasy' : 'love', 3); sound(grew ? 'grow' : 'good'); speak(grew ? L.fill(s, 'I grew! I am a ' + C.AGES[after][1].toLowerCase() + ' now. Thank you, {you}!') : L.say(s, kind, k));
    clearTimeout(finish.t); finish.t = setTimeout(() => { awake = 0; if (view === '' && L.mood(s, now()) === 'sleep') { dress(); speak(L.say(s, 'bye', k)); } saveFace(); }, grew ? 9000 : 5600);
  }

  /* ---------- a hard moment ---------- */
  function openUrge() { urge = { kind: '' }; show('urge'); text('urgeTitle', 'What do you want to do?'); $('urgeKinds').hidden = false; $('urgeSay').hidden = $('urgeEnd').hidden = true; $('urgeBack').hidden = false; text('urgeBack', 'Not now'); text('urgePast', 'Nobody will judge you here.'); $('urgeKinds').replaceChildren(...C.URGES.map(([id, n]) => chip(n, false, () => breatheWith(id)))); dress('happy'); speak('I am glad you came to me first.', true); }
  function breatheWith(kind) {
    urge = { kind, t0: performance.now(), n: -1 }; $('urgeKinds').hidden = true; text('urgeTitle', 'One minute, together'); text('urgePast', L.recall(s, now(), kind)); $('urgeSay').hidden = false; text('urgeSay', C.URGES.find((u) => u[0] === kind)[2]); text('urgeBack', 'Skip the breathing'); $('circle').hidden = false; $('plate').hidden = true; speak(''); dress('calm');
    const tick = () => {
      if (!urge || urge.done) return; const t = (performance.now() - urge.t0) / 1000, c = IN + OUT, n = Math.floor(t / c), p = t % c; if (n >= BREATHS) return endBreath();
      if (pet) pet.breathe(p < IN ? .5 - .5 * Math.cos((p / IN) * Math.PI) : .5 + .5 * Math.cos(((p - IN) / OUT) * Math.PI)); text('breathText', p < IN ? 'Breathe in' : 'Breathe out'); text('breathLeft', n === BREATHS - 1 ? 'Last breath' : BREATHS - n + ' breaths left'); breathRaf = setTimeout(tick, 33);
    }; tick();
  }
  function endBreath() { clearTimeout(breathRaf); urge.done = true; if (pet) pet.breathe(null); $('circle').hidden = true; $('urgeEnd').hidden = false; $('urgeBack').hidden = true; text('urgeTitle', 'How is it now?'); dress('happy'); speak('How does it feel now?', true); }
  function closeUrge(won) {
    const k = key(), d = dayOf(k), kind = urge.kind; clearTimeout(breathRaf); if (pet) pet.breathe(null); $('circle').hidden = true; urge = null;
    if (won !== null && kind) { s = L.clean({ ...s, days: { ...s.days, [k]: { ...d, urges: [...(d.urges || []), [now(), kind, won]] } } }); store.save(); }
    show(''); draw(); if (won === null) return speak('I am here when you need me.'); if (pet) pet.act(won ? 'radiant' : 'happy', 3); sound('good'); speak(L.say(s, won ? 'won' : 'gave', now()));
  }

  /* ---------- pages ---------- */
  function show(v) { view = v; for (const id of ['egg', 'setup', 'meal', 'urge']) $(id).hidden = v !== id; for (const id of ['day', 'night', 'ask', 'plate', 'invite']) $(id).hidden = true; document.body.classList.toggle('busy', ['setup', 'meal', 'urge'].includes(v)); document.querySelector('main').scrollTop = 0; }
  function go(t) { tab = t; for (const id of ['home', 'story', 'more']) $(id).hidden = t !== id; document.querySelectorAll('[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'); }); document.querySelector('main').scrollTop = 0; if (pet) pet.pause(t !== 'home' || document.hidden); if (t === 'story') drawStory(); if (t === 'more') drawMore(); if (t === 'home') draw(); }
  function draw() {
    lastKey = key(); $('tabs').hidden = !s.born; if (!s.born) { if (!view) { show('egg'); taps = 0; drawSetup(); } return dress(); }
    dress(); const t = now(), k = key(), d = dayOf(k), done = L.fed(d), st = L.stage(s), nx = L.next(s), a = L.age(s, t); if (view !== '') return;
    $('plate').hidden = false; text('plateName', s.name); text('plateAge', C.AGES[st][1] + ', day ' + a); $('growBar').hidden = !nx; $('growBar').firstChild.style.transform = 'scaleX(' + (nx ? (nx.to - nx.from - nx.need) / (nx.to - nx.from) : 1) + ')'; text('growText', nx ? nx.need + (nx.need === 1 ? ' more good day' : ' more good days') + ' until ' + nx.name : 'Fully grown. ' + L.goodDays(s) + ' good days.');
    $('day').hidden = done; $('night').hidden = !done; text('feed', 'Feed ' + s.name);
    const y = L.name(L.num(k) - 1); $('forgot').hidden = !(L.weekday(L.num(y)) && !L.fed(s.days[y]) && y >= L.keyOf(s.born, s.start));
    drawLive(); const q = !done && $('invite').hidden && L.question(s, t); $('ask').hidden = !q; if (q && $('askText').textContent !== q[1]) { text('askText', q[1]); } if (q) $('askChips').replaceChildren(...q[2].map((o) => chip(o, false, () => { s = L.clean({ ...s, answers: { ...s.answers, [q[0]]: { a: o, k } } }); store.save(); draw(); if (pet) pet.act('love', 2); speak('Thank you. I will remember that.'); })));
    if (done) {
      const r = L.run(s, t), n = L.finds(s), sc = L.score(d); text('nightText', (d.none ? 'You did not trade today. ' : 'You kept ' + sc + '% of your rules today. ') + (r.days > 1 ? r.days + ' check-ins in a row.' : ''));
      const fresh = n > s.found || s.fresh === k; $('find').hidden = !(fresh && n); if (fresh && n) { const f = C.FINDS[n - 1]; text('findIcon', f[0]); text('findName', 'It found something: ' + f[1]); text('findText', f[2]); text('findSay', f[3]); if (n > s.found) { s.found = n; s.fresh = k; store.save(); } }
    }
    const le = L.letter(s, t); $('dot').hidden = !(le && s.read !== le.id);
  }
  function hello() {
    const t = now(), k = L.keyOf(t), o = L.occasion(s, t); if (opened === k || !s.born || view !== '') return; opened = k; speak(L.greet(s, t));
    if (o) { if (pet) pet.grow(); sound('grow'); const closet = [...new Set([...s.closet, ...o.wear])]; if (s.seen !== o.id + k || closet.length !== s.closet.length) { s.seen = o.id + k; s.closet = closet; s = L.clean(s); store.save(); } } else if (pet && L.mood(s, t) !== 'sleep') pet.act(L.missed(s, t) >= 2 ? 'love' : 'happy', 2);
  }
  function drawStory() {
    const t = now(), l = L.log(s), scored = l.filter((d) => d.kept), pct = scored.length ? Math.round(scored.reduce((a, d) => a + d.score, 0) / scored.length) + '%' : '-'; text('sDays', String(L.age(s, t))); text('sDaysText', L.age(s, t) === 1 ? 'day together' : 'days together'); text('sWinsText', L.wins(s) === 1 ? 'temptation beaten' : 'temptations beaten'); text('sRun', String(L.run(s, t).days)); text('sKept', pct); text('sWins', String(L.wins(s)));
    const le = L.letter(s, t); $('letter').hidden = !le; if (le) { text('letterTitle', 'My letter about ' + le.title); $('letterText').replaceChildren(el('p', { textContent: 'Dear ' + (s.you || 'friend') + ',' }), ...le.lines.map((x) => el('p', { textContent: x })), el('p', { className: 'sign', textContent: 'Your monster, ' + s.name })); if (s.read !== le.id) { s.read = le.id; store.save(); $('dot').hidden = true; } }
    $('body').replaceChildren(...C.RULES.filter((r) => s.rules.includes(r.id)).map((r) => { const v = L.part(s, r.id), h = l.filter((d) => d.kept && r.id in d.kept).slice(-10), w = L.word(r, v); return el('li', {}, el('b', { textContent: r.part }), el('span', { className: w === r.good ? 'good' : w === r.mid ? 'mid' : 'bad', textContent: h.length ? w : 'not known yet' }), el('span', { textContent: h.length ? h.reduce((a, d) => a + d.kept[r.id], 0) + ' of ' + h.length : '' }), el('small', { textContent: L.text(s, r.id) })); }));
    chart(L.candles(s).slice(-40)); const ins = L.insights(s); $('noticed').hidden = !ins.length; $('insights').replaceChildren(...ins.map((x) => el('li', { textContent: x.text })));
    const n = L.finds(s); text('findCount', n + ' of ' + C.FINDS.length); $('shelfOpen').hidden = true; $('shelf').replaceChildren(...C.FINDS.map((f, i) => { const b = el('button', { type: 'button', textContent: i < n ? f[0] : '?', disabled: i >= n }); b.setAttribute('aria-label', i < n ? f[1] : 'Not found yet'); b.onclick = () => { $('shelf').querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); const o = $('shelfOpen'), p = o.querySelectorAll('p'); o.hidden = false; o.firstElementChild.textContent = f[0]; o.querySelector('b').textContent = f[1]; p[0].textContent = f[2]; p[1].textContent = f[3]; }; return b; })); text('shelfNote', n < C.FINDS.length ? 'It finds one after every third check-in.' : 'You found them all.');
    const nt = Object.keys(s.days).filter((k) => s.days[k].note).sort().reverse().slice(0, 20); $('notes').replaceChildren(...(nt.length ? nt.map((k) => el('li', {}, el('small', { textContent: new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) }), s.days[k].note)) : [el('li', { textContent: 'Nothing yet. Add one line when you feed it.' })]));
  }
  function chart(d) {
    const c = $('chart'), r = Math.min(3, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.scale(r, r); g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle'; const lo = Math.min(30, ...d.map((x) => x.low)), y = (v) => 8 + (1 - (v - lo) / (102 - lo)) * (h - 16);
    for (const v of [50, 75, 100]) { g.fillStyle = '#232B35'; g.fillRect(0, y(v), w - 28, 1); g.fillStyle = '#A3AFBC'; g.fillText(String(v), w - 22, y(v)); } const step = Math.min(18, (w - 34) / Math.max(1, d.length)), b = Math.max(2, step * .62);
    d.forEach((x, i) => { const cx = 4 + step * (i + .5); g.fillStyle = x.close >= x.open ? '#10B981' : '#EF4444'; g.fillRect(cx - .5, y(x.high), 1, y(x.low) - y(x.high)); const a = y(Math.max(x.open, x.close)), z = y(Math.min(x.open, x.close)); g.fillRect(cx - b / 2, a, b, Math.max(2, z - a)); if (x.wins) { g.fillStyle = '#F59E0B'; g.beginPath(); g.arc(cx, Math.min(h - 3, y(x.low) + 3), 2.4, 0, 7); g.fill(); } });
    text('chartNote', d.length ? 'Green days pull it up, broken rules pull it down.' + (d.some((x) => x.wins) ? ' A gold dot is a temptation you beat.' : '') : 'Your first candle appears after your first check-in.');
  }

  /* ---------- living on web pages ---------- */
  let spot = L.spot(null), allowed = false;
  const saveSpot = (o) => { spot = L.spot({ ...spot, ...o }); return ext.storage.local.set({ [L.SPOT]: spot }).catch(() => toast('Could not save. Is your disk full?')); };
  async function readSpot() { if (!ext) return; spot = L.spot((await ext.storage.local.get(L.SPOT))[L.SPOT]); allowed = await ext.permissions.contains({ origins: C.PLACES[spot.where] }); if (s.born && !view) draw(); drawLive(); }
  function drawLive() {
    if (!ext) return; const on = spot.on && allowed; $('invite').hidden = !s.born || spot.asked || !!view; $('liveCard').hidden = false; $('liveMore').hidden = !on;
    document.querySelectorAll('[data-live]').forEach((b) => { const v = b.dataset.live, me = on ? v === spot.where : v === ''; b.classList.toggle('on', me && !b.closest('#invite')); b.setAttribute('aria-pressed', me); });
    text('liveNote', on ? (spot.where === 'all' ? s.name + ' stands on the edge of every website you open.' : s.name + ' stands on TradingView, cTrader and MetaTrader web pages.') : s.name + ' can leave this window and stand on the edge of your pages. It never reads them.');
    $('liveSize').replaceChildren(...[['S', 'Small'], ['M', 'Medium'], ['L', 'Large']].map(([k, n]) => chip(n, spot.size === k, () => saveSpot({ size: k })))); $('liveBack').hidden = spot.until !== L.keyOf(now()); $('liveOffBox').hidden = !spot.off.length; $('liveOff').replaceChildren(...spot.off.map((h) => chip(h || 'files', false, () => saveSpot({ off: spot.off.filter((x) => x !== h) }))));
  }
  /* Chrome's question can close this window, so the wish is saved first. The background page finishes the job. */
  async function live(where) {
    const wide = { origins: C.PLACES.all }; if (!where) { await saveSpot({ on: false, asked: true }); await ext.permissions.remove(wide).catch(() => {}); return readSpot(); }
    const ask = ext.permissions.request({ origins: C.PLACES[where] }); saveSpot({ on: true, asked: true, where }); const yes = await ask.catch(() => false); if (!yes) { await saveSpot({ on: false }); toast('Chrome needs your permission first.'); } else toast(s.name + ' is on your pages now.'); return readSpot();
  }
  function setupLive() { if (!ext) return; document.querySelectorAll('[data-live]').forEach((b) => (b.onclick = () => live(b.dataset.live))); $('inviteNo').onclick = () => { saveSpot({ asked: true }); toast('You can do this later in Settings.'); }; $('liveBack').onclick = () => saveSpot({ until: '' }); ext.storage.onChanged.addListener((ch, area) => area === 'local' && ch[L.SPOT] && readSpot()); ext.permissions.onAdded.addListener(readSpot); ext.permissions.onRemoved.addListener(readSpot); readSpot(); }

  /* ---------- settings ---------- */
  function drawMore() {
    drawLive();
    if (document.activeElement !== $('setName')) $('setName').value = s.name; if (document.activeElement !== $('setYou')) $('setYou').value = s.you; const [bm, bd] = s.bday ? s.bday.split('-') : ['', '']; $('bMonth').value = bm; $('bDay').value = bd;
    if (!$('setRules').contains(document.activeElement)) $('setRules').replaceChildren(...C.RULES.map((r) => { const c = el('input', { type: 'checkbox', checked: s.rules.includes(r.id) }), i = el('input', { type: 'text', maxLength: 80, value: L.text(s, r.id) }); c.setAttribute('aria-label', 'Use this rule: ' + r.part); i.setAttribute('aria-label', 'Rule for ' + r.part); c.onchange = () => { const n = C.RULES.map((x) => x.id).filter((x) => (x === r.id ? c.checked : s.rules.includes(x))); if (!n.length) { c.checked = true; return toast('Keep at least one rule.'); } s.rules = n; store.save(); }; i.onchange = () => { const v = i.value.trim(); if (v && v !== r.rule) s.text[r.id] = v; else delete s.text[r.id]; s = L.clean(s); store.save(); i.value = L.text(s, r.id); }; return el('div', { className: 'rule' }, c, i); }));
    $('setFest').replaceChildren(...C.GROUPS.map(([id, n]) => chip(n, s.fest.includes(id), () => { s.fest = s.fest.includes(id) ? s.fest.filter((x) => x !== id) : [...s.fest, id]; s = L.clean(s); store.save(); opened = ''; drawMore(); }))); const f = L.nextFestival(s, now()); text('nextFest', (f ? 'Next: ' + f.name + ', ' + (f.in === 1 ? 'tomorrow' : 'in ' + f.in + ' days') + '. ' : '') + (s.fest.some((x) => ['india', 'muslim', 'east'].includes(x)) ? 'Some festivals follow the moon, so your day can differ by one.' : ''));
    const w = L.wardrobe(s); $('closet').replaceChildren(...w.map((x) => chip(C.WEAR[x], s.wear === x, () => { s.wear = s.wear === x ? '' : x; store.save(); drawMore(); }))); text('closetNote', w.length ? 'Shown when it is not a special day.' : 'Empty for now. It keeps what it wears on the days you celebrate together.');
    $('remindRow').hidden = !ext; $('remind').checked = s.remind; $('remindTime').hidden = !ext || !s.remind; if (document.activeElement !== $('remindAt')) $('remindAt').value = s.remindAt; $('sound').checked = s.sound; $('start').value = String(s.start);
  }
  function setupMore() {
    const mon = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 1).toLocaleDateString('en-GB', { month: 'long' })), two = (n) => String(n).padStart(2, '0'); $('bMonth').append(el('option', { value: '', textContent: 'Month' }), ...mon.map((m, i) => el('option', { value: two(i + 1), textContent: m }))); $('bDay').append(el('option', { value: '', textContent: 'Day' }), ...Array.from({ length: 31 }, (_, i) => el('option', { value: two(i + 1), textContent: String(i + 1) }))); $('start').append(...Array.from({ length: 24 }, (_, i) => el('option', { value: String(i), textContent: new Date(2024, 0, 1, i).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })));
    const names = () => { s = L.clean({ ...s, name: $('setName').value, you: $('setYou').value }); store.save(); }; $('setName').onchange = $('setYou').onchange = names;
    $('bMonth').onchange = $('bDay').onchange = () => { const v = $('bMonth').value + '-' + $('bDay').value; if (!$('bMonth').value || !$('bDay').value) { s.bday = ''; return store.save(); } const n = L.clean({ ...s, bday: v }); if (!n.bday) { toast('That day does not exist.'); $('bDay').value = ''; s.bday = ''; } else s = n; opened = ''; store.save(); };
    $('remind').onchange = async () => { let ok = $('remind').checked; if (ok && ext) { try { ok = await ext.permissions.request({ permissions: ['notifications'] }); } catch { ok = false; } if (!ok) toast('Chrome needs your permission to send reminders.'); } s.remind = ok; store.save(); drawMore(); };
    $('remindAt').onchange = () => { s = L.clean({ ...s, remindAt: $('remindAt').value }); store.save(); }; $('sound').onchange = () => { s.sound = $('sound').checked; store.save(); sound('good'); }; $('start').onchange = () => { s = L.clean({ ...s, start: Number($('start').value) }); store.save(); };
    $('save').onclick = () => { save(new Blob([JSON.stringify({ app: 'feed-the-monster', saved: new Date().toISOString(), data: s })], { type: 'application/json' }), s.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '-monster.json'); toast('Saved. Keep the file somewhere safe.'); };
    $('load').onclick = () => $('file').click(); $('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; let v = null; try { if (f.size < 5e6) v = JSON.parse(await f.text()); } catch { /* handled below */ } const n = v && v.app === 'feed-the-monster' ? L.clean(v.data) : null; if (!n || !n.born || !n.seed) return toast('That is not a saved monster.'); if (s.born && !confirm(`Replace ${s.name} with ${n.name}?`)) return; s = n; store.save(); faceKey = opened = ''; show(''); go('home'); hello(); };
    $('reset').onclick = () => { if (!confirm(`Say goodbye to ${s.name} and start with a new egg? All your days will be deleted. Save a copy first if you are not sure.`)) return; s = L.clean({ seed: newSeed(), sound: s.sound }); if (ext) ext.storage.local.remove(L.FACE); store.save(); view = ''; taps = 0; faceKey = opened = ''; speak(''); if (pet) pet.crack(0); go('home'); };
    $('more').onsubmit = (e) => { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); };
  }
  function save(blob, file) { const u = URL.createObjectURL(blob), a = el('a', { href: u, download: file }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  /* A square picture to share. It shows no money and no notes. */
  function sharePicture() {
    if (!pet) return toast('This browser cannot draw the picture.'); const n = 1080, c = el('canvas', { width: n, height: n }), g = c.getContext('2d'), t = now(); g.drawImage(pet.picture(n, n, { mood: L.condition(s) >= 60 ? 'radiant' : 'happy' }), 0, -70); g.fillStyle = '#0D1015'; g.fillRect(0, 1008, n, 72); const f = (w, z) => w + ' ' + z + 'px system-ui, "Segoe UI", Roboto, sans-serif';
    const b = g.createLinearGradient(0, 860, 0, n); b.addColorStop(0, '#0D101500'); b.addColorStop(.55, '#0D1015D0'); b.addColorStop(1, '#0D1015'); g.fillStyle = b; g.fillRect(0, 860, n, 220); g.textBaseline = 'alphabetic'; g.fillStyle = '#EDF1F5'; g.font = f(700, 76); g.fillText(s.name, 60, 978, 620); const st = C.AGES[L.stage(s)][1], days = L.age(s, t); g.font = f(400, 36); g.fillStyle = '#D5DBE2'; g.fillText(st + ', day ' + days + '. ' + L.goodDays(s) + ' good ' + (L.goodDays(s) === 1 ? 'day' : 'days') + '.', 62, 1032); g.font = f(600, 32); g.fillStyle = '#F59E0B'; g.textAlign = 'right'; g.fillText(Brand.site, n - 60, 1032);
    c.toBlob((x) => { save(x, 'my-trading-monster.png'); toast('Picture saved.'); }, 'image/png');
  }

  const newSeed = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] || 1; };
  async function place() { if (!ext) return document.body.classList.add('panel'); const popup = !!ext.extension.getViews({ type: 'popup' }).includes(window); document.body.classList.toggle('panel', !popup); if (popup && ext.sidePanel && ext.sidePanel.open) { const w = await ext.windows.getCurrent(); $('pin').hidden = false; $('pin').onclick = () => ext.sidePanel.open({ windowId: w.id }).then(() => window.close()).catch(() => toast('Could not open the side panel.')); } }
  (async function start() {
    s = L.clean(await store.load().catch(() => null)); if (!s.seed) { s.seed = newSeed(); if (!s.born) store.save(); } place();
    try { pet = Monster.create($('canvas'), { onLost: (v) => { $('canvas').hidden = v; $('still').hidden = !v; } }); } catch { pet = null; } if (!pet) { $('canvas').hidden = true; $('still').hidden = false; } else pet.still(calmMotion);
    $('tapEgg').onclick = tapEgg; $('feed').onclick = () => openMeal(key()); $('edit').onclick = () => { const d = dayOf(key()); if (d.none) { s = L.clean({ ...s, days: { ...s.days, [key()]: { ...d, none: false } } }); } openMeal(key()); }; $('rest').onclick = () => finish(key(), { none: true }, 'rest'); $('forgot').onclick = () => openMeal(L.name(L.num(key()) - 1)); $('mealBack').onclick = () => { meal = null; awake = 0; speak(''); show(''); store.load().then((v) => { s = L.clean(v); draw(); }); }; $('tempt').onclick = openUrge; $('urgeBack').onclick = () => (urge && urge.kind ? endBreath() : closeUrge(null)); $('urgeWon').onclick = () => closeUrge(true); $('urgeGave').onclick = () => closeUrge(false); $('share').onclick = sharePicture;
    document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { if (urge) { clearTimeout(breathRaf); if (pet) pet.breathe(null); $('circle').hidden = true; urge = null; show(''); } if (meal) { meal = null; awake = 0; show(''); } speak(''); go(b.dataset.tab); }));
    touch(); setupMore(); setupLive(); const u = new URL(Brand.url); u.searchParams.set('utm_source', 'feed-the-monster'); $('logo').href = u.href; if (!location.hostname.endsWith(u.hostname.replace(/^www\./, ''))) { $('siteLink').href = u.href; $('siteLink').textContent = 'More from ' + Brand.site; $('siteLink').hidden = false; }
    go('home'); setTimeout(hello, 350); setTimeout(saveFace, 1500);
    store.onChange((v) => { const n = L.clean(v); if (JSON.stringify(n) === JSON.stringify(L.clean(s))) return; s = n; if (meal || urge || view) return; draw(); if (tab === 'story') drawStory(); if (tab === 'more') drawMore(); });
    document.addEventListener('visibilitychange', () => { if (pet) pet.pause(document.hidden || tab !== 'home'); if (!document.hidden && !view) { draw(); hello(); } }); setInterval(() => { if (!document.hidden && !view && s.born && tab === 'home' && key() !== lastKey) { awake = 0; draw(); hello(); } }, 30000);
  })();
})();
