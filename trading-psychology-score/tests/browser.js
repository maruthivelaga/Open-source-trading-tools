/* On-screen checks. Needs playwright-core and a Chromium build:
 *   PLAYWRIGHT=/path/to/playwright-core CHROMIUM=/path/to/chrome node tests/browser.js ext|web|file [chromium|firefox|webkit] [folder for screenshots]
 */
const pw = require(process.env.PLAYWRIGHT || 'playwright-core'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const [, , M = 'web', B = 'chromium', SHOTS] = process.argv, root = path.join(__dirname, '..'), X = path.join(root, 'extension'), name = M + '-' + B;
(async () => {
  let pass = 0, fail = 0, c, srv, prof, browser; const errs = [];
  const ok = (n, v, w) => { (w instanceof RegExp ? w.test(v) : v === w) ? pass++ : (fail++, console.log(name, 'FAIL', n, JSON.stringify(v), 'want', String(w))); };
  const exe = B === 'chromium' && process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {};
  try {
    let url, id;
    if (M === 'ext') {
      prof = fs.mkdtempSync(path.join(os.tmpdir(), 'psy-'));
      c = await pw.chromium.launchPersistentContext(prof, { ...exe, headless: false, viewport: { width: 400, height: 600 }, timezoneId: 'Asia/Kolkata', locale: 'en-US', args: ['--headless=new', '--disable-extensions-except=' + X, '--load-extension=' + X] });
      const a = await c.newPage(); await a.goto('chrome://extensions');
      id = await a.evaluate(() => new Promise((r) => chrome.developerPrivate.getExtensionsInfo({}, (l) => r(l[0].id)))); url = 'chrome-extension://' + id + '/popup.html';
    } else {
      browser = await pw[B].launch(exe); c = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', locale: 'en-US' });
      if (M === 'file') url = 'file://' + root + '/website/index.html';
      else {
        const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
        srv = http.createServer((q, r) => { let f = path.join(root, 'website', q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
        await new Promise((r) => srv.once('listening', r)); url = 'http://localhost:' + srv.address().port + '/';
      }
    }
    c.setDefaultTimeout(5000);
    const p = await c.newPage(); let shooting = false;
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !shooting && errs.push(m.text()));
    p.on('request', (r) => { if (!r.url().startsWith(url.replace(/(popup|index)\.html$/, '')) && !/^(blob|data)/.test(r.url())) errs.push('NET ' + r.url()); });
    const tx = (s) => p.textContent(s), shot = async (n) => { if (!SHOTS) return; shooting = true; await p.screenshot({ path: path.join(SHOTS, name + '-' + n + '.png') }); shooting = false; };
    const go = async (t) => { await p.clock.setFixedTime(new Date(t)); await p.goto(url); await p.waitForFunction(() => document.querySelector('#limitSum').textContent); };
    const saved = (v) => p.evaluate((v) => (window.chrome && chrome.storage && chrome.storage.local ? chrome.storage.local.set({ psychology: v }) : localStorage.setItem('psychology', JSON.stringify(v))), v);
    const read = () => p.evaluate(async () => (window.chrome && chrome.storage && chrome.storage.local ? (await chrome.storage.local.get('psychology')).psychology : JSON.parse(localStorage.getItem('psychology'))));
    const hero = async () => [await tx('#state'), await tx('#stateText')].join(' | '), tab = (t) => p.click(`[data-tab=${t}]`);
    const say = (list, n, k) => p.click(`#${list} .ask:nth-child(${n}) .seg button:nth-child(${k})`);

    await go('2027-01-06T04:30:00Z'); // Wednesday 10 am in India
    ok('starts on the test', await p.isVisible('#intro'), true); await shot('intro'); await p.click('#begin'); ok('first', await tx('#qNo'), '1 of 20'); await shot('question');
    const good = await p.evaluate(() => Content.QUIZ.map((q) => q[2])), press = (v) => p.click(`#answers button:nth-child(${v + 1})`);
    await press(0); ok('second', await tx('#qNo'), '2 of 20'); await p.click('#qBack'); ok('back keeps the answer', await p.$eval('#answers button:nth-child(1)', (b) => b.classList.contains('on')), true);
    for (let i = 0; i < 20; i++) { const calm = await p.evaluate((i) => Content.QUIZ[i][0] === 'calm', i); await press(good[i] > 0 ? (calm ? 1 : 4) : calm ? 3 : 1); }
    ok('extra', (await tx('#qNo')) + (await tx('#qText')), /^Two more, not part of the score.*bills/); await press(0); await press(0);
    ok('score', (await tx('#ringText')) + ' ' + (await tx('#band')), '75 Good, with gaps'); ok('areas', (await p.$$eval('#areas .area', (l) => l.map((x) => x.textContent))).join(), 'Following my plan88,Risk and losses88,Patience88,Staying calm25,Preparing and reviewing88'); ok('ring drawn', await p.$eval('#ringFill', (n) => Math.round(parseFloat(n.getAttribute('stroke-dasharray')))), 198);
    ok('bar drawn', await p.$eval('#areas .area:nth-child(4) .bar i', (n) => { const a = n.getBoundingClientRect(), b = n.parentNode.getBoundingClientRect(); return Math.round((a.width / b.width) * 100) + ' ' + a.height; }), '25 6');
    ok('one thing', await tx('#weakName'), 'trading on emotion'); ok('no help box', await p.isVisible('#care'), false); await shot('result');
    await p.click('#savePlan'); ok('needs a plan', await tx('#toast'), /Choose a plan/); await p.check('#plans input >> nth=0'); await p.click('#savePlan');
    if (await p.evaluate(() => { if (!navigator.clipboard) return false; navigator.clipboard.writeText = async (t) => { window.copied = t; }; return true; })) { await p.click('#copyScore'); ok('copy', await p.evaluate(() => window.copied), '🧠 My trading psychology score: 75/100\n\n🟩🟩🟩🟩⬜ Following my plan\n🟩🟩🟩🟩⬜ Risk and losses\n🟩🟩🟩🟩⬜ Patience\n🟩⬜⬜⬜⬜ Staying calm\n🟩🟩🟩🟩⬜ Preparing and reviewing\n\nWorking on: trading on emotion\nWhat is yours? TradingMonsterAI.com'); }
    { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#saveCard')]); const f = await d.path(), b = fs.readFileSync(f); ok('picture', d.suggestedFilename() + ' ' + b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), 'my-trading-psychology-score.png 1200x630'); if (SHOTS) fs.copyFileSync(f, path.join(SHOTS, name + '-card.png')); }

    await tab('today'); ok('check first', await hero(), /^Check yourself first \|/); ok('plan shown', await tx('#planLine'), /^If I lose a trade/); ok('box is one column', await p.evaluate(() => new Set(['state', 'stateText', 'planLine'].map((i) => Math.round(document.getElementById(i).getBoundingClientRect().left))).size), 1); await shot('today');
    for (let i = 1; i < 6; i++) await say('preList', i, 1); await say('preList', 6, 2); ok('one no', (await hero()) + (await tx('#tips')), 'Go carefully | One thing is not right yet:Trade later, when you have time for it.'); await shot('careful');
    await p.click('#preAgain'); await say('preList', 1, 2); for (let i = 2; i <= 6; i++) await say('preList', i, 1); ok('winning money back', (await hero()) + (await tx('#tips')), /^Better to wait \| Sort this out.*Trying to win money back/); await shot('wait');
    await p.click('#preAgain'); for (let i = 1; i <= 6; i++) await say('preList', i, 1); ok('ready', await hero(), 'You are ready | Keep to your setup and your limits.');
    await p.click('[data-trade=W]'); await p.click('[data-trade=L]'); ok('break', (await hero()) + (await tx('#stateBig')), 'Take a break | You lost a trade. Step away until 10:15 am.15:00'); await shot('break');
    await p.clock.setFixedTime(new Date('2027-01-06T04:40:30Z')); await p.waitForTimeout(700); ok('counts down', await tx('#stateBig'), '4:30'); await p.reload(); await p.waitForTimeout(150); ok('opens on today', await tx('#stateBig'), '4:30');
    await p.click('#undo'); ok('undo ends the break', await tx('#state'), 'You are ready'); await p.click('[data-trade=L]'); await p.click('#endBreak'); ok('ended by hand', await tx('#state'), 'You are ready');
    await p.click('[data-trade=L]'); ok('third trade', (await hero()) + (await tx('#lossCount')), 'Stop for today | You reached your limit of 3 trades.2 losses in a row'); await shot('stop'); await p.click('[data-trade=W]'); ok('past the limit', await tx('#toast'), 'This trade was past your limit.'); ok('four of three', await tx('#tradeCount'), '4 trades of 3');
    ok('answers filled in', (await p.isVisible('#postHint')) + ' ' + (await p.$$eval('#postList .on', (l) => l.map((b) => b.textContent).join())), 'true No,No'); await p.click('#savePost'); ok('asks for the rest', await tx('#postMsg'), 'Answer 3 more questions first.'); await say('postList', 1, 1); await say('postList', 2, 1); await say('postList', 5, 1); await p.click('[data-result=down]'); await shot('post'); await p.click('#savePost');
    ok('day saved', await hero(), 'Done for today | Your day is saved: 60% of your rules kept. Tomorrow is a new day.'); await say('postList', 4, 3); ok('can be corrected', await hero(), /75% of your rules/); const one = await read(); ok('stored', ['plan', 'risk', 'patience', 'calm', 'review'].map((k) => one.days['2027-01-06'].post[k]).join() + one.days['2027-01-06'].result, '1,1,0,2,1down');
    await go('2027-01-07T04:30:00Z'); ok('new day', await hero(), /^Check yourself first/); await p.click('#noTrades'); ok('no trades', await hero(), 'Done for today | You did not trade. Waiting is part of the job.'); await p.click('#noTrades'); ok('changed mind', await tx('#state'), 'Check yourself first');

    // progress
    await tab('progress'); ok('too early', await tx('#gapText'), 'Save at least 5 trading days to see this. You have 1.'); const days = {}, full = { plan: 1, risk: 1, patience: 1, calm: 1, review: 1 };
    for (let i = 1; i <= 24; i++) { const wd = new Date(Date.UTC(2027, 0, i)).getUTCDay(); if (wd % 6) days['2027-01-' + String(i).padStart(2, '0')] = i === 13 ? { none: true } : { post: { ...full, risk: i % 2 }, result: i % 2 ? (i % 5 ? 'up' : 'down') : i % 4 ? 'down' : 'up', trades: [[1.8e12, 'W']] }; }
    await saved({ ...one, days }); await go('2027-01-25T04:30:00Z'); await tab('progress'); ok('gap', await tx('#gapText'), 'Your biggest gap is “Risk and losses”. You scored yourself 88, but your days show 47%.'); ok('stats', [await tx('#stDays'), await tx('#stKept'), await tx('#stStreak')].join(), '15,89%,0');
    ok('pays', await tx('#paysText'), /^Days when you kept every rule: up on 5 of 7\. Other days: up on 4 of 8\. This is your own history, not proof\.$/); await shot('progress'); ok('calendar', await p.$$eval('#month button', (l) => l.length + ' ' + l.filter((b) => b.className === 'full').length + ' ' + l.filter((b) => b.className === 'part').length), '16 7 8'); await p.click('#month button >> nth=3'); ok('day details', await tx('#dayInfo'), 'Wed 6 Jan: 1 trade. 80% of rules kept. To work on: risk and losses. Day ended down.');
    ok('month', (await tx('#mName')) + (await p.isDisabled('#mNext')), 'January 2027true'); await p.click('#mPrev'); ok('earlier month', await tx('#mName'), 'December 2026');
    { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]); ok('csv', fs.readFileSync(await d.path(), 'utf8').split('\r\n').length, 18); }

    // limits, second test, safety, delete
    await tab('today'); await p.click('#limits summary'); await p.fill('#maxTrades', '1'); await p.fill('#breakMin', '0'); await p.locator('#breakMin').blur(); ok('bad number ignored', await p.inputValue('#breakMin'), '15'); await p.click('[data-trade=W]'); ok('one trade limit', await hero(), 'Stop for today | You reached your limit of 1 trade.'); await p.selectOption('#start', '11'); ok('day starts later', await tx('#state'), 'Check yourself first'); await p.selectOption('#start', '0');
    await tab('score'); await p.click('#again'); await p.click('#begin'); for (let i = 0; i < 20; i++) await press(2); await press(2); await press(0); ok('careless', await p.isVisible('#careless'), true); ok('help offered', await p.isVisible('#care'), true); ok('help link', await p.getAttribute('#careLink', 'href'), /^https:\/\/www\.gamblingtherapy\.org/); ok('compared', await tx('#change'), 'Taken 25 Jan 2027. 25 points lower than last time.'); await shot('care');
    await p.fill('#planText', 'If <b>x</b>, then I stop.'); await p.click('#savePlan'); await tab('today'); ok('own plan is plain text', await tx('#planLine'), 'If <b>x</b>, then I stop.');
    await tab('progress'); await p.click('#wipe'); ok('asks again', await tx('#wipe'), 'Tap again to delete'); ok('nothing gone yet', (await read()).quiz.length, 2); await p.click('#wipe'); const gone = await read(); ok('all deleted', gone.quiz.length + Object.keys(gone.days).length + gone.plan, '0');
    await saved({ quiz: 'x', days: { bad: 1, '2027-01-25': { trades: 'no', post: { plan: 9 } } }, maxTrades: -1, plan: {} }); await go('2027-01-25T04:30:00Z'); ok('damaged data', await tx('#limitSum'), '3 trades, 2 losses, 15 min break');

    if (M === 'ext') { // the background script updates the icon and sends reminders
      const sw = c.serviceWorkers()[0] || (await c.waitForEvent('serviceworker')); const alarms = () => sw.evaluate(async () => (await chrome.alarms.getAll()).map((a) => a.name).sort().join()), put = (v) => sw.evaluate((v) => chrome.storage.local.set({ psychology: v }), v), icon = () => sw.evaluate(() => chrome.action.getBadgeText({})), wait = () => p.waitForTimeout(350);
      await put({}); await wait(); ok('quiet icon', (await icon()) + (await alarms()), ''); const now = Date.now(); await put({ cool: now + 600000 }); await wait(); ok('break on the icon', await icon(), /^(10|11)m$/); ok('break alarm', await alarms(), 'at-cool-' + (now + 600000) + ',badge');
      const key = await sw.evaluate(() => Psy.dayKey(Date.now(), 0)); await put({ days: { [key]: { trades: [[now, 'L'], [now, 'L']] } } }); await wait(); ok('stop on the icon', await icon(), 'STOP'); await put({ badge: false, days: { [key]: { trades: [[now, 'L'], [now, 'L']] } } }); await wait(); ok('icon off', await icon(), '');
      await put({ remind: true, plan: 'If a, then I b.' }); await wait(); const name1 = await alarms(); ok('reminder alarm', name1, /^at-(pre|post)-\d+$/);
      const sent = await sw.evaluate(async (n) => { const got = [], real = Date.now, t = Number(n.split('-')[2]); Object.defineProperty(chrome, 'notifications', { value: { create: async (i, o) => got.push(o.title) }, configurable: true, writable: true }); Date.now = () => t + 50; chrome.alarms.onAlarm.dispatch({ name: n }); await new Promise((r) => setTimeout(r, 300)); Date.now = real; return got; }, name1);
      ok('reminder text', sent.join(), /^(One-minute check before you trade|How did you trade today\?)$/); ok('next reminder', (await alarms()) !== name1 && /^at-/.test(await alarms()), true); await put({});
    } else {
      await saved({ cool: Date.parse('2027-01-06T04:45:00Z') }); await go('2027-01-06T04:44:59Z'); await p.evaluate(() => { window.seen = []; window.Notification = class { constructor(t) { window.seen.push(t); } static get permission() { return 'granted'; } }; }); await p.clock.setFixedTime(new Date('2027-01-06T04:45:01Z')); await p.waitForTimeout(1200); ok('break over, once', (await p.evaluate(() => window.seen)).join(), 'Your break is over');
      await p.goto(url.replace(/index\.html$/, '') + 'privacy.html'); ok('privacy', await tx('h1'), /Privacy policy/);
    }
    for (const w of [300, 320, 360, 400, 1366]) { await p.setViewportSize({ width: w, height: 700 }); await saved({ ...one, days, cool: Date.parse('2027-01-25T04:40:00Z') }); await go('2027-01-25T04:30:00Z'); for (const d of ['limits', 'reminders', 'based']) await p.click('#' + d + ' summary');
      for (const t of ['score', 'today', 'progress']) { await tab(t); ok('fits ' + w + ' ' + t, await p.evaluate(() => { const m = document.querySelector('main'), out = [...document.querySelectorAll('button, select, input, .area, .ask > span, .stats b, #state')].filter((e) => { const r = e.getBoundingClientRect(), box = (e.closest('.card, .drawer, .stats div, header, nav') || m).getBoundingClientRect(); return r.width && (r.right > box.right + 1 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1)); }).map((e) => e.id || e.textContent.slice(0, 20)); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth ? out.join() : 'scrolls sideways ' + out; }), ''); if (w === 320) await shot('320-' + t); } }
    ok('no errors', errs.join(' | '), '');
  } catch (e) { fail++; console.log(name, 'ERR', e.message.slice(0, 500)); }
  console.log(name, 'pass', pass, 'fail', fail);
  if (c) await c.close(); if (browser) await browser.close(); if (srv) srv.close(); if (prof) fs.rmSync(prof, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
