/* TradingMonsterAI: the floating monster. Made by build.py. */
if (!window.MonsterWidget) {
window.MonsterWidget = { page: (document.currentScript && document.currentScript.dataset.page) || "" };
/* Your brand, in one place. The extension's own name is also in manifest.json. */
(function (root) {
  'use strict';
  root.Brand = {
    name: 'TradingMonsterAI',
    site: 'TradingMonsterAI.com',
    url: 'https://tradingmonsterai.com/'
  };
})(typeof self !== 'undefined' ? self : this);

/* Everything the monster says, asks, finds and celebrates. {me} is the monster's name, {you} is the trader's. */
(function (root) {
  'use strict';
  /* Each rule shapes one part of the body. */
  const RULES = [
    { id: 'calm', part: 'Eyes', rule: 'No revenge trades after a loss', good: 'clear', mid: 'a little tired', bad: 'red and sore' },
    { id: 'risk', part: 'Horns', rule: 'Risk no more than 1% on a trade', good: 'long and strong', mid: 'still growing', bad: 'short and dull' },
    { id: 'stop', part: 'Claws', rule: 'Always use a stop, never move it away', good: 'sharp', mid: 'fair', bad: 'worn down' },
    { id: 'limit', part: 'Belly', rule: 'Take no more than 3 trades a day', good: 'fit', mid: 'a bit full', bad: 'bloated from too many trades' },
    { id: 'plan', part: 'Fur', rule: 'Only take trades from my plan', good: 'shiny', mid: 'a bit rough', bad: 'messy and dull' }
  ];
  const URGES = [
    ['back', 'Win back a loss', 'The market does not know you lost. The next trade starts at zero.'], ['chase', 'Chase a move', 'That one has left. Another one comes tomorrow, and the day after.'],
    ['big', 'Trade bigger', 'If the trade is good, the normal size is enough.'], ['stop', 'Move my stop', 'You chose that stop when you were calm. Trust that you.'], ['bored', 'I am just bored', 'Being bored is free. A bored trade is not.']
  ];
  const FEEL = [['good', 'Rested'], ['tired', 'Tired'], ['stress', 'Stressed']];

  /* Small questions, one at a time. The answer comes back later in "back". */
  const ASK = [
    ['why', 'Why did you start trading?', ['Freedom', 'Family', 'Extra income', 'I love markets'], 'You told me you started for {a}. Is today’s plan good for that?', { Freedom: 'freedom', Family: 'your family', 'Extra income': 'extra income', 'I love markets': 'the love of markets' }],
    ['hard', 'What is hardest for you?', ['Waiting', 'Losing', 'Stopping', 'Fear of missing out'], 'You once said {a} is the hardest part. I am here for exactly that.', { Waiting: 'waiting', Losing: 'losing', Stopping: 'stopping', 'Fear of missing out': 'the fear of missing out' }],
    ['market', 'Which market is your favourite?', ['Gold', 'Forex', 'Indices', 'Crypto'], 'How is {a} treating you? Whatever it does, your rules stay the same.', { Gold: 'gold', Forex: 'forex', Indices: 'the index market', Crypto: 'crypto' }],
    ['relax', 'What do you do to relax?', ['Walk', 'Music', 'Sport', 'Family time'], 'I remember what helps you relax: {a}. Is there time for it today?', { Walk: 'a walk', Music: 'music', Sport: 'sport', 'Family time': 'family time' }],
    ['when', 'When do you trade best?', ['Morning', 'Afternoon', 'Evening', 'Not sure yet'], 'You told me about your best time to trade: {a}. The other hours can go without you.', { Morning: 'the morning', Afternoon: 'the afternoon', Evening: 'the evening', 'Not sure yet': 'still to be found' }],
    ['loss', 'After a loss, what helps you most?', ['A break', 'Talking', 'Writing it down', 'Sleep'], 'When a loss hurts, you said this helps: {a}. I will remind you when it matters.', { 'A break': 'a break', Talking: 'talking', 'Writing it down': 'writing it down', Sleep: 'sleep' }],
    ['drink', 'Coffee, tea or water?', ['Coffee', 'Tea', 'Water'], 'I put the kettle on in my dream. {a} for you, as always.', { Coffee: 'Coffee', Tea: 'Tea', Water: 'Water' }],
    ['proud', 'What are you most proud of?', ['I kept going', 'I learned a lot', 'I stay calm', 'I protect my money'], 'Remember what you are proud of: {a}. I am proud of it too.', { 'I kept going': 'you kept going', 'I learned a lot': 'you learned a lot', 'I stay calm': 'you stay calm', 'I protect my money': 'you protect your money' }],
    ['goal', 'What would make this a good month?', ['Keeping my rules', 'Smaller losses', 'Fewer trades', 'Passing a challenge'], 'Your goal, in your own words: {a}. Every check-in brings it closer.', { 'Keeping my rules': 'keeping your rules', 'Smaller losses': 'smaller losses', 'Fewer trades': 'fewer trades', 'Passing a challenge': 'passing a challenge' }],
    ['who', 'Who believes in you?', ['My family', 'My friends', 'Myself', 'Only you, monster'], 'I know who believes in you: {a}. That makes at least two of us.', { 'My family': 'your family', 'My friends': 'your friends', Myself: 'you do', 'Only you, monster': 'I do, twice as much' }]
  ];

  /* What it says. Three voices, so monsters differ: gentle, cheeky, wise. */
  const SAY = {
    morning: [['Good morning, {you}. One calm day is all we need.', 'I kept your chair warm.'], ['Morning, {you}! My breakfast is your good decisions.', 'I dreamed the market went sideways. Best nap ever.'], ['Good morning, {you}. The plan first, then the chart.', 'A quiet start is still a start.']],
    day: [['I am right here beside your chart.', 'How is it going, {you}?'], ['Psst. No setup, no trade. I am watching.', 'I can smell a revenge trade from here.'], ['Waiting is a position too.', 'The best traders I know are often doing nothing.']],
    evening: [['Tell me about your day when you are ready.', 'Good evening, {you}. How did we do?'], ['Dinner time! Did you save me some green candles?', 'I am hungry for the truth. Extra truth, please.'], ['The day is nearly done. Let us look at it together.', 'An honest look now makes tomorrow easier.']],
    night: [['It is late, {you}. The market will be there tomorrow.'], ['Even monsters sleep at this hour. Hint, hint.'], ['Late trades are often tired trades.']],
    weekend: [['The big markets are closed. Rest with me.', 'Weekend, {you}. Go and see some sky.'], ['Weekend! I plan to do nothing, very well.', 'No charts today. Tickle me instead.'], ['Rest is part of the work.', 'A closed market is a gift.']],
    radiant: [['I feel wonderful. You did that.'], ['Look at this fur! That is your discipline I am wearing.'], ['Strong rules, strong monster.']],
    uneasy: [['I feel a little off today. One good day will help.'], ['My tummy is funny. Too many red candles, I think.'], ['We slipped a little. It is only a slip.']],
    sick: [['I am not well, but I always get better with you.'], ['Bleh. I look how those trades felt.'], ['A hard stretch. We begin again with one rule.']],
    hungry: [['There you are, {you}! Shall we do today together?'], ['You are back! Quick, tell me everything.'], ['Welcome back. Today is a good day to begin again.']],
    away: [['I had a long, cosy sleep. I am so happy to see you, {you}.'], ['I slept so long I grew a dust hat. Hello again!'], ['Time away is allowed. You came back, and that is what counts.']],
    pet: [['Mmm. That is nice.', 'A little to the left.', 'Purrrr.', 'You have kind hands, {you}.'], ['Hee hee, that tickles!', 'Again! Again!', 'Careful, I might roll over.', 'This beats staring at charts.'], ['Ahh. Peace.', 'This moment is enough.', 'Breathe in. Good.', 'Calm hands make calm trades.']],
    nose: [['Boop!'], ['Hey! My nose!'], ['You found the button.']], belly: [['Hee hee!'], ['Not the belly! All right, the belly.'], ['Even the wise are ticklish.']],
    poke: [['Mmh? Good night, {you}...', 'Zzz... see you tomorrow...'], ['Five more minutes...', 'Zzz... sell the dream... zzz'], ['Zzz... rest, {you}...']],
    all: [['Every rule kept! Thank you, {you}.', 'All green. I can feel myself grow.'], ['A full plate of green candles! Best cook ever.', 'Yum. All of it. Seconds tomorrow?'], ['A day like this is worth more than a lucky win.', 'You kept your word. That is the whole game.']],
    some: [['Thank you for the truth. We will fix it together.', 'Honest days feed me too.'], ['Some green, some red. I have eaten worse.', 'The red one was spicy. Still, thanks for being honest.'], ['You saw it. That is where change begins.', 'One broken rule is a lesson, not a label.']],
    none0: [['A hard day. You still told me, and that is brave.'], ['Bleh. But you came back and said it. Respect.'], ['The lowest day is a good place to start.']],
    rest: [['No trades. You waited, and I grew.'], ['You did nothing, perfectly. I am impressed.'], ['The trade you do not take cannot hurt you.']],
    won: [['It passed. I am so proud of you.'], ['Ha! We beat it. My forehead is glowing.'], ['A feeling came, and it left. You stayed.']],
    gave: [['Thank you for telling me. Next time, call me a minute earlier.'], ['It happens. I still like you.'], ['You noticed it. Next time you will notice sooner.']],
    bye: [['Good night, {you}. Sleep well.'], ['Off to bed. No peeking at charts!'], ['The day is complete. Rest now.']]
  };

  /* Festivals. Fixed days use MM-DD. Moving days are listed by year: check and add new years in README.md. */
  const DAYS = [
    { id: 'newyear', name: 'New Year', group: 'world', on: '01-01', wear: ['party'], say: 'Happy New Year, {you}! A clean page for both of us.' },
    { id: 'halloween', name: 'Halloween', group: 'world', on: '10-31', wear: ['witch', 'lamps'], say: 'Happy Halloween! The only scary thing here is trading without a stop.' },
    { id: 'pongal', name: 'Makar Sankranti and Pongal', group: 'india', dates: ['2027-01-15', '2028-01-15'], wear: ['garland'], say: 'Happy Makar Sankranti and Pongal, {you}! May your harvest be good.' },
    { id: 'holi', name: 'Holi', group: 'india', dates: ['2027-03-22', '2028-03-11'], wear: ['powder'], say: 'Happy Holi, {you}! Look at my fur! Colours suit me.' },
    { id: 'ugadi', name: 'Ugadi and Gudi Padwa', group: 'india', dates: ['2027-04-07', '2028-03-27'], wear: ['garland'], say: 'Happy Ugadi and Gudi Padwa, {you}! Sweet and bitter, we take the year together.' },
    { id: 'rakhi', name: 'Raksha Bandhan', group: 'india', dates: ['2027-08-17', '2028-08-05'], wear: ['garland'], say: 'Happy Raksha Bandhan! I promise to protect you from revenge trades.' },
    { id: 'ganesh', name: 'Ganesh Chaturthi', group: 'india', dates: ['2027-09-04', '2028-08-23'], wear: ['garland', 'lamps'], say: 'Happy Ganesh Chaturthi, {you}! May every obstacle move aside.' },
    { id: 'dussehra', name: 'Dussehra', group: 'india', dates: ['2027-10-09', '2028-09-27'], wear: ['garland', 'lamps'], say: 'Happy Dussehra, {you}! Good habits win in the end.' },
    { id: 'diwali', name: 'Diwali', group: 'india', dates: ['2027-10-29', '2028-10-17'], wear: ['lamps', 'garland'], say: 'Happy Diwali, {you}! I lit these lamps for you and your family.' },
    { id: 'fitr', name: 'Eid al-Fitr', group: 'muslim', dates: ['2027-03-09', '2028-02-26'], days: 3, wear: ['lanterns'], say: 'Eid Mubarak, {you}! Peace and joy to you and your family.' },
    { id: 'adha', name: 'Eid al-Adha', group: 'muslim', dates: ['2027-05-16', '2028-05-05'], days: 3, wear: ['lanterns'], say: 'Eid Mubarak, {you}! I wish you a blessed day with the people you love.' },
    { id: 'easter', name: 'Easter', group: 'christian', dates: ['2027-03-28', '2028-04-16'], wear: ['eggs'], say: 'Happy Easter, {you}! I love eggs. I used to live in one.' },
    { id: 'christmas', name: 'Christmas', group: 'christian', on: '12-24', days: 2, wear: ['santa'], say: 'Merry Christmas, {you}! The best gift is a day away from the charts.' },
    { id: 'thanks', name: 'Thanksgiving (US)', group: 'us', dates: ['2027-11-25', '2028-11-23'], wear: ['garland'], say: 'Happy Thanksgiving! I am thankful for every honest day you gave me.' },
    { id: 'hanukkah', name: 'Hanukkah', group: 'jewish', dates: ['2027-12-24', '2028-12-12'], days: 9, wear: ['candles'], say: 'Happy Hanukkah, {you}! A little light goes a long way.' },
    { id: 'rosh', name: 'Rosh Hashanah', group: 'jewish', dates: ['2027-10-01', '2028-09-20'], days: 3, wear: ['party'], say: 'Shana tova, {you}! I wish you a sweet new year.' },
    { id: 'lunar', name: 'Lunar New Year', group: 'east', dates: ['2027-02-06', '2028-01-26'], days: 3, wear: ['redlanterns'], say: 'Happy Lunar New Year, {you}! Good health first, good trades second.' },
    { id: 'autumn', name: 'Mid-Autumn Festival', group: 'east', dates: ['2027-09-15', '2028-10-03'], wear: ['redlanterns', 'moon'], say: 'Happy Mid-Autumn Festival! Come and look at the moon with me.' }
  ];
  const GROUPS = [['world', 'New Year, Halloween'], ['india', 'Indian festivals'], ['muslim', 'Eid'], ['christian', 'Christmas, Easter'], ['east', 'Lunar New Year, Mid-Autumn'], ['jewish', 'Jewish holidays'], ['us', 'Thanksgiving']];
  const WEAR = { party: 'Party hat', santa: 'Santa hat', witch: 'Witch hat', garland: 'Flower garland', powder: 'Holi colours', lamps: 'Oil lamps', lanterns: 'Gold lanterns', redlanterns: 'Red lanterns', moon: 'Full moon', candles: 'Candles', eggs: 'Painted eggs' };

  /* Things it finds while it sleeps, from real market history. */
  const FINDS = [
    ['🌾', 'Rice ticket', 'Osaka, 1730. The Dojima rice market was officially approved. People there traded rice for future delivery.', 'Trading is old. So are its mistakes.'],
    ['🌷', 'Tulip bulb', 'The Netherlands, 1637. Prices for tulip bulbs rose wildly, then collapsed in February.', 'A price can rise only because it is rising. That ends.'],
    ['🍃', 'Buttonwood leaf', 'New York, 1792. 24 brokers signed the Buttonwood Agreement, the start of the New York Stock Exchange.', 'It began with a few people keeping the same rules.'],
    ['⛵', 'Ship’s share', 'Amsterdam, 1602. The Dutch East India Company sold shares to the public.', 'Many small parts can share one big risk.'],
    ['☕', 'Coffee cup', 'London, about 1700. Traders met at Jonathan’s Coffee House, a start of the London Stock Exchange.', 'Good company and a cup of something. Still a fine plan.'],
    ['🍎', 'Newton’s apple', 'London, 1720. The South Sea Company’s share price crashed. Isaac Newton is said to have lost a fortune.', 'Being clever does not protect you. Rules do.'],
    ['🕯️', 'Candle chart', 'Japan. Candlestick charts grew out of the rice trade. They are often credited to Munehisa Homma, a trader in the 1700s.', 'He studied feelings as well as prices.'],
    ['🌽', 'Ear of corn', 'Chicago, 1848. The Chicago Board of Trade opened so farmers and buyers could agree on prices.', 'Its first job was to lower risk, not to raise it.'],
    ['🎞️', 'Ticker tape', 'New York, 1867. The stock ticker printed prices on paper strips, almost live.', 'Faster prices never made anyone more patient.'],
    ['🌳', 'Banyan leaf', 'Mumbai, 1850s. Brokers met under a banyan tree. In 1875 they formed what is now the BSE.', 'Big trees grow slowly.'],
    ['📰', 'Old newspaper', 'New York, 1896. Charles Dow published his industrial average with 12 companies.', 'A simple measure, kept for years, tells a story.'],
    ['🪙', 'Lydian coin', 'Lydia, in today’s Türkiye, more than 2,500 years ago. Some of the first coins were made there.', 'Money changes shape. People do not.'],
    ['🗝️', 'Hotel key', 'Bretton Woods, 1944. 44 countries agreed to tie their currencies to the dollar.', 'Even the biggest plan needs review one day.'],
    ['🥇', 'Gold note', 'Washington, 15 August 1971. The US stopped swapping dollars for gold with other countries.', 'What “always” worked can stop on a Sunday evening.'],
    ['🐢', 'Turtle shell', 'Chicago, 1983. Richard Dennis taught beginners his trading rules and called them Turtles.', 'He wanted to prove that rules can be learned.'],
    ['📉', 'Torn chart', 'New York, 19 October 1987. The Dow fell 22.6% in one day.', 'This is why you use a stop and a small size.'],
    ['🐂', 'Bronze horn', 'New York, December 1989. An artist left a giant bronze bull near the stock exchange without asking.', 'Strength is nice. Permission from your plan is nicer.'],
    ['💷', 'Lost pound', 'London, 16 September 1992. Britain left the European exchange rate system after a day of heavy selling.', 'Even a government can lose to a trend.'],
    ['💶', 'First euro', 'Europe, 1 January 1999. The euro began on screens. Notes and coins came in 2002.', 'Big changes are often quiet at first.'],
    ['⚡', 'Lightning in a jar', 'New York, 6 May 2010. US shares crashed and mostly recovered within about half an hour.', 'Fast markets are not the place for new ideas.'],
    ['🍕', 'Pizza box', 'Florida, 22 May 2010. Someone paid 10,000 bitcoin for two pizzas.', 'Nobody knows the future. Not even with extra cheese.'],
    ['🏔️', 'Swiss stone', 'Zurich, 15 January 2015. Switzerland’s central bank dropped its limit on the franc, and the price jumped in minutes.', 'A stop loss can slip. Size is your real protection.'],
    ['🛢️', 'Empty barrel', 'New York, 20 April 2020. A US oil contract closed below zero, at minus $37.63.', '“It cannot go lower” is not a plan.'],
    ['🪞', 'Small mirror', 'Right here, today. You have checked in honestly many times.', 'The rarest thing in any market is a trader who looks.']
  ];
  const AGES = [[0, 'Egg'], [0, 'Hatchling'], [3, 'Cub'], [10, 'Young monster'], [30, 'Great monster'], [75, 'Legend']];
  /* Where the monster may stand on web pages. */
  const PLACES = { all: ['https://*/*', 'http://*/*'], charts: ['https://*.tradingview.com/*', 'https://*.ctrader.com/*', 'https://*.mql5.com/*', 'https://*.metatrader5.com/*', 'https://*.metatrader.app/*'] };
  const api = { PLACES, RULES, URGES, FEEL, ASK, SAY, DAYS, GROUPS, WEAR, FINDS, AGES };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Content = api;
})(typeof self !== 'undefined' ? self : this);

/* The monster's life: days, body, mood, memory. No screen code, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./content.js'));
  else root.Life = factory(root.Content);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const KEY = 'monster', FACE = 'monster-face', DAY = 864e5, SPARE = 2, LEARN = 0.22, NEED = 3;
  const pad = (n) => String(n).padStart(2, '0'), ids = C.RULES.map((r) => r.id), mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  /* Days are local calendar dates. A trading day can start later than midnight. */
  function keyOf(ms, start) { const d = new Date(ms); if (d.getHours() < (start || 0)) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  const num = (k) => Date.parse(k + 'T00:00:00Z') / DAY, name = (n) => new Date(n * DAY).toISOString().slice(0, 10), weekday = (n) => { const w = (n + 4) % 7; return w > 0 && w < 6; };
  const today = (s, now) => keyOf(now, s.start);

  /* ---------- one day ---------- */
  const fed = (d) => !!d && (d.none || !!d.kept);
  function score(d) { if (!fed(d)) return null; if (d.none) return 100; const v = Object.values(d.kept); return Math.round(mean(v) * 100); }
  const log = (s) => Object.keys(s.days).filter((k) => fed(s.days[k])).sort().map((k) => ({ key: k, ...s.days[k], score: score(s.days[k]) }));
  /* A weekend without trades is rest. It does no harm and adds no growth. */
  const counts = (d) => !d.none || weekday(num(d.key));
  const goodDays = (s) => log(s).filter((d) => d.score === 100 && counts(d)).length;

  /* ---------- body ---------- */
  function stage(s) { if (!s.born) return 0; const g = goodDays(s); let n = 1; C.AGES.forEach((a, i) => { if (i && g >= a[0]) n = i; }); return n; }
  function next(s) { const n = stage(s), a = C.AGES[n + 1]; return n && a ? { name: a[1], need: a[0] - goodDays(s), from: C.AGES[n][0], to: a[0] } : null; }
  /* Recent days matter most, so bad habits show soon and always heal. 0 to 1. */
  function part(s, id) { let v = 0.62; for (const d of log(s)) if (d.kept && id in d.kept) v += (d.kept[id] - v) * LEARN; return v; }
  function condition(s) { let v = 65; for (const d of log(s)) if (counts(d)) v += (d.score - v) * LEARN; return v; }
  const wins = (s) => Object.values(s.days).reduce((n, d) => n + (d.urges || []).filter((u) => u[2]).length, 0);
  function look(s) {
    const p = (id) => (s.rules.includes(id) ? part(s, id) : 0.7), w = wins(s);
    return { stage: stage(s), seed: s.seed, eyes: Math.min(1, p('calm') * 1.25), horns: p('risk'), claws: p('stop'), coat: Math.min(1, p('plan') * 1.3), belly: Math.max(0, Math.min(1, (0.58 - p('limit')) * 2)), gem: w ? Math.min(1, 0.25 + w * 0.05) : 0 };
  }
  const word = (r, v) => (v >= 0.75 ? r.good : v >= 0.45 ? r.mid : r.bad);

  /* ---------- time together ---------- */
  /* Weekdays that passed without a check-in, not counting today. */
  function missed(s, now) { if (!s.born) return 0; const t = num(today(s, now)), l = log(s), from = l.length ? num(l[l.length - 1].key) : num(keyOf(s.born, s.start)) - 1; let n = 0; for (let i = from + 1; i < t; i++) if (weekday(i)) n++; return n; }
  /* Check-ins in a row on weekdays. Two missed days a month are free. Broken rules do not break it: honesty counts. */
  function run(s, now) {
    if (!s.born) return { days: 0, spare: SPARE }; const t = num(today(s, now)), start = num(keyOf(s.born, s.start)), used = {}; let days = 0, i = fed(s.days[name(t)]) ? t : t - 1;
    for (; i >= start; i--) { const k = name(i), m = k.slice(0, 7); if (fed(s.days[k])) days++; else if (weekday(i)) { if ((used[m] || 0) >= SPARE) break; used[m] = (used[m] || 0) + 1; } }
    return { days, spare: SPARE - (used[name(t).slice(0, 7)] || 0) };
  }
  const age = (s, now) => (s.born ? num(keyOf(now)) - num(keyOf(s.born)) + 1 : 0);
  function mood(s, now) {
    if (fed(s.days[today(s, now)])) return 'sleep'; const m = missed(s, now), c = condition(s);
    return m >= 2 ? 'hungry' : c >= 82 ? 'radiant' : c >= 60 ? 'happy' : c >= 40 ? 'uneasy' : 'sick';
  }

  /* ---------- special days ---------- */
  function festival(s, now) {
    const t = num(keyOf(now));
    for (const f of C.DAYS) { if (!s.fest.includes(f.group)) continue; const y = Number(keyOf(now).slice(0, 4)); for (const k of f.on ? [y + '-' + f.on] : f.dates) if (t >= num(k) && t < num(k) + (f.days || 1)) return f; } return null;
  }
  function nextFestival(s, now) { for (let i = 1; i <= 120; i++) { const d = new Date(now); d.setDate(d.getDate() + i); const f = festival(s, d.getTime()); if (f && f !== festival(s, now)) return { ...f, in: i }; } return null; }
  /* The most special thing about today, or null. */
  function occasion(s, now) {
    if (!s.born) return null; const k = keyOf(now), a = age(s, now), b = keyOf(s.born);
    if (s.bday && k.slice(5) === (s.bday === '02-29' && new Date(Number(k.slice(0, 4)), 1, 29).getMonth() !== 1 ? '02-28' : s.bday)) return { id: 'you' + k.slice(0, 4), name: 'Your birthday', wear: ['party'], say: 'Happy birthday, {you}! Today is about you, not the market. I made a wish for you.' };
    if (a > 1 && k.slice(5) === b.slice(5)) { const y = Number(k.slice(0, 4)) - Number(b.slice(0, 4)); return { id: 'me' + y, name: 'Our anniversary', wear: ['party'], say: y === 1 ? 'It is my first birthday! One whole year with you, {you}.' : 'It is my birthday! ' + y + ' years with you, {you}.' }; }
    const f = festival(s, now); if (f) return f;
    if ([7, 30, 50, 100, 200, 300, 500, 1000].includes(a)) return { id: 'age' + a, name: 'Day ' + a, wear: ['party'], say: 'Day ' + a + ' together, {you}! ' + (a === 7 ? 'You are my favourite trader. I only know one, but still.' : 'I am glad it is you.') };
    return null;
  }
  /* Clothes from past celebrations stay in the wardrobe. */
  const wardrobe = (s) => Object.keys(C.WEAR).filter((w) => s.closet.includes(w));

  /* ---------- memory ---------- */
  const voice = (s) => (s.seed >>> 8) % 3;
  const hash = (t) => { let h = 7; for (const c of String(t)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; };
  const fill = (s, t) => (s.you ? t.replaceAll('{you}', s.you) : t.replace(/, \{you\}/g, '').replace(/\{you\} /g, '').replace(/\{you\}/g, 'friend')).replaceAll('{me}', s.name);
  const say = (s, kind, salt) => { const l = C.SAY[kind][voice(s)]; return fill(s, l[hash(salt) % l.length]); };
  /* One new question every second day at most. */
  function question(s, now) { const t = today(s, now), l = Object.values(s.answers).map((a) => num(a.k)), lastT = l.length ? Math.max(...l) : -9; if (!s.born || num(t) - lastT < 2) return null; return C.ASK.find((q) => !(q[0] in s.answers)) || null; }
  /* Something you told it, at least three days ago. */
  function memory(s, now) { const t = num(today(s, now)), l = C.ASK.filter((q) => s.answers[q[0]] && t - num(s.answers[q[0]].k) >= 3); if (!l.length) return null; const q = l[hash('m' + t) % l.length]; return fill(s, q[3].replace('{a}', q[4][s.answers[q[0]].a])); }
  /* What it noticed about you, only with enough days on both sides. */
  function insights(s) {
    const l = log(s).filter((d) => d.kept), out = [], g = (f) => { const v = l.filter((d) => d.feel === f).map((d) => d.score); return v.length >= NEED ? Math.round(mean(v)) : null; }, good = g('good');
    for (const [f, w] of [['tired', 'tired'], ['stress', 'stressed']]) { const b = g(f); if (good !== null && b !== null && good - b >= 10) out.push({ id: f, text: `On ${w} days you keep ${b}% of your rules. On rested days you keep ${good}%.` }); }
    const by = s.rules.map((id) => { const v = l.slice(-30).filter((d) => id in d.kept).map((d) => d.kept[id]); return { id, n: v.length, kept: v.reduce((a, b) => a + b, 0) }; }).filter((x) => x.n >= 5).sort((a, b) => a.kept / a.n - b.kept / b.n);
    if (by.length && by[0].kept < by[0].n) out.push({ id: 'weak', text: `“${text(s, by[0].id)}” is the rule you break most: kept on ${by[0].kept} of ${by[0].n} days.` });
    const wd = [1, 2, 3, 4, 5].map((w) => ({ w, v: l.filter((d) => (num(d.key) + 4) % 7 === w).map((d) => d.score) })).filter((x) => x.v.length >= NEED).map((x) => ({ w: x.w, m: mean(x.v) })).sort((a, b) => a.m - b.m);
    if (wd.length >= 3 && wd[wd.length - 1].m - wd[0].m >= 20) out.push({ id: 'day', text: `${['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][wd[0].w]} is your hardest day: ${Math.round(wd[0].m)}% of rules kept.` });
    const u = Object.values(s.days).flatMap((d) => d.urges || []); if (u.length >= 5) out.push({ id: 'urge', text: `You called me ${u.length} times when you wanted to break a rule. ${u.filter((x) => x[2]).length} times, the feeling passed.` });
    return out;
  }
  function recall(s, now, kind) { const l = Object.values(s.days).flatMap((d) => d.urges || []).filter((u) => u[1] === kind); return l.length >= 2 ? `You felt this ${l.length} times before. ${l.filter((u) => u[2]).length} times you let it pass.` : ''; }
  /* What it says when you open it, the most special thing first. */
  function greet(s, now) {
    const o = occasion(s, now), k = today(s, now), h = new Date(now).getHours(), m = missed(s, now), md = mood(s, now), we = !weekday(num(keyOf(now)));
    if (o) return fill(s, o.say); if (md === 'sleep') return say(s, 'bye', k); if (m >= 6) return say(s, 'away', k); if (m >= 2) return say(s, 'hungry', k);
    const pick = hash('g' + k + Math.floor(h / 6)) % 5, mem = memory(s, now), ins = insights(s); if (pick === 0 && mem) return mem; if (pick === 1 && ins.length) return ins[hash(k) % ins.length].text; if (h >= 23 || h < 4) return say(s, 'night', k); if (we) return say(s, 'weekend', k); if ((md === 'radiant' && pick === 2) || md === 'uneasy' || md === 'sick') return say(s, md, k); return say(s, h < 11 ? 'morning' : h < 17 ? 'day' : 'evening', k + h);
  }
  const text = (s, id) => s.text[id] || C.RULES.find((r) => r.id === id).rule;
  /* Every third check-in it brings something back from its dreams. */
  const finds = (s) => Math.min(C.FINDS.length, Math.floor(log(s).length / 3));

  /* ---------- the story so far ---------- */
  /* Your discipline as candles: open is yesterday, close is today, and a long lower wick is a temptation you beat. */
  function candles(s) { let v = 65; return log(s).filter(counts).map((d) => { const o = v; v += (d.score - v) * LEARN; const w = (d.urges || []).filter((u) => u[2]).length; return { key: d.key, open: o, close: v, high: Math.min(100, Math.max(o, v) + 1.5), low: Math.max(0, Math.min(o, v) - 1.5 - w * 5), wins: w }; }); }
  /* A letter about the last full month, when there is enough to say. */
  function letter(s, now) {
    const d = new Date(now), p = new Date(d.getFullYear(), d.getMonth() - 1, 1), m = p.getFullYear() + '-' + pad(p.getMonth() + 1), l = log(s).filter((x) => x.key.startsWith(m)); if (l.length < 5) return null;
    const kept = l.filter((x) => x.kept), all = l.filter((x) => x.score === 100).length, rest = l.filter((x) => x.none).length, u = Object.keys(s.days).filter((k) => k.startsWith(m)).flatMap((k) => s.days[k].urges || []), r = s.rules.map((id) => ({ id, v: mean(kept.filter((x) => id in x.kept).map((x) => x.kept[id])) })).filter((x) => x.v >= 0).sort((a, b) => b.v - a.v), out = [`You checked in on ${l.length} days, and on ${all} of them every rule was kept.`];
    if (rest) out.push(rest === 1 ? 'On one day you did not trade at all. I liked that day.' : `On ${rest} days you did not trade at all. I liked those days.`); if (u.length) out.push(`You called me ${u.length === 1 ? 'once' : u.length + ' times'} when it was hard, and ${u.filter((x) => x[2]).length === u.length ? 'the feeling passed every time' : u.filter((x) => x[2]).length + ' of those times it passed'}.`);
    if (r.length > 1 && r[0].v > r[r.length - 1].v) out.push(`Your strongest rule was “${text(s, r[0].id)}”. This month, let us work on “${text(s, r[r.length - 1].id)}”.`); else if (r.length && r[0].v === 1) out.push('You kept every single rule. I have nothing to add, only a hug.');
    return { id: m, title: p.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), lines: out };
  }

  /* ---------- reminder ---------- */
  function nextAlert(s, after) {
    if (!s.born || !s.remind) return null; const [h, m] = s.remindAt.split(':').map(Number);
    for (let i = 0; i < 9; i++) { const d = new Date(after); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); if (d.getTime() > after && (weekday(num(keyOf(d.getTime()))) || occasion(s, d.getTime()))) return d.getTime(); } return null;
  }
  function alertText(s, t) { const o = occasion(s, t); if (o && s.seen !== o.id + keyOf(t)) return { title: s.name + ' has something for you', body: fill(s, o.say) }; if (fed(s.days[today(s, t)]) || !weekday(num(keyOf(t)))) return null; return { title: 'How was your day?', body: s.name + ' is ready for dinner. It takes about 20 seconds.' }; }

  /* ---------- saved data ---------- */
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}]/g, '').trim().slice(0, n) : ''), ms = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 8e15, list = (v) => (Array.isArray(v) ? v : []);
  const real = (k) => /^\d{4}-\d\d-\d\d$/.test(k) && !Number.isNaN(num(k)) && name(num(k)) === k;
  /* Everything read from storage or a backup passes through here, so damaged data cannot break it. */
  function clean(v) {
    const o = obj(v), days = {}; for (const k of Object.keys(obj(o.days)).filter(real).sort().slice(-1500)) {
      const d = obj(o.days[k]), kept = Object.fromEntries(ids.filter((i) => obj(d.kept)[i] === 0 || obj(d.kept)[i] === 1).map((i) => [i, d.kept[i]])), x = {}; if (d.none === true) x.none = true; else if (Object.keys(kept).length) x.kept = kept;
      const u = list(d.urges).filter((u) => Array.isArray(u) && ms(u[0]) && C.URGES.some((z) => z[0] === u[1])).slice(0, 50).map((u) => [u[0], u[1], !!u[2]]); if (u.length) x.urges = u; if (C.FEEL.some((f) => f[0] === d.feel)) x.feel = d.feel; const n = str(d.note, 300); if (n) x.note = n; if (Object.keys(x).length) days[k] = x;
    }
    const rules = ids.filter((i) => list(o.rules).includes(i)), answers = {}; for (const q of C.ASK) { const a = obj(obj(o.answers)[q[0]]); if (q[2].includes(a.a) && real(String(a.k))) answers[q[0]] = { a: a.a, k: a.k }; }
    return { born: ms(o.born) ? o.born : 0, seed: Number.isInteger(o.seed) && o.seed > 0 && o.seed <= 0xffffffff ? o.seed : 0, name: str(o.name, 16) || 'Goldie', you: str(o.you, 20), rules: rules.length ? rules : ids.slice(), text: Object.fromEntries(ids.map((i) => [i, str(obj(o.text)[i], 80)]).filter((x) => x[1])), days, answers,
      fest: Array.isArray(o.fest) ? C.GROUPS.map((g) => g[0]).filter((g) => o.fest.includes(g)) : ['world'], bday: typeof o.bday === 'string' && /^\d\d-\d\d$/.test(o.bday) && real('2024-' + o.bday) ? o.bday : '', closet: Object.keys(C.WEAR).filter((w) => list(o.closet).includes(w)), wear: Object.keys(C.WEAR).includes(o.wear) ? o.wear : '', seen: str(o.seen, 40), found: Number.isInteger(o.found) && o.found >= 0 ? Math.min(o.found, C.FINDS.length) : 0, fresh: real(String(o.fresh)) ? o.fresh : '', grown: Number.isInteger(o.grown) && o.grown > 0 && o.grown < 6 ? o.grown : 1, read: str(o.read, 10),
      start: Number.isInteger(o.start) && o.start >= 0 && o.start < 24 ? o.start : 0, remind: o.remind === true, remindAt: /^([01]\d|2[0-3]):[0-5]\d$/.test(o.remindAt) ? o.remindAt : '19:00', sound: o.sound === true };
  }
  /* Its place on web pages: which sites, which edge, how big, and where it must stay away. */
  const SPOT = 'monster-spot';
  function spot(v) { const o = obj(v), l = Array.isArray(o.off) ? o.off.filter((x) => typeof x === 'string' && x.length < 254) : []; return { on: o.on === true, asked: o.asked === true, where: o.where === 'charts' ? 'charts' : 'all', edge: ['left', 'right', 'bottom'].includes(o.edge) ? o.edge : 'right', at: typeof o.at === 'number' && o.at >= 0 && o.at <= 1 ? o.at : .72, size: ['S', 'M', 'L'].includes(o.size) ? o.size : 'M', off: [...new Set(l)].slice(-200), until: real(String(o.until)) ? o.until : '', hello: str(o.hello, 11) }; }
  return { KEY, FACE, SPOT, spot, keyOf, today, num, name, weekday, fed, score, log, goodDays, stage, next, part, condition, wins, look, word, missed, run, age, mood, festival, nextFestival, occasion, wardrobe, voice, say, fill, question, memory, insights, recall, greet, text, finds, candles, letter, nextAlert, alertText, clean };
});

/* The living monster: a real-time 3D creature with fur, drawn with WebGL2. No libraries, no pictures.
 * The body is built from a smooth shape (surface nets), and the fur is many thin layers over it. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

  /* ---------- what makes each monster different ---------- */
  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const COATS = [ // main fur, belly and face, tips
    ['Gold', [.80, .42, .06], [1, .78, .38], [1, .80, .32]], ['Obsidian', [.05, .055, .075], [.62, .36, .09], [.85, .52, .12]], ['Copper', [.55, .17, .05], [.95, .62, .36], [1, .55, .22]],
    ['Ivory', [.80, .70, .54], [1, .93, .80], [1, .86, .55]], ['Storm', [.13, .20, .30], [.66, .74, .80], [.80, .68, .38]], ['Jade', [.04, .27, .20], [.70, .82, .50], [.75, .80, .30]], ['Plum', [.24, .07, .26], [.88, .58, .52], [.95, .62, .30]], ['Smoke', [.24, .22, .21], [.82, .74, .64], [1, .70, .26]]
  ];
  const EYES = [['amber', [1, .55, .05]], ['green', [.25, .75, .25]], ['ice blue', [.25, .65, .95]], ['violet', [.62, .38, .95]], ['copper', [.85, .32, .10]]];
  const MARKS = ['plain', 'striped', 'spotted', 'dark-backed'], HORNS = ['curved', 'ram', 'straight'];
  function dna(seed) {
    const r = random(seed), coat = Math.floor(r() * COATS.length), eye = Math.floor(r() * EYES.length), mark = Math.floor(r() * MARKS.length), horn = Math.floor(r() * HORNS.length), shift = () => (r() - .5) * .16;
    const s = [shift(), shift(), shift()], tint = (c) => c.map((v, i) => clamp(v * (1 + s[i]), 0, 1));
    return { coat, eye, mark, horn, main: tint(COATS[coat][1]), belly: tint(COATS[coat][2]), tip: tint(COATS[coat][3]), iris: EYES[eye][1], freq: 5 + r() * 4, phase: r() * 50, wide: .94 + r() * .12, ear: .8 + r() * .5, eyes: .92 + r() * .16, curl: .85 + r() * .3,
      words: COATS[coat][0] + ', ' + MARKS[mark] + ', ' + EYES[eye][0] + ' eyes, ' + HORNS[horn] + ' horns' };
  }

  /* ---------- body shape by age ---------- */
  const AGES = [null, // 0 is the egg
    { head: .60, headY: .22, belly: .47, bellyY: -.42, arm: .30, armR: .115, foot: .8, eye: .235, eyeX: .235, eyeY: .27, horn: .16, fur: .115, tail: 0, scale: .84 },
    { head: .60, headY: .30, belly: .54, bellyY: -.38, arm: .42, armR: .13, foot: .9, eye: .215, eyeX: .23, eyeY: .37, horn: .30, fur: .13, tail: 0, scale: .92 },
    { head: .59, headY: .38, belly: .58, bellyY: -.34, arm: .55, armR: .145, foot: 1, eye: .195, eyeX: .222, eyeY: .46, horn: .46, fur: .145, tail: .5, scale: .95 },
    { head: .60, headY: .43, belly: .65, bellyY: -.30, arm: .66, armR: .17, foot: 1.12, eye: .182, eyeX: .218, eyeY: .52, horn: .64, fur: .165, tail: .8, scale: .94 },
    { head: .62, headY: .47, belly: .69, bellyY: -.28, arm: .74, armR: .19, foot: 1.2, eye: .178, eyeX: .218, eyeY: .56, horn: .88, fur: .20, tail: 1, scale: .90 }];

  const len = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const cap = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(px - bx * t, py - by * t, pz - bz * t) - mix(r0, r1, t); };
  const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = len(a, b, d); return (k - 1) * Math.min(r[0], r[1], r[2]); };
  function shape(A, d, fat) {
    const bw = A.belly * d.wide * (1 + fat * .24), sh = [A.belly * .92, mix(A.bellyY, A.headY, .42), .10], hand = [sh[0] + A.arm * .40, sh[1] - A.arm * .92, .30], floor = -1.02, foot = [.30 * (.85 + A.belly * .3), floor + .13, .16];
    const ear0 = [A.head * .62, A.headY + A.head * .62, -.04], ear1 = [A.head * .62 + .20 * d.ear, A.headY + A.head * .62 + .30 * d.ear, -.10];
    const f = (x0, y, z) => {
      const x = Math.abs(x0);
      let v = smin(ell(x, y, z, [0, A.headY, 0], [A.head * 1.06, A.head * .95, A.head * .92]), ell(x, y, z, [0, A.bellyY, .02 + fat * .07], [bw, A.belly * 1.02, A.belly * .92 * (1 + fat * .30)]), .42);
      v = smin(v, cap(x, y, z, sh, hand, A.armR * 1.05, A.armR), .13);
      v = smin(v, ell(x, y, z, foot, [.21 * A.foot, .13 * A.foot, .30 * A.foot]), .12);
      v = smin(v, cap(x, y, z, ear0, ear1, .13, .055), .12);
      v = smin(v, len(x - A.head * .52, y - (A.headY - A.head * .30), z - A.head * .52) - A.head * .34, .22); // cheeks
      if (A.tail) v = smin(v, cap(x0, y, z, [.1, -.72, -.5], [.55 + A.tail * .35, -.62 + A.tail * .25, -.75], .15, .10), .14);
      return v;
    };
    return { f, sh, hand, foot, floor };
  }

  /* Smooth surface around the shape (naive surface nets). */
  function mesh(f, h) {
    const lo = [-1.5, -1.25, -1.15], n = [Math.ceil(3 / h), Math.ceil(2.95 / h), Math.ceil(2.3 / h)], [X, Y, Z] = n.map((v) => v + 1), g = new Float32Array(X * Y * Z), at = (i, j, k) => i + X * (j + Y * k);
    for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) g[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    const id = new Int32Array(X * Y * Z).fill(-1), P = [], T = [];
    for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
      let sx = 0, sy = 0, sz = 0, c = 0; const v = [];
      for (let q = 0; q < 8; q++) v[q] = g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
      for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) { if (a & b) continue; const u = v[a], w = v[a | b]; if ((u < 0) === (w < 0)) continue; const t = u / (u - w); sx += (a & 1) + (b === 1 ? t : 0); sy += ((a >> 1) & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); c++; }
      if (c) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h); }
    }
    for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
      const s = g[at(i, j, k)] < 0;
      const quad = (a, b, c, d, flip) => (flip ? T.push(a, c, b, a, d, c) : T.push(a, b, c, a, c, d));
      if (s !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
      if (s !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
      if (s !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
    }
    return { P, T };
  }

  /* ---------- shaders ---------- */
  const POSE = `
uniform mat4 VP; uniform vec2 look; uniform float time, breath, armUp, squash, neck, lean, scale; uniform vec3 sh;
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 pose(vec3 p, float arm) {
  float w = abs(arm), s = sign(arm); vec3 c = vec3(s * sh.x, sh.yz);
  if (w > 0.) { vec3 q = p - c; q.xy = rot(q.xy, s * armUp * w); q.yz = rot(q.yz, -armUp * .35 * w); p = c + q; }
  float h = smoothstep(neck - .45, neck + .30, p.y) * (1. - w); vec3 q = p - vec3(0., neck, 0.);
  q.xz = rot(q.xz, -look.x * h); q.yz = rot(q.yz, -look.y * h); q.xy = rot(q.xy, lean * h); p = q + vec3(0., neck, 0.);
  p.xz *= 1. + breath * .045 * exp(-pow((p.y + .30) / .5, 2.)); p.y += breath * .018 * smoothstep(-.9, .3, p.y);
  p.y = (p.y + 1.02) * squash - 1.02; p.xz /= sqrt(squash); p.x += sin(time * .8) * .012 * (p.y + 1.02);
  return vec3(p.x * scale, (p.y + 1.02) * scale - 1.02, p.z * scale);
}`;
  const LIGHT = `
const vec3 KEY = normalize(vec3(-.55, .75, .65)), RIM = normalize(vec3(.75, .45, -.75)), RIM2 = normalize(vec3(-.8, .3, -.7));
vec3 tone(vec3 c) { c *= 1.12; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
  const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
  const FUR_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aX; // length, arm, shade, face
uniform float shells, fur, messy; uniform vec4 touch; uniform vec2 brush;
out vec3 vB, vN, vW, vH; out float vL, vA, vF, vK;` + POSE + `
float wob(vec3 p) { return sin(p.x * 7. + time * 1.3) * sin(p.y * 5. - time * .9) + sin(p.z * 9. + time * 1.7) * .5; }
void main() {
  float l = float(gl_InstanceID) / max(1., shells - 1.); vec3 p = pose(aP, aX.y), n = normalize(pose(aP + aN * .02, aX.y) - p);
  float len = fur * aX.x; vec3 comb = vec3(aP.x * .25, -.95, .10) + vec3(wob(aP) * .09, 0., wob(aP.zxy) * .06);
  comb += (vec3(sin(aP.y * 31. + aP.x * 17.), sin(aP.z * 23. + aP.y * 13.), sin(aP.x * 29.)) * .8) * messy;
  float t = exp(-dot(aP.xy - touch.xy, aP.xy - touch.xy) * 14.) * step(0., aP.z) * touch.z; comb += vec3(brush, -.2) * t * 2.4;
  vec3 tang = comb - n * dot(comb, n); vec3 q = p + (n * l * (1. - .22 * l) + tang * l * l * .62) * len * scale * (1. - t * .35);
  vH = normalize(n * (1. - .44 * l) + tang * 1.24 * l); vB = aP; vN = n; vW = q; vL = l; vA = aX.z; vF = aX.w; vK = aX.x; gl_Position = VP * vec4(q, 1.);
}`;
  const FUR_F = HEAD + `in vec3 vB, vN, vW, vH; in float vL, vA, vF, vK; out vec4 o;
uniform vec3 cMain, cBelly, cTip, cam; uniform float cut, gloss, messy, powder, mark, freq, phase, density, sick, fur, neck, headY; uniform vec4 mouth; uniform vec2 mouth2; uniform vec3 eyeP;` + LIGHT + `
void main() {
  vec3 q = vB; float front = smoothstep(-.05, .25, vB.z);
  // mouth: drawn on the skin, with the fur cut away around it
  vec2 m = (vB.xy - mouth.xy) / mouth.zw; float open = mouth2.x, curve = mouth2.y, edge = sqrt(max(0., 1. - m.x * m.x)), mid = curve * (m.x * m.x - .45), hh = (.09 + open) * edge, dm = abs(m.y - mid) - hh; bool face = vB.z > .15 && abs(m.x) < 1.;
  if (face && dm < 0.) {
    if (vL > .001) discard;
    float up = mid + hh - m.y, dn = m.y - (mid - hh); vec3 c = mix(vec3(.16, .015, .02), vec3(.03, .004, .006), clamp(up * 1.2, 0., 1.));
    float tongue = smoothstep(.02, .10, .55 * open + .02 - dn - m.x * m.x * .5) * step(.12, open); c = mix(c, vec3(.75, .20, .20) * (.6 + .4 * noise(vB * 60.)), tongue);
    float tooth = abs(fract(m.x * 3.5 + .5) - .5) * 2., big = smoothstep(.62, .5, abs(abs(m.x) - .57)); float tl = mix(.15, .30, big) * smoothstep(1., .75, abs(m.x)) * (.35 + min(open, .5) * 1.5);
    if (up < tl * (1. - pow(tooth, 2.2)) && open > .03) c = vec3(.95, .88, .72) * (.62 + .38 * (1. - up / max(tl, .01)) ) * (1. - .35 * tooth);
    o = vec4(tone(c), 1.); return;
  }
  float clump = noise(q * 13. + phase), cell = density; vec3 g = mat3(.36, .48, -.80, -.80, .60, 0., .48, .64, .60) * q * cell + (vec3(noise(q * 21.), noise(q * 21. + 9.), noise(q * 21. + 17.)) - .5) * 2.2, id = floor(g), f = fract(g) - .5; float h1 = hash(id + 7.), h2 = hash(id + 31.);
  f += (vec3(h1, h2, fract(h1 * 7.3)) - .5) * .62; float L = mix(.45, 1., h2) * mix(1., .45 + .75 * clump, .35 + messy * .6), taper = 1. - vL / L;
  if (vL > .001 && (taper <= 0. || dot(f, f) > .34 * taper)) discard;
  // colours
  float back = smoothstep(.15, -.45, vB.z), belly = front * smoothstep(1., .55, length(vec2(vB.x / .50, (vB.y + .36) / .56))), muzzle = front * smoothstep(1., .5, length(vec2(vB.x / .44, (vB.y - mouth.y - .02) / .26)));
  float around = front * smoothstep(1.6, 1.15, length(vec2(abs(vB.x) - eyeP.x, vB.y - eyeP.y) / vec2(eyeP.z)));
  float n = noise(q * 3.2 + phase), pat = 0.;
  if (mark > .5 && mark < 1.5) pat = smoothstep(.15, .45, sin(vB.y * freq * 1.9 + abs(vB.x) * 3.5 + n * 3.5 + phase)) * (1. - front * .55);
  else if (mark > 1.5 && mark < 2.5) pat = smoothstep(.60, .68, noise(q * freq * .95 + phase));
  else if (mark > 2.5) pat = max(back, smoothstep(.45, 1.1, vB.y - headY + .1));
  vec3 c = mix(cMain, cMain * .22 + cTip * .03, pat * .85); c = mix(c, cBelly, max(belly * .9, max(muzzle, around * .75))); c *= .80 + .40 * h1; c = mix(c, c * vec3(.86, .92, .85), n * .5);
  c = mix(c, cTip, smoothstep(.55, 1., vL) * .55 * (1. - pat * .6) * gloss); float grey = dot(c, vec3(.3, .59, .11)); c = mix(c, vec3(grey) * vec3(.82, .92, .74) * .8, sick * .62);
  if (powder > 0.) { float a = noise(q * 2.6 + 3.), b = noise(q * 2.9 + 21.), d = noise(q * 2.7 + 40.); vec3 w = a > b && a > d ? vec3(.95, .10, .42) : b > d ? vec3(.10, .62, .85) : vec3(1., .72, .05); c = mix(c, w * (.7 + .5 * h1), smoothstep(.50, .66, max(a, max(b, d))) * (.35 + .65 * vL) * powder); }
  // light on hair
  vec3 V = normalize(cam - vW), T = normalize(vH), H = normalize(KEY + V); float wrap = clamp(dot(vN, KEY) * .62 + .38, 0., 1.), root_ = mix(.20, 1., pow(vL, .75)) * mix(1., .75, clump * messy), th = dot(T, H), spec = pow(max(0., 1. - th * th), 55.) * wrap, spec2 = pow(max(0., 1. - th * th), 12.) * wrap;
  float fres = pow(1. - max(0., dot(vN, V)), 2.6), rim = (max(0., dot(vN, RIM) * .7 + .3) * 1.3 + max(0., dot(vN, RIM2) * .7 + .3) * .8) * fres;
  vec3 col = c * (vec3(.10, .115, .15) * (.6 + .4 * vN.y) + vec3(1.55, 1.38, 1.15) * wrap * wrap) * root_ * vA + (spec * .30 + spec2 * .10) * gloss * mix(vec3(1., .85, .6), c * 2., .5) * root_ * vA + rim * vec3(1., .62, .22) * (.25 + c) * root_ * .95;
  float al = vL < .001 ? 1. : clamp(taper * 1.6, .35, 1.); if (cut > .5) { if (al < fract(h1 * 13.7 + h2 * 3.1)) discard; al = 1.; } // see-through page: whole hairs only
  o = vec4(tone(col), al);
}`;
  const EYE_V = HEAD + `layout(location=0) in vec3 aP; uniform vec3 pos; uniform float rad, side; out vec3 vD, vW, vN;` + POSE + `
void main() { vec3 b = pos + aP * rad; vD = aP; vW = pose(b, 0.); vN = normalize(pose(b + aP * .02, 0.) - vW); gl_Position = VP * vec4(vW, 1.); }`;
  const EYE_F = HEAD + `in vec3 vD, vW, vN; out vec4 o; uniform vec3 iris, skin, cam; uniform vec2 gaze; uniform float lid, low, red, lidPass, side, brow, pupil, glow;` + LIGHT + `
void main() {
  vec3 d = normalize(vD), N = normalize(vN), V = normalize(cam - vW); float up = mix(1.02, -.52, lid) + d.x * side * brow, dn = mix(-1.05, -.42, low) - lid * .0;
  float dif = clamp(dot(N, KEY) * .6 + .45, 0., 1.);
  if (lidPass > .5) { float e = min(abs(d.y - up), abs(d.y - dn)); if (d.y < up && d.y > dn) discard; vec3 c = skin * (.62 + .75 * noise(vec3(d.x * 34., d.y * 7., d.z * 34.))) * (.25 + dif * 1.05); c *= mix(.12, 1., smoothstep(.015, .11, e)); c *= .75 + .25 * smoothstep(.12, .16, abs(d.y - up - .34)); o = vec4(tone(c), 1.); return; }
  vec3 g = normalize(vec3(gaze, 1.)), t = normalize(cross(vec3(0, 1, 0), g)), b = cross(g, t); vec2 p = vec2(dot(d, t), dot(d, b)); float r = length(p) / .60, a = atan(p.y, p.x), k = dot(d, g);
  vec3 c = vec3(.93, .90, .84); float vein = smoothstep(.60, .74, noise(vec3(d.xy * 9., 1.) + noise(d * 22.) * 1.2)) * smoothstep(.9, 1.5, r); c = mix(c, vec3(.80, .10, .06), clamp(vein * red * 1.1 + red * .16, 0., 1.)); c *= mix(.55, 1., smoothstep(1.75, 1., r));
  if (k > 0. && r < 1.) {
    float fib = noise(vec3(cos(a) * 9., sin(a) * 9., r * 2.2)) * .6 + noise(vec3(cos(a) * 26., sin(a) * 26., r * 3.)) * .5; vec3 ic = iris * (.35 + .95 * fib) * (.65 + .7 * smoothstep(.95, .35, r)); ic += iris * vec3(1., .8, .4) * smoothstep(.2, 0., abs(r - pupil - .13)) * .55; ic *= 1. + .9 * max(0., -p.y * 1.5) ;
    ic *= smoothstep(1., .82, r); c = mix(ic, c, smoothstep(.95, 1., r)); c = mix(c, vec3(.004), smoothstep(pupil + .035, pupil, r)); c += iris * glow * .35 * smoothstep(1., .3, r);
  }
  float shade = smoothstep(up + .02, up - .42, d.y); c *= mix(.28, 1., shade); vec3 col = c * (vec3(.20, .21, .25) + dif * vec3(1.05, 1., .93));
  vec3 R = reflect(-V, N); float s1 = smoothstep(.955, .975, dot(R, normalize(vec3(-.45, .62, .75)))), s2 = smoothstep(.985, .993, dot(R, normalize(vec3(.42, -.25, .9)))); col += (s1 * 2.4 + s2 * .55) * mix(.4, 1., shade) + pow(1. - max(0., dot(N, V)), 4.) * vec3(.35, .28, .18);
  o = vec4(tone(col), 1.);
}`;
  const HARD_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aM; uniform float posed; uniform mat4 M; out vec3 vN, vW, vB; out vec4 vC; out float vM;` + POSE + `
void main() { if (posed > .5) { vW = pose(aP, aM.x); vN = normalize(pose(aP + aN * .01, aM.x) - vW); } else { vW = (M * vec4(aP, 1.)).xyz; vN = normalize(mat3(M) * aN); } vB = aP; vC = aC; vM = aM.y; gl_Position = VP * vec4(vW, 1.); }`;
  const HARD_F = HEAD + `in vec3 vN, vW, vB; in vec4 vC; in float vM; out vec4 o; uniform vec3 cam, cMain, cTip; uniform float time, crack, gem, dull, fade;` + LIGHT + `
void main() {
  vec3 N = normalize(vN), V = normalize(cam - vW), c = vC.rgb; float s = 60., k = .5, em = 0.;
  if (vM < .5) { float r = sin(vC.a * 70. + noise(vB * 14.) * 2.5); c *= .62 + .55 * vC.a + .10 * r; c = mix(c, vec3(1., .72, .28), smoothstep(.55, 1., vC.a) * .45); c *= .8 + .35 * noise(vB * 40.); c = mix(c, vec3(dot(c, vec3(.33))) * .55, dull); N = normalize(N + vec3(0., r * .16, 0.)); s = mix(40., 8., dull); k = mix(.7, .1, dull); }
  else if (vM < 1.5) { s = 90.; k = 1.; } // nose, candle
  else if (vM < 2.5) { em = gem * (.75 + .25 * sin(time * 2.2)); c = mix(vec3(.10, .09, .08), vec3(1., .62, .12), gem); s = 140.; k = 1.6; }
  else if (vM > 4.5) { c = mix(c, vec3(1., .58, .08), step(.5, fract(vC.a * 4. + atan(vB.z, vB.x) * .32))); s = 50.; }
  else if (vM > 3.5) { em = 0.; o = vec4(tone(c * c * (1.5 + .25 * sin(time * 9. + vB.x * 40.) * sin(time * 5.3 + vB.x * 9.)) + pow(1. - max(0., dot(N, V)), 2.) * c * .5), fade); return; }
  else { // egg
    float n = noise(vB * 5. + 3.) * .6 + noise(vB * 17.) * .3 + noise(vB * 60.) * .12; c = mix(vec3(.05, .05, .062), cMain * .30 + .02, smoothstep(.35, .8, n) * .7); float sp = smoothstep(.66, .72, noise(vB * 8. + 9.)); c = mix(c, cTip * .55, sp * .75);
    vec3 q = vB * 3.1 + noise(vB * 7.) * .9, i = floor(q); float a = 9., b = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 w = i + vec3(x, y, z); w += vec3(hash(w), hash(w + 19.), hash(w + 47.)); float d = distance(q, w); if (d < a) { b = a; a = d; } else b = min(b, d); }
    float line = smoothstep(.07, .0, b - a), on = smoothstep(1.02 - crack * 1.05, 1.0 - crack * 1.05 + .06, .5 + vB.y * .5 + noise(vB * 3.) * .35); em = line * on * crack * 2.6 + line * .05; k = .55; s = 70.; c = mix(c, vec3(1., .55, .12), line * on * step(.01, crack));
  }
  vec3 H = normalize(KEY + V); float d = clamp(dot(N, KEY) * .7 + .3, 0., 1.), sp = pow(max(0., dot(N, H)), s) * k, f = pow(1. - max(0., dot(N, V)), 3.);
  vec3 col = c * (vec3(.12, .13, .16) + d * d * vec3(1.6, 1.42, 1.2)) + sp * vec3(1., .9, .7) + f * (max(0., dot(N, RIM)) + max(0., dot(N, RIM2)) + .15) * vec3(1., .62, .24) * .8 + em * vec3(1., .58, .14) * 1.5;
  o = vec4(tone(col), fade);
}`;
  const BACK_V = HEAD + `out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(v, .9999, 1.); }`;
  const BACK_F = HEAD + `in vec2 v; out vec4 o; uniform float aspect, flash, calm; uniform vec3 glowC;` + LIGHT + `
void main() { vec2 p = vec2(v.x * aspect, v.y); vec3 c = vec3(.0045, .0055, .0075); c += glowC * exp(-dot(p - vec2(0., .10), p - vec2(0., .10)) * 1.5) * .085; float f = smoothstep(-.60, -1.02, p.y); c += vec3(.030, .023, .014) * f * exp(-p.x * p.x * .9); c += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) * .0016; c += vec3(1., .75, .35) * flash; o = vec4(tone(max(c, 0.)), 1.); }`;
  const SHADOW_V = HEAD + `layout(location=0) in vec3 aP; uniform mat4 VP; uniform vec2 size; out vec2 v; void main() { v = aP.xy; gl_Position = VP * vec4(aP.x * size.x, -1.045, aP.y * size.y + .05, 1.); }`;
  const SHADOW_F = HEAD + `in vec2 v; out vec4 o; void main() { float d = 1. - length(v); if (d < 0.) discard; o = vec4(0., 0., 0., smoothstep(0., .8, d) * .88); }`;
  const DUST_V = HEAD + `layout(location=0) in vec4 aP; uniform mat4 VP; uniform float time, dpr, burst; out float a; void main() { vec3 p = vec3(aP.x, mod(aP.y + time * (.03 + aP.w * .05) + 1.2, 3.2) - 1.2, aP.z); p.x += sin(time * .3 + aP.w * 40.) * .12; float b = clamp(burst, 0., 1.); if (burst > 0. && burst < 1.) { vec3 d = normalize(aP.xyz + vec3(0., .5, .6)); p = d * (sqrt(b) * 2.3 * (.4 + aP.w)) + vec3(0., -.1 - b * b * 1.1, 0.); } a = burst > 0. && burst < 1. ? (1. - b) : .30 * (.4 + .6 * sin(time * (.6 + aP.w) + aP.w * 60.)); gl_Position = VP * vec4(p, 1.); gl_PointSize = (burst > 0. && burst < 1. ? 6. : 3.) * dpr * (.5 + aP.w); }`;
  const DUST_F = HEAD + `in float a; out vec4 o; void main() { float d = 1. - length(gl_PointCoord * 2. - 1.); if (d < 0. || a <= 0.) discard; o = vec4(vec3(1., .72, .28) * d * a, 0.); }`;

  /* ---------- small geometry helpers ---------- */
  function sphere(n) { const P = [], T = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n * 2; i++) { const a = j / n * Math.PI, b = i / (n * 2) * TAU; P.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); } for (let j = 0; j < n; j++) for (let i = 0; i < n * 2; i++) { const a = j * (n * 2 + 1) + i, b = a + n * 2 + 1; T.push(a, a + 1, b, a + 1, b + 1, b); } return { P, T }; }
  /* Everything that is not fur goes in one list: position 3, normal 3, colour 3, along 1, arm 1, material 1. */
  function solid() {
    const V = [], T = [];
    return { V, T, count: () => V.length / 12,
      tube(path, radius, color, arm, mat, sides = 10) {
        const base = V.length / 12, N = path.length; let u = [1, 0, 0];
        for (let i = 0; i < N; i++) {
          const a = path[Math.max(0, i - 1)], b = path[Math.min(N - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = unit([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], r = radius(i / (N - 1));
          for (let s = 0; s <= sides; s++) { const q = s / sides * TAU, c = Math.cos(q), k = Math.sin(q), n = [u[0] * c + w[0] * k, u[1] * c + w[1] * k, u[2] * c + w[2] * k]; V.push(path[i][0] + n[0] * r, path[i][1] + n[1] * r, path[i][2] + n[2] * r, ...n, ...color, i / (N - 1), arm, mat); }
        }
        for (let i = 0; i < N - 1; i++) for (let s = 0; s < sides; s++) { const a = base + i * (sides + 1) + s, b = a + sides + 1; T.push(a, a + 1, b, a + 1, b + 1, b); }
      },
      ball(c, r, color, mat, n = 12, along = 0) { const s = sphere(n), base = V.length / 12; for (let i = 0; i < s.P.length; i += 3) { const p = [s.P[i], s.P[i + 1], s.P[i + 2]], m = unit([p[0] / r[0], p[1] / r[1], p[2] / r[2]]); V.push(c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2], ...m, ...color, along, 0, mat); } for (const t of s.T) T.push(base + t); },
      box(c, r, color, mat) { for (const [a, b, d] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [1, -1]) { const base = V.length / 12; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = u * r[a]; p[b] = v * r[b]; p[d] = s * r[d]; n[d] = s; V.push(c[0] + p[0], c[1] + p[1], c[2] + p[2], ...n, ...color, 0, 0, mat); } T.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => k + base)); } },
      gem(c, r) { const P = [[0, 1.25, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1.25, 0]]; for (const [i, j, k] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) { const base = V.length / 12, n = unit([0, 1, 2].map((q) => P[i][q] + P[j][q] + P[k][q])); for (const q of [i, j, k]) V.push(c[0] + P[q][0] * r, c[1] + P[q][1] * r, c[2] + P[q][2] * r * .7, ...n, 1, .6, .1, 0, 0, 2); T.push(base, base + 1, base + 2); } } };
  }
  function unit(v) { const l = len(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function camera(aspect, dist, y) { const f = 1 / Math.tan(.21), n = 1, F = 20, fx = aspect < 1.0 ? f : f / aspect, fy = aspect < 1.0 ? f * aspect : f, P = [fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, (2 * F * n) / (n - F), 0]; const m = P.slice(); for (let i = 0; i < 4; i++) m[12 + i] = P[4 + i] * -y + P[8 + i] * -dist + P[12 + i]; return m; }

  /* Faces for each mood: eyelids, lower lids, smile, mouth opening, brows, arms, head, sickness, breathing speed */
  const MOODS = {
    radiant: { lid: .20, low: .52, smile: .95, open: .42, brow: .05, arm: .30, nod: .05, sick: 0, speed: 1.25, pupil: .54, glow: .5 },
    happy: { lid: .30, low: .34, smile: .75, open: .05, brow: .03, arm: .08, nod: 0, sick: 0, speed: 1, pupil: .50, glow: .2 },
    uneasy: { lid: .40, low: 0, smile: -.30, open: 0, brow: .26, arm: 0, nod: -.05, sick: .22, speed: 1.1, pupil: .33, glow: 0 },
    sick: { lid: .50, low: .10, smile: -.75, open: .04, brow: .34, arm: -.06, nod: -.16, sick: .85, speed: .7, pupil: .30, glow: 0 },
    hungry: { lid: .22, low: 0, smile: -.45, open: .13, brow: .32, arm: .05, nod: .04, sick: .12, speed: 1, pupil: .50, glow: 0 },
    sleep: { lid: .985, low: 0, smile: .35, open: 0, brow: 0, arm: -.05, nod: -.22, sick: 0, speed: .42, pupil: .4, glow: 0 },
    calm: { lid: .62, low: .05, smile: .35, open: 0, brow: 0, arm: .02, nod: -.04, sick: 0, speed: 0, pupil: .36, glow: .3 },
    eat: { lid: .15, low: .40, smile: .5, open: .9, brow: 0, arm: .22, nod: .08, sick: 0, speed: 1.4, pupil: .48, glow: .2 },
    yuck: { lid: .55, low: .45, smile: -.9, open: .10, brow: -.35, arm: .12, nod: -.10, sick: .5, speed: 1.6, pupil: .24, glow: 0 },
    held: { lid: 0, low: 0, smile: .15, open: .55, brow: .10, arm: .95, nod: .10, sick: 0, speed: 1.6, pupil: .34, glow: 0 },
    love: { lid: .60, low: .55, smile: 1, open: .16, brow: 0, arm: .24, nod: .06, sick: 0, speed: 1.3, pupil: .5, glow: .5 }
  };

  const LIFT = -.06, FAR = 7.7, HALF = Math.tan(.21) * FAR; // camera
  function create(canvas, opts = {}) {
    /* On a web page without a graphics chip the monster rests, and only moves for a moment when something happens. */
    const want = { antialias: true, alpha: !!opts.clear, powerPreference: 'low-power' }; let lazy = false, gl = canvas.getContext('webgl2', opts.clear ? { ...want, failIfMajorPerformanceCaveat: true } : want); if (!gl && opts.clear) { gl = canvas.getContext('webgl2', want); lazy = !!gl; }
    if (gl && opts.clear) { let who = String(gl.getParameter(gl.RENDERER)); const i = /^WebKit/.test(who) && gl.getExtension('WEBGL_debug_renderer_info'); if (i) who = String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)); if (/swiftshader|llvmpipe|softpipe|basic render/i.test(who)) lazy = true; }
    if (!gl) return null;
    let lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (opts.onLost) opts.onLost(true); }); canvas.addEventListener('webglcontextrestored', () => { lost = false; setup(); if (state) { build(true); play(); } if (opts.onLost) opts.onLost(false); });
    let prog, buf, body = null, hard = null, state = null, geo = null, D = null, t0 = performance.now(), last = 0, raf = 0, rest = 0, held = false, minGap = opts.fps ? 1 / opts.fps - .006 : .024, paused = false, shells = lazy ? 12 : opts.shells || 34, until = 0, slow = 0, dprCap = 2;
    const one = new Uint8Array(4), cur = { ...MOODS.happy }, look = [0, 0, 0, 0], point = { x: 0, y: 0, seen: -9e9, vx: 0, vy: 0, on: 0 }, act = { mood: null, until: 0 }, fx = { bounce: 0, bv: 0, flash: 0, burst: -1, chew: 0, food: [], crack: 0, wob: 0 }; let blinkAt = 2, blink = 0, breath = null, idle = [0, 0], idleAt = 0;

    function compile(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; }
    function use(P, vals) { gl.useProgram(P.p); for (const k in vals) { const u = P.u[k]; if (!u) continue; const v = vals[k]; if (u[1] === gl.FLOAT) gl.uniform1f(u[0], v); else if (u[1] === gl.FLOAT_VEC2) gl.uniform2fv(u[0], v); else if (u[1] === gl.FLOAT_VEC3) gl.uniform3fv(u[0], v); else if (u[1] === gl.FLOAT_VEC4) gl.uniform4fv(u[0], v); else gl.uniformMatrix4fv(u[0], false, v); } }
    function upload(data, idx, layout, old) { const m = old || { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((a, b) => a + b, 0) * 4; let o = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); m.n = idx.length; } gl.bindVertexArray(null); return m; }
    function setup() {
      prog = { fur: compile(FUR_V, FUR_F), eye: compile(EYE_V, EYE_F), hard: compile(HARD_V, HARD_F), back: compile(BACK_V, BACK_F), shadow: compile(SHADOW_V, SHADOW_F), dust: compile(DUST_V, DUST_F) }; body = hard = null; const r = random(5), d = []; for (let i = 0; i < 70; i++) d.push((r() - .5) * 4, r() * 3.2, (r() - .5) * 2.5, r()); const s = sphere(28);
      const egg = solid(); egg.ball([0, 0, 0], [1, 1, 1], [1, 1, 1], 3, 36); for (let i = 0; i < egg.V.length; i += 12) { const y = egg.V[i + 1], k = .72 * (1 - .20 * y); egg.V[i] *= k; egg.V[i + 2] *= k; const n = unit([egg.V[i + 3], egg.V[i + 4] * .72 + .12, egg.V[i + 5]]); egg.V[i + 3] = n[0]; egg.V[i + 4] = n[1]; egg.V[i + 5] = n[2]; }
      const food = (c) => { const f = solid(); f.box([0, 0, 0], [.07, .13, .07], c, 1); f.box([0, 0, 0], [.013, .24, .013], c.map((v) => v * .6 + .1), 1); return upload(f.V, f.T, [3, 3, 4, 2]); };
      buf = { eye: upload(s.P, s.T, [3]), dust: upload(d, null, [4]), quad: upload([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], [0, 1, 2, 2, 1, 3], [3]), egg: upload(egg.V, egg.T, [3, 3, 4, 2]), good: food([.03, .55, .30]), bad: food([.70, .05, .05]) };
    }
    /* Build the body for this age, weight and DNA. */
    function build(all) {
      const A = AGES[Math.max(1, state.stage)]; D = dna(state.seed); const g = shape(A, D, state.belly);
      const frontZ = (x, y) => { let z = 1.3; for (let i = 0; i < 60; i++) { const d = g.f(x, y, z); if (d < .002) break; z -= d * .8; if (z < -1) break; } return z; };
      const er = A.eye * D.eyes, ez = frontZ(A.eyeX, A.eyeY) - er * .30, my = A.eyeY - er - .15 - A.head * .06; geo = { A, g, eye: [A.eyeX, A.eyeY, ez, er], mouth: [0, my, .155 + A.head * .12, .155] };
      if (all) {
        const m = mesh(g.f, opts.fine || .052), V = [], e = .004;
        for (let i = 0; i < m.P.length; i += 3) {
          const x = m.P[i], y = m.P[i + 1], z = m.P[i + 2], n = unit([g.f(x + e, y, z) - g.f(x - e, y, z), g.f(x, y + e, z) - g.f(x, y - e, z), g.f(x, y, z + e) - g.f(x, y, z - e)]); let ao = 0; for (let k = 1; k <= 4; k++) { const d = k * .075; ao += clamp((d - g.f(x + n[0] * d, y + n[1] * d, z + n[2] * d)) / d, 0, 1) / k; }
          const ax = Math.abs(x), armD = cap(ax, y, z, g.sh, g.hand, 0, 0), along = clamp(((ax - g.sh[0]) * (g.hand[0] - g.sh[0]) + (y - g.sh[1]) * (g.hand[1] - g.sh[1]) + (z - g.sh[2]) * (g.hand[2] - g.sh[2])) / (len(g.hand[0] - g.sh[0], g.hand[1] - g.sh[1], g.hand[2] - g.sh[2]) ** 2), 0, 1), arm = clamp((A.armR * 1.75 - armD) / (A.armR * .5), 0, 1) * clamp(along * 3, 0, 1);
          const eyeD = len(ax - A.eyeX, y - A.eyeY, z - ez) / er, face = z > 0 ? clamp(1.5 - len(x / .52, (y - (A.eyeY + my) / 2) / .50), 0, 1) : 0, foot = clamp((g.floor + .30 - y) / .16, 0, 1), handN = clamp(1 - len(ax - g.hand[0], y - g.hand[1], z - g.hand[2]) / (A.armR * 1.9), 0, 1), top = clamp((y - A.headY - A.head * .35) / .35, 0, 1), cheek = clamp(1 - len(ax - A.head * .80, y - (A.headY - A.head * .3), z - .2) / .34, 0, 1);
          let L = .95 + top * .55 + cheek * .55; L *= mix(1, .34, face) * mix(1, .42, foot) * mix(1, .50, handN); L *= clamp((eyeD - .98) / .45, .06, 1);
          V.push(x, y, z, ...n, L, arm * Math.sign(x || 1), clamp(1 - ao * .62, .22, 1), face);
        }
        body = upload(V, m.T, [3, 3, 4], body);
      }
      /* horns, claws, nose, gem */
      const s = solid(), H = A.horn * (.30 + .85 * state.horns), ivory = [.42, .33, .22];
      for (const side of [1, -1]) {
        const x0 = A.head * .36, y0 = A.headY + A.head * .72, path = [], N = 18; let p = [x0, y0, .10], a = D.horn === 1 ? .55 : .35, sweep = 0; const step = H / N * 1.15;
        for (let i = 0; i <= N; i++) { path.push([p[0] * side, p[1], p[2]]); const t = i / N; if (D.horn === 0) a = .85 - t * 1.25 * D.curl; else if (D.horn === 1) { a = 1.15 + t * 4.6 * D.curl; sweep = .10 + t * .35; } else a = .28 + t * .12; p = [p[0] + Math.sin(a) * step, p[1] + Math.cos(a) * step, p[2] + sweep * step]; }
        if (D.horn === 1) { path.length = 0; const r0 = .10 + H * .22, cx = x0 + r0 * .95, cy = y0 + .02; for (let i = 0; i <= 26; i++) { const t = i / 26, th = 2.5 - t * (3.2 + 2.6 * D.curl * Math.min(1, H / .5)), r = r0 * (1 - .62 * t); path.push([(cx + Math.cos(th) * r + t * .05) * side, cy + Math.sin(th) * r, .16 + t * .16]); } }
        const w = (.052 + A.horn * .07) * (.75 + .35 * state.horns); s.tube(path, (t) => w * Math.pow(1 - t, .75) + .002, ivory, 0, 0, 12);
        const cl = (.05 + .11 * state.claws) * (.55 + A.horn * .75), hand = g.hand; for (const k of [-1, 0, 1]) { const o = [side * (hand[0] + k * A.armR * .52), hand[1] - A.armR * .62, hand[2] + A.armR * .62 - Math.abs(k) * .02]; s.tube([0, .33, .66, 1].map((t) => [o[0] + side * k * t * cl * .25, o[1] - t * cl * .75, o[2] + t * cl * (.75 - t * .35)]), (t) => A.armR * .19 * (1 - t) + .001, ivory, side, 0, 8); const f = g.foot, q = [side * (f[0] + k * .105 * A.foot), g.floor + .075, f[2] + .27 * A.foot - Math.abs(k) * .035]; s.tube([0, .33, .66, 1].map((t) => [q[0] + side * k * t * cl * .2, q[1] - t * t * cl * .30, q[2] + t * cl]), (t) => .040 * A.foot * (1 - t) + .001, ivory, 0, 0, 8); }
      }
      const ny = mix(A.eyeY - er * .75, my + .1, .5); s.ball([0, ny, frontZ(0, ny) + .035], [.062, .042, .045], [.045, .028, .026], 1);
      if (state.gem > 0) { const gy = A.eyeY + er + .10; s.gem([0, gy, frontZ(0, gy) + .055 + A.fur * .15], .045 + state.gem * .035); }
      dress(s, A, g, frontZ);
      hard = upload(s.V, s.T, [3, 3, 4, 2], hard);
    }

    /* Festival clothes and things around the monster. */
    function dress(s, A, g, frontZ) {
      const top = A.headY + A.head * .93, k = A.head / .6, ring = (y, r, n = 28) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r]), floor = -1.02, red = [.62, .03, .03], white = [.92, .90, .86];
      const make = {
        party() { s.tube([0, .25, .5, .75, 1].map((t) => [t * .05, top - .05 + t * .52 * k, -t * .03]), (t) => .20 * k * (1 - t) + .004, [.05, .05, .07], 0, 5, 24); s.ball([.05, top + .49 * k, -.03], [.055, .055, .055], [1, .62, .10], 4, 10); },
        santa() { s.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [t * t * .42 * k, top - .08 + Math.sin(t * 2.5) * .40 * k, .02]; }), (t) => .34 * k * Math.pow(1 - t, .7) + .03, red, 0, 1, 24); s.tube(ring(top - .06, .335 * k), () => .070 * k, white, 0, 1, 10); s.ball([.43 * k, top - .08 + Math.sin(2.5) * .40 * k, .02], [.085, .085, .085], white, 1, 12); },
        witch() { s.ball([0, top - .03, 0], [.52 * k, .025, .46 * k], [.045, .03, .07], 1, 20); s.tube([0, .2, .4, .6, .8, 1].map((t) => [t * t * .16, top - .03 + t * .62 * k, -t * .05]), (t) => .27 * k * (1 - t) + .004, [.045, .03, .07], 0, 1, 24); s.tube(ring(top + .03, .262 * k), () => .026, [1, .45, .04], 0, 1, 8); },
        lamps() { for (const [x, z] of [[-1.05, .35], [-.72, .80], [.72, .80], [1.05, .35], [-.30, 1.0], [.30, 1.0]]) { s.ball([x, floor + .05, z], [.105, .055, .105], [.42, .13, .04], 1, 12); s.ball([x, floor + .10, z], [.075, .012, .075], [.9, .45, .08], 4, 8); s.ball([x, floor + .17, z], [.022, .062, .022], [1, .62, .16], 4, 10); } },
        lanterns() { for (const [x, y] of [[-1.14, .72], [1.14, .92]]) { s.tube([[x, 2.4, -.3], [x, y + .2, -.3]], () => .006, [.4, .28, .1], 0, 1, 5); for (const t of [.17, -.17]) s.ball([x, y + t, -.3], [.085, .025, .085], [.75, .45, .10], 1, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.tube([[x + Math.cos(a) * .10, y + .16, -.3 + Math.sin(a) * .10], [x + Math.cos(a) * .125, y, -.3 + Math.sin(a) * .125], [x + Math.cos(a) * .10, y - .16, -.3 + Math.sin(a) * .10]], () => .011, [.75, .45, .10], 0, 1, 6); } s.ball([x, y, -.3], [.095, .15, .095], [1, .66, .25], 4, 12); } },
        redlanterns() { for (const [x, y] of [[-1.14, .72], [1.14, .92]]) { s.tube([[x, 2.4, -.3], [x, y + .2, -.3]], () => .006, [.4, .28, .1], 0, 1, 5); s.ball([x, y, -.3], [.19, .15, .19], [.85, .06, .03], 4, 18); for (const t of [.15, -.15]) s.ball([x, y + t, -.3], [.075, .022, .075], [.9, .55, .10], 1, 12); s.tube([[x, y - .16, -.3], [x, y - .38, -.3]], (t) => .012 + t * .016, [.9, .5, .08], 0, 1, 8); } },
        moon() { s.ball([-1.05, 1.12, -1.6], [.34, .34, .34], [.95, .82, .52], 4, 28); },
        candles() { for (let i = -4; i <= 4; i++) { const x = i * .17, h = i ? .17 : .25; s.tube([[x, floor, 1.02], [x, floor + h, 1.02]], () => .023, [.80, .78, .72], 0, 1, 10); s.ball([x, floor + h + .055, 1.02], [.017, .045, .017], [1, .66, .22], 4, 8); } s.box([0, floor + .012, 1.02], [.80, .018, .05], [.55, .33, .08], 1); },
        eggs() { [[-.80, .55, [.75, .20, .28]], [-1.0, .30, [.95, .62, .10]], [.80, .55, [.12, .45, .62]], [1.02, .32, [.42, .62, .18]], [.62, .85, [.62, .32, .68]]].forEach(([x, z, c]) => s.ball([x, floor + .10, z], [.085, .115, .085], c, 1, 16)); },
        garland() { const y0 = A.headY - A.head * .78; for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, dx = Math.sin(a), dz = Math.cos(a), y = y0 - .20 * Math.max(0, dz); let r = 1.4; for (let q = 0; q < 50; q++) { const d = g.f(dx * r, y, dz * r); if (d < .002) break; r -= d * .8; } r += A.fur * .55; s.ball([dx * r, y, dz * r], [.062, .062, .062], i % 3 ? [1, .42, .02] : [1, .72, .05], 1, 8); } }
      };
      for (const p of state.wear) if (make[p]) make[p]();
    }

    /* ---------- one frame ---------- */
    function draw(w, h, time, close) {
      const asp = w / h, egg = state.stage === 0, cy = close ? geo.A.eyeY * geo.A.scale - .06 : (egg ? -.16 : LIFT), dist = close ? 3.7 : FAR, VP = camera(asp, dist, cy), cam = [0, cy, dist];
      gl.clearColor(0, 0, 0, opts.clear ? 0 : 1); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.CULL_FACE);
      gl.depthMask(false); gl.disable(gl.DEPTH_TEST); if (!opts.clear) { use(prog.back, { aspect: asp, flash: fx.flash, glowC: D.tip.map((v, i) => mix(v, [.9, .5, .12][i], .6) * (1 - cur.sick * .6)) }); gl.bindVertexArray(buf.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const sz = egg ? .62 : (geo.A.belly + .36) * geo.A.scale; if (!held) use(prog.shadow, { VP, size: [sz * 1.25, sz * .8] }); gl.bindVertexArray(buf.quad.vao); if (!held) gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      const br = breath === null ? Math.sin(time * 1.9 * 1) * .5 : breath * 1.9 - .5, pose = { VP, look: [look[0], look[1] + cur.nod], time: opts.still ? 0 : time, breath: br, armUp: cur.arm + (cur.arm > .2 ? Math.sin(time * 7) * .07 : 0), squash: 1 + fx.bounce, neck: geo.A.headY - .22, lean: Math.sin(time * .6) * .03 + (held ? Math.sin(time * 9) * .05 : 0) + (act.mood === 'love' ? Math.sin(time * 5) * .06 : 0), scale: geo.A.scale, sh: geo.g.sh, cam };
      if (egg) { const a = fx.wob * Math.sin(time * 30) * .10, s = Math.sin(a), c = Math.cos(a), k = .80 * (1 + fx.bounce), kx = .80 / Math.sqrt(1 + fx.bounce); use(prog.hard, { ...pose, posed: 0, M: [kx * c, kx * s, 0, 0, -k * s, k * c, 0, 0, 0, 0, kx, 0, s * .8, -1.045 + k * c, 0, 1], cMain: D.main, cTip: D.tip, crack: fx.crack, fade: 1, gem: 0, dull: 0 }); gl.bindVertexArray(buf.egg.vao); gl.drawElements(gl.TRIANGLES, buf.egg.n, gl.UNSIGNED_INT, 0); }
      else {
        const e = geo.eye, lid = clamp(Math.max(cur.lid, blink), 0, 1), red = clamp((1 - state.eyes) * 1.15, 0, 1), gaze = [clamp(look[2] - look[0] * .4, -.42, .42), clamp(look[3] - look[1] * .4, -.34, .34)];
        gl.bindVertexArray(buf.eye.vao); for (const side of [1, -1]) for (const pass of [0, 1]) { use(prog.eye, { ...pose, pos: [e[0] * side, e[1], e[2]], rad: e[3] * (pass ? 1.10 : 1), side, iris: D.iris, skin: D.belly.map((v, i) => mix(v * .5, D.main[i] * .9, .6)), gaze, lid, low: cur.low, red, lidPass: pass, brow: cur.brow, pupil: cur.pupil, glow: cur.glow }); gl.drawElements(gl.TRIANGLES, buf.eye.n, gl.UNSIGNED_INT, 0); }
        use(prog.hard, { ...pose, posed: 1, M: VP, gem: state.gem, dull: 1 - Math.min(1, .35 + state.horns), fade: 1, cMain: D.main, cTip: D.tip, crack: 0 }); gl.bindVertexArray(hard.vao); gl.drawElements(gl.TRIANGLES, hard.n, gl.UNSIGNED_INT, 0);
        if (!opts.clear) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); const chew = fx.chew > 0 ? Math.abs(Math.sin(time * 11)) * .35 : 0;
        use(prog.fur, { ...pose, shells, cut: opts.clear ? 1 : 0, fur: geo.A.fur * mix(.80, 1.08, state.coat), messy: clamp((1 - state.coat) * 1.1, 0, 1), gloss: mix(.15, 1, state.coat), touch: [point.tx || 0, point.ty || 0, point.on, 0], brush: [point.vx, point.vy], cMain: D.main, cBelly: D.belly, cTip: D.tip, mark: D.mark, freq: D.freq, phase: D.phase, density: 46, powder: state.wear.includes('powder') ? .9 : 0, sick: cur.sick, headY: geo.A.headY, mouth: geo.mouth, mouth2: [fx.chew > 0 ? .08 + chew : cur.open, cur.smile * .85], eyeP: [e[0], e[1], e[3]] });
        gl.bindVertexArray(body.vao); gl.drawElementsInstanced(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0, shells); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        for (const f of fx.food) { const t = f.t, u = 1 - t, m = geo.mouth, end = [0, (m[1] + 1.02) * geo.A.scale - 1.02, .75 * geo.A.scale], a = [f.x, -.9, 1.5], b = [f.x * .8, 1.15, 1.7], p = [0, 1, 2].map((i) => u * u * a[i] + 2 * u * t * b[i] + t * t * end[i]), k = mix(1.15, .55, t), r = t * 7 * Math.sign(f.x || 1), c = Math.cos(r) * k, s = Math.sin(r) * k; use(prog.hard, { ...pose, posed: 0, M: [c, s, 0, 0, -s, c, 0, 0, 0, 0, k, 0, ...p, 1], fade: 1, gem: 0, dull: 0, crack: 0 }); gl.bindVertexArray(buf[f.good ? 'good' : 'bad'].vao); if (t > 0) gl.drawElements(gl.TRIANGLES, buf.good.n, gl.UNSIGNED_INT, 0); }
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); if (!opts.clear || fx.burst >= 0) use(prog.dust, { VP, time, dpr: h / 300, burst: fx.burst }); gl.bindVertexArray(buf.dust.vao); if (!opts.clear || fx.burst >= 0) gl.drawArrays(gl.POINTS, 0, 70); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    }
    function step(dt, time) {
      const target = MOODS[held ? 'held' : act.mood && time < act.until ? act.mood : state.mood] || MOODS.happy, k = 1 - Math.exp(-dt * 7); if (act.mood && time >= act.until) act.mood = null; for (const n in cur) cur[n] += (target[n] - cur[n]) * k;
      if (time > blinkAt) { blink = 1 - Math.abs((time - blinkAt) / .085 - 1); if (blink < 0) { blink = 0; blinkAt = time + 1.6 + Math.random() * 4; } }
      const asleep = state.mood === 'sleep' || state.mood === 'calm'; if (time > idleAt) { idle = Math.random() < .45 ? [0, 0] : [(Math.random() - .5) * .9, (Math.random() - .5) * .4]; idleAt = time + 1.2 + Math.random() * 3; }
      const f = fx.food[0], seen = time - point.seen < 2.5, gx = asleep ? 0 : f ? f.x * (1 - f.t) : seen ? point.x : idle[0], gy = asleep ? 0 : f ? mix(-.6, .5, Math.sin(Math.min(1, f.t) * Math.PI)) * .6 : seen ? point.y : idle[1];
      look[0] += (clamp(gx, -1, 1) * .42 - look[0]) * (1 - Math.exp(-dt * 4)); look[1] += (clamp(gy, -1, 1) * .22 - look[1]) * (1 - Math.exp(-dt * 4)); look[2] += (clamp(gx, -1, 1) * .5 - look[2]) * (1 - Math.exp(-dt * 14)); look[3] += (clamp(gy, -1, 1) * .4 - look[3]) * (1 - Math.exp(-dt * 14));
      fx.bv += (-fx.bounce * 190 - fx.bv * 9) * dt; fx.bounce = clamp(fx.bounce + fx.bv * dt, -.28, .28); fx.flash *= Math.exp(-dt * 3.2); fx.wob *= Math.exp(-dt * 2.6); if (fx.burst >= 0) { fx.burst += dt / 1.5; if (fx.burst >= 1) fx.burst = -1; } fx.chew = Math.max(0, fx.chew - dt);
      point.vx *= Math.exp(-dt * 5); point.vy *= Math.exp(-dt * 5); point.on *= Math.exp(-dt * (time - point.seen < .3 ? .2 : 3));
      for (const q of fx.food) { q.t += dt / .75; if (q.t > .45 && q.t < 1) { cur.open += (.95 - cur.open) * Math.min(1, dt * 16); cur.smile += (.3 - cur.smile) * Math.min(1, dt * 16); } if (q.t >= 1 && !q.done) { q.done = true; fx.chew = q.good ? .7 : .35; act.mood = q.good ? 'love' : 'yuck'; act.until = time + (q.good ? 1.1 : 1.6); fx.bv += q.good ? 1.6 : -1.1; q.end && q.end(); } } fx.food = fx.food.filter((q) => !q.done);
    }
    function frame(now) {
      raf = 0; if (paused || lost || !state || (lazy && now > until && !fx.food.length)) return; raf = requestAnimationFrame(frame); const dt = (now - last) / 1000; if (dt < minGap || now < rest) return; last = now; const time = (now - t0) / 1000; step(Math.min(dt, .06), time);
      /* A slow computer gets fewer fur layers and pixels instead of a slow page. */
      slow = slow * .95 + (dt > .3 ? .5 : dt > .12 ? .2 : dt > .05 ? .05 : 0); if (slow > .6 && (shells > 9 || dprCap > .5)) { if (dprCap > 1) dprCap = 1; else if (shells > 12) shells = Math.max(12, Math.round(shells * .6)); else if (dprCap > .5) dprCap -= .25; else shells = 9; slow = 0; }
      const w0 = performance.now(); size(); draw(canvas.width, canvas.height, time); if (dt > .1) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const cost = performance.now() - w0; if (cost > 110 && dprCap > .5) { dprCap = .5; shells = 10; slow = 0; } rest = performance.now() + Math.min(600, cost * 1.5); last = performance.now() - 20; } // waits, so clicks and typing always come first
    }
    function size() { const r = Math.min(dprCap, root.devicePixelRatio || 1) * (opts.clear && dprCap >= 1 ? (root.devicePixelRatio > 1.4 ? 1.3 : 1.9) : 1), w = Math.max(1, Math.round(canvas.clientWidth * r)), h = Math.max(1, Math.round(canvas.clientHeight * r)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
    const play = (sec) => { until = Math.max(until, performance.now() + (sec > 0 ? sec : 1.2) * 1000); if (!raf && !paused && !lost && state) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    /* From the canvas (-1 to 1) to the body. */
    const place = (x, y, a) => { const k = a < 1 ? HALF / a : HALF, s = geo.A.scale; return [x * a * k / s, (y * k + LIFT + 1.02) / s - 1.02]; };
    const clock = () => (performance.now() - t0) / 1000;
    setup();
    return {
      dna: () => D, busy: () => fx.food.length > 0,
      set(s) { const o = state; state = { stage: 1, seed: 1, horns: .6, claws: .6, eyes: 1, belly: 0, coat: 1, gem: 0, mood: 'happy', wear: [], ...s }; const same = (k) => o && o[k] === state[k]; if (!body || !same('stage') || !same('seed') || !same('belly')) build(true); else if (!same('horns') || !same('claws') || !same('gem') || String(o.wear) !== String(state.wear)) build(false); play(); },
      /* x and y from -1 to 1 across the canvas */
      point(x, y, dx, dy) { point.x = x; point.y = y; point.seen = clock(); const h = canvas.clientHeight || 1, a = canvas.clientWidth / h; [point.tx, point.ty] = place(x, y, a); point.vx = clamp(point.vx + dx * 9, -1.3, 1.3); point.vy = clamp(point.vy + dy * 9, -1.3, 1.3); point.on = Math.min(1, point.on + .25); },
      /* Look towards something outside the canvas. */
      watch(x, y) { point.x = x; point.y = y; point.seen = clock(); },
      spot(x, y) { const [px, py] = place(x, y, canvas.clientWidth / (canvas.clientHeight || 1)), e = geo.eye, m = geo.mouth[1]; return Math.abs(px) < .13 && py < e[1] - e[3] * .4 && py > m + .03 ? 'nose' : Math.abs(px) < .5 && py < m - .12 && py > -.85 ? 'belly' : 'pet'; },
      act(mood, sec) { act.mood = mood; act.until = clock() + (sec || 1.4); if (mood === 'love') fx.bv += 1.2; play(); },
      feed(good, x, end) { fx.food.push({ good, x, t: 0, end }); play(); },
      crack(v) { fx.crack = v; fx.wob = 1; fx.bv += .8; play(); }, hatch() { fx.flash = .75; fx.burst = 0.001; fx.crack = 0; fx.bounce = -.25; fx.bv = 4; act.mood = 'radiant'; act.until = clock() + 2.6; play(3); }, grow() { fx.flash = .28; fx.burst = .001; fx.bv = 4; act.mood = 'radiant'; act.until = clock() + 2.6; play(3); },
      hold(v) { held = v; fx.bv += v ? 2.2 : -3.2; if (!v) fx.bounce = -.12; play(); }, rate(f) { minGap = Math.max(1 / f - .006, lazy ? .12 : 0); },
      gone() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; const x = gl.getExtension('WEBGL_lose_context'); lost = true; if (x) x.loseContext(); },
      breathe(v) { breath = v; play(); }, resting: () => lazy, pause(v) { paused = v; if (!v) play(); }, still(v) { opts.still = v; },
      /* A picture of the monster now, as a 2D canvas. */
      picture(w, h, extra) {
        const keep = { ...cur }, kb = blink, kl = [...look], ks = shells, st = state, kf = { ...fx, food: fx.food }, ka = act.mood; if (extra && extra.mood) { Object.assign(cur, MOODS[extra.mood]); state = { ...state, mood: extra.mood }; } act.mood = null; blink = 0; look.fill(0); const lite = dprCap <= .5; shells = lite ? 14 : 34; Object.assign(fx, { bounce: 0, flash: 0, burst: -1, chew: 0, food: [] });
        const cw = canvas.width, ch = canvas.height, big = Math.max(1, Math.ceil((lite ? 96 : 256) / Math.min(w, h))); canvas.width = w * big; canvas.height = h * big; draw(canvas.width, canvas.height, 1.2, extra && extra.close); const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, 0, 0, w, h);
        canvas.width = cw; canvas.height = ch; Object.assign(cur, keep); blink = kb; look.splice(0, 4, ...kl); shells = ks; state = st; Object.assign(fx, kf); act.mood = ka; draw(cw, ch, clock()); return out;
      }
    };
  }
  root.Monster = { create, dna, MOODS: Object.keys(MOODS) };
  if (typeof module === 'object' && module.exports) module.exports = root.Monster;
})(typeof self !== 'undefined' ? self : this);

/* The monster on the page: stands on an edge, can be picked up and dragged, opens a small card.
 * It never reads the page. It only draws on top of it. */
(function () {
  'use strict';
  const G = globalThis, L = G.Life, C = G.Content, SPOT = L && L.SPOT; if (!(document instanceof HTMLDocument) || G.tmaiMonster || !L || !G.Monster || (G.top !== G && !G.MonsterWidget)) return; G.tmaiMonster = true;
  const ext = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.local ? chrome : null, site = location.hostname, SIZES = { S: 112, M: 150, L: 205 }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = L.clean(null), at = null, root, host, pet = null, ui = {}, open = false, view = 'main', drag = null, raf = 0, pos = { x: 0, y: 0, r: 0 }, to = { x: 0, y: 0, r: 0 }, peek = true, taps = 0, meal = null, urge = 0, awake = 0, sayT = 0, leaveT = 0, idleT = 0, story = 0;

  /* ---------- storage: the same monster as in the popup and side panel ---------- */
  const get = async (k) => { if (ext) return (await ext.storage.local.get(k))[k]; try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const put = (k, v) => { if (ext) { try { ext.storage.local.set({ [k]: v }).catch(() => {}); } catch { gone(); } return; } try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not saved in private mode */ } };
  const cleanSpot = (v) => ({ ...L.spot(v), ...(ext ? {} : { on: true }) });
  const saveSpot = (o) => { at = cleanSpot({ ...at, ...o }); put(SPOT, at); };
  /* Read the newest copy first, so two open tabs never overwrite each other. */
  async function change(fn) { const v = L.clean(await get(L.KEY)); if (!v.seed) v.seed = s.seed; s = L.clean(fn(v)); put(L.KEY, s); }
  const now = () => Date.now(), key = () => L.today(s, now()), room = () => innerWidth >= 420 && innerHeight >= 320, allowed = () => at.on && room() && !at.off.includes(site) && at.until !== L.keyOf(now());

  /* ---------- looks ---------- */
  const CSS = `:host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483646!important;pointer-events:none!important;display:block!important;contain:layout style}
:host([data-off]){visibility:hidden!important}@media print{:host{display:none!important}}*{box-sizing:border-box}[hidden]{display:none!important}
.pet{position:absolute;left:0;top:0;pointer-events:auto;cursor:grab;touch-action:none;outline:none;user-select:none;-webkit-user-select:none}.pet.held{cursor:grabbing}.pet.keys:focus::after{content:"";position:absolute;inset:12%;border:2px solid #F59E0B;border-radius:50%}
canvas,img{display:block;width:100%;height:100%;pointer-events:none}
.say,.card{position:absolute;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}
.say{max-width:230px;width:max-content;padding:8px 12px;border-radius:14px;background:#F4EBDC;color:#1D150A;box-shadow:0 4px 18px #0006;animation:pop .25s cubic-bezier(.2,1.4,.4,1)}@keyframes pop{from{opacity:0;transform:scale(.85)}}
.card{width:min(300px,calc(100vw - 16px));max-height:min(460px,calc(100vh - 16px));overflow-y:auto;pointer-events:auto;background:#161B22;color:#EDF1F5;border:1px solid #2C3540;border-radius:14px;box-shadow:0 10px 40px #000A;padding:12px;animation:pop .2s ease-out;color-scheme:dark;scrollbar-width:thin}
.head{display:flex;align-items:baseline;gap:8px}.head b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head span{flex:1;font-size:12px;color:#A3AFBC;white-space:nowrap}
button,a.b{font:inherit;color:#EDF1F5;background:#1F262F;border:1px solid #2C3540;border-radius:8px;min-height:32px;padding:4px 11px;cursor:pointer;font-size:13px;text-decoration:none;text-align:center;display:inline-block}button:hover,a.b:hover{border-color:#55616F}button:focus-visible,a.b:focus-visible{outline:2px solid #F59E0B;outline-offset:1px}
.x{border:0;background:none;min-height:24px;padding:0 6px;font-size:18px;line-height:1;color:#A3AFBC}.main{background:#F59E0B;border-color:#F59E0B;color:#171003;font-weight:650;min-height:38px;font-size:14px}.main:hover{background:#FFB02E}
.talk{margin:10px 0;padding:9px 12px;border-radius:12px;background:#F4EBDC;color:#1D150A}.talk small{display:block;margin-top:4px;color:#6B5A3A}
.col{display:flex;flex-direction:column;gap:7px}.two{display:grid;grid-template-columns:1fr 1fr;gap:7px}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips button{border-radius:16px;min-height:30px}
.rule{display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid #232B35;font-size:13px;line-height:1.3}.rule span{flex:1;min-width:0;overflow-wrap:anywhere}.rule button{min-width:42px;padding:4px 8px}.yes.on{background:#10B981;border-color:#10B981;color:#04150E;font-weight:600}.no.on{background:#7F1D1D;border-color:#B53A3A}.chips .on{background:#F59E0B;border-color:#F59E0B;color:#171003}
.hint{font-size:12px;color:#A3AFBC;margin:0}.big{font-size:22px;color:#FFD48A;text-align:center;font-weight:600;margin:6px 0 0}.link{border:0;background:none;color:#A3AFBC;text-decoration:underline;text-underline-offset:3px;min-height:26px}.bar{height:4px;border-radius:2px;background:#FFFFFF1F;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:#F59E0B;transform-origin:0 50%}
@media (prefers-reduced-motion:reduce){.say,.card{animation:none}}`;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }, btn = (t, fn, cls) => el('button', { type: 'button', textContent: t, className: cls || '', onclick: fn });

  /* Only one monster per page. The extension's own one wins over the website's, and over an older copy left behind by an update. */
  const LEAVE = 'tmai-monster-leave'; let ended = false; const end = () => { ended = true; gone(); };
  function build() {
    document.removeEventListener(LEAVE, end); if (ext) document.dispatchEvent(new Event(LEAVE)); document.addEventListener(LEAVE, end); document.querySelectorAll('tmai-monster').forEach((n) => ext && n.remove());
    host = document.createElement('tmai-monster'); root = host.attachShadow({ mode: 'closed' });
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet]; } catch { root.append(el('style', { textContent: CSS })); }
    const canvas = el('canvas'); ui = { canvas, pet: el('div', { className: 'pet', tabIndex: 0 }, canvas), say: el('div', { className: 'say', hidden: true }), card: el('div', { className: 'card', hidden: true }) };
    ui.pet.setAttribute('role', 'button'); ui.say.setAttribute('role', 'status'); ui.card.setAttribute('role', 'dialog'); ui.card.setAttribute('aria-label', 'Your monster'); root.append(ui.pet, ui.say, ui.card); (document.body || document.documentElement).append(host);
    ui.pet.addEventListener('pointerdown', grab); ui.pet.addEventListener('pointermove', move); ui.pet.addEventListener('pointerup', drop); ui.pet.addEventListener('pointercancel', drop); ui.pet.addEventListener('dragstart', (e) => e.preventDefault());
    ui.pet.addEventListener('pointerenter', () => { clearTimeout(leaveT); if (peek) { peek = false; place(); } lively(); }); ui.pet.addEventListener('pointerleave', () => { if (!open && !drag) leaveT = setTimeout(() => { if (!open && !drag) { peek = true; place(); } }, 900); });
    ui.pet.addEventListener('keyup', () => ui.pet.classList.add('keys')); ui.pet.addEventListener('blur', () => ui.pet.classList.remove('keys'));
    ui.pet.addEventListener('keydown', (e) => { ui.pet.classList.add('keys'); const step = { ArrowUp: -.05, ArrowDown: .05 }[e.key]; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); const b = open && ui.card.querySelector('.col button'); if (b) b.focus(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); saveSpot({ edge: e.key === 'ArrowLeft' ? 'left' : 'right' }); place(); } else if (step) { e.preventDefault(); saveSpot({ at: Math.max(0, Math.min(1, at.at + step)) }); place(); } });
    /* Keys and clicks inside the card stay in the card, so page shortcuts do not fire. */
    for (const t of ['keydown', 'keyup', 'keypress']) ui.card.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { close(); ui.pet.classList.add('keys'); ui.pet.focus({ preventScroll: true }); } });
    startPet(); size(); spot(); pos = { ...to }; paint(); dress();
  }
  function startPet() { try { pet = G.Monster.create(ui.canvas, { clear: true, shells: 20, fine: .066, fps: 24, onLost: () => {} }); } catch { pet = null; } if (!pet) { ui.canvas.hidden = true; if (!ui.pic) { ui.pic = el('div', { textContent: '👾' }); ui.pic.style.cssText = 'font-size:64px;line-height:1.6;text-align:center'; ui.pet.append(ui.pic); } } else if (calm) pet.still(true); }
  function dress() { if (!pet) return; const born = !!s.born, m = !born ? 'happy' : urge ? 'calm' : now() < awake || view === 'meal' ? 'happy' : L.mood(s, now()), o = L.occasion(s, now()); pet.set({ ...(born ? L.look(s) : { stage: 0, seed: s.seed }), mood: m, wear: born ? (o ? o.wear : s.wear ? [s.wear] : []) : [] }); ui.pet.setAttribute('aria-label', born ? s.name + ', your monster. Press Enter to open, arrow keys to move.' : 'A monster egg. Press Enter to tap it.'); }
  /* Full speed while you are with it, slower when it just stands there. */
  function lively() { if (!pet) return; pet.rate(24); clearTimeout(idleT); idleT = setTimeout(() => pet && !open && !drag && pet.rate(10), 12000); }

  /* ---------- where it stands ---------- */
  const W = () => document.documentElement.clientWidth || innerWidth, H = () => innerHeight, big = () => SIZES[at.size];
  function size() { ui.pet.style.width = ui.pet.style.height = big() + 'px'; }
  function spot() {
    const z = big(), out = peek && !open && s.born ? z * .40 : z * .10; if (at.edge === 'bottom') to = { x: Math.max(0, Math.min(1, at.at)) * Math.max(0, W() - z), y: H() - z * .90, r: 0 }; else to = { x: at.edge === 'left' ? -out : W() - z + out, y: at.at * Math.max(0, H() - z), r: peek && !open && s.born ? (at.edge === 'left' ? 14 : -14) : 0 };
  }
  function place() { spot(); glide(); }
  function glide() { if (raf) return; const step = () => { raf = 0; if (!host || drag) return; const k = calm ? 1 : .20; for (const n of ['x', 'y', 'r']) pos[n] += (to[n] - pos[n]) * k; const near = Math.abs(to.x - pos.x) + Math.abs(to.y - pos.y) + Math.abs(to.r - pos.r) < .6; if (near) pos = { ...to }; paint(); if (!near) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  function paint() { ui.pet.style.transform = `translate(${pos.x.toFixed(1)}px,${pos.y.toFixed(1)}px) rotate(${pos.r.toFixed(1)}deg)`; beside(ui.say); beside(ui.card); }
  function beside(n) {
    if (n.hidden) return; const z = big(), w = n.offsetWidth, h = n.offsetHeight, card = n === ui.card, mid = pos.x + z / 2; let x, y;
    if (card && at.edge !== 'bottom' && W() > w + z + 16) { x = at.edge === 'left' ? pos.x + z * .92 : pos.x + z * .08 - w; y = pos.y + z / 2 - h / 2; } else { x = mid - w / 2; y = pos.y - z * .02 - h; if (y < 8) y = pos.y + z * .95; }
    n.style.left = Math.max(8, Math.min(W() - w - 8, x)) + 'px'; n.style.top = Math.max(8, Math.min(H() - h - 8, y)) + 'px';
  }

  /* ---------- picking it up ---------- */
  function grab(e) { if (e.button || !e.isPrimary) return; try { ui.pet.setPointerCapture(e.pointerId); } catch { /* fine without */ } drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - pos.x, dy: e.clientY - pos.y, lx: e.clientX, v: 0, on: false }; ui.pet.classList.remove('keys'); e.preventDefault(); }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return; if (!drag.on) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; drag.on = true; ui.pet.classList.add('held'); close(); hush(); if (pet) { pet.rate(30); if (s.born) pet.hold(true); } }
    drag.v = drag.v * .7 + (e.clientX - drag.lx) * .3; drag.lx = e.clientX; pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy, r: Math.max(-28, Math.min(28, drag.v * 1.6)) }; paint();
  }
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; ui.pet.classList.remove('held'); if (!d.on) { if (e.type === 'pointerup') toggle(); return; }
    if (pet && s.born) pet.hold(false); const z = big(), cx = pos.x + z / 2 + d.v * 6, far = { left: cx, right: W() - cx, bottom: (H() - pos.y - z) * 1.2 }, edge = Object.keys(far).sort((a, b) => far[a] - far[b])[0], c = (v) => Math.max(0, Math.min(1, v)); peek = false; saveSpot({ edge, at: edge === 'bottom' ? c(pos.x / Math.max(1, W() - z)) : c(pos.y / Math.max(1, H() - z)) }); place(); lively(); leaveT = setTimeout(() => { if (!open && !drag) { peek = true; place(); } }, 2500);
  }
  function eyes(e) { if (!pet || !host || drag) return; const z = big(), x = (e.clientX - pos.x - z / 2) / (W() * .35), y = -(e.clientY - pos.y - z / 2) / (H() * .45); if (Math.hypot(e.clientX - pos.x - z / 2, e.clientY - pos.y - z / 2) < z * .5) pet.point((e.clientX - pos.x) / z * 2 - 1, 1 - (e.clientY - pos.y) / z * 2, e.movementX / z, -e.movementY / z); else pet.watch(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))); }

  /* ---------- talking ---------- */
  function hush() { clearTimeout(sayT); ui.say.hidden = true; }
  function speak(t, ms) { if (open) { const n = ui.card.querySelector('.talk'); if (n) n.firstChild.textContent = t; return beside(ui.card); } hush(); ui.say.textContent = t; ui.say.hidden = false; peek = false; place(); beside(ui.say); lively(); sayT = setTimeout(() => { hush(); if (!open) { peek = true; place(); } }, ms || 3000 + t.length * 65); }
  function toggle() { if (!s.born) return tapEgg(); if (open) return close(); hush(); open = true; peek = false; view = 'main'; place(); draw(); ui.card.hidden = false; beside(ui.card); lively(); if (pet && L.mood(s, now()) !== 'sleep') pet.act('love', 1.2); }
  function close() { if (!open) return; clearTimeout(urge); urge = 0; if (pet) pet.breathe(null); open = false; view = 'main'; meal = null; ui.card.hidden = true; peek = true; dress(); place(); }
  async function tapEgg() {
    taps++; if (pet) pet.crack(Math.min(1, taps / 4)); if (taps < 5) return speak(['It moved!', 'A crack! Keep going.', 'I can hear breathing.', 'One more tap!'][taps - 1], 6000);
    await change((v) => (v.born ? v : { ...v, born: now(), rules: ['calm', 'risk', 'stop'], fest: ['world'] })); dress(); if (pet) pet.hatch(); speak('Hello! Are you my trader? Pick me up, I like it. Click me to talk.', 9000);
  }
  function draw(keepSay) {
    const old = keepSay && ui.card.querySelector('.talk'), text = old ? old.firstChild.textContent : L.greet(s, now()), d = s.days[key()] || {}, done = L.fed(d), nx = L.next(s), talk = el('div', { className: 'talk' }, document.createTextNode(text)); talk.setAttribute('role', 'status');
    const head = el('div', { className: 'head' }, el('b', { textContent: s.name }), el('span', { textContent: C.AGES[L.stage(s)][1] + ', day ' + L.age(s, now()) }), Object.assign(btn('×', close, 'x'), { title: 'Close' })), body = el('div', { className: 'col' }); head.lastChild.setAttribute('aria-label', 'Close');
    if (view === 'main') {
      const bar = el('i'); bar.style.transform = 'scaleX(' + Math.max(.03, nx ? (nx.to - nx.from - nx.need) / (nx.to - nx.from) : 1) + ')'; if (!done) body.append(btn('Feed ' + s.name, () => { meal = { kept: {}, feel: '' }; view = 'meal'; draw(); dress(); speak('Which rules did we keep? I like green ones.'); }, 'main'));
      body.append(el('div', { className: 'two' }, btn('I am tempted', () => { view = 'urge'; draw(); speak('I am glad you came to me first.'); }), done ? btn('Change my day', () => { meal = { kept: { ...(d.kept || {}) }, feel: d.feel || '' }; view = 'meal'; draw(); dress(); }) : btn('I did not trade', () => feed({ none: true }, 'rest'))));
      const q = !done && L.question(s, now()); if (q) body.append(el('p', { className: 'hint', textContent: q[1] }), el('div', { className: 'chips' }, ...q[2].map((o) => btn(o, async () => { await change((v) => ({ ...v, answers: { ...v.answers, [q[0]]: { a: o, k: key() } } })); draw(); speak('Thank you. I will remember that.'); if (pet) pet.act('love', 2); }))));
      else body.append(el('div', { className: 'chips' }, btn('How am I doing?', () => speak(doing())), btn('Tell me a story', () => { const f = C.FINDS[(story++ + L.num(key())) % (C.FINDS.length - 1)]; speak(f[0] + ' ' + f[2] + ' ' + f[3]); }), btn('Cheer me up', () => { if (pet) pet.act('love', 2.5); speak(L.say(s, 'pet', now()) + ' ' + (L.goodDays(s) ? 'We already have ' + L.goodDays(s) + (L.goodDays(s) === 1 ? ' good day' : ' good days') + ' together.' : 'Our first good day is waiting.')); })));
      body.append(el('div', {}, el('div', { className: 'bar' }, bar), el('p', { className: 'hint', textContent: nx ? nx.need + (nx.need === 1 ? ' more good day until ' : ' more good days until ') + nx.name : 'Fully grown.' })));
      const more = ext ? btn('Our story and settings', () => { try { ext.runtime.sendMessage({ open: 'panel' }).catch(() => {}); } catch { gone(); } close(); }) : el('a', { className: 'b', href: G.MonsterWidget && G.MonsterWidget.page ? G.MonsterWidget.page : G.Brand.url, textContent: 'Our story and settings' }); body.append(more, el('div', { className: 'chips' }, btn('Size: ' + { S: 'small', M: 'medium', L: 'large' }[at.size], () => { saveSpot({ size: { S: 'M', M: 'L', L: 'S' }[at.size] }); size(); place(); draw(true); }), btn('Hide today', () => { saveSpot({ until: L.keyOf(now()) }); gone(); }), btn('Hide on this site', () => { saveSpot({ off: [...at.off, site] }); gone(); })));
    } else if (view === 'meal') {
      body.append(el('div', {}, ...s.rules.map((id, i) => { const b = (v, t, c) => { const n = btn(t, () => { if (meal.kept[id] === v) return; meal.kept[id] = v; if (pet) pet.feed(!!v, i % 2 ? .7 : -.7); draw(true); const again = ui.card.querySelectorAll('.rule')[i].querySelector('.' + c); if (again) again.focus(); }, c + (meal.kept[id] === v ? ' on' : '')); n.setAttribute('aria-pressed', meal.kept[id] === v); n.setAttribute('aria-label', t + ': ' + L.text(s, id)); return n; }; return el('div', { className: 'rule' }, el('span', { textContent: L.text(s, id) }), b(1, 'Yes', 'yes'), b(0, 'No', 'no')); })),
        el('div', { className: 'chips' }, ...C.FEEL.map(([id, n]) => btn(n, () => { meal.feel = meal.feel === id ? '' : id; draw(true); }, meal.feel === id ? 'on' : ''))), el('div', { className: 'two' }, btn('Back', () => { meal = null; view = 'main'; draw(); dress(); }), btn('Done', () => { const left = s.rules.filter((id) => !(id in meal.kept)).length; if (left) return speak(left === 1 ? 'One rule is still open.' : left + ' rules are still open.'); const kept = Object.fromEntries(s.rules.map((id) => [id, meal.kept[id]])), v = Object.values(kept), n = v.reduce((a, b) => a + b, 0); feed({ kept, feel: meal.feel }, n === v.length ? 'all' : n ? 'some' : 'none0'); }, 'main')));
    } else if (view === 'urge') body.append(el('p', { className: 'hint', textContent: 'What do you want to do?' }), el('div', { className: 'chips' }, ...C.URGES.map(([id, n]) => btn(n, () => breathe(id)))), btn('Not now', () => { view = 'main'; draw(); }, 'link'));
    const had = root.activeElement && ui.card.contains(root.activeElement); ui.card.replaceChildren(head, talk, body); if (had) { const b = body.querySelector('button'); if (b) b.focus({ preventScroll: true }); } beside(ui.card);
  }
  function doing() { const l = L.log(s).slice(-10).filter((d) => d.kept); if (!l.length) return 'We have only just met. Feed me tonight and I will start to know.'; const p = Math.round(l.reduce((a, d) => a + d.score, 0) / l.length), i = L.insights(s); return `Lately you keep ${p}% of your rules. ` + (i.length ? i[0].text : p === 100 ? 'I am very proud.' : 'I will notice more when we have more days.'); }
  async function feed(data, kind) {
    const k = key(), before = L.stage(s); await change((v) => { const d = v.days[k] || {}, n = { urges: d.urges || [], ...(d.note ? { note: d.note } : {}), ...data }, r = L.clean({ ...v, days: { ...v.days, [k]: n } }); return { ...r, grown: Math.max(v.grown, L.stage(r)) }; });
    const grew = L.stage(s) > before; meal = null; view = 'main'; awake = now() + 6000; draw(); dress(); speak(grew ? L.fill(s, 'I grew! I am a ' + C.AGES[L.stage(s)][1].toLowerCase() + ' now. Thank you, {you}!') : L.say(s, kind, k)); if (pet) grew ? pet.grow() : pet.act(kind === 'none0' ? 'uneasy' : 'love', 3); setTimeout(() => host && dress(), 6200);
  }
  function breathe(kind) {
    const t0 = performance.now(), big_ = el('p', { className: 'big' }), left = el('p', { className: 'hint' }), skip = btn('Skip the breathing', () => end(), 'link'), talk = ui.card.querySelector('.talk'), box = ui.card.lastChild; left.style.textAlign = 'center'; talk.firstChild.textContent = C.URGES.find((u) => u[0] === kind)[2]; const past = L.recall(s, now(), kind); if (past) talk.append(el('small', { textContent: past })); box.replaceChildren(big_, left, skip); beside(ui.card);
    const end = () => { clearTimeout(urge); urge = 0; if (pet) pet.breathe(null); dress(); const save = async (won) => { const k = key(); await change((v) => { const d = v.days[k] || {}; return { ...v, days: { ...v.days, [k]: { ...d, urges: [...(d.urges || []), [now(), kind, won]] } } }; }); view = 'main'; dress(); draw(); speak(L.say(s, won ? 'won' : 'gave', now())); if (pet) pet.act(won ? 'radiant' : 'happy', 3); }; talk.replaceChildren(document.createTextNode('How does it feel now?')); box.replaceChildren(btn('The feeling passed', () => save(true), 'main'), btn('I did it anyway', () => save(false))); beside(ui.card); };
    const tick = () => { const t = (performance.now() - t0) / 1000, n = Math.floor(t / 10), p = t % 10; if (n >= 6) return end(); if (pet) pet.breathe(p < 4 ? .5 - .5 * Math.cos((p / 4) * Math.PI) : .5 + .5 * Math.cos(((p - 4) / 6) * Math.PI)); big_.textContent = p < 4 ? 'Breathe in' : 'Breathe out'; left.textContent = n === 5 ? 'Last breath' : 6 - n + ' breaths left'; urge = setTimeout(tick, 40); }; tick(); dress(); lively();
  }
  /* Speaks first only once a day, and once in the evening if the reminder is on. */
  function hello() {
    if (host && !s.born && !at.hello && !document.hidden) { saveSpot({ hello: 'egg' }); return speak('Something is moving in there. Tap the egg!', 9000); }
    if (!host || !s.born || open || drag || document.hidden) return; const k = L.keyOf(now()), o = L.occasion(s, now()); if (at.hello !== k && at.hello !== k + '+') { saveSpot({ hello: k }); speak(L.greet(s, now()), 8000); if (o) { if (pet) pet.grow(); change((v) => ({ ...v, seen: o.id + k, closet: [...new Set([...v.closet, ...o.wear])] })); } return; }
    const d = new Date(now()), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); if (s.remind && at.hello === k && hm >= s.remindAt && d.getDay() % 6 && !L.fed(s.days[key()])) { saveSpot({ hello: k + '+' }); speak(L.say(s, 'evening', k), 9000); }
  }

  /* ---------- life cycle ---------- */
  function gone() { if (!host) return; clearTimeout(sayT); clearTimeout(urge); clearTimeout(leaveT); clearTimeout(idleT); urge = 0; if (raf) cancelAnimationFrame(raf); raf = 0; if (pet) pet.gone(); pet = null; host.remove(); host = null; open = false; drag = null; }
  function sync() { if (ended) return; if (!ext && !host && document.querySelector('tmai-monster')) return; if (allowed()) { if (!host) { peek = true; view = 'main'; build(); setTimeout(hello, 1200); } else { size(); if (!drag) place(); if (!urge && !meal) { dress(); if (open && view === 'main') draw(true); } } } else gone(); }
  function alive() { if (ext) { try { if (!ext.runtime.id) throw 0; } catch { gone(); return false; } } return true; }
  (async function start() {
    [s, at] = [L.clean(await get(L.KEY).catch(() => null)), cleanSpot(await get(SPOT).catch(() => null))]; if (!s.seed) { const a = new Uint32Array(1); crypto.getRandomValues(a); s.seed = a[0] || 1; if (allowed()) put(L.KEY, s); } if (!document.hidden) (G.requestIdleCallback || setTimeout)(() => !document.hidden && sync(), G.requestIdleCallback ? { timeout: 1500 } : 200);
    if (ext) ext.storage.onChanged.addListener((ch, area) => { if (area !== 'local') return; if (ch[L.KEY]) s = L.clean(ch[L.KEY].newValue); if (ch[SPOT]) at = cleanSpot(ch[SPOT].newValue); if ((ch[L.KEY] || ch[SPOT]) && !document.hidden) sync(); }); else addEventListener('storage', (e) => { if (e.key === L.KEY || e.key === SPOT) (async () => { s = L.clean(await get(L.KEY)); at = cleanSpot(await get(SPOT)); if (!document.hidden) sync(); })(); });
    addEventListener('pointermove', eyes, { passive: true }); addEventListener('resize', () => { if (host && allowed()) { if (!drag) { spot(); pos = { ...to }; paint(); } } else if (!document.hidden) sync(); }); document.addEventListener('fullscreenchange', () => { if (host) host.toggleAttribute('data-off', !!document.fullscreenElement); });
    addEventListener('pointerdown', (e) => { if (open && host && !e.composedPath().includes(host) && view === 'main') close(); }, { passive: true, capture: true });
    /* A hidden tab keeps no graphics memory: the monster leaves and comes back with you. */
    let away = 0; document.addEventListener('visibilitychange', async () => { clearTimeout(away); if (!alive()) return; if (document.hidden) { if (pet) pet.pause(true); if (!urge && !meal) away = setTimeout(gone, 20000); } else { s = L.clean(await get(L.KEY)); at = cleanSpot(await get(SPOT)); if (pet) pet.pause(false); sync(); hello(); } });
    setInterval(() => { if (alive() && !document.hidden) { if (host && !allowed()) gone(); else if (host && !urge && !meal) { dress(); hello(); } else if (!host) sync(); } }, 60000);
  })();
})();

}
