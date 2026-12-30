/* Screen for the pip calculator. The maths is in engine.js. */
(function () {
  'use strict';
  const P = Pips, I = Instruments, $ = (id) => document.getElementById(id);
  const ext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome : null;
  let set = P.clean(null), dir = 1, last = 'pips', found = NaN;

  /* Extension storage, or the browser's own storage on the website. */
  const store = {
    async load() {
      if (ext) return (await ext.storage.local.get(P.KEY))[P.KEY];
      try { return JSON.parse(localStorage.getItem(P.KEY)); } catch { return null; }
    },
    save() {
      if (ext) return void ext.storage.local.set({ [P.KEY]: set }).catch(() => toast('Could not save your settings.'));
      try { localStorage.setItem(P.KEY, JSON.stringify(set)); } catch { toast('Your browser is blocking storage, so settings will not be saved.'); }
    },
    onChange(fn) {
      if (ext) ext.storage.onChanged.addListener((ch, area) => area === 'local' && ch[P.KEY] && fn(ch[P.KEY].newValue));
      else addEventListener('storage', (e) => { if (e.key === P.KEY) try { fn(JSON.parse(e.newValue)); } catch { /* ignore damaged data */ } });
    }
  };
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }
  /* Small amounts keep more digits, so a pip on 0.01 lots never shows as 0.00. */
  function plain(v, min) {
    const a = Math.abs(v), d = a === 0 || a >= 1 ? 2 : Math.min(8, 1 - Math.floor(Math.log10(a)) + 1), t = a.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }), dec = (t.split('.')[1] || '').length;
    return dec < (min === undefined ? 2 : min) ? a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : t;
  }
  const cell = (v) => (v >= 10000 ? Math.round(v).toLocaleString('en-US') : plain(v)); // keeps the table narrow
  const cash = (v, sign) => (v < 0 ? '-' : sign && v > 0 ? '+' : '') + (/^[A-Z]{3}$/.test(I.CURRENCIES[set.acct].symbol) ? set.acct + ' ' : I.CURRENCIES[set.acct].symbol) + plain(v);
  const count = (v) => (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const size = (v) => String(v).includes('e') ? v.toFixed(8).replace(/0+$/, '') : v < 1 && String(v).length < 4 ? v.toFixed(2) : String(v);
  const lots = () => P.num($('lots').value), spec = (sym) => P.spec(sym || set.sym, set);
  /* The word for one step: "pip" everywhere except indices, energy and crypto, where traders say "point". */
  const word = (s) => (s.pipName === 'points' ? 'point' : 'pip');
  /* An example price for markets, only to show where the pip digit is. */
  const EXAMPLE = { XAUUSD: 2650.55, XAGUSD: 30.125, US100: 21420.5, US30: 43210.5, SPX500: 5980.25, US2000: 2250.5, GER40: 19950.5, UK100: 8120.5, JP225: 39250.5, USOIL: 70.25, UKOIL: 73.85, BTCUSD: 96500.55, ETHUSD: 3350.55, SOLUSD: 190.25, XRPUSD: 2.1845, BNBUSD: 690.25, LTCUSD: 104.25, BCHUSD: 440.25, AVAXUSD: 38.255, LINKUSD: 22.455, DOTUSD: 7.0255, ADAUSD: 0.89255, DOGEUSD: 0.31855 };

  function draw() {
    const now = Date.now(), s = spec(), n = lots(), fx = P.rate(s.quote, set, now), good = P.pos(n), w = word(s), one = good ? P.pipValue(s, n, fx.rate) : NaN, sizes = P.pipSizes(s);
    $('lots').classList.toggle('bad', !good);
    document.querySelectorAll('[data-lots]').forEach((b) => { const on = Number(b.dataset.lots) === n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

    /* What the user calls one pip */
    $('ask').hidden = sizes.length < 2;
    text('askTitle', 'What do you call 1 ' + w + ' on ' + set.sym + '?');
    text('askText', set.sym === 'XAUUSD' ? 'Brokers disagree on gold. With the wrong one, your pips are 10 times off.' : 'Brokers and traders use different sizes. Pick the one you use.');
    if ($('sizes').dataset.sym !== set.sym) { $('sizes').dataset.sym = set.sym; $('sizes').replaceChildren(...sizes.map((p) => el('button', { type: 'button', textContent: size(p), value: p, onclick: () => { set.pipOf[set.sym] = p; store.save(); draw(); } }))); }
    [...$('sizes').children].forEach((b) => { const on = Number(b.value) === s.pip; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

    /* Answer */
    text('lead', '1 ' + w + ' of ' + set.sym + (good ? ' with ' + count(n) + (n === 1 ? ' lot' : ' lots') : '') + ' is worth');
    text('value', good ? cash(one) : 'Enter your lots');
    const typed = P.num($('from').value), pair = I.estimatedRates()[set.sym], price = P.pos(typed) && typed < 1e9 ? typed : pair ? P.num(pair.v) : EXAMPLE[set.sym], m = P.mark(price, s.pip, s.digits);
    $('price').replaceChildren(m[0], ...(m[1] ? [el('b', { textContent: m[1] })] : []), m[2]);
    text('priceNote', m[1] ? 'When the highlighted digit changes by 1, that is 1 ' + w + ' (' + size(s.pip) + ').' : '1 ' + w + ' is ' + size(s.pip) + '.');
    const rows = good ? [['10 ' + w + 's', one * 10], ['100 ' + w + 's', one * 100]] : [];
    if (good && s.point && s.point !== s.pip && w === 'pip') rows.unshift(['1 point (last digit in MetaTrader, ' + size(s.point) + ')', P.money(s, n, s.point, fx.rate)]);
    if (good && s.group !== 'Forex') rows.push(['Price moves by 1.00', P.money(s, n, 1, fx.rate)]);
    if (good) rows.push(['Trade size', null]);
    const unit = s.base || { XAUUSD: 'oz', XAGUSD: 'oz', USOIL: 'barrels', UKOIL: 'barrels' }[set.sym] || (s.group === 'Crypto' ? set.sym.replace('USD', '') : 'x index');
    $('moves').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v === null ? P.tidy(n * s.contract).toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' ' + unit : cash(v) })]));
    const sure = s.checked || !s.varies;
    $('trust').hidden = sure && !s.checked; $('trust').className = s.checked ? 'okay' : 'warn';
    text('trust', s.checked ? '✓ Lot size checked with your broker: ' + count(s.contract) + ' ' + unit + '.' : 'This uses ' + count(s.contract) + ' ' + unit + ' per lot. Brokers differ, so check yours below.');

    /* Exchange rate */
    $('rateBox').hidden = !fx.pair;
    if (fx.pair) {
      text('rateLabel', fx.pair + ' rate today'); $('rateLabel').title = '1 ' + fx.pair.slice(0, 3) + ' in ' + fx.pair.slice(3);
      if (document.activeElement !== $('rate') || $('rate').dataset.pair !== fx.pair) { $('rate').value = String(Number(fx.value.toPrecision(7))); $('rate').classList.remove('bad'); }
      $('rate').dataset.pair = fx.pair;
      text('rateNote', fx.est ? 'Rate from ' + new Date(I.DEFAULT_RATES.date + 'T12:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) + '. Type today’s rate for an exact result.' : fx.old ? 'You typed this more than a week ago. Update it.' : 'Your rate, typed ' + new Date(set.rates[fx.pair].t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '.');
    }

    drawCount(s, n, now, w); drawEqual(s, n, fx, w);

    /* Table */
    const L = [...new Set([0.01, 0.1, 1, ...(good ? [n] : [])])].sort((a, b) => a - b), N = [1, 10, 20, 50, 100], head = (t) => el('th', { textContent: t, scope: 'col' });
    text('tableTitle', set.sym + ' ' + w + 's in ' + set.acct);
    $('table').replaceChildren(el('tr', {}, head(w[0].toUpperCase() + w.slice(1) + 's'), ...L.map((l) => head(count(l) === '0' ? String(l) : count(l) + ' lot'))), ...N.map((k) => el('tr', {}, el('td', { textContent: String(k) }), ...L.map((l) => el('td', { textContent: cell(P.pipValue(s, l, fx.rate) * k) })))));

    text('moneyLabel', 'Money (' + set.acct + ')'); text('pipsLabel', w[0].toUpperCase() + w.slice(1) + 's'); text('bMoneyLabel', 'Profit or loss (' + set.acct + ')'); text('contractLabel', 'Units in 1 lot of ' + set.sym);
    text('brokerSum', s.checked ? '✓ checked' : s.own ? 'changed by you' : '');
    if (document.activeElement !== $('contract')) { $('contract').value = String(s.contract); $('contract').classList.remove('bad'); }
    $('bReset').hidden = !s.own; drawBroker(s, now, unit);
    if ($('allBox').open) drawAll(now, good ? n : 1);
  }

  function drawCount(s, n, now, w) {
    document.querySelectorAll('[data-dir]').forEach((b) => { const on = Number(b.dataset.dir) === dir; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const a = $('from').value.trim(), b = $('to').value.trim(), r = P.between(s, set, n, dir, P.num(a), P.num(b), now), box = $('count');
    for (const id of ['from', 'to']) $(id).classList.toggle('bad', !!$(id).value.trim() && !P.pos(P.num($(id).value)));
    box.className = 'answer' + (r && r.pips ? (r.pips > 0 ? ' up' : ' down') : '');
    if (!r) return box.replaceChildren(a && b ? 'Check both prices.' : '');
    const steps = (v, one) => count(v) + ' ' + one + (Math.abs(v) === 1 ? '' : 's');
    box.replaceChildren(el('b', { textContent: steps(r.pips, w) + (Number.isFinite(r.money) ? ' = ' + cash(r.money, true) : '') }), (r.pips > 0 ? 'Profit' : r.pips < 0 ? 'Loss' : 'No change') + (w === 'pip' ? '. That is ' + steps(r.points, 'point') + ' in MetaTrader.' : '.') + (r.usesPrice ? ' Converted at your exit price.' : ''));
  }
  /* Two boxes that follow each other; the one typed in last leads. */
  function drawEqual(s, n, fx, w) {
    const lead = last === 'pips' ? 'pipsIn' : 'moneyIn', other = last === 'pips' ? 'moneyIn' : 'pipsIn', v = P.num($(lead).value), ok = Number.isFinite(v) && P.pos(n);
    $(lead).classList.toggle('bad', !!$(lead).value.trim() && !Number.isFinite(v)); $(other).classList.remove('bad');
    const out = !ok ? NaN : last === 'pips' ? P.pipValue(s, n, fx.rate) * v : P.pipsFor(s, n, fx.rate, v);
    $(other).value = ok ? (out < 0 ? '-' : '') + plain(out, last === 'pips' ? 2 : 0) : '';
    const move = !ok ? NaN : (last === 'pips' ? v : out) * s.pip;
    text('equalNote', ok ? 'That is a price move of ' + (move < 0 ? '-' : '') + Math.abs(move).toLocaleString('en-US', { maximumFractionDigits: Math.max(s.digits, 2) + 1 }) + ' with ' + count(n) + (n === 1 ? ' lot.' : ' lots.') : 'Type in either box.');
  }
  function drawBroker(s, now, unit) {
    const v = ['bLots', 'bFrom', 'bTo', 'bMoney'].map((id) => P.num($(id).value)), all = ['bLots', 'bFrom', 'bTo', 'bMoney'].every((id) => $(id).value.trim());
    found = all ? P.lotFrom(v[0], v[1], v[2], v[3], s.base === set.acct ? 1 / v[2] : P.rate(s.quote, set, now).rate) : NaN;
    if (found > 1e9 || found < 1e-6) found = NaN;
    $('bSave').hidden = !P.pos(found);
    if (!P.pos(found)) return text('bMsg', all ? 'These numbers do not work together. Check them.' : '');
    const std = I.INSTRUMENTS[set.sym].contract, x = found / std;
    text('bMsg', 'Your broker’s lot is ' + count(found) + ' ' + unit + '. ' + (Math.abs(x - 1) < 0.02 ? 'That is the standard size.' : x > 1 ? 'That is ' + count(x) + ' times bigger than the standard size, so each ' + word(s) + ' is worth more.' : 'That is ' + count(1 / x) + ' times smaller than the standard size, so each ' + word(s) + ' is worth less.'));
    text('bSave', 'Use ' + count(found) + ' for ' + set.sym);
  }
  function drawAll(now, n) {
    text('allNote', 'For ' + count(n) + (n === 1 ? ' lot' : ' lots') + ' in ' + set.acct + '. Tap a market to open it.');
    $('all').replaceChildren(el('tr', {}, el('th', { textContent: 'Market' }), el('th', { textContent: '1 pip is' }), el('th', { textContent: 'Worth' })), ...Object.keys(P.LIST).map((k) => { const s = spec(k), r = P.rate(s.quote, set, now); return el('tr', { className: k === set.sym ? 'on' : '' }, el('td', {}, el('button', { type: 'button', textContent: k, onclick: () => { pick(k); document.querySelector('main').scrollTop = 0; } })), el('td', { textContent: size(s.pip) }), el('td', { textContent: cash(P.pipValue(s, n, r.rate)) + (r.est && r.pair ? '*' : '') })); }), el('tr', {}, el('td', { colSpan: 3 }, el('small', { textContent: '* Uses the stored exchange rate. Pips on indices, oil and crypto are often called points.' }))));
  }

  /* ---------- controls ---------- */
  function pick(sym) { set.sym = sym; for (const id of ['from', 'to', 'bLots', 'bFrom', 'bTo', 'bMoney']) $(id).value = ''; store.save(); fill(); }
  function fill() { $('sym').value = set.sym; $('acct').value = set.acct; if (document.activeElement !== $('lots')) $('lots').value = set.lots; draw(); }
  function summary() {
    const s = spec(), n = lots(), fx = P.rate(s.quote, set, Date.now()), w = word(s), r = P.between(s, set, n, dir, P.num($('from').value), P.num($('to').value), Date.now());
    return ['📏 ' + set.sym + ', ' + count(n) + (n === 1 ? ' lot' : ' lots'), '• 1 ' + w + ' (' + size(s.pip) + ') = ' + cash(P.pipValue(s, n, fx.rate)), ...(s.group !== 'Forex' ? ['• 1.00 price move = ' + cash(P.money(s, n, 1, fx.rate))] : []), ...(fx.pair ? ['• ' + fx.pair + ' rate used: ' + Number(fx.value.toPrecision(7))] : []),
      ...(r ? ['• ' + (dir > 0 ? 'Buy ' : 'Sell ') + $('from').value.trim() + ' to ' + $('to').value.trim() + ' = ' + count(r.pips) + ' ' + w + (Math.abs(r.pips) === 1 ? '' : 's') + ', ' + cash(r.money, true)] : []), '', 'via ' + Brand.site].join('\n');
  }
  async function copy() {
    if (!P.pos(lots())) return toast('Enter your lots first.');
    const value = summary(); let ok = true;
    try { await navigator.clipboard.writeText(value); } catch { const a = el('textarea', { value }); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
    if (!ok) return toast('Your browser blocked copying.');
    $('copy').textContent = 'Copied!'; clearTimeout(copy.t); copy.t = setTimeout(() => ($('copy').textContent = 'Copy result'), 1400);
  }
  function setup() {
    const groups = {};
    for (const m of Object.values(P.LIST)) (groups[m.group] = groups[m.group] || el('optgroup', { label: m.group })).append(el('option', { value: m.sym, textContent: m.sym + (m.group === 'Forex' ? '' : ' (' + (m.sym === 'US100' ? 'NAS100' : m.name.replace(/ \(.*/, '')) + ')') }));
    $('sym').append(...Object.values(groups)); $('acct').append(...Object.keys(I.CURRENCIES).map((c) => el('option', { value: c, textContent: c })));
    $('sym').onchange = () => pick($('sym').value); $('acct').onchange = () => { set.acct = $('acct').value; $('bMoney').value = ''; store.save(); draw(); };
    $('lots').oninput = () => { if (P.pos(lots())) { set.lots = $('lots').value.trim().slice(0, 20); store.save(); } draw(); };
    document.querySelectorAll('[data-lots]').forEach((b) => (b.onclick = () => { $('lots').value = set.lots = b.dataset.lots; store.save(); draw(); }));
    document.querySelectorAll('[data-dir]').forEach((b) => (b.onclick = () => { dir = Number(b.dataset.dir); draw(); }));
    for (const id of ['from', 'to', 'bLots', 'bFrom', 'bTo', 'bMoney']) $(id).oninput = draw;
    $('pipsIn').oninput = () => { last = 'pips'; draw(); }; $('moneyIn').oninput = () => { last = 'money'; draw(); };
    $('rate').oninput = () => { const v = P.num($('rate').value), k = $('rate').dataset.pair, ok = P.pos(v) && v < 1e7 && v > 1e-7; $('rate').classList.toggle('bad', !ok); if (ok) { set.rates[k] = { v, t: Date.now() }; store.save(); draw(); } };
    $('rate').onblur = draw;
    $('contract').oninput = () => { const v = P.num($('contract').value), ok = P.pos(v) && v <= 1e9 && v >= 1e-6; $('contract').classList.toggle('bad', !ok); if (!ok) return; if (v === I.INSTRUMENTS[set.sym].contract) delete set.contract[set.sym]; else set.contract[set.sym] = v; delete set.checked[set.sym]; store.save(); draw(); };
    $('contract').onblur = draw;
    $('bSave').onclick = () => { if (!P.pos(found)) return; if (found === I.INSTRUMENTS[set.sym].contract) delete set.contract[set.sym]; else set.contract[set.sym] = found; set.checked[set.sym] = true; store.save(); for (const id of ['bLots', 'bFrom', 'bTo', 'bMoney']) $(id).value = ''; draw(); toast('Saved for ' + set.sym + '.'); };
    $('bReset').onclick = () => { delete set.contract[set.sym]; delete set.checked[set.sym]; store.save(); draw(); };
    $('allBox').ontoggle = draw; $('copy').onclick = copy;
    const url = new URL(Brand.url); url.searchParams.set('utm_source', 'pip-calculator'); $('logo').href = url.href;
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
    set = P.clean(await store.load().catch(() => null)); setup(); fill(); place();
    store.onChange((v) => { set = P.clean(v); fill(); });
  })();
})();
