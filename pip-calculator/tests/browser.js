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
      prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-'));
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
    const go = async (t) => { await p.clock.setFixedTime(new Date(t)); await p.goto(url); await p.waitForFunction(() => document.querySelector('#value').textContent); };
    const saved = (v) => p.evaluate((v) => (window.chrome && chrome.storage && chrome.storage.local ? chrome.storage.local.set({ pips: v }) : localStorage.setItem('pips', JSON.stringify(v))), v);
    const read = () => p.evaluate(async () => (window.chrome && chrome.storage && chrome.storage.local ? (await chrome.storage.local.get('pips')).pips : JSON.parse(localStorage.getItem('pips'))));
    const hero = async () => [await tx('#state'), await tx('#stateText')].join(' | '), tab = (t) => p.click(`[data-tab=${t}]`);
    const say = (list, n, k) => p.click(`#${list} .ask:nth-child(${n}) .seg button:nth-child(${k})`);

    const val = () => tx('#value'), type = (id, v) => p.fill('#' + id, v), num = (id) => p.inputValue('#' + id), row = (k) => p.$$eval('#moves dt', (l, k) => { const d = l.find((x) => x.textContent.startsWith(k)); return d ? d.nextSibling.textContent : null; }, k);
    await go('2026-12-30T04:30:00Z');
    ok('first screen', await val(), '$10.00'); ok('lead', await tx('#lead'), '1 pip of EURUSD with 1 lot is worth'); ok('no size question on forex', await p.isVisible('#ask'), false); ok('no rate needed', await p.isVisible('#rateBox'), false); ok('digit', await tx('#price b'), '2'); await shot('first');
    ok('focus order starts at the market', await p.evaluate(() => document.querySelector('main select').id), 'sym'); ok('46+ markets', await p.$$eval('#sym option', (l) => l.length >= 46 && l.some((o) => /NAS100/.test(o.textContent))), true);
    await p.click('[data-lots="0.01"]'); ok('micro lot', await val(), '$0.10'); await type('lots', '0.001'); ok('tiny is not zero', await val(), '$0.01'); await type('lots', 'abc'); ok('bad lots', await val(), 'Enter your lots'); ok('bad table still fine', /NaN|Infinity/.test(await p.innerText('body')), false); await type('lots', '2'); ok('two lots', await val(), '$20.00');

    await p.selectOption('#sym', 'XAUUSD'); await type('lots', '1'); ok('gold', await val(), '$10.00'); ok('asks about gold', await tx('#askTitle'), 'What do you call 1 pip on XAUUSD?'); ok('sizes', (await p.$$eval('#sizes button', (l) => l.map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')))).join(), '0.01,0.10*,1'); ok('1 dollar', await row('Price moves by'), '$100.00'); await shot('gold');
    await type('from', '2650'); await type('to', '2653.3'); ok('count', await tx('#count'), '33 pips = +$330.00Profit. That is 330 points in MetaTrader.');
    await p.click('#sizes button:nth-child(1)'); ok('other pip', await val(), '$1.00'); ok('same money', await tx('#count'), '330 pips = +$330.00Profit. That is 330 points in MetaTrader.'); ok('1 dollar stays', await row('Price moves by'), '$100.00'); await p.click('#sizes button:nth-child(2)');
    await p.click('[data-dir="-1"]'); ok('sell', await tx('#count'), /^-33 pips = -\$330\.00Loss/); await shot('count'); await type('to', '0'); ok('bad price', await tx('#count'), 'Check both prices.'); await type('to', '');
    await type('pipsIn', '25'); ok('pips to money', await num('moneyIn'), '250.00'); await type('moneyIn', '100'); ok('money to pips', await num('pipsIn'), '10'); ok('move', await tx('#equalNote'), 'That is a price move of 1 with 1 lot.'); await p.click('[data-lots="0.1"]'); ok('follows lots', await num('pipsIn'), '100'); await type('moneyIn', '-50'); ok('loss', await num('pipsIn'), '-50'); await p.click('[data-lots="1"]');

    await p.selectOption('#acct', 'INR'); ok('estimate shown', (await tx('#rateLabel')) + ' ' + (await tx('#rateNote')), 'USDINR rate today Rate from 29 Dec 2026. Type today’s rate for an exact result.'); ok('rupees', await val(), '₹935.73'); await type('rate', '90'); ok('typed rate', await val(), '₹900.00'); ok('rate note', await tx('#rateNote'), 'Your rate, typed 30 Dec.'); await type('rate', '0'); ok('bad rate ignored', await val(), '₹900.00'); await p.click('h2 >> nth=0'); ok('bad rate put back', await num('rate'), '90'); await shot('rate');
    await go('2027-01-08T04:30:00Z'); ok('saved', (await val()) + (await num('acct')), '₹900.00INR'); ok('old rate', await tx('#rateNote'), 'You typed this more than a week ago. Update it.');
    await p.selectOption('#acct', 'USD'); await p.selectOption('#sym', 'USDJPY'); ok('yen', await val(), '$6.14'); await type('from', '150'); await type('to', '151'); ok('exit price', await tx('#count'), /^100 pips = \+\$662\.25Profit.*Converted at your exit price/);

    await p.selectOption('#sym', 'US100'); ok('points', await tx('#lead'), '1 point of US100 with 1 lot is worth'); ok('unsure', await tx('#trust'), /Brokers differ/); await p.click('#broker summary');
    await type('bLots', '0.5'); await type('bFrom', '21500'); await type('bTo', '21480'); await type('bMoney', '-100'); ok('broker found', await tx('#bMsg'), /lot is 10 .*10 times bigger/); await shot('broker'); await p.click('#bSave'); ok('broker used', (await val()) + (await tx('#trust')), /^\$10\.00✓ Lot size checked/); ok('stored', JSON.stringify((await read()).contract), '{"US100":10}');
    await p.reload(); await p.waitForFunction(() => document.querySelector('#value').textContent); ok('kept', await val(), '$10.00'); await p.click('#broker summary'); await p.click('#bReset'); ok('reset', await val(), '$1.00'); await type('contract', '25'); ok('by hand', await val(), '$25.00'); await p.click('#bReset');
    ok('table', (await p.$$eval('#table tr:nth-child(3) td', (l) => l.map((x) => x.textContent))).join('|'), '10|0.10|1.00|10.00');
    await p.click('#allBox summary'); await p.waitForSelector('#all button'); ok('all markets', await p.$$eval('#all button', (l) => l.length === document.querySelectorAll('#sym option').length), true); await shot('all'); await p.click('#all button >> text=XAUUSD'); ok('opens market', await num('sym'), 'XAUUSD');
    if (await p.evaluate(() => { if (!navigator.clipboard) return false; navigator.clipboard.writeText = async (t) => { window.copied = t; }; return true; })) { await type('from', '2650'); await type('to', '2640'); await p.click('#copy'); ok('copy', await p.evaluate(() => window.copied), '📏 XAUUSD, 1 lot\n• 1 pip (0.10) = $10.00\n• 1.00 price move = $100.00\n• Buy 2650 to 2640 = -100 pips, -$1,000.00\n\nvia TradingMonsterAI.com'); }

    for (const a of ['INR', 'JPY', 'AED', 'EUR']) for (const w of [320, 360, 400]) { await p.setViewportSize({ width: w, height: 700 }); await p.selectOption('#acct', a); await type('lots', '125.55'); await p.selectOption('#sym', 'XAUUSD'); if (await p.$eval('#broker', (d) => !d.open)) await p.click('#broker summary'); ok('fits ' + a + w, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.card, table')].every((e) => e.scrollWidth <= e.clientWidth + 1)), true); if (a === 'JPY' && w === 320) await shot('narrow'); }
    await saved({ sym: 5, rates: 'x', lots: {} }); await p.reload(); await p.waitForFunction(() => document.querySelector('#value').textContent); ok('damaged data', await val(), '$10.00');
    ok('names on every field', await p.$$eval('input,select', (l) => l.filter((e) => !e.labels.length || !e.labels[0].textContent.trim()).map((e) => e.id).join()), ''); ok('links', await p.$$eval('a[target=_blank]', (l) => l.every((a) => a.href.startsWith('https://tradingmonsterai.com/'))), true);
    if (M !== 'ext') { await p.goto(url.replace(/index\.html$/, '') + 'privacy.html'); ok('privacy', await tx('h1'), /Pip Calculator/); }
    ok('no errors', errs.join(' | '), '');
  } catch (e) { fail++; console.log(name, 'ERR', e.message.slice(0, 500)); }
  console.log(name, 'pass', pass, 'fail', fail);
  if (c) await c.close(); if (browser) await browser.close(); if (srv) srv.close(); if (prof) fs.rmSync(prof, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
