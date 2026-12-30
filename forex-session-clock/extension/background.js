/* Keeps the toolbar badge right and sends the alerts the user switched on, even when the clock is closed. */
importScripts('brand.js', 'markets.js', 'engine.js', 'text.js');
const LATE = 10 * Clock.MIN; // after sleep, an older alert is no longer useful
const settings = async () => (await chrome.storage.local.get('clock')).clock;
const market = (set) => Markets[set && set.sym] || Markets.EURUSD;

async function badge(set) {
  const now = Date.now(), b = Clock.badge(now), on = !set || set.badge !== false;
  const end = Clock.edges(Markets.EURUSD, now, now + 6 * Clock.DAY).find((t) => Clock.badge(t).text !== b.text);
  await chrome.action.setBadgeText({ text: on ? b.text : '' });
  if (b.color) { await chrome.action.setBadgeBackgroundColor({ color: b.color }); await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }); }
  await chrome.action.setTitle({ title: on && end ? b.title + ' until ' + ClockText.when(end, now, ClockText.zone(set), !set || set.h12 !== false) : 'Forex session clock' });
  if (on && end) await chrome.alarms.create('badge', { when: end }); else await chrome.alarms.clear('badge');
}
async function plan(after) {
  const set = await settings(), a = Clock.nextAlert(set, after || Date.now(), market(set));
  for (const x of await chrome.alarms.getAll()) if (x.name.startsWith('at-') && (!a || x.name !== 'at-' + a.fire)) await chrome.alarms.clear(x.name);
  if (a) await chrome.alarms.create('at-' + a.fire, { when: a.fire });
}
const refresh = async () => { await badge(await settings()); await plan(); };

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const set = await settings();
  if (alarm.name === 'badge') return badge(set);
  const fire = Number(alarm.name.slice(3)), a = Clock.nextAlert(set, fire - 1, market(set));
  if (a && a.fire === fire && Date.now() - fire < LATE && chrome.notifications) {
    const m = ClockText.alert(a, set);
    await chrome.notifications.create('clock-' + fire, { type: 'basic', iconUrl: 'icons/icon128.png', title: m.title, message: m.body });
  }
  await plan(Math.max(fire, Date.now()));
});
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.clock) refresh(); });
chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
