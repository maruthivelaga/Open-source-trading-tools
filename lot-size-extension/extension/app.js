/*
 * User interface. All math lives in engine.js; all presets in instruments.js.
 * The product name and website come from brand.js.
 * Outside Chrome's extension system the page falls back to localStorage, so the
 * same files run as a normal web page.
 */
(function () {
  'use strict';
  const E = window.Engine;
  const I = window.Instruments;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const el = (tag, props, ...kids) => {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...kids.filter((k) => k != null));
    return n;
  };
  const num = E.num;

  const Brand = window.Brand;
  // On a normal web page `chrome` may be missing, or exist without storage.
  const ext = typeof chrome !== 'undefined' && chrome?.runtime?.id && chrome?.storage?.local ? chrome : null;
  const KEY = 'state';
  const LOG_MAX = 50;
  const RATE_STALE_DAYS = 7;
  const contextId = Math.random().toString(36).slice(2);

  /* ================= State ================= */

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function makeAccount(rules, initial, currency, name) {
    const p = I.RULE_PRESETS[rules];
    return {
      id: uid(), name, rules, currency, initial, balance: initial, todayPL: '', peak: 0, day: null,
      dailyPct: String(p.dailyPct), dailyOf: p.dailyOf, maxPct: p.maxPct ? String(p.maxPct) : '', maxType: p.maxType, reset: p.reset,
      buffer: String(p.buffer), riskMode: 'pct', risk: '1', specs: {}, costs: {}
    };
  }

  function defaults() {
    const a = makeAccount('personal', '5000', 'USD', 'Personal $5k');
    const b = makeAccount('prop', '100000', 'USD', 'Prop Funded $100k');
    b.risk = '0.5';
    return {
      v: 2, welcomed: false, tab: 'calc', accounts: [a, b], activeId: a.id, symbol: 'EURUSD', favs: I.DEFAULT_FAVORITES.slice(),
      custom: {}, mode: 'price', drafts: {}, scale: {}, rates: {}, log: [], open: {}, shareLots: false
    };
  }

  let state = defaults();

  // Fills in anything missing from saved data and brings older versions up to date.
  function restore(saved) {
    const s = Object.assign(defaults(), saved);
    if (saved.v === 1) {
      s.v = 2;
      s.shareLots = false;
      s.accounts.forEach((a) => { // replace the earlier default buffers on prop accounts; keep custom ones
        const p = I.RULE_PRESETS[a.rules];
        if (p && p.kind === 'prop' && ['', '0', '10'].includes(String(a.buffer || ''))) a.buffer = String(p.buffer);
      });
    }
    return s;
  }

  // One interface over chrome.storage.local (extension) and localStorage (web page).
  const store = {
    async load() {
      if (ext) return (await ext.storage.local.get(KEY))[KEY];
      try { return JSON.parse(window.localStorage.getItem(KEY)); } catch { return null; } // blocked or damaged storage
    },
    save() {
      state.writer = contextId;
      if (ext) { ext.storage.local.set({ [KEY]: state }).catch(() => toast('Could not save. Your browser storage may be full.')); return; }
      try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Your browser is blocking storage, so nothing will be saved.'); }
    },
    // Calls back when another popup, side panel or tab saves.
    onChange(fn) {
      if (ext) ext.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch[KEY] && ch[KEY].newValue) fn(ch[KEY].newValue); });
      else window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) try { fn(JSON.parse(e.newValue)); } catch { /* ignore damaged data */ } });
    }
  };

  const account = () => state.accounts.find((a) => a.id === state.activeId) || state.accounts[0];
  const baseInst = (sym) => I.INSTRUMENTS[sym] || state.custom[sym];
  const isKnown = (sym) => !!baseInst(sym);

  // Broker settings and costs belong to the account: two brokers can differ on the same symbol.
  function instrument(sym = state.symbol, acc = account()) {
    const base = baseInst(sym);
    const s = acc.specs[sym] || {};
    const inst = Object.assign({}, base);
    ['contract', 'pip', 'step'].forEach((k) => { if (s[k] !== undefined) inst[k] = num(s[k]); });
    if (s.step !== undefined) inst.min = inst.step; // unless the user sets a different minimum
    ['min', 'max'].forEach((k) => { if (s[k]) inst[k] = num(s[k]); });
    return inst;
  }
  const ESTIMATES = I.estimatedRates();
  const rates = () => Object.assign({}, ESTIMATES, state.rates); // the user's own rate wins
  // Turning protection off lasts for the current trading day only.
  const overrideOn = (a = account()) => !!a.overrideDay && a.overrideDay === a.day;
  const costs = () => account().costs[state.symbol] || (account().costs[state.symbol] = { spread: '', commission: '', included: false });
  const draft = () => state.drafts[state.symbol] || (state.drafts[state.symbol] = { dir: 'long', entry: '', sl: '', tp: '', slPips: '', tpPips: '', atr: '', mult: '1.5', tpR: '' });
  const scale = () => state.scale[state.symbol] || (state.scale[state.symbol] = { dir: 'long', legs: [{ price: '', lots: '' }, { price: '', lots: '' }], sl: '', tp: '' });

  /* ================= Formatting ================= */

  const ccySymbol = (c) => I.CURRENCIES[c].symbol;
  function money(v, ccy = account().currency) {
    if (!Number.isFinite(v)) return '–';
    const digits = Math.abs(v) >= 100000 ? 0 : 2;
    const body = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const s = ccySymbol(ccy);
    return (v < 0 ? '-' : '') + s + (/[A-Z]$/.test(s) ? ' ' : '') + body;
  }
  const plain = (v, max = 6) => (Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: max }) : '–');
  const pct = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(/\.?0+$/, '') + '%' : '–');
  const price = (v, inst) => (Number.isFinite(v) ? v.toFixed(inst.digits) : '–');
  const lotText = (v, inst) => v.toFixed(E.decimals(inst.step));
  const pips = (v, inst) => { const n = plain(v, 1); return n + ' ' + (n === '1' ? inst.pipName.slice(0, -1) : inst.pipName); };
  const unit = (inst, v) => (inst.unit === 'lots' ? (v === 1 ? 'lot' : 'lots') : v === 1 ? 'share' : 'shares');
  const setText = (id, t) => { $(id).textContent = t; };
  const setMsg = (id, text, tone) => { $(id).textContent = text || ''; $(id).className = 'msg' + (tone ? ' ' + tone : ''); };
  const fact = (label, value, tone) => el('div', { className: tone || '' }, el('dt', { textContent: label }), el('dd', { textContent: value }));

  let toastTimer;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('toast').hidden = true), 2600);
  }

  async function copy(text, button) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = el('textarea', { value: text });
      document.body.append(t); t.select();
      const ok = document.execCommand('copy');
      t.remove();
      if (!ok) return toast('Copy failed. Select the number and copy it by hand.');
    }
    const label = button.dataset.label || (button.dataset.label = button.textContent);
    button.textContent = 'Copied!';
    button.classList.add('done');
    clearTimeout(button._t);
    button._t = setTimeout(() => { button.textContent = label; button.classList.remove('done'); }, 1400);
  }

  /* ================= Filling inputs from state ================= */

  // Never overwrite the field being typed in.
  const put = (id, v) => { const n = $(id); if (n !== document.activeElement) n.value = v == null ? '' : v; };
  const mark = (sel, key, value) => $$(sel).forEach((b) => { const on = b.dataset[key] === value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

  function fill() {
    const a = account(), d = draft(), c = costs(), inst = instrument(), s = scale();
    const sym = ccySymbol(a.currency);

    $('account').replaceChildren(...state.accounts.map((x) => el('option', { value: x.id, textContent: x.name })), el('option', { value: '+', textContent: 'Add account…' }));
    $('account').value = a.id;

    setText('symName', state.symbol);
    setText('symDesc', inst.name);
    $('favs').replaceChildren(...state.favs.filter(isKnown).map((f) => el('button', { type: 'button', className: 'chip' + (f === state.symbol ? ' on' : ''), textContent: f, onclick: () => setSymbol(f) })));

    put('balance', a.balance); put('todayPL', a.todayPL); put('risk', a.risk);
    setText('balanceCcy', a.currency);
    setText('riskMoney', sym);
    mark('[data-risk]', 'risk', a.riskMode);
    mark('[data-mode]', 'mode', state.mode);
    $$('[data-for]').forEach((n) => (n.hidden = n.dataset.for !== state.mode));
    $$('[data-d]').forEach((n) => { if (n !== document.activeElement) n.value = d[n.dataset.d] || ''; });
    const cap = inst.pipName[0].toUpperCase() + inst.pipName.slice(1);
    setText('modePips', inst.pipName === 'points' ? 'Pips' : cap); // indices and crypto: 1 pip = 1 point
    setText('lotsAmtLabel', inst.unit === 'lots' ? 'Lot size' : 'Shares');
    setText('slAmtLabel', 'Max loss (' + sym + ')');
    setText('tpAmtLabel', 'Profit (' + sym + ')');
    $('riskBox').hidden = state.mode === 'amount'; // there, the loss amount is the risk
    setText('slPipsLabel', 'Stop (' + inst.pipName + ')');
    setText('tpPipsLabel', 'Target (' + inst.pipName + ')');
    setText('spreadLabel', 'Spread (' + inst.pipName + ')');
    setText('commLabel', 'Commission per ' + unit(inst, 1) + ' (' + sym + ')');
    put('spread', c.spread); put('commission', c.commission);
    $('spreadIncluded').checked = !!c.included;
    const spec = a.specs[state.symbol] || {}, base = baseInst(state.symbol);
    $$('[data-s]').forEach((n) => { if (n !== document.activeElement) n.value = spec[n.dataset.s] || (n.dataset.s === 'max' ? '' : String(n.dataset.s === 'min' ? inst.min : base[n.dataset.s])); });
    ['costs', 'spec', 'math'].forEach((k) => ($(k).open = !!state.open[k]));
    $('shareLots').checked = state.shareLots === true;

    mark('[data-sdir]', 'sdir', s.dir);
    put('ssl', s.sl); put('stp', s.tp);
    renderLegs();
    renderTab();
    compute();
  }

  function renderTab() {
    ['calc', 'scale', 'log'].forEach((t) => {
      const on = state.tab === t;
      $('view-' + t).hidden = !on;
      $('tab-' + t).setAttribute('aria-selected', on);
      $('tab-' + t).tabIndex = on ? 0 : -1;
    });
    $('symbolBar').hidden = state.tab === 'log';
    $('dock').hidden = state.tab !== 'calc';
    if (state.tab === 'log') renderLog();
  }

  /* ================= Calculator output ================= */

  let last = null;
  const ENTRY_BOX = { price: 'entry', pips: 'entryPips', points: 'entryPts', pct: 'entryPct', amount: 'entryAmt', atr: 'entryAtr' };

  function request() {
    const a = account(), c = costs();
    return {
      inst: instrument(), acct: a.currency, account: a, riskMode: a.riskMode, risk: a.risk, mode: state.mode, draft: draft(),
      spread: c.spread, spreadIncluded: c.included, commission: c.commission, rates: rates(), override: overrideOn(a)
    };
  }

  function rateBox(prefix, pair) {
    const box = $(prefix + 'Box');
    box.hidden = !pair;
    if (!pair) return;
    setText(prefix + 'Label', pair + ' rate now');
    $(prefix).dataset.pair = pair;
    put(prefix, rates()[pair].v);
  }
  // USDJPY on a USD account converts at its own price, so it needs a rate only when no price was typed.
  const ratePair = (inst, ccy, hasPrice) => (inst.quote === ccy || (inst.base === ccy && hasPrice) ? null : E.pairFor(inst.quote, ccy));
  const rateAge = (pair) => (state.rates[pair] ? Math.floor((Date.now() - state.rates[pair].t) / 864e5) : null);

  function compute() {
    const a = account(), inst = instrument(), d = draft(), c = costs();
    const r = (last = E.plan(request()));
    r.inst = inst;

    renderTargetsFound();

    /* Risk pills */
    $$('[data-pill]').forEach((b) => b.classList.toggle('on', a.riskMode === 'pct' && num(a.risk) === num(b.dataset.pill)));

    /* Direction and stop summary */
    $('dirSeg').hidden = state.mode === 'price';
    mark('[data-dir]', 'dir', d.dir);
    const knowDir = state.mode === 'price' && r.dir;
    $('dirAuto').hidden = !knowDir;
    if (knowDir) { setText('dirAuto', r.dir > 0 ? 'Buy' : 'Sell'); $('dirAuto').className = 'tag ' + (r.dir > 0 ? 'long' : 'short'); }
    const parts = [];
    if (r.slDist) {
      const far = state.mode === 'points' ? plain(r.slDist / (inst.point || inst.pip), 1) + ' points' : pips(r.slPips, inst);
      parts.push(far + ' away, a price move of ' + plain(r.slDist, inst.digits + 1));
      if (state.mode !== 'price' && E.pos(r.slPrice)) parts.push('stop at ' + price(r.slPrice, inst));
    }
    setText('stopInfo', parts.join('. '));

    /* Exchange rate, asked for only when it is needed */
    const pair = ratePair(inst, a.currency, state.mode === 'price' || E.pos(r.slPrice));
    rateBox('rate', pair);
    if (pair) {
      const age = rateAge(pair);
      const old = age !== null && age >= RATE_STALE_DAYS;
      $('rateBox').classList.toggle('fresh', age !== null && !old);
      setText('rateHint', age === null ? 'Estimate from ' + I.DEFAULT_RATES.date + '. Type the current rate for an exact lot size.'
        : old ? 'You entered this ' + age + ' days ago. Please update it.' : age === 0 ? 'Entered today.' : 'Entered ' + age + (age === 1 ? ' day ago.' : ' days ago.'));
    }

    /* Broker check */
    const spec = a.specs[state.symbol] || {};
    const touched = spec.contract !== undefined;
    $('verified').hidden = !spec.checked;
    $('symDesc').hidden = !!spec.checked;
    $('checkNudge').hidden = !inst.varies || touched;
    setText('checkText', 'Brokers differ on ' + state.symbol + '. We assume 1 lot = ' + plain(inst.contract) + '.');
    setText('specSum', '1 lot = ' + plain(inst.contract) + (spec.checked ? ', ✓ verified ' + spec.checked : touched ? ', set by you' : ''));
    setText('specHint', 'A price move of 1.00 is worth ' + plain(inst.contract) + ' ' + inst.quote + ' per ' + unit(inst, 1) + '. Saved for ' + state.symbol + ' on "' + a.name + '" only.');
    const bits = [];
    if (E.pos(num(c.spread))) bits.push(pips(num(c.spread), inst));
    if (E.pos(num(c.commission))) bits.push(money(num(c.commission)) + ' per ' + unit(inst, 1));
    setText('costsSum', bits.join(', ') || 'none added');

    /* Answer dock */
    const lots = $('lots');
    lots.textContent = r.ok ? lotText(r.lots, inst) : '–';
    lots.classList.toggle('none', !r.ok);
    lots.classList.toggle('long-num', lots.textContent.length > 7);
    setText('lotLabel', inst.unit === 'lots' ? 'Recommended lot size' : 'Recommended shares');
    ['copyLots', 'copyPlan', 'save'].forEach((b) => ($(b).disabled = !r.ok));
    const tone = !r.ok ? '' : r.riskPct > 2.005 ? 'red' : r.riskPct >= 1.005 ? 'amber' : 'green';
    $('meter').className = 'meter ' + tone;
    $('meter').firstElementChild.style.width = r.ok ? Math.min(100, (r.riskPct / 3) * 100) + '%' : '0';
    const input = r.field === 'entry' ? ENTRY_BOX[state.mode] : r.field;
    const quiet = !r.stopTrading && !r.minLoss && !r.invalid; // an empty field is a prompt, not an error
    $$('main input.bad').forEach((n) => n.classList.remove('bad'));
    if (!r.ok) {
      let t = r.problem;
      if (r.minLoss) t = 'The smallest size (' + inst.min + ') would lose ' + money(r.minLoss) + ', more than your ' + money(r.budget) + ' risk. Use a closer stop or skip this trade.';
      setMsg('dockMsg', t, quiet ? '' : 'bad');
      if (!quiet && input && $(input)) $(input).classList.add('bad');
    } else {
      const [text, t] = verdict(r);
      setMsg('dockMsg', text, t);
      r.notes.forEach((n) => $(n.field) && $(n.field).classList.add('bad'));
    }

    /* Limit protection: say what changed and let the trader decide */
    const off = overrideOn(a) && r.overLimit;
    $('dock').classList.toggle('stop', !!r.stopTrading);
    $('protect').hidden = !(r.cappedBy || r.stopTrading || off);
    $('protect').classList.toggle('off', !!off);
    setText('override', off ? 'Turn protection on' : 'Override');
    const which = (r.cappedBy || (r.limits.tightest || {}).name) === 'max' ? 'maximum loss' : 'daily';
    setText('protectText', off ? 'Limit protection is off for today.'
      : r.stopTrading ? 'You can still size a trade if you choose to.'
      : r.reducedPct ? '⚠️ Lot reduced ' + Math.round(r.reducedPct) + '% to protect ' + money(r.limits.tightest.left) + ' remaining ' + which + ' limit' : '⚠️ Limited by your ' + which + ' limit');

    /* Details */
    $('results').hidden = !r.ok;
    if (r.ok) renderResults(r, inst, a);
  }

  function verdict(r) {
    const base = 'Risking ' + money(r.risk) + ' (' + pct(r.riskPct) + ')';
    if (r.excess > 0.005) return [base + '. A loss here breaks your ' + (r.limits.tightest.name === 'daily' ? 'daily' : 'maximum loss') + ' limit by ' + money(r.excess) + '.', 'bad'];
    if (r.cappedBy) return [base + ' instead of ' + money(r.planned) + (r.bufferPct ? ', with ' + pct(r.bufferPct) + ' kept back for slippage' : '') + '.', 'amber'];
    if (r.dailyUsedPct > 40) return [base + '. One loss uses ' + pct(Math.round(r.dailyUsedPct)) + ' of your daily limit.', 'bad'];
    if (r.riskPct > 2.005) return [base + '. That is more than 2% on one trade.', 'bad'];
    if (r.maxedFrom) return [base + '. The full size is ' + lotText(r.maxedFrom, r.inst) + ', but your broker allows ' + lotText(r.lots, r.inst) + ' per order.', 'amber'];
    if (r.notes.length) return [r.notes[0].text, 'amber'];
    if (r.estimated) return [base + ', using an estimated ' + r.estimated + ' rate.', 'amber'];
    // A wrong contract size is the likeliest cause of a wrong lot size, so say when it is only assumed.
    if (r.inst.varies && (account().specs[state.symbol] || {}).contract === undefined) return [base + ' if 1 lot = ' + plain(r.inst.contract) + ' at your broker. Not checked yet.', 'amber'];
    const costed = r.spreadPerLot + r.commission > 0 ? ', costs included.' : '. No broker costs added.';
    return [base + costed, r.riskPct >= 1.005 ? 'amber' : 'good'];
  }

  function renderResults(r, inst, a) {
    $('targets').replaceChildren(...r.targets.map((t, i) => el('div', {},
      el('span', { textContent: '1:' + (i + 1) }),
      el('b', { textContent: t ? money(t.net) : '–' }),
      el('span', { textContent: t && E.pos(t.price) ? 'at ' + price(t.price, inst) : t ? pips(t.dist / inst.pip, inst) : '' })
    )));

    const f = [];
    if (r.tp) f.push(fact('Your take profit', money(r.tp.net) + ' (1:' + plain(r.tp.gross, 2) + ', ' + plain(r.tp.rr, 2) + ' after costs)', 'good'));
    if (E.pos(r.breakEven)) f.push(fact('True break-even price', price(r.breakEven, inst)));
    const L = r.limits;
    if (L.daily) {
      f.push(fact('Share of daily limit used', pct(r.dailyUsedPct), r.dailyUsedPct > 40 ? 'bad' : r.dailyUsedPct > 25 ? 'warn' : ''));
      f.push(fact('Daily loss left', money(L.daily.left) + ' of ' + money(L.daily.amount), L.daily.left < L.daily.amount * 0.4 ? 'warn' : ''));
    }
    if (L.max) f.push(fact('Account fails below', money(L.max.floor) + ' (' + money(L.max.left) + ' away)', L.max.left < L.max.amount * 0.3 ? 'warn' : ''));
    if (r.lossesLeft !== null) f.push(fact('Losses like this before a limit', String(r.lossesLeft), r.lossesLeft <= 2 ? 'bad' : r.lossesLeft <= 4 ? 'warn' : 'good'));
    f.push(fact('Balance after 3 losses in a row', money(r.streakEquity)));
    if (r.unused >= 0.01) f.push(fact('Risk left unused by rounding' + (r.maxedFrom ? ' and lot limit' : ''), money(r.unused)));
    if (inst.unit === 'lots') f.push(fact('Trade size in units', plain(r.units, 4) + ' ' + (inst.base || { XAUUSD: 'oz', XAGUSD: 'oz' }[state.symbol] || (inst.group === 'Crypto' ? state.symbol.replace(/USD$/, '') : 'units'))));
    if (E.pos(r.notional)) f.push(fact('Position value', money(r.notional) + ' (' + plain(r.notional / L.equity, 1) + '× balance)'));
    $('facts').replaceChildren(...f);

    const u = unit(inst, 1);
    const m = [];
    m.push(state.mode === 'amount' ? 'Most you want to lose: ' + money(r.planned) + (r.cappedBy ? ', lowered to ' + money(r.budget) + ' by your loss limit' : '') : 'Risk allowed: ' + (a.riskMode === 'pct' ? pct(num(a.risk)) + ' of ' + money(L.balance) + ' = ' : '') + money(r.planned) + (r.cappedBy ? ', lowered to ' + money(r.budget) + ' by your loss limit' : ''));
    if (r.fxRate !== 1) m.push('1 ' + inst.quote + ' = ' + plain(r.fxRate, 6) + ' ' + a.currency + (r.estimated ? ' (estimate)' : ''));
    m.push('Stop loss costs per ' + u + ': ' + plain(r.slDist, 6) + ' × ' + plain(inst.contract) + (r.fxRate !== 1 ? ' × ' + plain(r.fxRate, 6) : '') + ' = ' + money(r.stopPerLot));
    m.push('Add spread ' + money(r.spreadPerLot) + ' and commission ' + money(r.commission) + ' = ' + money(r.lossPerLot) + ' per ' + u);
    m.push(money(r.budget) + ' ÷ ' + money(r.lossPerLot) + ' = ' + plain(r.rawLots, 4) + ', rounded down to ' + lotText(r.maxedFrom || r.lots, inst) + (r.maxedFrom ? ', then limited to ' + lotText(r.lots, inst) + ' by your broker' : ''));
    m.push(lotText(r.lots, inst) + ' × ' + money(r.lossPerLot) + ' = ' + money(r.risk) + ' at risk');
    $('mathList').replaceChildren(...m.map((t) => el('li', { textContent: t })));
  }

  /* ================= Scale-in ================= */

  function renderLegs() {
    const s = scale(), inst = instrument();
    const box = $('legs');
    if (box.children.length !== s.legs.length) {
      box.replaceChildren(...s.legs.map((_, i) => {
        const mk = (k, label) => el('div', {}, el('label', { htmlFor: 'leg-' + k + i, textContent: label }),
          Object.assign(el('input', { type: 'text', id: 'leg-' + k + i, inputMode: 'decimal', autocomplete: 'off' }), { oninput: (e) => { scale().legs[i][k] = e.target.value; store.save(); computeScale(); } }));
        const rm = el('button', { type: 'button', className: 'btn quiet', textContent: 'Remove', ariaLabel: 'Remove order ' + (i + 1), onclick: () => { scale().legs.splice(i, 1); store.save(); fill(); } });
        rm.disabled = s.legs.length <= 2;
        return el('div', { className: 'leg' }, mk('price', 'Entry ' + (i + 1)), mk('lots', inst.unit === 'lots' ? 'Lots' : 'Shares'), rm, el('div', { className: 'after', id: 'leg-after' + i }));
      }));
    }
    s.legs.forEach((l, i) => { put('leg-price' + i, l.price); put('leg-lots' + i, l.lots); });
    $('addLeg').hidden = s.legs.length >= 4;
    computeScale();
  }

  function scaleRequest() {
    const s = scale(), c = costs(), a = account();
    return { inst: instrument(), acct: a.currency, equity: num(a.balance), dir: s.dir, legs: s.legs, sl: s.sl, tp: s.tp, spread: c.spread, spreadIncluded: c.included, commission: c.commission, rates: rates() };
  }

  // The most this account may risk right now, after the same limit check as the calculator.
  function budget() {
    const a = account(), L = E.limits(a), v = num(a.risk);
    let b = a.riskMode === 'money' ? v : (L.balance * v) / 100;
    if (L.tightest && !overrideOn(a)) b = Math.min(b, Math.max(0, L.tightest.left * (1 - Math.min(90, num(a.buffer) || 0) / 100)));
    return b;
  }

  function computeScale() {
    const o = scaleRequest(), inst = o.inst, r = E.scaleIn(o), s = scale();
    rateBox('srate', ratePair(inst, account().currency, r.ok));
    setText('savg', r.ok ? r.avg.toFixed(inst.digits) : '–');
    setMsg('smsg', r.problem || '', '');
    const f = [];
    if (r.ok) f.push(fact('Total size', plain(r.lots, 4) + ' ' + unit(inst, r.lots)));
    if (r.risk) f.push(fact('Total loss at stop, costs included', money(r.risk) + ' (' + pct(r.riskPct) + ')', r.riskPct > 2.005 ? 'bad' : r.riskPct >= 1.005 ? 'warn' : 'good'));
    if (E.pos(r.breakEven)) f.push(fact('True break-even price', price(r.breakEven, inst)));
    if (r.tp) f.push(fact('Profit at target', money(r.tp) + ' (1:' + plain(r.rr, 2) + ')', 'good'));
    $('sfacts').replaceChildren(...f);
    let k = 0;
    s.legs.forEach((l, i) => {
      const filled = E.pos(num(l.price)) && E.pos(num(l.lots));
      const n = $('leg-after' + i);
      if (n) { n.textContent = filled && r.steps ? 'Total risk once filled: ' + money(r.steps[k]) : ''; n.hidden = !n.textContent; }
      if (filled) k++;
    });
    const b = budget();
    $('fit').hidden = !(r.risk && b > 0);
    setText('fit', 'Resize to risk ' + money(b));
  }

  /* ================= Trade log ================= */

  function saveTrade() {
    if (!last || !last.ok) return;
    const r = last, a = account(), d = draft(), c = costs();
    const full = state.log.length >= LOG_MAX;
    state.log.unshift({
      id: uid(), t: Date.now(), accountId: a.id, account: a.name, ccy: a.currency, sym: state.symbol, dir: r.dir > 0 ? 'Buy' : 'Sell',
      entry: E.pos(r.entry) ? r.entry : null, sl: E.pos(r.slPrice) ? r.slPrice : null, tp: r.tp && E.pos(r.tp.price) ? r.tp.price : null,
      slPips: r.slPips, pipName: r.inst.pipName, digits: r.inst.digits, lots: r.lots, unit: r.inst.unit, risk: r.risk, riskPct: r.riskPct,
      rr: r.tp ? r.tp.gross : null, net: r.tp ? r.tp.net : null, result: null,
      setup: { mode: state.mode, draft: Object.assign({}, d), costs: Object.assign({}, c) }
    });
    state.log.length = Math.min(state.log.length, LOG_MAX);
    store.save();
    toast(full ? 'Saved. The oldest trade was removed to keep 50.' : 'Saved to your trade log.');
  }

  let resultFor = null; // log entry whose result box is open

  function applyResult(t, amount) {
    const a = state.accounts.find((x) => x.id === t.accountId);
    if (a) {
      E.pos(num(a.balance)) && (a.todayPL = String(Number(((num(a.todayPL) || 0) + amount).toFixed(2))));
      t.resultDay = a.day;
    }
    t.result = amount;
    resultFor = null;
    store.save(); fill();
    toast(a ? "Result added to today's profit or loss." : 'Result saved.');
  }

  function undoResult(t) {
    const a = state.accounts.find((x) => x.id === t.accountId);
    if (a) {
      const key = a.day === t.resultDay ? 'todayPL' : 'balance';
      a[key] = String(Number(((num(a[key]) || 0) - t.result).toFixed(2)));
      if (key === 'todayPL' && num(a.todayPL) === 0) a.todayPL = '';
    }
    t.result = null;
    store.save(); fill();
  }

  function loadTrade(t) {
    if (!isKnown(t.sym)) return toast(t.sym + ' is no longer in your list.');
    if (state.accounts.some((a) => a.id === t.accountId)) state.activeId = t.accountId;
    state.symbol = t.sym;
    state.mode = t.setup.mode;
    state.drafts[t.sym] = Object.assign({}, t.setup.draft);
    account().costs[t.sym] = Object.assign({}, t.setup.costs);
    state.tab = 'calc';
    store.save(); fill();
  }

  function renderLog() {
    setText('logCount', state.log.length + ' of ' + LOG_MAX + ' trades saved');
    $('logEmpty').hidden = state.log.length > 0;
    $('csv').disabled = !state.log.length;
    $('logList').replaceChildren(...state.log.map((t) => {
      const b = (textContent, onclick, cls) => el('button', { type: 'button', className: 'btn ' + (cls || 'quiet'), textContent, onclick });
      const px = (v) => v.toFixed(t.digits);
      const bits = [
        new Date(t.t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
        t.account,
        t.entry !== null ? 'Entry ' + px(t.entry) : null,
        t.sl !== null ? 'Stop ' + px(t.sl) : 'Stop ' + plain(t.slPips, 1) + ' ' + t.pipName,
        t.tp !== null ? 'Target ' + px(t.tp) : null,
        t.rr ? 'R:R 1:' + plain(t.rr, 2) : null
      ].filter(Boolean).join(' · ');
      const right = t.result === null
        ? el('span', { textContent: 'Risk ' + money(t.risk, t.ccy) })
        : el('b', { className: t.result >= 0 ? 'long' : 'short', textContent: (t.result > 0 ? '+' : '') + money(t.result, t.ccy) });
      const row = el('div', { className: 'row' });
      if (resultFor && resultFor.id === t.id) {
        row.classList.add('result');
        const input = el('input', { type: 'text', inputMode: 'decimal', value: resultFor.value, ariaLabel: 'Profit or loss in ' + t.ccy });
        const ok = () => { const v = num(input.value); if (Number.isFinite(v)) applyResult(t, v); else { input.classList.add('bad'); input.focus(); } };
        input.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
        row.append(input, b('Save result', ok, 'primary'), b('Cancel', () => { resultFor = null; renderLog(); }));
        setTimeout(() => input.select());
      } else {
        const ask = (v) => { resultFor = { id: t.id, value: v }; renderLog(); };
        if (t.result === null) row.append(b('Won', () => ask((t.net !== null ? t.net : t.risk).toFixed(2)), ' '), b('Lost', () => ask((-t.risk).toFixed(2)), ' '), b('Break-even', () => ask('0'), ' '));
        else row.append(b('Undo result', () => undoResult(t)));
        row.append(b('Reuse', () => loadTrade(t)), b('Delete', () => { state.log = state.log.filter((x) => x.id !== t.id); store.save(); renderLog(); }));
      }
      return el('li', {}, el('div', { className: 'head' },
        el('span', {}, el('b', { textContent: t.sym + ' ' }), el('span', { className: t.dir === 'Buy' ? 'long' : 'short', textContent: t.dir }), ' ' + plain(t.lots, 8) + ' ' + (t.unit === 'lots' ? 'lots' : 'shares')), right),
      el('div', { className: 'meta', textContent: bits }), row);
    }));
  }

  function exportCSV() {
    const head = ['Time', 'Account', 'Currency', 'Symbol', 'Direction', 'Entry', 'Stop loss', 'Stop distance', 'Stop unit', 'Take profit', 'Lot size', 'Risk amount', 'Risk %', 'R:R', 'Result'];
    const rnd = (v, n) => (v === null || !Number.isFinite(v) ? null : Number(v.toFixed(n)));
    const rows = state.log.map((t) => [new Date(t.t).toISOString(), t.account, t.ccy, t.sym, t.dir, rnd(t.entry, 6), rnd(t.sl, 6), rnd(t.slPips, 2), t.pipName, rnd(t.tp, 6), t.lots, rnd(t.risk, 2), rnd(t.riskPct, 3), rnd(t.rr, 2), t.result]);
    const url = URL.createObjectURL(new Blob(['\ufeff' + E.toCSV([head, ...rows])], { type: 'text/csv;charset=utf-8' }));
    el('a', { href: url, download: 'trade-log-' + new Date().toISOString().slice(0, 10) + '.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // Everything known about the targets: the chosen one, or all of them when it came from a pasted list.
  function sharedTargets(r) {
    const d = draft();
    if (!r.tp) return [];
    const list = state.mode === 'price' && d.tps && d.tps.length > 1 ? d.tps : [E.pos(r.tp.price) ? r.tp.price : null];
    return list.map((p) => ({ price: p, rr: p === null ? r.tp.gross : ((p - r.entry) * r.dir) / r.slDist })).filter((t) => t.rr > 0);
  }

  // Never contains the balance or any money amount.
  function planText() {
    const r = last, inst = r.inst;
    const one = (v) => { const n = Number(v.toFixed(2)); return Number.isInteger(n * 10) ? n.toFixed(1) : String(n); };
    const lines = ['📊 ' + state.symbol + ' — ' + (r.dir > 0 ? 'BUY' : 'SELL') + ' Setup'];
    lines.push(E.pos(r.entry) ? '• Entry: ' + price(r.entry, inst) + ' | SL: ' + price(r.slPrice, inst) + ' (' + pips(r.slPips, inst) + ')' : '• SL: ' + pips(r.slPips, inst));
    sharedTargets(r).forEach((t, i) => lines.push('• TP' + (i + 1) + ': ' + (t.price !== null ? price(t.price, inst) + ' ' : pips(t.rr * r.slPips, inst) + ' ') + '(1:' + one(t.rr) + ' R:R)'));
    lines.push('• Risk: ' + one(r.riskPct) + '%' + (state.shareLots === true ? ' | Suggested Size: ' + lotText(r.lots, inst) + (inst.unit === 'lots' ? ' Lots' : ' Shares') : ''));
    lines.push('', 'Calculated via ' + Brand.site);
    return lines.join('\n');
  }

  /* ================= Actions ================= */

  // Shows the same trade in the newly chosen unit, so nothing has to be typed twice.
  function convertDraft(mode) {
    const r = last, d = draft();
    if (!r || !r.slDist || r.invalid || mode === 'atr') return;
    const inst = r.inst, tp = r.tp, short = (v, n) => String(Number(v.toFixed(n)));
    const hasEntry = E.pos(r.entry);
    d.dir = r.dir > 0 ? 'long' : 'short';
    d.stated = null;
    if (mode === 'pips') { d.slPips = short(r.slPips, 2); d.tpPips = tp ? short(tp.dist / inst.pip, 2) : ''; }
    if (mode === 'points') { const p = inst.point || inst.pip; d.slPts = short(r.slDist / p, 2); d.tpPts = tp ? short(tp.dist / p, 2) : ''; }
    // Rounded down: rounding up by a hair could cost a whole lot step.
    if (mode === 'pct' && hasEntry) { d.slPct = short(Math.floor((r.slDist / r.entry) * 1e7 + 1e-6) / 1e5, 5); d.tpPct = tp ? short((tp.dist / r.entry) * 100, 5) : ''; }
    if (mode === 'price' && hasEntry) { d.sl = short(r.slPrice, inst.digits + 1); d.tp = tp ? short(tp.price, inst.digits + 1) : ''; if (!(d.tps || []).includes(num(d.tp))) d.tps = []; }
    if (mode === 'amount' && r.ok) { d.lotsAmt = lotText(r.lots, inst); d.slAmt = short(r.risk, 2); d.tpAmt = tp && tp.net > 0 ? short(tp.net, 2) : ''; }
  }

  function setSymbol(sym) { state.symbol = sym; $('paste').value = ''; $('legs').replaceChildren(); setPasteMsg(''); store.save(); fill(); }

  function setPasteMsg(text) { setText('pasteMsg', text); $('pasteMsg').hidden = !text; }

  function readSignal(text) {
    if (!text.trim()) return setPasteMsg('');
    const s = E.parseSignal(text, Object.assign({}, I.INSTRUMENTS, state.custom), I.ALIASES);
    if (!s.isTrade && !s.sym) return setPasteMsg('No trade found in this text. Nothing was changed.');
    if (s.sym && s.sym !== state.symbol) { state.symbol = s.sym; $('legs').replaceChildren(); }
    if (!s.isTrade) { store.save(); fill(); return setPasteMsg('Switched to ' + s.sym + '. No prices found in this text.'); }

    const inst = instrument(), d = draft(), str = (v) => (v ? String(v) : '');
    Object.assign(d, { entry: str(s.entry), sl: '', tp: '', slPips: '', tpPips: '', slPts: '', tpPts: '', tps: s.tps, stated: s.dir });
    if (s.dir) d.dir = s.dir;
    const size = (u) => (u === 'points' ? inst.point || inst.pip : inst.pip);
    if (s.slPips) {
      state.mode = s.slUnit;
      const [slKey, tpKey] = s.slUnit === 'points' ? ['slPts', 'tpPts'] : ['slPips', 'tpPips'];
      const tpDist = s.tpPips ? s.tpPips * size(s.tpUnit) : s.tp && s.entry ? Math.abs(s.tp - s.entry) : 0;
      d[slKey] = String(s.slPips);
      if (tpDist) d[tpKey] = String(Number((tpDist / size(s.slUnit)).toFixed(1)));
    } else {
      state.mode = 'price';
      d.sl = str(s.sl);
      d.tp = str(s.tp);
      if (!s.tp && s.tpPips && s.entry && s.sl) d.tp = (s.entry + (s.sl < s.entry ? 1 : -1) * s.tpPips * size(s.tpUnit)).toFixed(inst.digits);
    }
    store.save(); fill();

    const missing = [!s.sym && 'symbol (kept ' + state.symbol + ')', !s.entry && !s.slPips && 'entry price', !s.sl && !s.slPips && !s.unclear.length && 'stop loss'].filter(Boolean);
    const notes = [];
    if (s.conflict || (s.entry && s.entry === s.sl)) notes.push('Filled in, but the stop loss looks wrong.');
    if (s.zone) notes.push('Entry zone ' + s.zone.join('–') + ': using ' + s.entry + ', the end with more risk.');
    if (s.slUnit === 'points' && inst.point && inst.point !== inst.pip) notes.push('Read as points: 1 point = ' + inst.point + '. Choose Pips if they meant pips.');
    if (s.tps.length > 1) notes.push(s.tps.length + ' targets found, using TP1.');
    if (s.unclear.length) notes.push('Not sure if ' + s.unclear.join(' and ') + ' is a price or pips. Please type it in.');
    if (missing.length) notes.push('Not found: ' + missing.join(', ') + '.');
    setPasteMsg(notes.join(' ') || 'Filled in. Check the numbers before you trade.');
  }

  // Targets from a pasted list, so the trader can switch between them.
  function renderTargetsFound() {
    const d = draft(), list = state.mode === 'price' && d.tps && d.tps.length > 1 ? d.tps : [];
    $('tps').hidden = !list.length;
    $('tps').replaceChildren(...list.map((v, i) => el('button', { type: 'button', className: 'chip' + (num(d.tp) === v ? ' on' : ''), textContent: 'TP' + (i + 1) + ' ' + v, onclick: () => { d.tp = String(v); store.save(); fill(); } })));
  }

  function renderPicker() {
    const q = $('search').value.trim().toUpperCase();
    const all = Object.assign({}, I.INSTRUMENTS, state.custom);
    const alias = I.ALIASES[q.replace(/[^A-Z0-9]/g, '')];
    const hits = Object.values(all).filter((x) => !q || x.sym === alias || x.sym.includes(q.replace(/[\/\s]/g, '')) || x.name.toUpperCase().includes(q));
    const choose = (sym) => { $('picker').close(); setSymbol(sym); };
    const row = (x) => {
      const fav = state.favs.includes(x.sym);
      const star = el('button', { type: 'button', className: 'star' + (fav ? ' on' : ''), textContent: fav ? '★' : '☆', ariaLabel: (fav ? 'Unpin ' : 'Pin ') + x.sym, onclick: () => {
        state.favs = fav ? state.favs.filter((f) => f !== x.sym) : state.favs.concat(x.sym); store.save(); fill(); renderPicker();
      } });
      return el('div', { className: 'pick' }, el('button', { type: 'button', onclick: () => choose(x.sym) }, el('b', { textContent: x.sym }), el('span', { textContent: x.name })), star);
    };
    const out = [];
    const favs = hits.filter((x) => state.favs.includes(x.sym));
    if (favs.length) out.push(el('h3', { textContent: 'Pinned' }), ...favs.map(row));
    ['Forex', 'Metals', 'Indices', 'Energy', 'Crypto', 'Stocks'].forEach((g) => {
      const list = hits.filter((x) => x.group === g && !state.favs.includes(x.sym));
      if (list.length) out.push(el('h3', { textContent: g }), ...list.map(row));
    });
    const sym = q.replace(/[^A-Z0-9.]/g, '').slice(0, 12);
    if (/[A-Z0-9]/.test(sym) && !all[sym] && !alias) {
      out.push(el('h3', { textContent: 'Not listed?' }), el('button', { type: 'button', className: 'btn', id: 'addCustom', textContent: 'Add ' + sym + ' as a stock', onclick: () => {
        // Assume the stock is priced in the account currency, except AED where US stocks are more likely.
        const quote = account().currency === 'AED' ? 'USD' : account().currency;
        state.custom[sym] = I.customInstrument(sym, quote);
        choose(sym);
      } }));
    }
    $('pickList').replaceChildren(...out);
  }

  /* ----- Calibration dialog ----- */

  let calibrated = null;
  const CALIB = ['cLots', 'cDist', 'cProfit'];
  function computeCalib() {
    const inst = instrument(), a = account();
    const r = E.calibrate({ inst, acct: a.currency, lots: $('cLots').value, distance: $('cDist').value, profit: $('cProfit').value, rates: rates() });
    rateBox('cRate', ratePair(inst, a.currency, E.pos(E.distance($('cDist').value).close)));
    calibrated = r.ok ? r.contract : null;
    $('calibSave').disabled = !r.ok;
    const typed = CALIB.every((i) => $(i).value.trim());
    if (!r.ok) return setMsg('calibMsg', typed ? r.problem : '', typed ? 'bad' : '');
    const k = r.contract / baseInst(state.symbol).contract;
    let text = '1 lot = ' + plain(r.contract) + ', so a 1.00 move is worth ' + money(r.valuePerPoint) + ' per ' + unit(inst, 1) + '. ';
    let tone = 'amber';
    if (Math.abs(k - 1) < 1e-6) { text += 'That matches the standard size.'; tone = 'good'; }
    else {
      text += 'That is ' + plain(k > 1 ? k : 1 / k, 1) + '× ' + (k > 1 ? 'larger' : 'smaller') + ' than standard.';
      const std = E.plan(Object.assign(request(), { inst: Object.assign({}, inst, { contract: baseInst(state.symbol).contract }) }));
      const mine = E.plan(Object.assign(request(), { inst: Object.assign({}, inst, { contract: r.contract }) }));
      if (std.ok && mine.ok) text += ' For your current trade, use ' + lotText(mine.lots, inst) + ' ' + unit(inst, mine.lots) + ' instead of ' + lotText(std.lots, inst) + '.';
    }
    if (r.maybePips) text += ' If you typed pips, enter the price difference instead.';
    if (r.unclear) text += ' This used an estimated exchange rate. Enter the rate from the day of the trade.';
    setMsg('calibMsg', text, tone);
  }

  /* ----- Account dialog ----- */

  let editing = null; // account id, or null for a new account
  function openAccount(id) {
    editing = id;
    const a = id ? state.accounts.find((x) => x.id === id) : makeAccount('ftmo2', '', account().currency, '');
    const welcome = !state.welcomed;
    setText('acctTitle', welcome ? 'Welcome to ' + Brand.name : id ? 'Edit account' : 'Add account');
    $('acctIntro').hidden = !welcome;
    $('acctCancel').textContent = welcome ? 'Skip' : 'Cancel';
    $('acctSave').textContent = welcome ? 'Start' : 'Save';
    $('acctDelete').hidden = welcome || !id || state.accounts.length < 2;
    $('acctDelete').textContent = 'Delete account';
    $('aNameBox').hidden = welcome;
    $('aLimits').open = false;
    setMsg('acctMsg', '', 'bad');
    const v = { aRules: a.rules, aInitial: a.initial, aCcy: a.currency, aName: a.name, aDaily: a.dailyPct, aDailyOf: a.dailyOf, aMax: a.maxPct, aMaxType: a.maxType, aPeak: a.peak ? String(a.peak) : '', aBuffer: a.buffer, aReset: a.reset };
    Object.keys(v).forEach((k) => ($(k).value = v[k]));
    describeRules();
    $('acct').showModal();
    $(welcome ? 'aInitial' : 'aRules').focus();
  }

  function describeRules() {
    const p = I.RULE_PRESETS[$('aRules').value];
    setText('aVerified', p.verified ? 'Limits read from the FTMO rules page on ' + p.verified + '. Always confirm with your own account.'
      : p.kind === 'prop' ? 'Set your firm\'s own numbers under Loss limits.' : '');
    const d = num($('aDaily').value), m = num($('aMax').value);
    setText('aLimitsSum', [E.pos(d) ? 'daily ' + pct(d) : 'no daily limit', $('aMaxType').value !== 'none' && E.pos(m) ? 'maximum ' + pct(m) : null].filter(Boolean).join(', '));
  }

  function saveAccount(e) {
    e.preventDefault();
    const initial = $('aInitial').value.trim(), n = num(initial);
    const bad = (id, text) => { setMsg('acctMsg', text, 'bad'); if ($('aLimits').contains($(id))) $('aLimits').open = true; $(id).focus(); };
    if (!E.pos(n)) return bad('aInitial', 'Enter your starting balance, for example 10000.');
    for (const [id, name] of [['aDaily', 'Daily loss limit'], ['aMax', 'Maximum loss'], ['aBuffer', 'Safety buffer']]) {
      const t = $(id).value.trim(), v = num(t);
      if (t && !(v >= 0 && v <= 100)) return bad(id, name + ' must be between 0 and 100.');
    }
    if ($('aMaxType').value !== 'none' && !E.pos(num($('aMax').value))) return bad('aMax', 'Enter a maximum loss %, or choose "No limit".');
    const peak = $('aPeak').value.trim();
    if (peak && !E.pos(num(peak))) return bad('aPeak', 'Enter the highest balance as a number, or leave it empty.');

    const rules = $('aRules').value, ccy = $('aCcy').value;
    const short = n >= 1000 ? plain(n / 1000, 1) + 'k' : plain(n, 0);
    const auto = I.RULE_PRESETS[rules].label.replace(' account', '') + ' ' + money(0, ccy).replace(/0\.00$/, '') + short;
    let a = state.accounts.find((x) => x.id === editing);
    if (!a) { a = makeAccount(rules, initial, ccy, ''); state.accounts.push(a); }
    // Until trading has moved the balance, it follows the starting balance.
    const untouched = num(a.balance) === num(a.initial);
    Object.assign(a, {
      rules, currency: ccy, initial, name: (!state.welcomed ? '' : $('aName').value.trim()) || auto,
      dailyPct: $('aDaily').value.trim(), dailyOf: $('aDailyOf').value, maxPct: $('aMax').value.trim(), maxType: $('aMaxType').value,
      peak: peak ? num(peak) : 0, buffer: $('aBuffer').value.trim(), reset: $('aReset').value
    });
    if (untouched) a.balance = initial;
    state.activeId = a.id;
    state.welcomed = true;
    rollover();
    store.save(); fill();
    $('acct').close();
  }

  function rollover() {
    let changed = false;
    state.accounts = state.accounts.map((a) => {
      const next = E.rollDay(a, new Date());
      if (next !== a) {
        changed = true;
        if (a.id === state.activeId && a.day && num(a.todayPL)) toast('New trading day. Balance is now ' + money(num(next.balance), a.currency) + '.');
      }
      return next;
    });
    return changed;
  }

  /* ================= Events ================= */

  const onInput = (id, fn) => $(id).addEventListener('input', (e) => { fn(e.target.value); store.save(); compute(); });

  function setRate(pair, v) {
    if (v.trim()) state.rates[pair] = { v, t: Date.now() };
    else delete state.rates[pair];
    store.save();
  }

  function bind() {
    onInput('balance', (v) => (account().balance = v));
    onInput('todayPL', (v) => (account().todayPL = v));
    onInput('risk', (v) => (account().risk = v));
    onInput('spread', (v) => (costs().spread = v));
    onInput('commission', (v) => (costs().commission = v));
    $('spreadIncluded').onchange = (e) => { costs().included = e.target.checked; store.save(); compute(); };
    $$('[data-d]').forEach((n) => n.addEventListener('input', () => { const d = draft(), k = n.dataset.d;
      d[k] = n.value;
      if (k === 'entry' || k === 'sl') d.stated = null; // typing prices by hand replaces the pasted direction
      if (k === 'tp') d.tps = [];
      store.save(); compute();
    }));
    $$('[data-s]').forEach((n) => n.addEventListener('input', () => {
      const specs = account().specs, s = specs[state.symbol] || (specs[state.symbol] = {});
      s[n.dataset.s] = n.value;
      if (!n.value.trim()) delete s[n.dataset.s]; // empty means the standard value
      if (n.dataset.s === 'contract') delete s.checked;
      store.save(); compute();
    }));
    $('specReset').onclick = () => { delete account().specs[state.symbol]; store.save(); fill(); };

    $$('[data-pill]').forEach((b) => (b.onclick = () => { Object.assign(account(), { riskMode: 'pct', risk: b.dataset.pill }); store.save(); fill(); }));
    $$('[data-risk]').forEach((b) => (b.onclick = () => {
      const a = account(), eq = num(a.balance), v = num(a.risk);
      if (a.riskMode === b.dataset.risk) return;
      // Keep the same risk when switching between % and money.
      if (E.pos(v) && E.pos(eq)) a.risk = String(Number((b.dataset.risk === 'money' ? (eq * v) / 100 : (v / eq) * 100).toFixed(2)));
      a.riskMode = b.dataset.risk;
      store.save(); fill();
    }));
    $$('[data-mode]').forEach((b) => (b.onclick = () => {
      if (state.mode !== b.dataset.mode) convertDraft(b.dataset.mode);
      state.mode = b.dataset.mode; store.save(); fill();
    }));
    $$('[data-dir]').forEach((b) => (b.onclick = () => { draft().dir = b.dataset.dir; store.save(); compute(); }));
    ['costs', 'spec', 'math'].forEach((k) => $(k).addEventListener('toggle', () => { if (!!state.open[k] !== $(k).open) { state.open[k] = $(k).open; store.save(); } }));

    ['rate', 'srate', 'cRate'].forEach((id) => $(id).addEventListener('input', (e) => { setRate(e.target.dataset.pair, e.target.value); compute(); computeScale(); if ($('calib').open) computeCalib(); }));

    const paste = $('paste');
    paste.addEventListener('input', () => readSignal(paste.value));
    // A one-line box drops line breaks and glues words together, so read the clipboard text itself.
    paste.addEventListener('paste', (e) => {
      const text = e.clipboardData && e.clipboardData.getData('text');
      if (!text) return;
      e.preventDefault();
      paste.value = text.replace(/\s*\n\s*/g, ' | ').trim();
      readSignal(text);
    });

    /* Tabs */
    $$('[role=tab]').forEach((t, i, all) => {
      t.onclick = () => { state.tab = t.id.slice(4); store.save(); fill(); };
      t.onkeydown = (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) { const n = all[(i + step + all.length) % all.length]; n.click(); n.focus(); }
      };
    });

    /* Scale-in */
    $$('[data-sdir]').forEach((b) => (b.onclick = () => { scale().dir = b.dataset.sdir; store.save(); fill(); }));
    $('ssl').oninput = (e) => { scale().sl = e.target.value; store.save(); computeScale(); };
    $('stp').oninput = (e) => { scale().tp = e.target.value; store.save(); computeScale(); };
    $('addLeg').onclick = () => { scale().legs.push({ price: '', lots: '' }); store.save(); fill(); $('leg-price' + (scale().legs.length - 1)).focus(); };
    $('fit').onclick = () => {
      const fitted = E.fitLegs(scaleRequest(), budget());
      if (!fitted) return toast('Your risk is too small to split across these orders.');
      const inst = instrument();
      fitted.forEach((v, i) => { if (v !== null) scale().legs[i].lots = lotText(v, inst); });
      store.save(); fill();
    };

    /* Answer */
    $('override').onclick = () => { const a = account(); a.overrideDay = overrideOn(a) ? null : a.day; store.save(); fill(); };
    $('shareLots').onchange = (e) => { state.shareLots = e.target.checked; store.save(); };
    $('copyLots').onclick = (e) => copy(lotText(last.lots, last.inst), e.currentTarget);
    $('copyPlan').onclick = (e) => copy(planText(), e.currentTarget);
    $('save').onclick = saveTrade;
    $('csv').onclick = exportCSV;

    /* Picker */
    $('openPicker').onclick = () => { $('search').value = ''; renderPicker(); $('picker').showModal(); $('search').focus(); };
    $('search').oninput = renderPicker;
    $('search').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = $('pickList').querySelector('.pick button, #addCustom'); if (b) b.click(); } };

    /* Dialogs */
    $$('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
    $$('[data-open=calib]').forEach((b) => (b.onclick = () => {
      CALIB.forEach((i) => ($(i).value = ''));
      $('cDist').placeholder = { Forex: '0.0050', Metals: '5.00' }[instrument().group] || '50';
      setText('calibSym', state.symbol);
      setText('cProfitLabel', 'Profit or loss (' + account().currency + ')');
      computeCalib();
      $('calib').showModal();
    }));
    CALIB.forEach((i) => ($(i).oninput = computeCalib));
    $('calibSave').onclick = () => {
      if (!calibrated) return;
      const specs = account().specs, s = specs[state.symbol] || (specs[state.symbol] = {});
      s.contract = String(calibrated);
      s.checked = new Date().toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
      store.save(); fill();
      $('calib').close();
      toast(state.symbol + ' now matches your broker.');
    };

    /* Accounts */
    $('account').onchange = (e) => {
      if (e.target.value === '+') { e.target.value = state.activeId; openAccount(null); return; }
      state.activeId = e.target.value; store.save(); fill();
    };
    $('editAccount').onclick = () => openAccount(state.activeId);
    $('acctForm').onsubmit = saveAccount;
    $('acct').addEventListener('close', () => { if (!state.welcomed) { state.welcomed = true; store.save(); } });
    $('aRules').onchange = () => {
      const p = I.RULE_PRESETS[$('aRules').value];
      $('aDaily').value = p.dailyPct; $('aDailyOf').value = p.dailyOf; $('aMax').value = p.maxPct || ''; $('aMaxType').value = p.maxType; $('aReset').value = p.reset; $('aBuffer').value = p.buffer;
      describeRules();
    };
    ['aDaily', 'aMax', 'aMaxType'].forEach((i) => $(i).addEventListener('input', describeRules));
    $('acctDelete').onclick = (e) => {
      if (e.target.textContent !== 'Confirm delete') { e.target.textContent = 'Confirm delete'; return; }
      state.accounts = state.accounts.filter((x) => x.id !== editing);
      if (state.activeId === editing) state.activeId = state.accounts[0].id;
      store.save(); fill(); $('acct').close();
    };
  }

  /* ================= Start ================= */

  function setupShell() {
    document.title = Brand.name + ' lot size calculator';
    const url = new URL(Brand.url);
    $('logo').href = url.href;
    $('logo').title = Brand.site;
    if (!location.hostname.endsWith(url.hostname.replace(/^www\./, ''))) { // no need to link to the site from itself
      url.searchParams.set('utm_source', ext ? 'extension' : 'calculator');
      $('siteLink').textContent = 'More from ' + Brand.site;
      $('siteLink').href = url.href;
      $('siteLink').hidden = false;
    }
    if (!ext) return document.body.classList.add('panel');
    if (ext.runtime.getManifest().update_url) { // present only when installed from the store
      $('rateLink').href = 'https://chromewebstore.google.com/detail/' + ext.runtime.id + '/reviews';
      $('rateLink').hidden = false;
    }
    const isPopup = ext.extension.getViews({ type: 'popup' }).includes(window);
    document.body.classList.toggle('panel', !isPopup);
    if (isPopup && ext.sidePanel && ext.sidePanel.open) {
      // The window id is fetched early because open() must run directly inside the click.
      ext.windows.getCurrent().then((w) => {
        $('pin').hidden = false;
        $('pin').onclick = () => ext.sidePanel.open({ windowId: w.id }).then(() => window.close()).catch(() => toast('Could not open the side panel.'));
      });
    }
  }

  /* Opened from the session clock: ?symbol=XAUUSD&range=16.5&session=London (range is a price move). */
  function openLink() {
    const q = new URLSearchParams(location.search), sym = (q.get('symbol') || '').toUpperCase(), range = Number(q.get('range'));
    if (!q.has('symbol')) return;
    try { history.replaceState(null, '', location.pathname); } catch { /* the address stays as it is */ } // so a refresh keeps later edits
    if (!Object.hasOwn(I.INSTRUMENTS, sym)) return;
    state.tab = 'calc';
    setSymbol(sym);
    if (!(range > 0 && range < 1e7)) return;
    const d = draft(), inst = I.INSTRUMENTS[sym];
    state.mode = 'atr';
    Object.assign(d, { atr: String(Number(range.toFixed(inst.digits + 1))), mult: '1', stated: null, tps: [] });
    store.save(); fill();
    const names = ['Sydney', 'Tokyo', 'London', 'New York'], from = names.includes(q.get('session')) ? q.get('session') + ' ' : '';
    setPasteMsg('Loaded the average ' + from + 'range: ' + pips(range / inst.pip, inst) + '. The stop is one full range away. Lower the multiplier for a closer stop.');
  }

  async function start() {
    setupShell();
    $('aCcy').append(...Object.entries(I.CURRENCIES).map(([k, c]) => el('option', { value: k, textContent: k + ' – ' + c.name })));
    $('aRules').append(...Object.entries(I.RULE_PRESETS).map(([k, p]) => el('option', { value: k, textContent: p.label })));
    $('aReset').append(...Object.entries(E.RESETS).map(([k, r]) => el('option', { value: k, textContent: r.label })));

    const saved = await store.load().catch(() => null);
    if (saved && [1, 2].includes(saved.v) && Array.isArray(saved.accounts) && saved.accounts.length) state = restore(saved);
    if (!isKnown(state.symbol)) state.symbol = 'EURUSD';
    bind();
    if (rollover()) store.save();
    fill();
    openLink();
    if (!state.welcomed) openAccount(state.activeId);

    // Keep the popup and side panel in step.
    store.onChange((v) => {
      if (v.writer === contextId) return;
      const tab = state.tab;
      state = Object.assign(restore(v), { tab });
      $('legs').replaceChildren();
      fill();
    });
    setInterval(() => { if (rollover()) { store.save(); fill(); } }, 30000);
  }

  start();
})();
