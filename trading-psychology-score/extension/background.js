/* Shows the break countdown on the toolbar icon and sends reminders, even when the page is closed. */
importScripts('content.js', 'engine.js');
const LATE = 30 * Psy.MIN; // an older reminder is no longer useful
const load = async () => Psy.clean((await chrome.storage.local.get(Psy.KEY))[Psy.KEY]);

async function refresh(after) {
  const s = await load(), now = Date.now(), b = Psy.badge(s, now), a = Psy.nextAlert(s, after || now);
  await chrome.action.setBadgeText({ text: s.badge ? b.text : '' });
  if (b.color) { await chrome.action.setBadgeBackgroundColor({ color: b.color }); await chrome.action.setBadgeTextColor({ color: '#FFFFFF' }); }
  /* A new trading day clears STOP, so the icon is checked again at least every hour while it shows. */
  if (b.text) await chrome.alarms.create('badge', { when: Math.max(b.next || now + 60 * Psy.MIN, now + 1000) }); else await chrome.alarms.clear('badge');
  for (const x of await chrome.alarms.getAll()) if (x.name.startsWith('at-') && (!a || x.name !== 'at-' + a.type + '-' + a.t)) await chrome.alarms.clear(x.name);
  if (a) await chrome.alarms.create('at-' + a.type + '-' + a.t, { when: a.t });
}
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'badge') return refresh();
  const [, type, t] = alarm.name.split('-'), s = await load(), a = { type, t: Number(t) }, m = Psy.alertText(s, a);
  if (m && Date.now() - a.t < LATE && chrome.notifications) await chrome.notifications.create('psy-' + t, { type: 'basic', iconUrl: 'icons/icon128.png', title: m.title, message: m.body });
  await refresh(Math.max(a.t, Date.now()));
});
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch[Psy.KEY]) refresh(); });
chrome.runtime.onInstalled.addListener(() => refresh());
chrome.runtime.onStartup.addListener(() => refresh());
