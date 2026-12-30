# Feed the Monster

A furry 3D monster that grows when a trader keeps their own rules. It lives **on the page you are looking at**, in the browser toolbar, beside the chart, or on the website.

| Folder | What is inside |
|---|---|
| `extension/` | The Chrome extension. **Only edit this copy.** |
| `website/` | The same monster as a website. Made by `build.py`. |
| `pine/` | TradingView script: `chart_monster.pine` to publish, `chart_monster_branded.pine` to share yourself |
| `store/` | Chrome Web Store text and pictures |
| `tests/` | Automatic checks |

## Files in the extension

- `monster.js` draws the creature: body, fur, faces, festival clothes.
- `engine.js` is its life: days, growth, health, memory, celebrations.
- `content.js` holds everything it says, asks and finds. Change its words here.
- `float.js` is the monster on web pages: it stands on an edge, can be dragged, and opens a small card.
- `app.js` is the screen. `background.js` keeps its face on the toolbar.

## Try it

- **Extension:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/`.
- **TradingView:** paste `pine/chart_monster.pine` into the Pine Editor and add it to a chart.

TradingView does not allow website or company names in published scripts, so publish only the clean version.

## Let it live on your pages

Open the monster, then **Settings > Live on my pages**, and choose **Every website** or **Only chart sites**. Chrome asks you to allow it. Drag the monster to the left, right or bottom edge, and click it to feed it or talk.

It cannot appear on Chrome's own pages, the Chrome Web Store, or over other programs. It hides in full screen and in very small windows.

## Put it on your own website, without an extension

`website/widget/monster-widget.js` is one file. Add this line to any page:

```
<script src="https://YOUR-MONSTER-ADDRESS/widget/monster-widget.js" data-page="https://YOUR-MONSTER-ADDRESS/" defer></script>
```

`data-page` is where "Our story and settings" goes. To see it, open `/widget/` on the monster's website. Each visitor gets their own egg. A monster is kept per website address, so the one on `tradingmonsterai.com` and the one on another address are two different monsters, unless the widget file and the monster's page are both on the same address. If a visitor also has the extension, only the extension's monster shows.

## How it grows

- A **good day** is a day with every rule kept, or a weekday without a trade. Growth never goes backwards: 3 good days Cub, 10 Young monster, 30 Great monster, 75 Legend.
- Each rule changes one body part, and recent days count most, so it always heals.
- Check-ins in a row count honest answers, not perfect ones. Two missed weekdays a month are free.
- It never rewards profit or more trades, and it never makes the user feel guilty. Keep it that way when you add words.

## Once a year: festival dates

Moving festivals in `content.js` (`DAYS`) have dates for **2027 and 2028**. Before 2029, add the new year from an official calendar. Without a date, the monster simply does not mention that festival. Do not trust the browser's own Chinese calendar: it puts Lunar New Year 2027 one day late.

## After any change

```
python3 build.py
node --test tests/engine.test.js
node tests/float.js ext
node tests/float.js web
```

`build.py` rebuilds the website, the branded script and `feed-the-monster-extension.zip`. Add the website address once you have it: `python3 build.py https://your-address/`. More on-screen checks are in `tests/browser.js`; the top of each file shows how to run them.

## Put it online

- **Render:** New > Static Site, publish directory `feed-the-monster/website`, build command empty.
- **Chrome Web Store:** upload `feed-the-monster-extension.zip`, then use the text and pictures in `store/`. The privacy policy is at `/privacy.html` on the website.
