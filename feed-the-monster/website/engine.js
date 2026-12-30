/* The monster's life: days, body, mood, memory. No screen code, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./content.js'));
  else root.Life = factory(root.Content);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const KEY = 'monster', FACE = 'monster-face', DAY = 864e5, SPARE = 2, LEARN = 0.22, NEED = 3;
  const pad = (n) => String(n).padStart(2, '0'), ids = C.RULES.map((r) => r.id), mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  /* Days are local calendar dates. A trading day can start later than midnight. */
  function keyOf(ms, start) { const d = new Date(ms); if (d.getHours() < (start || 0)) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  const num = (k) => Date.parse(k + 'T00:00:00Z') / DAY, name = (n) => new Date(n * DAY).toISOString().slice(0, 10), weekday = (n) => { const w = (n + 4) % 7; return w > 0 && w < 6; };
  const today = (s, now) => keyOf(now, s.start);

  /* ---------- one day ---------- */
  const fed = (d) => !!d && (d.none || !!d.kept);
  function score(d) { if (!fed(d)) return null; if (d.none) return 100; const v = Object.values(d.kept); return Math.round(mean(v) * 100); }
  const log = (s) => Object.keys(s.days).filter((k) => fed(s.days[k])).sort().map((k) => ({ key: k, ...s.days[k], score: score(s.days[k]) }));
  /* A weekend without trades is rest. It does no harm and adds no growth. */
  const counts = (d) => !d.none || weekday(num(d.key));
  const goodDays = (s) => log(s).filter((d) => d.score === 100 && counts(d)).length;

  /* ---------- body ---------- */
  function stage(s) { if (!s.born) return 0; const g = goodDays(s); let n = 1; C.AGES.forEach((a, i) => { if (i && g >= a[0]) n = i; }); return n; }
  function next(s) { const n = stage(s), a = C.AGES[n + 1]; return n && a ? { name: a[1], need: a[0] - goodDays(s), from: C.AGES[n][0], to: a[0] } : null; }
  /* Recent days matter most, so bad habits show soon and always heal. 0 to 1. */
  function part(s, id) { let v = 0.62; for (const d of log(s)) if (d.kept && id in d.kept) v += (d.kept[id] - v) * LEARN; return v; }
  function condition(s) { let v = 65; for (const d of log(s)) if (counts(d)) v += (d.score - v) * LEARN; return v; }
  const wins = (s) => Object.values(s.days).reduce((n, d) => n + (d.urges || []).filter((u) => u[2]).length, 0);
  function look(s) {
    const p = (id) => (s.rules.includes(id) ? part(s, id) : 0.7), w = wins(s);
    return { stage: stage(s), seed: s.seed, eyes: Math.min(1, p('calm') * 1.25), horns: p('risk'), claws: p('stop'), coat: Math.min(1, p('plan') * 1.3), belly: Math.max(0, Math.min(1, (0.58 - p('limit')) * 2)), gem: w ? Math.min(1, 0.25 + w * 0.05) : 0 };
  }
  const word = (r, v) => (v >= 0.75 ? r.good : v >= 0.45 ? r.mid : r.bad);

  /* ---------- time together ---------- */
  /* Weekdays that passed without a check-in, not counting today. */
  function missed(s, now) { if (!s.born) return 0; const t = num(today(s, now)), l = log(s), from = l.length ? num(l[l.length - 1].key) : num(keyOf(s.born, s.start)) - 1; let n = 0; for (let i = from + 1; i < t; i++) if (weekday(i)) n++; return n; }
  /* Check-ins in a row on weekdays. Two missed days a month are free. Broken rules do not break it: honesty counts. */
  function run(s, now) {
    if (!s.born) return { days: 0, spare: SPARE }; const t = num(today(s, now)), start = num(keyOf(s.born, s.start)), used = {}; let days = 0, i = fed(s.days[name(t)]) ? t : t - 1;
    for (; i >= start; i--) { const k = name(i), m = k.slice(0, 7); if (fed(s.days[k])) days++; else if (weekday(i)) { if ((used[m] || 0) >= SPARE) break; used[m] = (used[m] || 0) + 1; } }
    return { days, spare: SPARE - (used[name(t).slice(0, 7)] || 0) };
  }
  const age = (s, now) => (s.born ? num(keyOf(now)) - num(keyOf(s.born)) + 1 : 0);
  function mood(s, now) {
    if (fed(s.days[today(s, now)])) return 'sleep'; const m = missed(s, now), c = condition(s);
    return m >= 2 ? 'hungry' : c >= 82 ? 'radiant' : c >= 60 ? 'happy' : c >= 40 ? 'uneasy' : 'sick';
  }

  /* ---------- special days ---------- */
  function festival(s, now) {
    const t = num(keyOf(now));
    for (const f of C.DAYS) { if (!s.fest.includes(f.group)) continue; const y = Number(keyOf(now).slice(0, 4)); for (const k of f.on ? [y + '-' + f.on] : f.dates) if (t >= num(k) && t < num(k) + (f.days || 1)) return f; } return null;
  }
  function nextFestival(s, now) { for (let i = 1; i <= 120; i++) { const d = new Date(now); d.setDate(d.getDate() + i); const f = festival(s, d.getTime()); if (f && f !== festival(s, now)) return { ...f, in: i }; } return null; }
  /* The most special thing about today, or null. */
  function occasion(s, now) {
    if (!s.born) return null; const k = keyOf(now), a = age(s, now), b = keyOf(s.born);
    if (s.bday && k.slice(5) === (s.bday === '02-29' && new Date(Number(k.slice(0, 4)), 1, 29).getMonth() !== 1 ? '02-28' : s.bday)) return { id: 'you' + k.slice(0, 4), name: 'Your birthday', wear: ['party'], say: 'Happy birthday, {you}! Today is about you, not the market. I made a wish for you.' };
    if (a > 1 && k.slice(5) === b.slice(5)) { const y = Number(k.slice(0, 4)) - Number(b.slice(0, 4)); return { id: 'me' + y, name: 'Our anniversary', wear: ['party'], say: y === 1 ? 'It is my first birthday! One whole year with you, {you}.' : 'It is my birthday! ' + y + ' years with you, {you}.' }; }
    const f = festival(s, now); if (f) return f;
    if ([7, 30, 50, 100, 200, 300, 500, 1000].includes(a)) return { id: 'age' + a, name: 'Day ' + a, wear: ['party'], say: 'Day ' + a + ' together, {you}! ' + (a === 7 ? 'You are my favourite trader. I only know one, but still.' : 'I am glad it is you.') };
    return null;
  }
  /* Clothes from past celebrations stay in the wardrobe. */
  const wardrobe = (s) => Object.keys(C.WEAR).filter((w) => s.closet.includes(w));

  /* ---------- memory ---------- */
  const voice = (s) => (s.seed >>> 8) % 3;
  const hash = (t) => { let h = 7; for (const c of String(t)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; };
  const fill = (s, t) => (s.you ? t.replaceAll('{you}', s.you) : t.replace(/, \{you\}/g, '').replace(/\{you\} /g, '').replace(/\{you\}/g, 'friend')).replaceAll('{me}', s.name);
  const say = (s, kind, salt) => { const l = C.SAY[kind][voice(s)]; return fill(s, l[hash(salt) % l.length]); };
  /* One new question every second day at most. */
  function question(s, now) { const t = today(s, now), l = Object.values(s.answers).map((a) => num(a.k)), lastT = l.length ? Math.max(...l) : -9; if (!s.born || num(t) - lastT < 2) return null; return C.ASK.find((q) => !(q[0] in s.answers)) || null; }
  /* Something you told it, at least three days ago. */
  function memory(s, now) { const t = num(today(s, now)), l = C.ASK.filter((q) => s.answers[q[0]] && t - num(s.answers[q[0]].k) >= 3); if (!l.length) return null; const q = l[hash('m' + t) % l.length]; return fill(s, q[3].replace('{a}', q[4][s.answers[q[0]].a])); }
  /* What it noticed about you, only with enough days on both sides. */
  function insights(s) {
    const l = log(s).filter((d) => d.kept), out = [], g = (f) => { const v = l.filter((d) => d.feel === f).map((d) => d.score); return v.length >= NEED ? Math.round(mean(v)) : null; }, good = g('good');
    for (const [f, w] of [['tired', 'tired'], ['stress', 'stressed']]) { const b = g(f); if (good !== null && b !== null && good - b >= 10) out.push({ id: f, text: `On ${w} days you keep ${b}% of your rules. On rested days you keep ${good}%.` }); }
    const by = s.rules.map((id) => { const v = l.slice(-30).filter((d) => id in d.kept).map((d) => d.kept[id]); return { id, n: v.length, kept: v.reduce((a, b) => a + b, 0) }; }).filter((x) => x.n >= 5).sort((a, b) => a.kept / a.n - b.kept / b.n);
    if (by.length && by[0].kept < by[0].n) out.push({ id: 'weak', text: `“${text(s, by[0].id)}” is the rule you break most: kept on ${by[0].kept} of ${by[0].n} days.` });
    const wd = [1, 2, 3, 4, 5].map((w) => ({ w, v: l.filter((d) => (num(d.key) + 4) % 7 === w).map((d) => d.score) })).filter((x) => x.v.length >= NEED).map((x) => ({ w: x.w, m: mean(x.v) })).sort((a, b) => a.m - b.m);
    if (wd.length >= 3 && wd[wd.length - 1].m - wd[0].m >= 20) out.push({ id: 'day', text: `${['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][wd[0].w]} is your hardest day: ${Math.round(wd[0].m)}% of rules kept.` });
    const u = Object.values(s.days).flatMap((d) => d.urges || []); if (u.length >= 5) out.push({ id: 'urge', text: `You called me ${u.length} times when you wanted to break a rule. ${u.filter((x) => x[2]).length} times, the feeling passed.` });
    return out;
  }
  function recall(s, now, kind) { const l = Object.values(s.days).flatMap((d) => d.urges || []).filter((u) => u[1] === kind); return l.length >= 2 ? `You felt this ${l.length} times before. ${l.filter((u) => u[2]).length} times you let it pass.` : ''; }
  /* What it says when you open it, the most special thing first. */
  function greet(s, now) {
    const o = occasion(s, now), k = today(s, now), h = new Date(now).getHours(), m = missed(s, now), md = mood(s, now), we = !weekday(num(keyOf(now)));
    if (o) return fill(s, o.say); if (md === 'sleep') return say(s, 'bye', k); if (m >= 6) return say(s, 'away', k); if (m >= 2) return say(s, 'hungry', k);
    const pick = hash('g' + k + Math.floor(h / 6)) % 5, mem = memory(s, now), ins = insights(s); if (pick === 0 && mem) return mem; if (pick === 1 && ins.length) return ins[hash(k) % ins.length].text; if (h >= 23 || h < 4) return say(s, 'night', k); if (we) return say(s, 'weekend', k); if ((md === 'radiant' && pick === 2) || md === 'uneasy' || md === 'sick') return say(s, md, k); return say(s, h < 11 ? 'morning' : h < 17 ? 'day' : 'evening', k + h);
  }
  const text = (s, id) => s.text[id] || C.RULES.find((r) => r.id === id).rule;
  /* Every third check-in it brings something back from its dreams. */
  const finds = (s) => Math.min(C.FINDS.length, Math.floor(log(s).length / 3));

  /* ---------- the story so far ---------- */
  /* Your discipline as candles: open is yesterday, close is today, and a long lower wick is a temptation you beat. */
  function candles(s) { let v = 65; return log(s).filter(counts).map((d) => { const o = v; v += (d.score - v) * LEARN; const w = (d.urges || []).filter((u) => u[2]).length; return { key: d.key, open: o, close: v, high: Math.min(100, Math.max(o, v) + 1.5), low: Math.max(0, Math.min(o, v) - 1.5 - w * 5), wins: w }; }); }
  /* A letter about the last full month, when there is enough to say. */
  function letter(s, now) {
    const d = new Date(now), p = new Date(d.getFullYear(), d.getMonth() - 1, 1), m = p.getFullYear() + '-' + pad(p.getMonth() + 1), l = log(s).filter((x) => x.key.startsWith(m)); if (l.length < 5) return null;
    const kept = l.filter((x) => x.kept), all = l.filter((x) => x.score === 100).length, rest = l.filter((x) => x.none).length, u = Object.keys(s.days).filter((k) => k.startsWith(m)).flatMap((k) => s.days[k].urges || []), r = s.rules.map((id) => ({ id, v: mean(kept.filter((x) => id in x.kept).map((x) => x.kept[id])) })).filter((x) => x.v >= 0).sort((a, b) => b.v - a.v), out = [`You checked in on ${l.length} days, and on ${all} of them every rule was kept.`];
    if (rest) out.push(rest === 1 ? 'On one day you did not trade at all. I liked that day.' : `On ${rest} days you did not trade at all. I liked those days.`); if (u.length) out.push(`You called me ${u.length === 1 ? 'once' : u.length + ' times'} when it was hard, and ${u.filter((x) => x[2]).length === u.length ? 'the feeling passed every time' : u.filter((x) => x[2]).length + ' of those times it passed'}.`);
    if (r.length > 1 && r[0].v > r[r.length - 1].v) out.push(`Your strongest rule was “${text(s, r[0].id)}”. This month, let us work on “${text(s, r[r.length - 1].id)}”.`); else if (r.length && r[0].v === 1) out.push('You kept every single rule. I have nothing to add, only a hug.');
    return { id: m, title: p.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), lines: out };
  }

  /* ---------- reminder ---------- */
  function nextAlert(s, after) {
    if (!s.born || !s.remind) return null; const [h, m] = s.remindAt.split(':').map(Number);
    for (let i = 0; i < 9; i++) { const d = new Date(after); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); if (d.getTime() > after && (weekday(num(keyOf(d.getTime()))) || occasion(s, d.getTime()))) return d.getTime(); } return null;
  }
  function alertText(s, t) { const o = occasion(s, t); if (o && s.seen !== o.id + keyOf(t)) return { title: s.name + ' has something for you', body: fill(s, o.say) }; if (fed(s.days[today(s, t)]) || !weekday(num(keyOf(t)))) return null; return { title: 'How was your day?', body: s.name + ' is ready for dinner. It takes about 20 seconds.' }; }

  /* ---------- saved data ---------- */
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}]/g, '').trim().slice(0, n) : ''), ms = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 8e15, list = (v) => (Array.isArray(v) ? v : []);
  const real = (k) => /^\d{4}-\d\d-\d\d$/.test(k) && !Number.isNaN(num(k)) && name(num(k)) === k;
  /* Everything read from storage or a backup passes through here, so damaged data cannot break it. */
  function clean(v) {
    const o = obj(v), days = {}; for (const k of Object.keys(obj(o.days)).filter(real).sort().slice(-1500)) {
      const d = obj(o.days[k]), kept = Object.fromEntries(ids.filter((i) => obj(d.kept)[i] === 0 || obj(d.kept)[i] === 1).map((i) => [i, d.kept[i]])), x = {}; if (d.none === true) x.none = true; else if (Object.keys(kept).length) x.kept = kept;
      const u = list(d.urges).filter((u) => Array.isArray(u) && ms(u[0]) && C.URGES.some((z) => z[0] === u[1])).slice(0, 50).map((u) => [u[0], u[1], !!u[2]]); if (u.length) x.urges = u; if (C.FEEL.some((f) => f[0] === d.feel)) x.feel = d.feel; const n = str(d.note, 300); if (n) x.note = n; if (Object.keys(x).length) days[k] = x;
    }
    const rules = ids.filter((i) => list(o.rules).includes(i)), answers = {}; for (const q of C.ASK) { const a = obj(obj(o.answers)[q[0]]); if (q[2].includes(a.a) && real(String(a.k))) answers[q[0]] = { a: a.a, k: a.k }; }
    return { born: ms(o.born) ? o.born : 0, seed: Number.isInteger(o.seed) && o.seed > 0 && o.seed <= 0xffffffff ? o.seed : 0, name: str(o.name, 16) || 'Goldie', you: str(o.you, 20), rules: rules.length ? rules : ids.slice(), text: Object.fromEntries(ids.map((i) => [i, str(obj(o.text)[i], 80)]).filter((x) => x[1])), days, answers,
      fest: Array.isArray(o.fest) ? C.GROUPS.map((g) => g[0]).filter((g) => o.fest.includes(g)) : ['world'], bday: typeof o.bday === 'string' && /^\d\d-\d\d$/.test(o.bday) && real('2024-' + o.bday) ? o.bday : '', closet: Object.keys(C.WEAR).filter((w) => list(o.closet).includes(w)), wear: Object.keys(C.WEAR).includes(o.wear) ? o.wear : '', seen: str(o.seen, 40), found: Number.isInteger(o.found) && o.found >= 0 ? Math.min(o.found, C.FINDS.length) : 0, fresh: real(String(o.fresh)) ? o.fresh : '', grown: Number.isInteger(o.grown) && o.grown > 0 && o.grown < 6 ? o.grown : 1, read: str(o.read, 10),
      start: Number.isInteger(o.start) && o.start >= 0 && o.start < 24 ? o.start : 0, remind: o.remind === true, remindAt: /^([01]\d|2[0-3]):[0-5]\d$/.test(o.remindAt) ? o.remindAt : '19:00', sound: o.sound === true };
  }
  /* Its place on web pages: which sites, which edge, how big, and where it must stay away. */
  const SPOT = 'monster-spot';
  function spot(v) { const o = obj(v), l = Array.isArray(o.off) ? o.off.filter((x) => typeof x === 'string' && x.length < 254) : []; return { on: o.on === true, asked: o.asked === true, where: o.where === 'charts' ? 'charts' : 'all', edge: ['left', 'right', 'bottom'].includes(o.edge) ? o.edge : 'right', at: typeof o.at === 'number' && o.at >= 0 && o.at <= 1 ? o.at : .72, size: ['S', 'M', 'L'].includes(o.size) ? o.size : 'M', off: [...new Set(l)].slice(-200), until: real(String(o.until)) ? o.until : '', hello: str(o.hello, 11) }; }
  return { KEY, FACE, SPOT, spot, keyOf, today, num, name, weekday, fed, score, log, goodDays, stage, next, part, condition, wins, look, word, missed, run, age, mood, festival, nextFestival, occasion, wardrobe, voice, say, fill, question, memory, insights, recall, greet, text, finds, candles, letter, nextAlert, alertText, clean };
});
