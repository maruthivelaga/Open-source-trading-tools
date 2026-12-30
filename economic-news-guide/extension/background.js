/* Keeps the toolbar countdown right and sends the alerts the user switched on, even when the guide is closed. */
importScripts('brand.js', 'markets.js', 'calendar.js', 'engine.js', 'text.js', 'settings.js');
const LATE = 10 * News.MIN; // after sleep, an older alert is no longer useful
const settings = async () => NewsSettings.clean((await chrome.storage.local.get(NewsSettings.KEY))[NewsSettings.KEY]);

async function badge(set) {
  const now = Date.now(), inst = Markets[set.sym], b = News.badge(inst, set, now), w = News.status(inst, set, now).window;
  await chrome.action.setBadgeText({ text: set.badge ? b.text : '' });
  if (b.color) { await chrome.action.setBadgeBackgroundColor({ color: b.color }); await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }); }
  await chrome.action.setTitle({ title: w ? set.sym + ': ' + NewsText.names(w.events) + ', ' + NewsText.when(w.events[0].t, now, NewsText.zone(set), set.h12 !== false) : 'Economic news guide' });
  await chrome.alarms.create('badge', { when: Math.max(b.next, now + 1000) });
}
async function plan(set, after) {
  const a = News.nextAlert(set, after || Date.now(), Markets[set.sym]);
  for (const x of await chrome.alarms.getAll()) if (x.name.startsWith('at-') && (!a || x.name !== 'at-' + a.fire)) await chrome.alarms.clear(x.name);
  if (a) await chrome.alarms.create('at-' + a.fire, { when: a.fire });
}
const refresh = async () => { const set = await settings(); await badge(set); await plan(set); };

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const set = await settings(), inst = Markets[set.sym];
  if (alarm.name === 'badge') return badge(set);
  const fire = Number(alarm.name.slice(3)), a = News.nextAlert(set, fire - 1, inst);
  if (a && a.fire === fire && Date.now() - fire < LATE && chrome.notifications) {
    const m = NewsText.alert(a, set, inst);
    await chrome.notifications.create('news-' + fire, { type: 'basic', iconUrl: 'icons/icon128.png', title: m.title, message: m.body });
  }
  await plan(set, Math.max(fire, Date.now()));
});
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch[NewsSettings.KEY]) refresh(); });
chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
