/* Puts your own monster's face on the toolbar, and sends one kind reminder if you asked for it. */
importScripts('content.js', 'engine.js');
const LATE = 2 * 36e5, HOUR = 36e5;
const load = async () => { const o = await chrome.storage.local.get([Life.KEY, Life.FACE]); return [Life.clean(o[Life.KEY]), o[Life.FACE]]; };
async function refresh(after) {
  const [s, face] = await load(), now = Date.now(), mood = s.born ? Life.mood(s, now) : '', f = face && face.seed === s.seed ? face[mood === 'sleep' ? 'sleep' : mood === 'hungry' || mood === 'sick' ? 'sad' : 'awake'] : null;
  if (f && s.born) {
    try { const n = face.size, raw = Uint8ClampedArray.from(atob(f), (c) => c.charCodeAt(0)); await chrome.action.setIcon({ imageData: new ImageData(raw, n, n) }); } catch { /* keep the normal icon */ }
    await chrome.action.setTitle({ title: s.name + (mood === 'sleep' ? ' is asleep. See you tomorrow.' : ' is here beside you.') });
    const o = Life.occasion(s, now); await chrome.action.setBadgeText({ text: o && s.seen !== o.id + Life.keyOf(now) ? '🎉' : '' }); await chrome.action.setBadgeBackgroundColor({ color: '#161B22' });
  } else { await chrome.action.setIcon({ path: { 16: 'icons/icon16.png', 32: 'icons/icon32.png', 48: 'icons/icon48.png' } }); await chrome.action.setBadgeText({ text: '' }); await chrome.action.setTitle({ title: 'Feed the Monster' }); }
  if (s.born) await chrome.alarms.create('face', { when: now + HOUR }); else await chrome.alarms.clear('face');
  const t = Life.nextAlert(s, after || now); if (t) await chrome.alarms.create('dinner', { when: t }); else await chrome.alarms.clear('dinner');
}
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== 'dinner') return refresh();
  const [s, face] = await load(), now = Date.now(), m = now - a.scheduledTime < LATE && s.born && s.remind ? Life.alertText(s, now) : null;
  if (m && chrome.notifications) await chrome.notifications.create('dinner', { type: 'basic', iconUrl: (face && face.seed === s.seed && face.big) || 'icons/icon128.png', title: m.title, message: m.body });
  await refresh(Math.max(now, a.scheduledTime));
});
chrome.storage.onChanged.addListener((ch, area) => { if (area !== 'local') return; if (ch[Life.KEY] || ch[Life.FACE]) refresh(); const p = ch[Life.SPOT]; if (p) { const a = Life.spot(p.oldValue), b = Life.spot(p.newValue); if (a.on !== b.on || a.where !== b.where) pages(); } });
chrome.runtime.onInstalled.addListener(() => { refresh(); pages(true); });
chrome.runtime.onStartup.addListener(() => { refresh(); pages(); });
chrome.permissions.onAdded.addListener(() => pages());
chrome.permissions.onRemoved.addListener(() => pages());

/* The monster on web pages. It is only added where the user said yes, both to us and to Chrome. */
const FILES = ['brand.js', 'content.js', 'engine.js', 'monster.js', 'float.js'];
let queue = Promise.resolve();
const pages = (again) => (queue = queue.then(() => settle(again)).catch(() => {}));
async function settle(again) {
  const spot = Life.spot((await chrome.storage.local.get(Life.SPOT))[Life.SPOT]), matches = Content.PLACES[spot.where], [now] = await chrome.scripting.getRegisteredContentScripts({ ids: ['monster'] });
  if (!spot.on || !(await chrome.permissions.contains({ origins: matches }))) { if (now) await chrome.scripting.unregisterContentScripts({ ids: ['monster'] }); return; }
  const same = now && [...now.matches].sort().join() === [...matches].sort().join(); if (same && !again) return;
  if (!same) { const script = { id: 'monster', matches, js: FILES, runAt: 'document_idle' }; await (now ? chrome.scripting.updateContentScripts([script]) : chrome.scripting.registerContentScripts([script])); }
  /* Pages that are already open get it too, without a reload. */
  for (const t of await chrome.tabs.query({ url: matches })) if (!t.discarded) chrome.scripting.executeScript({ target: { tabId: t.id }, files: FILES }).catch(() => {});
}
/* "Our story and settings" on a page opens the side panel. Must run at once, while the click still counts. */
chrome.runtime.onMessage.addListener((m, from) => { if (m && m.open === 'panel' && from.tab && chrome.sidePanel.open) chrome.sidePanel.open({ tabId: from.tab.id }).catch(() => {}); });
