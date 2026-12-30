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
