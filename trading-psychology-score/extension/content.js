/* The words of the tool: areas, questions, plans and sources. Scoring is in engine.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Content = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* Five areas. `day` is the end-of-day question that checks the same habit. */
  const AREAS = [
    { id: 'plan', name: 'Following my plan', leak: 'Trading without a plan', day: 'Every trade was in my plan', why: 'Trades outside a plan are hard to repeat and hard to learn from.',
      plans: ['If a trade is not in my written plan, then I do not take it.', 'If I want to enter, then I first say my entry, stop loss and target out loud.'] },
    { id: 'risk', name: 'Risk and losses', leak: 'Letting losses grow', day: 'I kept my stop loss and my planned risk', why: 'Many private investors close winners early and hold losers too long.',
      plans: ['If my trade is open, then I never move the stop loss further away.', 'If I feel sure about a trade, then I still risk the same amount.'] },
    { id: 'patience', name: 'Patience', leak: 'Chasing and overtrading', day: 'I did not chase price or take extra trades', why: 'Studies of private investors link trading more often with lower returns.',
      plans: ['If price moves without me, then I wait for the next setup.', 'If I reach my trade limit, then I close the chart for the day.'] },
    { id: 'calm', name: 'Staying calm', leak: 'Trading on emotion', day: 'After a win or a loss, I waited before the next trade', why: 'In a study of 80 day traders, stronger emotional reactions to wins and losses went with worse results.',
      plans: ['If I lose a trade, then I stand up and leave the screen for 15 minutes.', 'If I feel angry or excited, then I wait until I feel normal before I trade.'] },
    { id: 'review', name: 'Preparing and reviewing', leak: 'Not learning from my trades', day: 'I wrote down why I took each trade', why: 'Without notes, it is easy to remember only the good trades.',
      plans: ['If I close a trade, then I write one sentence about it before the next one.', 'If it is the end of the week, then I read all my trades once.'] }
  ];
  /* The self-test: [area, statement, 1 when "always" is good or -1 when "always" is bad]. Half point each way. */
  const QUIZ = [
    ['plan', 'I knew my entry, stop loss and target before I entered.', 1],
    ['risk', 'I moved my stop loss further away to avoid a loss.', -1],
    ['patience', 'I waited for my setup, even when nothing happened for hours.', 1],
    ['calm', 'After a loss, I entered again quickly to win the money back.', -1],
    ['review', 'I wrote down why I took each trade.', 1],
    ['plan', 'I took trades that were not part of my plan.', -1],
    ['risk', 'I risked about the same small amount on every trade.', 1],
    ['patience', 'I jumped into a move because I was afraid to miss it.', -1],
    ['calm', 'I could accept a loss and carry on normally.', 1],
    ['review', 'I started trading without checking news or key price levels.', -1],
    ['plan', 'I followed my rules, even after several losses.', 1],
    ['risk', 'I held a losing trade and hoped it would come back.', -1],
    ['patience', 'I stopped when I reached my limit of trades for the day.', 1],
    ['calm', 'After a few wins, I took bigger or careless trades.', -1],
    ['review', 'I looked back at my trades at least once a week.', 1],
    ['plan', 'I changed my strategy after one or two bad trades.', -1],
    ['risk', 'I knew the most I could lose in a day, and stopped there.', 1],
    ['patience', 'I traded because I was bored.', -1],
    ['calm', 'I slept and ate normally on trading days.', 1],
    ['review', 'I repeated a mistake that I already knew about.', -1]
  ];
  const ANSWERS = ['Never', 'Rarely', 'Sometimes', 'Often', 'Always'];
  /* Not part of the score. A worrying answer shows where to find help. */
  const CARE = ['I traded with money I needed for bills or food.', 'I tried to trade less or stop, but could not.'];

  /* Before trading. `stop` means a "no" is reason enough to wait. */
  const PRE = [
    { q: 'I am not trying to win back money', stop: true, no: 'Trying to win money back often leads to bigger risks. Come back when today does not have to fix yesterday.' },
    { q: 'I know the most I can lose today', stop: true, no: 'Decide the most you can lose today, and write it down first.' },
    { q: 'I know exactly what setup I am waiting for', no: 'Write down your setup in one sentence.' },
    { q: 'I feel calm, not angry or rushed', no: 'Take ten slow breaths or a short walk, then check again.' },
    { q: 'I slept well enough to think clearly', no: 'Tired people tend to look more at possible gains and less at losses. Trade smaller or skip today.' },
    { q: 'I can give the chart my full attention', no: 'Trade later, when you have time for it.' }
  ];
  const SOURCES = [
    ['Emotional reactions and day traders’ results (Lo, Repin, Steenbarger, 2005)', 'https://www.nber.org/papers/w11243'],
    ['How private investors behave (Barber, Odean)', 'https://faculty.haas.berkeley.edu/odean/'],
    ['“If–then” plans and reaching goals (Gollwitzer, Sheeran, 2006)', 'https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions'],
    ['Lost sleep and risky choices (Venkatraman and others, 2007)', 'https://pubmed.ncbi.nlm.nih.gov/17552375']
  ];
  const HELP = 'https://www.gamblingtherapy.org/';
  return { AREAS, QUIZ, ANSWERS, CARE, PRE, SOURCES, HELP };
});
