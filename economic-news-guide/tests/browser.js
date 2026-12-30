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
      prof = fs.mkdtempSync(path.join(os.tmpdir(), 'news-'));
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
    const go = async (t) => { await p.clock.setFixedTime(new Date(t)); await p.goto(url); await p.waitForFunction(() => document.querySelector('#state').textContent && document.querySelector('#tz').options.length > 5); };
    const hero = async () => [await tx('#state'), await tx('#nextup'), await tx('#until')].join(' | ');
    const saved = (v) => p.evaluate((v) => (window.chrome && chrome.storage && chrome.storage.local ? chrome.storage.local.set({ news: v }) : localStorage.setItem('news', JSON.stringify(v))), v);
    const verdict = async (s) => (await p.isVisible(s) ? (await tx(s + ' b')) + ' | ' + (await tx(s + ' p')) : 'hidden');

    await go('2027-01-08T10:00:00Z'); // US and Canada jobs day, 3:30 pm in India
    ok('hero', await hero(), 'Clear for now | US jobs report (NFP) | 7:00 pm, in 3h 30m'); ok('note', await tx('#note'), 'No-trade time: 6:55 pm to 7:05 pm.'); ok('guide follows the next release', await p.inputValue('#release'), 'NFP');
    ok('ways', (await tx('#wayUp')) + ' | ' + (await tx('#wayDown')), 'XAUUSD ↓ down | XAUUSD ↑ up'); await shot('start');
    await p.click('#reads button:nth-child(2)'); ok('unemployment is the other way round', (await tx('#wayUp')) + ' | ' + (await tx('#wayDown')), 'XAUUSD ↑ up | XAUUSD ↓ down'); await p.click('#reads button:nth-child(1)');
    ok('no verdict before numbers', await verdict('#verdict'), 'hidden'); await p.fill('#forecast', '180K'); await p.fill('#actual', '256');
    ok('verdict', await verdict('#verdict'), 'XAUUSD tends to go down at first | New jobs coming in above the forecast usually lifts the dollar and US interest rates, which weighs on gold.'); await shot('result');
    await p.fill('#actual', '180'); ok('in line', await verdict('#verdict'), /^Usually a smaller move/); await p.fill('#actual', 'soon'); ok('bad number', await verdict('#verdict'), /^Check both numbers/);
    await p.selectOption('#release', 'MINUTES'); ok('text release', (await verdict('#verdict')) + (await p.isVisible('#numbers')), /^No steady pattern.*false$/); await p.selectOption('#release', 'ECB'); ok('not affected', await tx('#wayUp'), 'Not directly affected'); ok('numbers cleared', await p.inputValue('#actual'), '');
    await p.selectOption('#sym', 'USDCAD'); ok('two at once', await hero(), /US jobs report \(NFP\) and Canada jobs report/); ok('clash', await tx('#note'), /first move can be mixed/); await p.selectOption('#sym', 'XAUUSD');

    const list = () => p.$$eval('#list h3, #list .ev', (l) => l.map((x) => (x.tagName === 'H3' ? '#' + x.textContent : x.querySelector('time').textContent + ' ' + x.querySelector('span').textContent + ' ' + x.querySelector('i').className)).join(' / '));
    ok('week', await list(), '#Today / 7:00 pm US jobs report (NFP) t3 / #Wed 13 Jan / 7:00 pm US inflation (CPI) t3 / 9:00 pm* US crude oil stocks (EIA) t2 / #Thu 14 Jan / 7:00 pm US producer prices (PPI) t2'.replace(' / 9:00 pm* US crude oil stocks (EIA) t2', ''));
    await p.click('[data-show="1"]'); ok('low shown', await list(), /weekly jobless claims t1/); await p.click('[data-mine="0"]'); ok('all markets', await list(), /Canada jobs report/); await p.click('[data-show="3"]'); ok('high only', await list(), /^(?!.*t2)/);
    await p.reload(); ok('filters saved', await p.$eval('[data-show="3"]', (b) => b.classList.contains('on')), true); await p.click('[data-mine="1"]'); await p.click('[data-show="2"]');
    await p.click('#list .ev >> nth=1'); ok('tap opens the guide', await p.inputValue('#release'), 'CPI');
    ok('first week', await p.isDisabled('#prev'), true); await p.click('#next'); ok('next week', await tx('#week'), 'Fri 15 Jan to Thu 21 Jan'); await p.click('#prev');

    // planned trade
    await p.fill('#entry', '2027-01-08T18:56'); ok('entry blocked', await verdict('#safe'), 'Do not enter then | US jobs report (NFP) at 7:00 pm is too close. The next clear time is 7:06 pm.'); await p.selectOption('#hold', '15'); await p.fill('#entry', '2027-01-08T18:45'); ok('exit blocked', await verdict('#safe'), /^Your exit is too close to news/);
    await p.selectOption('#hold', '60'); ok('news during trade', await verdict('#safe'), /^News comes out while you are in the trade \| US jobs report \(NFP\) at 7:00 pm\. Prices can jump/); await shot('check');
    await p.fill('#entry', '2027-01-08T20:00'); ok('clear', await verdict('#safe'), 'Clear of listed news | No listed news that matters for XAUUSD in this time.'); await p.fill('#entry', '2028-02-10T20:00'); ok('not sure', await verdict('#safe'), /^Not sure \| Nothing is listed, but dates this far ahead are missing for: US interest rate/); await p.fill('#entry', '2027-01-08T10:00'); ok('past', await verdict('#safe'), /in the past/);
    await p.selectOption('#sym', 'GBPUSD'); await p.fill('#entry', '2027-05-10T20:00'); ok('missing UK inflation', await verdict('#safe'), /^Not sure.*UK inflation \(CPI\)\./); await p.selectOption('#sym', 'XAUUSD');

    // rules
    await p.click('#rules summary'); await p.fill('#before', '30'); ok('custom rule', await tx('#note'), /6:30 pm to 7:05 pm/); await p.fill('#before', '999'); ok('too big ignored', await tx('#note'), /6:30 pm/); await p.locator('#before').blur(); ok('box repaired', await p.inputValue('#before'), '30');
    await p.click('[data-rule=ftmo]'); ok('ftmo', (await tx('#note')) + (await tx('#ruleSum')), /6:58 pm to 7:02 pm\.FTMO: 2 minutes/); await shot('ftmo'); await p.selectOption('#sym', 'BTCUSD'); ok('ftmo not affected', await hero(), "No news listed |  | Nothing on FTMO's restricted list affects BTCUSD.");
    await p.selectOption('#sym', 'XAUUSD'); await p.clock.setFixedTime(new Date('2027-01-08T13:29:00Z')); await p.reload(); await p.waitForTimeout(100); ok('stop', await hero(), 'No-trade time | US jobs report (NFP) | Comes out in 1m. Wait until after 7:02 pm.'); await shot('stop');
    await p.clock.setFixedTime(new Date('2027-01-08T13:31:00Z')); await p.reload(); await p.waitForTimeout(100); ok('just out', await hero(), /Came out at 7:00 pm\. Wait until after 7:02 pm/); ok('guide stays on what just came out', await p.inputValue('#release'), 'NFP'); await p.click('#rules summary'); await p.click('[data-rule=own]'); await p.fill('#before', '5');
    await go('2027-01-27T18:20:00Z'); ok('soon + press conference', (await hero()) + (await tx('#note')), /^News soon \| US interest rate \(Fed\) \| Thu 28 Jan, 12:30 am, in 40m.*press conference follows at 1:00 am/);

    // share
    await go('2027-01-08T10:00:00Z');
    if (await p.evaluate(() => { if (!navigator.clipboard) return false; navigator.clipboard.writeText = async (t) => { window.copied = t; }; return true; })) {
      const got = () => p.evaluate(() => window.copied);
      await p.click('#copy'); ok('copy', await got(), /^🗓️ News this week for XAUUSD \(Asia\/\w+ time\)\n\nFri 8 Jan\n🔴 7:00 pm US jobs report \(NFP\)\n[^]*via TradingMonsterAI\.com$/);
      await p.click('#copyDiscord'); ok('discord', await got(), /🔴 <t:1799415000:F> US jobs report/); await p.click('#copyPost'); ok('post', await got(), /Fri 8 Jan 13:30 \| 08:30 US jobs report\n/);
    }
    if (B !== 'webkit' || M !== 'file') { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#ics')]); const f = fs.readFileSync(await d.path(), 'utf8'); ok('calendar file', d.suggestedFilename() + f.split('BEGIN:VEVENT').length, 'news-2027-01-08.ics4'); }

    // own release, time zone, damaged data
    await p.click('#add summary'); await p.click('#ownAdd'); ok('name needed', await tx('#ownMsg'), 'Type a name first.'); await p.fill('#ownName', '<img src=x onerror=alert(1)> speech'); await p.fill('#ownTime', '2027-01-08T16:00'); await p.click('#ownAdd'); ok('own release', await hero(), 'News soon | <img src=x onerror=alert(1)> speech | 4:00 pm, in 30m'); ok('own is text only', await p.$$eval('main img', (l) => l.length), 0); await shot('own');
    await p.click('#ownList button'); ok('removed', await hero(), /^Clear for now \| US jobs/); await p.click('#settings summary'); await p.selectOption('#tz', 'America/New_York'); ok('tz', await hero(), /8:30 am/); await p.fill('#entry', '2027-01-08T08:29'); ok('typed time uses the chosen zone', await verdict('#safe'), /Do not enter then.*8:30 am/); await p.selectOption('#fmt', '24'); ok('24h', await tx('#nowTime'), '05:00');
    await saved({ sym: 'NOPE', tz: 4, own: 'x', before: 'a', min: 9 }); await p.reload(); await p.waitForTimeout(150); ok('damaged settings', await hero(), 'Clear for now | US jobs report (NFP) | 7:00 pm, in 3h 30m');
    await go('2027-04-10T10:00:00Z'); await p.selectOption('#sym', 'AUDUSD'); ok('not called clear', await tx('#state'), 'Some dates missing'); ok('gaps shown', await tx('#notice'), 'Dates are not listed yet for: Australia inflation (CPI), Australia jobs report, Australia growth (GDP). Check these yourself.'); await shot('gaps');
    await go('2027-08-01T10:00:00Z'); ok('old calendar', await tx('#notice'), /^These dates were checked on Tue 29 Dec 2026\. Update/); await p.click('#cover summary'); ok('cover', (await p.$$eval('#coverList li', (l) => l.length)) + (await tx('#coverList')), /^31.*Australia growth \(GDP\)no date yet.*New Zealand inflation \(CPI\)to 27 Jan 2027/); await saved({}); await go('2029-01-01T10:00:00Z'); ok('after the last date', await hero(), /^Some dates missing/);

    if (M === 'ext') { // the background script really updates the icon and sends alerts
      const sw = c.serviceWorkers()[0] || (await c.waitForEvent('serviceworker')); const alarms = () => sw.evaluate(async () => (await chrome.alarms.getAll()).map((a) => a.name).sort().join());
      await p.waitForTimeout(300); ok('only the badge alarm at first', await alarms(), 'badge');
      for (const [t, w] of [['2027-01-08T13:00:20Z', '25m'], ['2027-01-08T13:26Z', 'NEWS'], ['2027-01-08T08:00Z', '5h'], ['2027-01-09T10:00Z', '']]) ok('badge ' + w, await sw.evaluate(async (t) => { const real = Date.now; Date.now = () => Date.parse(t); await badge(NewsSettings.clean({})); Date.now = real; return chrome.action.getBadgeText({}); }, t), w);
      ok('icon title', await sw.evaluate(() => chrome.action.getTitle({})), /^XAUUSD: US inflation \(CPI\), /); ok('badge off', await sw.evaluate(async () => { await badge(NewsSettings.clean({ badge: false })); return chrome.action.getBadgeText({}); }), '');
      await p.evaluate(() => chrome.storage.local.set({ news: { sym: 'XAUUSD', alerts: true, lead: 15 } })); await p.waitForTimeout(300);
      const want = await sw.evaluate(() => News.nextAlert(NewsSettings.clean({ alerts: true, lead: 15 }), Date.now(), Markets.XAUUSD).fire); ok('alarm set', await alarms(), 'at-' + want + ',badge');
      const sent = await sw.evaluate(async (fire) => { const got = [], real = Date.now; Object.defineProperty(chrome, 'notifications', { value: { create: async (i, o) => got.push(o.title + ' | ' + o.message) }, configurable: true, writable: true }); Date.now = () => fire + 50; chrome.alarms.onAlarm.dispatch({ name: 'at-' + fire }); await new Promise((r) => setTimeout(r, 300)); Date.now = real; return got; }, want);
      ok('alert text', sent.join(), /^US .* in 15m \| \d+:\d\d (am|pm)\. Matters for XAUUSD\. No-trade time: /); ok('next alarm', /^at-\d+,badge$/.test(await alarms()) && !(await alarms()).includes(String(want)), true);
      await p.evaluate(() => chrome.storage.local.set({ news: { alerts: false } })); await p.waitForTimeout(300); ok('alerts off', await alarms(), 'badge');
    } else {
      await go('2027-01-08T13:14:00Z'); await p.click('#alerts summary'); await p.evaluate(() => { window.seen = []; window.Notification = class { constructor(t, o) { window.seen.push(t + ' | ' + o.body); } static get permission() { return 'granted'; } static async requestPermission() { return 'granted'; } }; });
      await p.check('#alertOn'); ok('alert on', await tx('#alertSum'), 'on'); await p.clock.setFixedTime(new Date('2027-01-08T13:15:01Z')); await p.waitForTimeout(1300);
      ok('web alert once', (await p.evaluate(() => window.seen)).join(), 'US jobs report (NFP) in 15m | 7:00 pm. Matters for XAUUSD. No-trade time: 6:55 pm to 7:05 pm.'); await p.waitForTimeout(1100); ok('not twice', await p.evaluate(() => window.seen.length), 1);
      await p.goto(url.replace(/index\.html$/, '') + 'privacy.html'); ok('privacy', await tx('h1'), /Privacy policy/);
    }
    for (const w of [300, 320, 360, 400, 1366]) { await p.setViewportSize({ width: w, height: 700 }); await go('2027-01-08T10:00:00Z'); for (const d of ['rules', 'alerts', 'add', 'cover', 'settings']) await p.click('#' + d + ' summary');
      ok('fits ' + w, await p.evaluate(() => { const m = document.querySelector('main'), out = [...document.querySelectorAll('.btn, select, input, .ev > *, .ways b, #state, .seg button')].filter((e) => { const r = e.getBoundingClientRect(), box = (e.closest('.drawer, .hero, .card, .seg, .ways > div') || m).getBoundingClientRect(); return r.width && (r.right > box.right + 1 || e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON'); }).map((e) => e.id || e.textContent.slice(0, 20)); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth ? out.join() : 'scrolls sideways ' + out; }), ''); if (w === 320) await shot('320'); }
    ok('no errors', errs.join(' | '), '');
  } catch (e) { fail++; console.log(name, 'ERR', e.message.slice(0, 500)); }
  console.log(name, 'pass', pass, 'fail', fail);
  if (c) await c.close(); if (browser) await browser.close(); if (srv) srv.close(); if (prof) fs.rmSync(prof, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
