/* Run: node --test tests/engine.test.js   (one test also needs python3) */
const test = require('node:test'), eq = require('node:assert/strict'), { execFileSync } = require('child_process');
const P = require('../extension/engine.js'), C = require('../extension/content.js');
let seed = 11; const rnd = (n) => ((seed = (seed * 48271) % 2147483647), seed % n);
const answers = () => C.QUIZ.map(() => rnd(5)), at = (d, h = 12, m = 0) => new Date(2027, 0, d, h, m).getTime(), yes = (o) => ({ plan: 1, risk: 1, patience: 1, calm: 1, review: 1, ...o });
const make = (o) => P.clean(o), day = (o) => ({ pre: null, trades: [], post: null, result: '', none: false, ...o });

test('the test is balanced: 5 areas, 4 statements each, 2 good and 2 bad', () => {
  eq.equal(C.QUIZ.length, 20); eq.equal(new Set(C.QUIZ.map((q) => q[1])).size, 20);
  for (const a of C.AREAS) { const q = C.QUIZ.filter((x) => x[0] === a.id); eq.deepEqual([q.length, q.filter((x) => x[2] === 1).length], [4, 2]); eq.ok(a.plans.every((p) => /^If .*, then I /.test(p))); }
});
test('5,000 random tests match a separate Python calculation', () => {
  const sets = Array.from({ length: 5000 }, answers);
  const py = `
import sys,json
from fractions import Fraction as F
q,sets=json.load(sys.stdin); out=[]
for a in sets:
    by={}
    for (area,_,sign),v in zip(q,a): by.setdefault(area,[]).append(F(v if sign==1 else 4-v,4)*100)
    allp=[x for l in by.values() for x in l]; t=sum(allp)/len(allp)
    out.append([int(t+F(1,2)),{k:float(sum(l)/len(l)) for k,l in by.items()}])
print(json.dumps(out))`;
  const want = JSON.parse(execFileSync('python3', ['-c', py], { input: JSON.stringify([C.QUIZ, sets]), maxBuffer: 1e8 }));
  sets.forEach((a, i) => { const r = P.quizScore(a); eq.equal(r.total, want[i][0]); eq.deepEqual(r.areas, want[i][1]); eq.equal(r.areas[r.weak], Math.min(...Object.values(r.areas))); if (r.strong) eq.equal(r.areas[r.strong], Math.max(...Object.values(r.areas))); });
});
test('perfect, worst and careless answers', () => {
  eq.equal(P.quizScore(C.QUIZ.map((q) => (q[2] > 0 ? 4 : 0))).total, 100); eq.equal(P.quizScore(C.QUIZ.map((q) => (q[2] > 0 ? 0 : 4))).total, 0);
  for (let v = 0; v < 5; v++) { const r = P.quizScore(C.QUIZ.map(() => v)); eq.equal(r.total, 50); eq.equal(r.careless, true); }
  for (const bad of [null, [], Array(19).fill(1), Array(20).fill(5), Array(20).fill('1'), Array(20).fill(NaN), Array(20)]) eq.equal(P.quizScore(bad), null);
  eq.deepEqual([100, 80, 79, 60, 59, 40, 39, 0].map(P.level), ['good', 'good', 'ok', 'ok', 'care', 'care', 'bad', 'bad']);
});
test('a better answer never lowers the score', () => {
  for (let k = 0; k < 3000; k++) { const a = answers(), i = rnd(20), b = [...a], up = C.QUIZ[i][2]; if (b[i] + up < 0 || b[i] + up > 4) continue; b[i] += up; eq.ok(P.quizScore(b).total >= P.quizScore(a).total); eq.ok(P.quizScore(b).areas[C.QUIZ[i][0]] > P.quizScore(a).areas[C.QUIZ[i][0]]); }
});
test('ready check: all 64 combinations', () => {
  for (let n = 0; n < 64; n++) { const pre = C.PRE.map((_, i) => !!(n & (1 << i))), no = pre.filter((x) => !x).length, r = P.ready(pre); eq.equal(r.state, !pre[0] || !pre[1] || no > 1 ? 'wait' : no ? 'careful' : 'ready'); eq.equal(r.advice.length, no); }
  eq.equal(P.ready(null), null);
});
test('what to do now: limits beat breaks, breaks beat checks', () => {
  const now = at(6), k = P.dayKey(now, 0), ok = Array(6).fill(true), st = (d, o) => P.status(make({ days: { [k]: day(d) }, ...o }), now);
  eq.equal(P.status(make({}), now).state, 'check'); eq.equal(st({ pre: ok }).state, 'ready'); eq.equal(st({ pre: ok, trades: [[now, 'L']] }, { cool: now + 1 }).state, 'break'); eq.equal(st({ pre: ok, trades: [[now, 'L']] }, { cool: now }).state, 'ready');
  eq.deepEqual(st({ pre: ok, trades: [[1, 'L'], [2, 'L']] }, { cool: now + 9 }), { state: 'limit', why: 'losses' }); eq.equal(st({ pre: ok, trades: [[1, 'L'], [2, 'W'], [3, 'L']] }, { maxTrades: 9 }).state, 'ready');
  eq.deepEqual(st({ trades: [[1, 'W'], [2, 'E'], [3, 'W']] }), { state: 'limit', why: 'trades' }); eq.equal(st({ none: true }).why, 'none'); eq.equal(st({ post: yes(), trades: [[1, 'L'], [2, 'L']] }).why, 'post');
});
test('a trading day can start after midnight', () => {
  eq.equal(P.dayKey(at(6, 1), 0), '2027-01-06'); eq.equal(P.dayKey(at(6, 1), 5), '2027-01-05'); eq.equal(P.dayKey(at(6, 5), 5), '2027-01-06'); eq.equal(P.dayKey(at(1, 2), 3), '2026-12-31');
});
test('day score and the answers known from the trade buttons', () => {
  eq.equal(P.dayScore(day({ post: yes() })), 100); eq.equal(P.dayScore(day({ post: yes({ calm: 2, plan: 0 }) })), 75); eq.equal(P.dayScore(day({ post: yes({ plan: 0, risk: 0 }) })), 60); eq.equal(P.dayScore(day({ post: yes(), none: true })), null); eq.equal(P.dayScore(day({})), null);
  const s = make({ breakMin: 15 }), t = (...l) => P.known(s, day({ trades: l.map(([m, w]) => [at(6, 10, m), w]) }));
  eq.deepEqual(t(), {}); eq.deepEqual(t([0, 'L']), { calm: 2 }); eq.deepEqual(t([0, 'L'], [14, 'W']), { calm: 0 }); eq.deepEqual(t([0, 'L'], [15, 'W']), {}); eq.deepEqual(t([0, 'W'], [1, 'W'], [2, 'W'], [3, 'W']), { patience: 0 });
});
test('progress numbers, checked the long way', () => {
  for (let k = 0; k < 300; k++) {
    const days = {}, n = rnd(45); for (let i = 1; i <= n; i++) days['2027-' + String(1 + Math.floor(i / 28)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0')] = day({ post: Object.fromEntries(C.AREAS.map((a) => [a.id, rnd(8) ? (rnd(4) ? 1 : 0) : 2])), result: ['up', 'even', 'down', ''][rnd(4)], none: !rnd(9) });
    const q = answers(), s = make({ days, quiz: [{ t: 1, a: q }] }), list = Object.keys(s.days).sort().map((x) => s.days[x]).filter((d) => !d.none && C.AREAS.some((a) => d.post[a.id] !== 2));
    for (const g of P.saidDid(s)) { let y = 0, c = 0; for (const d of list.slice(-30)) { if (d.post[g.id] === 1) { y++; c++; } else if (d.post[g.id] === 0) c++; } eq.equal(g.did, c >= 5 ? Math.round((y / c) * 100) : null); eq.equal(g.said, Math.round(P.quizScore(q).areas[g.id])); if (g.gap !== null) eq.equal(g.gap, g.did - g.said); }
    const full = (d) => C.AREAS.every((a) => d.post[a.id] !== 0), p = P.pays(s); let run = 0; for (const d of [...list].reverse()) { if (!full(d)) break; run++; }
    eq.equal(P.streak(s), run); eq.deepEqual(p.kept, { days: list.filter((d) => d.result && full(d)).length, up: list.filter((d) => d.result === 'up' && full(d)).length }); eq.deepEqual(p.broke, { days: list.filter((d) => d.result && !full(d)).length, up: list.filter((d) => d.result === 'up' && !full(d)).length });
  }
});
test('badge counts down and shows STOP', () => {
  const now = at(6), s = make({ cool: now + 3 * P.MIN + 500, days: { '2027-01-06': day({ trades: [[now, 'L']] }) } }), seen = []; let t = now;
  for (let b; (b = P.badge(s, t)).text; t = b.next) { eq.ok(b.next > t); seen.push(b.text); } eq.deepEqual(seen, ['4m', '3m', '2m', '1m']); eq.equal(t, s.cool);
  eq.equal(P.badge(make({ maxTrades: 1, days: { '2027-01-06': day({ trades: [[1, 'W']] }) } }), now).text, 'STOP');
});
test('reminders: weekdays only, in order, and silent when already done', () => {
  const s = make({ remind: true, preAt: '09:00', postAt: '18:30', plan: 'If x, then I y.' }), got = []; let t = at(8, 8); // Friday
  for (let i = 0; i < 4; i++) { const a = P.nextAlert(s, t); got.push(a.type + new Date(a.t).toString().slice(0, 21)); t = a.t; }
  eq.deepEqual(got, ['preFri Jan 08 2027 09:00', 'postFri Jan 08 2027 18:30', 'preMon Jan 11 2027 09:00', 'postMon Jan 11 2027 18:30']);
  eq.equal(P.nextAlert(make({}), t), null); eq.equal(P.alertText(s, { type: 'pre', t: at(6) }).body, 'If x, then I y.');
  const done = make({ days: { '2027-01-06': day({ pre: Array(6).fill(true), post: yes() }) } }); eq.equal(P.alertText(done, { type: 'pre', t: at(6) }), null); eq.equal(P.alertText(done, { type: 'post', t: at(6) }), null);
  eq.equal(P.alertText(make({ days: { '2027-01-06': day({ trades: [[1, 'L'], [2, 'L']] }) } }), { type: 'cool', t: at(6) }), null); eq.equal(P.alertText(make({}), { type: 'cool', t: at(6) }).title, 'Your break is over');
});
test('20,000 pieces of damaged data never crash or survive', () => {
  const junk = [null, undefined, 0, -1, 1.5, NaN, Infinity, '', 'x', '__proto__', [], {}, [[]], true, { a: 1 }, '09:00', '25:00', [1, 'W'], 1e20], j = (n) => (n && rnd(3) ? (rnd(2) ? [j(n - 1), j(n - 1)] : { quiz: j(n - 1), days: { '2027-01-06': j(n - 1), '2027-02-31': j(n - 1), x: 1 }, plan: j(0), cool: j(0), maxTrades: j(0), start: j(0), preAt: j(0), trades: j(n - 1), post: j(n - 1), pre: j(n - 1), t: j(0), a: j(n - 1), result: j(0) }) : junk[rnd(junk.length)]);
  for (let i = 0; i < 20000; i++) { const s = P.clean(j(4)), n = at(6); eq.deepEqual(P.clean(JSON.parse(JSON.stringify(s))), s); eq.ok(P.status(s, n).state); P.badge(s, n); P.nextAlert(s, n); P.saidDid(s); P.pays(s); eq.doesNotMatch(P.csv(s), /undefined|NaN|\[object/); eq.equal('2027-02-31' in s.days, false); }
});
test('CSV opens safely in a spreadsheet', () => {
  const f = P.csv(make({ days: { '2027-01-06': day({ pre: Array(6).fill(true), trades: [[1, 'W'], [2, 'L']], post: yes({ calm: 2, plan: 0 }), result: 'down' }), '2027-01-07': day({ none: true }) } })).split('\r\n');
  eq.equal(f[1], '2027-01-06,ready,2,1,1,no,yes,yes,did not happen,yes,75,down'); eq.equal(f[2], '2027-01-07,,no trades,0,0,,,,,,,'); eq.equal(f[0].charCodeAt(0), 0xfeff);
});
