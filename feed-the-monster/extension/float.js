/* The monster on the page: stands on an edge, can be picked up and dragged, opens a small card.
 * It never reads the page. It only draws on top of it. */
(function () {
  'use strict';
  const G = globalThis, L = G.Life, C = G.Content, SPOT = L && L.SPOT; if (!(document instanceof HTMLDocument) || G.tmaiMonster || !L || !G.Monster || (G.top !== G && !G.MonsterWidget)) return; G.tmaiMonster = true;
  const ext = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.local ? chrome : null, site = location.hostname, SIZES = { S: 112, M: 150, L: 205 }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = L.clean(null), at = null, root, host, pet = null, ui = {}, open = false, view = 'main', drag = null, raf = 0, pos = { x: 0, y: 0, r: 0 }, to = { x: 0, y: 0, r: 0 }, peek = true, taps = 0, meal = null, urge = 0, awake = 0, sayT = 0, leaveT = 0, idleT = 0, story = 0;

  /* ---------- storage: the same monster as in the popup and side panel ---------- */
  const get = async (k) => { if (ext) return (await ext.storage.local.get(k))[k]; try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const put = (k, v) => { if (ext) { try { ext.storage.local.set({ [k]: v }).catch(() => {}); } catch { gone(); } return; } try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not saved in private mode */ } };
  const cleanSpot = (v) => ({ ...L.spot(v), ...(ext ? {} : { on: true }) });
  const saveSpot = (o) => { at = cleanSpot({ ...at, ...o }); put(SPOT, at); };
  /* Read the newest copy first, so two open tabs never overwrite each other. */
  async function change(fn) { const v = L.clean(await get(L.KEY)); if (!v.seed) v.seed = s.seed; s = L.clean(fn(v)); put(L.KEY, s); }
  const now = () => Date.now(), key = () => L.today(s, now()), room = () => innerWidth >= 420 && innerHeight >= 320, allowed = () => at.on && room() && !at.off.includes(site) && at.until !== L.keyOf(now());

  /* ---------- looks ---------- */
  const CSS = `:host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483646!important;pointer-events:none!important;display:block!important;contain:layout style}
:host([data-off]){visibility:hidden!important}@media print{:host{display:none!important}}*{box-sizing:border-box}[hidden]{display:none!important}
.pet{position:absolute;left:0;top:0;pointer-events:auto;cursor:grab;touch-action:none;outline:none;user-select:none;-webkit-user-select:none}.pet.held{cursor:grabbing}.pet.keys:focus::after{content:"";position:absolute;inset:12%;border:2px solid #F59E0B;border-radius:50%}
canvas,img{display:block;width:100%;height:100%;pointer-events:none}
.say,.card{position:absolute;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}
.say{max-width:230px;width:max-content;padding:8px 12px;border-radius:14px;background:#F4EBDC;color:#1D150A;box-shadow:0 4px 18px #0006;animation:pop .25s cubic-bezier(.2,1.4,.4,1)}@keyframes pop{from{opacity:0;transform:scale(.85)}}
.card{width:min(300px,calc(100vw - 16px));max-height:min(460px,calc(100vh - 16px));overflow-y:auto;pointer-events:auto;background:#161B22;color:#EDF1F5;border:1px solid #2C3540;border-radius:14px;box-shadow:0 10px 40px #000A;padding:12px;animation:pop .2s ease-out;color-scheme:dark;scrollbar-width:thin}
.head{display:flex;align-items:baseline;gap:8px}.head b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head span{flex:1;font-size:12px;color:#A3AFBC;white-space:nowrap}
button,a.b{font:inherit;color:#EDF1F5;background:#1F262F;border:1px solid #2C3540;border-radius:8px;min-height:32px;padding:4px 11px;cursor:pointer;font-size:13px;text-decoration:none;text-align:center;display:inline-block}button:hover,a.b:hover{border-color:#55616F}button:focus-visible,a.b:focus-visible{outline:2px solid #F59E0B;outline-offset:1px}
.x{border:0;background:none;min-height:24px;padding:0 6px;font-size:18px;line-height:1;color:#A3AFBC}.main{background:#F59E0B;border-color:#F59E0B;color:#171003;font-weight:650;min-height:38px;font-size:14px}.main:hover{background:#FFB02E}
.talk{margin:10px 0;padding:9px 12px;border-radius:12px;background:#F4EBDC;color:#1D150A}.talk small{display:block;margin-top:4px;color:#6B5A3A}
.col{display:flex;flex-direction:column;gap:7px}.two{display:grid;grid-template-columns:1fr 1fr;gap:7px}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips button{border-radius:16px;min-height:30px}
.rule{display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid #232B35;font-size:13px;line-height:1.3}.rule span{flex:1;min-width:0;overflow-wrap:anywhere}.rule button{min-width:42px;padding:4px 8px}.yes.on{background:#10B981;border-color:#10B981;color:#04150E;font-weight:600}.no.on{background:#7F1D1D;border-color:#B53A3A}.chips .on{background:#F59E0B;border-color:#F59E0B;color:#171003}
.hint{font-size:12px;color:#A3AFBC;margin:0}.big{font-size:22px;color:#FFD48A;text-align:center;font-weight:600;margin:6px 0 0}.link{border:0;background:none;color:#A3AFBC;text-decoration:underline;text-underline-offset:3px;min-height:26px}.bar{height:4px;border-radius:2px;background:#FFFFFF1F;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:#F59E0B;transform-origin:0 50%}
@media (prefers-reduced-motion:reduce){.say,.card{animation:none}}`;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }, btn = (t, fn, cls) => el('button', { type: 'button', textContent: t, className: cls || '', onclick: fn });

  /* Only one monster per page. The extension's own one wins over the website's, and over an older copy left behind by an update. */
  const LEAVE = 'tmai-monster-leave'; let ended = false; const end = () => { ended = true; gone(); };
  function build() {
    document.removeEventListener(LEAVE, end); if (ext) document.dispatchEvent(new Event(LEAVE)); document.addEventListener(LEAVE, end); document.querySelectorAll('tmai-monster').forEach((n) => ext && n.remove());
    host = document.createElement('tmai-monster'); root = host.attachShadow({ mode: 'closed' });
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet]; } catch { root.append(el('style', { textContent: CSS })); }
    const canvas = el('canvas'); ui = { canvas, pet: el('div', { className: 'pet', tabIndex: 0 }, canvas), say: el('div', { className: 'say', hidden: true }), card: el('div', { className: 'card', hidden: true }) };
    ui.pet.setAttribute('role', 'button'); ui.say.setAttribute('role', 'status'); ui.card.setAttribute('role', 'dialog'); ui.card.setAttribute('aria-label', 'Your monster'); root.append(ui.pet, ui.say, ui.card); (document.body || document.documentElement).append(host);
    ui.pet.addEventListener('pointerdown', grab); ui.pet.addEventListener('pointermove', move); ui.pet.addEventListener('pointerup', drop); ui.pet.addEventListener('pointercancel', drop); ui.pet.addEventListener('dragstart', (e) => e.preventDefault());
    ui.pet.addEventListener('pointerenter', () => { clearTimeout(leaveT); if (peek) { peek = false; place(); } lively(); }); ui.pet.addEventListener('pointerleave', () => { if (!open && !drag) leaveT = setTimeout(() => { if (!open && !drag) { peek = true; place(); } }, 900); });
    ui.pet.addEventListener('keyup', () => ui.pet.classList.add('keys')); ui.pet.addEventListener('blur', () => ui.pet.classList.remove('keys'));
    ui.pet.addEventListener('keydown', (e) => { ui.pet.classList.add('keys'); const step = { ArrowUp: -.05, ArrowDown: .05 }[e.key]; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); const b = open && ui.card.querySelector('.col button'); if (b) b.focus(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); saveSpot({ edge: e.key === 'ArrowLeft' ? 'left' : 'right' }); place(); } else if (step) { e.preventDefault(); saveSpot({ at: Math.max(0, Math.min(1, at.at + step)) }); place(); } });
    /* Keys and clicks inside the card stay in the card, so page shortcuts do not fire. */
    for (const t of ['keydown', 'keyup', 'keypress']) ui.card.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { close(); ui.pet.classList.add('keys'); ui.pet.focus({ preventScroll: true }); } });
    startPet(); size(); spot(); pos = { ...to }; paint(); dress();
  }
  function startPet() { try { pet = G.Monster.create(ui.canvas, { clear: true, shells: 20, fine: .066, fps: 24, onLost: () => {} }); } catch { pet = null; } if (!pet) { ui.canvas.hidden = true; if (!ui.pic) { ui.pic = el('div', { textContent: '👾' }); ui.pic.style.cssText = 'font-size:64px;line-height:1.6;text-align:center'; ui.pet.append(ui.pic); } } else if (calm) pet.still(true); }
  function dress() { if (!pet) return; const born = !!s.born, m = !born ? 'happy' : urge ? 'calm' : now() < awake || view === 'meal' ? 'happy' : L.mood(s, now()), o = L.occasion(s, now()); pet.set({ ...(born ? L.look(s) : { stage: 0, seed: s.seed }), mood: m, wear: born ? (o ? o.wear : s.wear ? [s.wear] : []) : [] }); ui.pet.setAttribute('aria-label', born ? s.name + ', your monster. Press Enter to open, arrow keys to move.' : 'A monster egg. Press Enter to tap it.'); }
  /* Full speed while you are with it, slower when it just stands there. */
  function lively() { if (!pet) return; pet.rate(24); clearTimeout(idleT); idleT = setTimeout(() => pet && !open && !drag && pet.rate(10), 12000); }

  /* ---------- where it stands ---------- */
  const W = () => document.documentElement.clientWidth || innerWidth, H = () => innerHeight, big = () => SIZES[at.size];
  function size() { ui.pet.style.width = ui.pet.style.height = big() + 'px'; }
  function spot() {
    const z = big(), out = peek && !open && s.born ? z * .40 : z * .10; if (at.edge === 'bottom') to = { x: Math.max(0, Math.min(1, at.at)) * Math.max(0, W() - z), y: H() - z * .90, r: 0 }; else to = { x: at.edge === 'left' ? -out : W() - z + out, y: at.at * Math.max(0, H() - z), r: peek && !open && s.born ? (at.edge === 'left' ? 14 : -14) : 0 };
  }
  function place() { spot(); glide(); }
  function glide() { if (raf) return; const step = () => { raf = 0; if (!host || drag) return; const k = calm ? 1 : .20; for (const n of ['x', 'y', 'r']) pos[n] += (to[n] - pos[n]) * k; const near = Math.abs(to.x - pos.x) + Math.abs(to.y - pos.y) + Math.abs(to.r - pos.r) < .6; if (near) pos = { ...to }; paint(); if (!near) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  function paint() { ui.pet.style.transform = `translate(${pos.x.toFixed(1)}px,${pos.y.toFixed(1)}px) rotate(${pos.r.toFixed(1)}deg)`; beside(ui.say); beside(ui.card); }
  function beside(n) {
    if (n.hidden) return; const z = big(), w = n.offsetWidth, h = n.offsetHeight, card = n === ui.card, mid = pos.x + z / 2; let x, y;
    if (card && at.edge !== 'bottom' && W() > w + z + 16) { x = at.edge === 'left' ? pos.x + z * .92 : pos.x + z * .08 - w; y = pos.y + z / 2 - h / 2; } else { x = mid - w / 2; y = pos.y - z * .02 - h; if (y < 8) y = pos.y + z * .95; }
    n.style.left = Math.max(8, Math.min(W() - w - 8, x)) + 'px'; n.style.top = Math.max(8, Math.min(H() - h - 8, y)) + 'px';
  }

  /* ---------- picking it up ---------- */
  function grab(e) { if (e.button || !e.isPrimary) return; try { ui.pet.setPointerCapture(e.pointerId); } catch { /* fine without */ } drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - pos.x, dy: e.clientY - pos.y, lx: e.clientX, v: 0, on: false }; ui.pet.classList.remove('keys'); e.preventDefault(); }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return; if (!drag.on) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; drag.on = true; ui.pet.classList.add('held'); close(); hush(); if (pet) { pet.rate(30); if (s.born) pet.hold(true); } }
    drag.v = drag.v * .7 + (e.clientX - drag.lx) * .3; drag.lx = e.clientX; pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy, r: Math.max(-28, Math.min(28, drag.v * 1.6)) }; paint();
  }
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; ui.pet.classList.remove('held'); if (!d.on) { if (e.type === 'pointerup') toggle(); return; }
    if (pet && s.born) pet.hold(false); const z = big(), cx = pos.x + z / 2 + d.v * 6, far = { left: cx, right: W() - cx, bottom: (H() - pos.y - z) * 1.2 }, edge = Object.keys(far).sort((a, b) => far[a] - far[b])[0], c = (v) => Math.max(0, Math.min(1, v)); peek = false; saveSpot({ edge, at: edge === 'bottom' ? c(pos.x / Math.max(1, W() - z)) : c(pos.y / Math.max(1, H() - z)) }); place(); lively(); leaveT = setTimeout(() => { if (!open && !drag) { peek = true; place(); } }, 2500);
  }
  function eyes(e) { if (!pet || !host || drag) return; const z = big(), x = (e.clientX - pos.x - z / 2) / (W() * .35), y = -(e.clientY - pos.y - z / 2) / (H() * .45); if (Math.hypot(e.clientX - pos.x - z / 2, e.clientY - pos.y - z / 2) < z * .5) pet.point((e.clientX - pos.x) / z * 2 - 1, 1 - (e.clientY - pos.y) / z * 2, e.movementX / z, -e.movementY / z); else pet.watch(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))); }

  /* ---------- talking ---------- */
  function hush() { clearTimeout(sayT); ui.say.hidden = true; }
  function speak(t, ms) { if (open) { const n = ui.card.querySelector('.talk'); if (n) n.firstChild.textContent = t; return beside(ui.card); } hush(); ui.say.textContent = t; ui.say.hidden = false; peek = false; place(); beside(ui.say); lively(); sayT = setTimeout(() => { hush(); if (!open) { peek = true; place(); } }, ms || 3000 + t.length * 65); }
  function toggle() { if (!s.born) return tapEgg(); if (open) return close(); hush(); open = true; peek = false; view = 'main'; place(); draw(); ui.card.hidden = false; beside(ui.card); lively(); if (pet && L.mood(s, now()) !== 'sleep') pet.act('love', 1.2); }
  function close() { if (!open) return; clearTimeout(urge); urge = 0; if (pet) pet.breathe(null); open = false; view = 'main'; meal = null; ui.card.hidden = true; peek = true; dress(); place(); }
  async function tapEgg() {
    taps++; if (pet) pet.crack(Math.min(1, taps / 4)); if (taps < 5) return speak(['It moved!', 'A crack! Keep going.', 'I can hear breathing.', 'One more tap!'][taps - 1], 6000);
    await change((v) => (v.born ? v : { ...v, born: now(), rules: ['calm', 'risk', 'stop'], fest: ['world'] })); dress(); if (pet) pet.hatch(); speak('Hello! Are you my trader? Pick me up, I like it. Click me to talk.', 9000);
  }
  function draw(keepSay) {
    const old = keepSay && ui.card.querySelector('.talk'), text = old ? old.firstChild.textContent : L.greet(s, now()), d = s.days[key()] || {}, done = L.fed(d), nx = L.next(s), talk = el('div', { className: 'talk' }, document.createTextNode(text)); talk.setAttribute('role', 'status');
    const head = el('div', { className: 'head' }, el('b', { textContent: s.name }), el('span', { textContent: C.AGES[L.stage(s)][1] + ', day ' + L.age(s, now()) }), Object.assign(btn('×', close, 'x'), { title: 'Close' })), body = el('div', { className: 'col' }); head.lastChild.setAttribute('aria-label', 'Close');
    if (view === 'main') {
      const bar = el('i'); bar.style.transform = 'scaleX(' + Math.max(.03, nx ? (nx.to - nx.from - nx.need) / (nx.to - nx.from) : 1) + ')'; if (!done) body.append(btn('Feed ' + s.name, () => { meal = { kept: {}, feel: '' }; view = 'meal'; draw(); dress(); speak('Which rules did we keep? I like green ones.'); }, 'main'));
      body.append(el('div', { className: 'two' }, btn('I am tempted', () => { view = 'urge'; draw(); speak('I am glad you came to me first.'); }), done ? btn('Change my day', () => { meal = { kept: { ...(d.kept || {}) }, feel: d.feel || '' }; view = 'meal'; draw(); dress(); }) : btn('I did not trade', () => feed({ none: true }, 'rest'))));
      const q = !done && L.question(s, now()); if (q) body.append(el('p', { className: 'hint', textContent: q[1] }), el('div', { className: 'chips' }, ...q[2].map((o) => btn(o, async () => { await change((v) => ({ ...v, answers: { ...v.answers, [q[0]]: { a: o, k: key() } } })); draw(); speak('Thank you. I will remember that.'); if (pet) pet.act('love', 2); }))));
      else body.append(el('div', { className: 'chips' }, btn('How am I doing?', () => speak(doing())), btn('Tell me a story', () => { const f = C.FINDS[(story++ + L.num(key())) % (C.FINDS.length - 1)]; speak(f[0] + ' ' + f[2] + ' ' + f[3]); }), btn('Cheer me up', () => { if (pet) pet.act('love', 2.5); speak(L.say(s, 'pet', now()) + ' ' + (L.goodDays(s) ? 'We already have ' + L.goodDays(s) + (L.goodDays(s) === 1 ? ' good day' : ' good days') + ' together.' : 'Our first good day is waiting.')); })));
      body.append(el('div', {}, el('div', { className: 'bar' }, bar), el('p', { className: 'hint', textContent: nx ? nx.need + (nx.need === 1 ? ' more good day until ' : ' more good days until ') + nx.name : 'Fully grown.' })));
      const more = ext ? btn('Our story and settings', () => { try { ext.runtime.sendMessage({ open: 'panel' }).catch(() => {}); } catch { gone(); } close(); }) : el('a', { className: 'b', href: G.MonsterWidget && G.MonsterWidget.page ? G.MonsterWidget.page : G.Brand.url, textContent: 'Our story and settings' }); body.append(more, el('div', { className: 'chips' }, btn('Size: ' + { S: 'small', M: 'medium', L: 'large' }[at.size], () => { saveSpot({ size: { S: 'M', M: 'L', L: 'S' }[at.size] }); size(); place(); draw(true); }), btn('Hide today', () => { saveSpot({ until: L.keyOf(now()) }); gone(); }), btn('Hide on this site', () => { saveSpot({ off: [...at.off, site] }); gone(); })));
    } else if (view === 'meal') {
      body.append(el('div', {}, ...s.rules.map((id, i) => { const b = (v, t, c) => { const n = btn(t, () => { if (meal.kept[id] === v) return; meal.kept[id] = v; if (pet) pet.feed(!!v, i % 2 ? .7 : -.7); draw(true); const again = ui.card.querySelectorAll('.rule')[i].querySelector('.' + c); if (again) again.focus(); }, c + (meal.kept[id] === v ? ' on' : '')); n.setAttribute('aria-pressed', meal.kept[id] === v); n.setAttribute('aria-label', t + ': ' + L.text(s, id)); return n; }; return el('div', { className: 'rule' }, el('span', { textContent: L.text(s, id) }), b(1, 'Yes', 'yes'), b(0, 'No', 'no')); })),
        el('div', { className: 'chips' }, ...C.FEEL.map(([id, n]) => btn(n, () => { meal.feel = meal.feel === id ? '' : id; draw(true); }, meal.feel === id ? 'on' : ''))), el('div', { className: 'two' }, btn('Back', () => { meal = null; view = 'main'; draw(); dress(); }), btn('Done', () => { const left = s.rules.filter((id) => !(id in meal.kept)).length; if (left) return speak(left === 1 ? 'One rule is still open.' : left + ' rules are still open.'); const kept = Object.fromEntries(s.rules.map((id) => [id, meal.kept[id]])), v = Object.values(kept), n = v.reduce((a, b) => a + b, 0); feed({ kept, feel: meal.feel }, n === v.length ? 'all' : n ? 'some' : 'none0'); }, 'main')));
    } else if (view === 'urge') body.append(el('p', { className: 'hint', textContent: 'What do you want to do?' }), el('div', { className: 'chips' }, ...C.URGES.map(([id, n]) => btn(n, () => breathe(id)))), btn('Not now', () => { view = 'main'; draw(); }, 'link'));
    const had = root.activeElement && ui.card.contains(root.activeElement); ui.card.replaceChildren(head, talk, body); if (had) { const b = body.querySelector('button'); if (b) b.focus({ preventScroll: true }); } beside(ui.card);
  }
  function doing() { const l = L.log(s).slice(-10).filter((d) => d.kept); if (!l.length) return 'We have only just met. Feed me tonight and I will start to know.'; const p = Math.round(l.reduce((a, d) => a + d.score, 0) / l.length), i = L.insights(s); return `Lately you keep ${p}% of your rules. ` + (i.length ? i[0].text : p === 100 ? 'I am very proud.' : 'I will notice more when we have more days.'); }
  async function feed(data, kind) {
    const k = key(), before = L.stage(s); await change((v) => { const d = v.days[k] || {}, n = { urges: d.urges || [], ...(d.note ? { note: d.note } : {}), ...data }, r = L.clean({ ...v, days: { ...v.days, [k]: n } }); return { ...r, grown: Math.max(v.grown, L.stage(r)) }; });
    const grew = L.stage(s) > before; meal = null; view = 'main'; awake = now() + 6000; draw(); dress(); speak(grew ? L.fill(s, 'I grew! I am a ' + C.AGES[L.stage(s)][1].toLowerCase() + ' now. Thank you, {you}!') : L.say(s, kind, k)); if (pet) grew ? pet.grow() : pet.act(kind === 'none0' ? 'uneasy' : 'love', 3); setTimeout(() => host && dress(), 6200);
  }
  function breathe(kind) {
    const t0 = performance.now(), big_ = el('p', { className: 'big' }), left = el('p', { className: 'hint' }), skip = btn('Skip the breathing', () => end(), 'link'), talk = ui.card.querySelector('.talk'), box = ui.card.lastChild; left.style.textAlign = 'center'; talk.firstChild.textContent = C.URGES.find((u) => u[0] === kind)[2]; const past = L.recall(s, now(), kind); if (past) talk.append(el('small', { textContent: past })); box.replaceChildren(big_, left, skip); beside(ui.card);
    const end = () => { clearTimeout(urge); urge = 0; if (pet) pet.breathe(null); dress(); const save = async (won) => { const k = key(); await change((v) => { const d = v.days[k] || {}; return { ...v, days: { ...v.days, [k]: { ...d, urges: [...(d.urges || []), [now(), kind, won]] } } }; }); view = 'main'; dress(); draw(); speak(L.say(s, won ? 'won' : 'gave', now())); if (pet) pet.act(won ? 'radiant' : 'happy', 3); }; talk.replaceChildren(document.createTextNode('How does it feel now?')); box.replaceChildren(btn('The feeling passed', () => save(true), 'main'), btn('I did it anyway', () => save(false))); beside(ui.card); };
    const tick = () => { const t = (performance.now() - t0) / 1000, n = Math.floor(t / 10), p = t % 10; if (n >= 6) return end(); if (pet) pet.breathe(p < 4 ? .5 - .5 * Math.cos((p / 4) * Math.PI) : .5 + .5 * Math.cos(((p - 4) / 6) * Math.PI)); big_.textContent = p < 4 ? 'Breathe in' : 'Breathe out'; left.textContent = n === 5 ? 'Last breath' : 6 - n + ' breaths left'; urge = setTimeout(tick, 40); }; tick(); dress(); lively();
  }
  /* Speaks first only once a day, and once in the evening if the reminder is on. */
  function hello() {
    if (host && !s.born && !at.hello && !document.hidden) { saveSpot({ hello: 'egg' }); return speak('Something is moving in there. Tap the egg!', 9000); }
    if (!host || !s.born || open || drag || document.hidden) return; const k = L.keyOf(now()), o = L.occasion(s, now()); if (at.hello !== k && at.hello !== k + '+') { saveSpot({ hello: k }); speak(L.greet(s, now()), 8000); if (o) { if (pet) pet.grow(); change((v) => ({ ...v, seen: o.id + k, closet: [...new Set([...v.closet, ...o.wear])] })); } return; }
    const d = new Date(now()), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); if (s.remind && at.hello === k && hm >= s.remindAt && d.getDay() % 6 && !L.fed(s.days[key()])) { saveSpot({ hello: k + '+' }); speak(L.say(s, 'evening', k), 9000); }
  }

  /* ---------- life cycle ---------- */
  function gone() { if (!host) return; clearTimeout(sayT); clearTimeout(urge); clearTimeout(leaveT); clearTimeout(idleT); urge = 0; if (raf) cancelAnimationFrame(raf); raf = 0; if (pet) pet.gone(); pet = null; host.remove(); host = null; open = false; drag = null; }
  function sync() { if (ended) return; if (!ext && !host && document.querySelector('tmai-monster')) return; if (allowed()) { if (!host) { peek = true; view = 'main'; build(); setTimeout(hello, 1200); } else { size(); if (!drag) place(); if (!urge && !meal) { dress(); if (open && view === 'main') draw(true); } } } else gone(); }
  function alive() { if (ext) { try { if (!ext.runtime.id) throw 0; } catch { gone(); return false; } } return true; }
  (async function start() {
    [s, at] = [L.clean(await get(L.KEY).catch(() => null)), cleanSpot(await get(SPOT).catch(() => null))]; if (!s.seed) { const a = new Uint32Array(1); crypto.getRandomValues(a); s.seed = a[0] || 1; if (allowed()) put(L.KEY, s); } if (!document.hidden) (G.requestIdleCallback || setTimeout)(() => !document.hidden && sync(), G.requestIdleCallback ? { timeout: 1500 } : 200);
    if (ext) ext.storage.onChanged.addListener((ch, area) => { if (area !== 'local') return; if (ch[L.KEY]) s = L.clean(ch[L.KEY].newValue); if (ch[SPOT]) at = cleanSpot(ch[SPOT].newValue); if ((ch[L.KEY] || ch[SPOT]) && !document.hidden) sync(); }); else addEventListener('storage', (e) => { if (e.key === L.KEY || e.key === SPOT) (async () => { s = L.clean(await get(L.KEY)); at = cleanSpot(await get(SPOT)); if (!document.hidden) sync(); })(); });
    addEventListener('pointermove', eyes, { passive: true }); addEventListener('resize', () => { if (host && allowed()) { if (!drag) { spot(); pos = { ...to }; paint(); } } else if (!document.hidden) sync(); }); document.addEventListener('fullscreenchange', () => { if (host) host.toggleAttribute('data-off', !!document.fullscreenElement); });
    addEventListener('pointerdown', (e) => { if (open && host && !e.composedPath().includes(host) && view === 'main') close(); }, { passive: true, capture: true });
    /* A hidden tab keeps no graphics memory: the monster leaves and comes back with you. */
    let away = 0; document.addEventListener('visibilitychange', async () => { clearTimeout(away); if (!alive()) return; if (document.hidden) { if (pet) pet.pause(true); if (!urge && !meal) away = setTimeout(gone, 20000); } else { s = L.clean(await get(L.KEY)); at = cleanSpot(await get(SPOT)); if (pet) pet.pause(false); sync(); hello(); } });
    setInterval(() => { if (alive() && !document.hidden) { if (host && !allowed()) gone(); else if (host && !urge && !meal) { dress(); hello(); } else if (!host) sync(); } }, 60000);
  })();
})();
