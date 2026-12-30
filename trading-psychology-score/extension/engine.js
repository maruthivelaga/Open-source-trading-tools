/* Scores, day rules and saved data. No screen code, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./content.js'));
  else root.Psy = factory(root.Content);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const MIN = 60000, KEY = 'psychology', NEED = 5; // days needed before two things are compared
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), pad = (n) => String(n).padStart(2, '0');

  /* ---------- self-test ---------- */
  /* Each answer is 0 to 4. Good habits score 0, 25, 50, 75, 100; bad habits the other way round. */
  function quizScore(a) {
    if (!Array.isArray(a) || a.length !== C.QUIZ.length || [...a].some((v) => !Number.isInteger(v) || v < 0 || v > 4)) return null;
    const points = a.map((v, i) => (C.QUIZ[i][2] > 0 ? v : 4 - v) * 25), areas = {};
    for (const x of C.AREAS) areas[x.id] = mean(points.filter((_, i) => C.QUIZ[i][0] === x.id));
    const order = C.AREAS.map((x) => x.id).sort((p, q) => areas[p] - areas[q]); // equal scores keep the listed order
    /* Good and bad statements are mixed, so the same answer everywhere cannot be true. */
    return { total: Math.round(mean(points)), areas, weak: order[0], strong: areas[order[4]] === areas[order[0]] ? null : C.AREAS.map((x) => x.id).filter((id) => areas[id] === areas[order[4]])[0], careless: a.every((v) => v === a[0]) };
  }
  const BANDS = [[80, 'Strong habits'], [60, 'Good, with gaps'], [40, 'Shaky'], [0, 'High risk of costly mistakes']];
  const band = (n) => BANDS.find((b) => n >= b[0])[1];
  const level = (n) => (n >= 80 ? 'good' : n >= 60 ? 'ok' : n >= 40 ? 'care' : 'bad');
  const needsCare = (c) => Array.isArray(c) && c.some((v) => v >= 2); // "sometimes" or more

  /* ---------- the trading day ---------- */
  /* A day can start later than midnight, for people whose session runs past it. */
  function dayKey(ms, startHour) {
    const d = new Date(ms); if (d.getHours() < (startHour || 0)) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  const blank = () => ({ pre: null, trades: [], post: null, result: '', none: false });
  const dayOf = (s, ms) => s.days[dayKey(ms, s.start)] || blank();

  /* Before-trading check: pre is one true or false per question. */
  function ready(pre) {
    if (!pre) return null;
    const no = C.PRE.filter((_, i) => !pre[i]);
    return { state: no.some((x) => x.stop) || no.length > 1 ? 'wait' : no.length ? 'careful' : 'ready', advice: no.map((x) => x.no) };
  }
  function lossRun(trades) { let n = 0; for (let i = trades.length - 1; i >= 0 && trades[i][1] === 'L'; i--) n++; return n; }

  /* What to do right now. A reached limit beats the break, and the break beats the check. */
  function status(s, now) {
    const d = dayOf(s, now), run = lossRun(d.trades), r = ready(d.pre);
    if (d.none) return { state: 'done', why: 'none' };
    if (d.post) return { state: 'done', why: 'post' };
    if (d.trades.length >= s.maxTrades) return { state: 'limit', why: 'trades' };
    if (run >= s.maxLosses) return { state: 'limit', why: 'losses' };
    if (s.cool > now) return { state: 'break', until: s.cool };
    return r ? { state: r.state, advice: r.advice } : { state: 'check' };
  }

  /* End of day: post is one of 1 (yes), 0 (no) or 2 (did not happen) per area. */
  function dayScore(d) {
    if (!d || d.none || !d.post) return null;
    const v = C.AREAS.map((a) => d.post[a.id]).filter((x) => x !== 2);
    return v.length ? Math.round(mean(v) * 100) : null;
  }
  /* Answers the app already knows from today's trade buttons. */
  function known(s, d) {
    const out = {};
    if (d.trades.length > s.maxTrades) out.patience = 0;
    let waited = true, after = false;
    d.trades.forEach((t, i) => { const p = d.trades[i - 1]; if (p && p[1] === 'L') { after = true; if (t[0] - p[0] < s.breakMin * MIN) waited = false; } });
    if (after && !waited) out.calm = 0;
    if (d.trades.length === 1) out.calm = 2;
    return out;
  }

  /* ---------- progress ---------- */
  const logged = (s) => Object.keys(s.days).sort().map((k) => ({ key: k, ...s.days[k], score: dayScore(s.days[k]) })).filter((d) => d.score !== null);
  function streak(s) { let n = 0; for (const d of logged(s).reverse()) { if (d.score < 100) break; n++; } return n; }
  /* What the self-test says next to what the last 30 logged days say, area by area. */
  function saidDid(s) {
    const q = s.quiz.length ? quizScore(s.quiz[s.quiz.length - 1].a) : null, days = logged(s).slice(-30);
    return C.AREAS.map((a) => {
      const v = days.map((d) => d.post[a.id]).filter((x) => x !== 2), did = v.length >= NEED ? Math.round(mean(v) * 100) : null, said = q ? Math.round(q.areas[a.id]) : null;
      return { id: a.id, name: a.name, said, did, days: v.length, gap: said !== null && did !== null ? did - said : null };
    });
  }
  /* Results on days when every rule was kept, and on the other days. */
  function pays(s) {
    const days = logged(s).filter((d) => d.result), side = (list) => ({ days: list.length, up: list.filter((d) => d.result === 'up').length });
    const kept = side(days.filter((d) => d.score === 100)), broke = side(days.filter((d) => d.score < 100));
    return { kept, broke, enough: kept.days >= NEED && broke.days >= NEED, need: NEED };
  }

  /* ---------- toolbar and reminders ---------- */
  function badge(s, now) {
    const x = status(s, now);
    if (x.state === 'break') { const m = Math.ceil((x.until - now) / MIN); return { text: m + 'm', color: '#B45309', next: x.until - (m - 1) * MIN }; }
    return x.state === 'limit' ? { text: 'STOP', color: '#DC2626', next: 0 } : { text: '', color: '', next: 0 };
  }
  /* The next message after `after`: end of a break, or a daily reminder on Monday to Friday. */
  function nextAlert(s, after) {
    const due = [];
    if (s.cool > after) due.push({ t: s.cool, type: 'cool' });
    if (s.remind) for (let i = 0; i <= 8; i++) for (const type of ['pre', 'post']) {
      const [h, m] = s[type + 'At'].split(':').map(Number), d = new Date(after); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0);
      if (d.getTime() > after && d.getDay() % 6) due.push({ t: d.getTime(), type });
    }
    return due.sort((a, b) => a.t - b.t)[0] || null;
  }
  function alertText(s, a) {
    const d = dayOf(s, a.t);
    if (a.type === 'cool') return status(s, a.t).state === 'limit' ? null : { title: 'Your break is over', body: s.plan || 'Check how you feel before the next trade.' };
    if (d.none) return null;
    if (a.type === 'pre') return d.pre ? null : { title: 'One-minute check before you trade', body: s.plan || 'Six quick questions. Are you ready today?' };
    return d.post ? null : { title: 'How did you trade today?', body: 'Answer five quick questions while you still remember.' };
  }

  /* ---------- saved data ---------- */
  const int = (v, lo, hi, or) => (Number.isInteger(v) && v >= lo && v <= hi ? v : or), clock = (v, or) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : or);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 8e15;
  const realDay = (k) => { if (!/^\d{4}-\d\d-\d\d$/.test(k)) return false; const d = new Date(k + 'T00:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === k; };
  /* Everything read from storage or a backup passes through here, so damaged data cannot break the app. */
  function clean(v) {
    const o = obj(v), days = {};
    for (const k of Object.keys(obj(o.days)).filter(realDay).sort().slice(-1000)) {
      const d = obj(o.days[k]), p = d.post && typeof d.post === 'object' ? C.AREAS.map((a) => d.post[a.id]) : [];
      const x = { pre: Array.isArray(d.pre) && d.pre.length === C.PRE.length ? d.pre.map(Boolean) : null,
        trades: (Array.isArray(d.trades) ? d.trades : []).filter((t) => Array.isArray(t) && num(t[0]) && ['W', 'L', 'E'].includes(t[1])).slice(0, 200).map((t) => [t[0], t[1]]),
        post: p.length && p.every((n) => n === 0 || n === 1 || n === 2) ? Object.fromEntries(C.AREAS.map((a, i) => [a.id, p[i]])) : null,
        result: ['up', 'even', 'down'].includes(d.result) ? d.result : '', none: d.none === true };
      if (x.pre || x.trades.length || x.post || x.none) days[k] = x;
    }
    return { quiz: (Array.isArray(o.quiz) ? o.quiz : []).filter((q) => q && num(q.t) && quizScore(q.a)).slice(-60).map((q) => ({ t: q.t, a: [...q.a], c: Array.isArray(q.c) && q.c.length === 2 && q.c.every((n) => Number.isInteger(n) && n >= 0 && n <= 4) ? [...q.c] : [0, 0] })),
      days, plan: typeof o.plan === 'string' ? o.plan.trim().slice(0, 200) : '', cool: num(o.cool) ? o.cool : 0,
      maxTrades: int(o.maxTrades, 1, 100, 3), maxLosses: int(o.maxLosses, 1, 100, 2), breakMin: int(o.breakMin, 1, 240, 15), start: int(o.start, 0, 23, 0),
      remind: o.remind === true, preAt: clock(o.preAt, '09:00'), postAt: clock(o.postAt, '18:00'), badge: o.badge !== false };
  }

  function csv(s) {
    const cell = (v) => { let t = String(v); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }, word = { 0: 'no', 1: 'yes', 2: 'did not happen' };
    const rows = [['Date', 'Ready check', 'Trades', 'Won', 'Lost', ...C.AREAS.map((a) => a.day), 'Day score', 'Result']];
    for (const k of Object.keys(s.days).sort()) {
      const d = s.days[k], r = ready(d.pre), n = (x) => d.trades.filter((t) => t[1] === x).length;
      rows.push([k, r ? r.state : '', d.none ? 'no trades' : d.trades.length, n('W'), n('L'), ...C.AREAS.map((a) => (d.post && !d.none ? word[d.post[a.id]] : '')), dayScore(d) ?? '', d.result]);
    }
    return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  return { MIN, KEY, NEED, quizScore, band, level, needsCare, dayKey, blank, dayOf, ready, lossRun, status, dayScore, known, logged, streak, saidDid, pays, badge, nextAlert, alertText, clean, csv };
});
