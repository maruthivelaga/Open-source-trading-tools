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
      prof = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-'));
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
    const go = async (t) => { await p.clock.setFixedTime(new Date(t)); await p.goto(url); await p.waitForFunction(() => document.querySelectorAll('#rows .line').length === 5); };
    const hero = async () => [await tx('#level'), await tx('#until')].join(' | ');

    await go('2027-01-06T14:10:00Z'); // Wednesday 7:40 pm in India
    ok('busy', await hero(), /^Busiest hours \| Until 10:30 pm \(2h 50m left\), then active\./); ok('now', await tx('#nowTime'), '7:40 pm'); ok('day', await tx('#day'), 'Wed 6 Jan');
    ok('rows', (await p.$$eval('#rows .line', (l) => l.map((x) => x.querySelector('b').textContent + ':' + x.querySelector('small').textContent + ':' + x.querySelector('em').textContent))).join(' / '), 'EURUSD::how busy / Sydney:1:10 am:opens in 5h 50m / Tokyo:11:10 pm:opens in 9h 50m / London:2:10 pm:closes in 2h 50m / New York:9:10 am:closes in 7h 50m');
    await shot('busy');
    await p.selectOption('#sym', 'US100'); ok('US100', await tx('#level'), 'Active'); ok('US100 best', await tx('#best'), /8:00 pm to 2:30 am, in 20m/);
    await p.selectOption('#sym', 'EURUSD');
    await p.locator('#slide').evaluate((n) => { n.value = '510'; n.dispatchEvent(new Event('input', { bubbles: true })); }); // 8:30 am
    ok('slide', await hero(), /^Usually quiet \| At 8:30 am: until 1:30 pm, then active/); ok('slide best', await tx('#best'), /6:30 pm to 10:30 pm\.$/); ok('live shown', await p.isVisible('#live'), true); await shot('planned');
    await p.click('#next'); ok('next day', await tx('#day'), 'Thu 7 Jan'); await p.click('#next'); await p.click('#next'); ok('saturday', await hero(), /^Closed \| Mon 11 Jan, 3:30 am\. Spreads are often wide/); ok('countdown', await tx('#opens'), 'Market opens in 1d 19h'); await shot('weekend');
    await p.click('#live'); ok('back', await tx('#level'), 'Busiest hours');
    await p.click('#settings summary'); await p.selectOption('#tz', 'America/New_York'); ok('tz', await hero(), /Until 12:00 pm/); await p.selectOption('#fmt', '24'); ok('24h', await tx('#nowTime'), '09:10'); await p.selectOption('#tz', 'Asia/Kathmandu').catch(() => p.selectOption('#tz', 'Asia/Katmandu')); ok('quarter-hour zone', await tx('#nowTime'), '19:55');
    await p.reload(); ok('saved', await tx('#nowTime'), '19:55'); await p.click('#settings summary'); await p.selectOption('#tz', ''); await p.selectOption('#fmt', '12');

    await p.evaluate(() => { navigator.clipboard && (navigator.clipboard.writeText = async (t) => { window.copied = t; }); });
    if (await p.evaluate(() => !!navigator.clipboard)) {
      await p.click('#copy'); ok('copy', await p.evaluate(() => window.copied), '🕐 Forex sessions, Wed 6 Jan (Asia/Calcutta time)\n• Tokyo: 5:30 am to 2:30 pm\n• London: 1:30 pm to 10:30 pm\n• New York: 6:30 pm to 3:30 am\n⭐ Busiest for EURUSD: 6:30 pm to 10:30 pm\n\nvia TradingMonsterAI.com'.replace('Asia/Calcutta', await p.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).replace('• Tokyo', '• Sydney: 1:30 am to 10:30 am\n• Tokyo'));
      await p.click('#copyDiscord'); ok('discord', await p.evaluate(() => window.copied), /London: <t:1799222400:t> to <t:1799254800:t>/);
    }
    if (await p.evaluate(() => !!navigator.clipboard)) { await p.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; }); await p.click('#copyPost'); ok('post', await p.evaluate(() => window.copied), /^🕐 Forex opens, Wed 6 Jan\nUTC\|EST\|GMT\|IST\|GST\n/); }
    // killzones and the opening bell
    await p.click('[data-view=zones]'); ok('zones', (await p.$$eval('#rows .line', (l) => l.map((x) => x.querySelector('b').textContent + ':' + x.querySelector('em').textContent))).join(' / '), 'EURUSD:how busy / Asian range:starts in 10h 50m / London open:starts in 16h 50m / New York open:ends in 50m / London close:starts in 50m');
    ok('bell', await tx('#bell'), '🔔 New York stock market opens 8:00 pm, in 20m.'); ok('bell line on every row', await p.$$eval('#rows s', (l) => l.length + ' ' + l[0].style.left), /^5 83\.33/); await shot('zones');
    await p.reload(); ok('view saved', await p.isVisible('#bell'), true); await p.click('[data-view=sessions]'); ok('bell hidden', await p.isVisible('#bell'), false);
    // range used
    await p.selectOption('#sym', 'XAUUSD'); await p.click('#range summary'); ok('range asks for average', await tx('#rMsg'), /TradingView indicator/);
    await p.fill('#rAvg', '180'); await p.fill('#rHigh', '2,667.00'); await p.fill('#rLow', '2650'); ok('range', await tx('#rMsg'), '170 of 180 pips: 94% of the average New York range is used. Be careful with breakout entries.'); ok('range bar drawn', await p.waitForTimeout(250).then(() => p.$eval('#rMeter i', (n) => { const r = n.getBoundingClientRect(), b = n.parentNode.getBoundingClientRect(); return r.height + ' ' + Math.round((r.width / b.width) * 100); })), '8 94'); await shot('range');
    await p.fill('#rLow', '2670'); ok('range reversed', await tx('#rMsg'), /high is below the low/); await p.fill('#rLow', '2640'); ok('range over', await tx('#rMsg'), /150%.*more than usual/);
    await p.fill('#rLow', 'abc'); ok('range junk', await tx('#rMsg'), /Now type the high and low/); await p.fill('#rLow', '2650');
    await p.selectOption('#sym', 'EURUSD'); ok('range per market', await p.inputValue('#rAvg') + await p.inputValue('#rHigh'), ''); await p.selectOption('#sym', 'XAUUSD'); ok('range kept', await p.inputValue('#rAvg') + '|' + await p.inputValue('#rHigh'), '180|2,667.00');
    ok('no dead button', await p.isVisible('#size'), false); await p.evaluate(() => { Brand.calculator = 'https://calc.example/x'; }); await p.fill('#rAvg', '165'); ok('size link', await p.getAttribute('#size', 'href'), 'https://calc.example/x?symbol=XAUUSD&range=16.5&session=New+York'); await shot('size');
    await go('2027-01-07T14:10:00Z'); ok('new day, new range', await p.inputValue('#rAvg') + '|' + await p.inputValue('#rHigh'), '165|'); await p.selectOption('#sym', 'EURUSD');
    await go('2027-01-09T12:00:00Z'); await p.selectOption('#sym', 'BTCUSD'); ok('crypto weekend', await tx('#level'), 'Usually quiet'); ok('crypto not closed', await p.isVisible('#opens'), false); await p.selectOption('#sym', 'EURUSD');
    await go('2027-03-10T14:10:00Z'); ok('clock change', await tx('#notices'), /from Mon 15 Mar, New York opens 1 hour earlier for you, at 5:30 pm/); await shot('change');
    await go('2026-12-31T14:00:00Z'); ok('new year', await tx('#notices'), /Fri 1 Jan: New Year's Day in Sydney, Tokyo, London, New York\. Forex is closed/); ok('events', await tx('#events'), /Forex closes for a holiday/); await shot('newyear');
    await go('2027-01-06T22:10:00Z'); ok('rollover', await hero(), /^Spreads often widen \| Until 4:30 am \(50m left\)/); await p.selectOption('#sym', 'XAUUSD'); ok('gold break', await tx('#why'), /one-hour break/); await shot('gold');
    await go('2028-02-02T12:00:00Z'); ok('unknown holidays', await tx('#notices'), /not listed yet for Sydney, Tokyo/);

    if (M === 'ext') { // alerts really fire from the background script
      const sw = c.serviceWorkers()[0] || (await c.waitForEvent('serviceworker')); const alarms = () => sw.evaluate(async () => (await chrome.alarms.getAll()).map((a) => a.name));
      await p.waitForTimeout(300); ok('only the badge alarm at first', (await alarms()).join(), 'badge');
      const icon = () => sw.evaluate(async () => [await chrome.action.getBadgeText({}), Clock.badge(Date.now()).text]); const i = await icon(); ok('badge shown', i[0], i[1]); ok('badge title', await sw.evaluate(() => chrome.action.getTitle({})), / until /);
      for (const [t, w] of [['2027-01-06T10:00Z', 'LDN'], ['2027-01-06T14:00Z', 'OVL'], ['2027-01-06T21:56Z', 'SPR'], ['2027-01-09T10:00Z', 'OFF']]) ok('badge ' + w, await sw.evaluate(async (t) => { const real = Date.now; Date.now = () => Date.parse(t); await badge({}); Date.now = real; return (await chrome.action.getBadgeText({})) + (await chrome.action.getBadgeBackgroundColor({})).join(); }, t), new RegExp('^' + w + '\\d'));
      await sw.evaluate(() => badge({ badge: false })); ok('badge off', (await icon())[0] + (await alarms()).length, '0');
      await p.evaluate(() => chrome.storage.local.set({ clock: { sym: 'EURUSD', tz: '', h12: true, alerts: { london: 1, overlap: 1 }, lead: 5, reset: 'prague' } })); await p.waitForTimeout(300);
      const a = (await alarms()).filter((x) => x !== 'badge'); ok('alarm set', a.length, 1);
      const want = await sw.evaluate(() => Clock.nextAlert({ alerts: { london: 1, overlap: 1 }, lead: 5 }, Date.now()).fire); ok('alarm time', a[0], 'at-' + want);
      const sent = await sw.evaluate(async () => { // move the clock to the alarm and let the real handler run
        const got = []; const { fire } = Clock.nextAlert({ alerts: { london: 1, overlap: 1 }, lead: 5 }, Date.now());
        const real = Date.now; const fake = { create: async (i, o) => got.push(o.title + ' | ' + o.message) }; const old = chrome.notifications;
        Object.defineProperty(chrome, 'notifications', { value: fake, configurable: true, writable: true }); Date.now = () => fire + 50;
        chrome.alarms.onAlarm.dispatch ? chrome.alarms.onAlarm.dispatch({ name: 'at-' + fire }) : 0; await new Promise((r) => setTimeout(r, 300)); Date.now = real;
        if (old) chrome.notifications = old; return got;
      });
      ok('alert text', sent.join(), /^(London opens|London and New York overlap starts) \(in 5m\) \| \d+:\d\d (am|pm)\./);
      const b = (await alarms()).filter((x) => x !== 'badge'); ok('next alarm', b.length === 1 && b[0] !== a[0], true);
    } else {
      await go('2027-01-06T07:58:00Z'); await p.click('#alerts summary'); await p.evaluate(() => { window.seen = []; window.Notification = class { constructor(t, o) { window.seen.push(t + ' | ' + o.body); } static get permission() { return 'granted'; } static async requestPermission() { return 'granted'; } }; });
      await p.evaluate(() => { const N = window.Notification; window.Notification = { permission: 'default', requestPermission: () => new Promise(() => {}) }; window.real = N; });
      await p.check('#al-tokyo'); ok('counted while the browser is still asking', await tx('#alertSum'), '1 on'); await p.uncheck('#al-tokyo'); await p.evaluate(() => { window.Notification = window.real; });
      await p.selectOption('#lead', '0'); await p.check('#al-london'); ok('alert on', await tx('#alertSum'), '1 on'); await p.clock.setFixedTime(new Date('2027-01-06T08:00:01Z')); await p.waitForTimeout(1300);
      ok('web alert once', (await p.evaluate(() => window.seen)).join(), 'London opens | 1:30 pm.'); await p.waitForTimeout(1100); ok('not twice', await p.evaluate(() => window.seen.length), 1); await shot('alerts');
      await p.goto(url.replace(/index\.html$/, '') + 'privacy.html'); ok('privacy', await tx('h1'), /Privacy policy/);
    }
    for (const w of [320, 360, 400, 1366]) { await p.setViewportSize({ width: w, height: 700 }); await go('2027-03-10T22:10:00Z'); for (const d of ['#alerts', '#settings', '#range']) await p.click(d + ' summary'); ok('fits ' + w, await p.evaluate(() => { const m = document.querySelector('main'); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth && [...document.querySelectorAll('.who em, .who b, #level, .btn, select, .events b')].every((e) => { const r = e.getBoundingClientRect(), box = (e.closest('.drawer, .hero, .line > *') || m).getBoundingClientRect(); return r.right <= box.right + 1; }); }), true); if (w === 320) await shot('320'); }
    ok('no errors', errs.join(' | '), '');
  } catch (e) { fail++; console.log(name, 'ERR', e.message.slice(0, 500)); }
  console.log(name, 'pass', pass, 'fail', fail);
  if (c) await c.close(); if (browser) await browser.close(); if (srv) srv.close(); if (prof) fs.rmSync(prof, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
