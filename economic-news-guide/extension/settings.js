/* Saved settings, checked before use so damaged data can never break the page or the alerts. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./markets.js'));
  else root.NewsSettings = factory(root.News, root.Markets);
})(typeof self !== 'undefined' ? self : this, function (N, Markets) {
  'use strict';
  const CCY = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
  const whole = (v, max, or) => (Number.isInteger(v) && v >= 0 && v <= max ? v : or), pick = (v, all, or) => (all.includes(v) ? v : or);
  function clean(v) {
    const o = v && typeof v === 'object' ? v : {};
    return {
      sym: typeof o.sym === 'string' && Object.hasOwn(Markets, o.sym) ? o.sym : 'XAUUSD',
      tz: typeof o.tz === 'string' && o.tz && N.isZone(o.tz) ? o.tz : '',
      h12: typeof o.h12 === 'boolean' ? o.h12 : null,
      rule: pick(o.rule, ['own', 'ftmo'], 'own'), before: whole(o.before, 240, 5), after: whole(o.after, 240, 5), min: pick(o.min, [1, 2, 3], 3),
      alerts: !!o.alerts, lead: pick(o.lead, [0, 2, 5, 15, 30, 60], 15), alertMin: pick(o.alertMin, [1, 2, 3], 3), badge: o.badge !== false,
      mine: o.mine !== false, show: pick(o.show, [1, 2, 3], 2),
      own: (Array.isArray(o.own) ? o.own : []).filter((x) => x && Number.isFinite(x.t) && x.t > 0 && x.t < 4102444800000 && typeof x.name === 'string' && x.name.trim() && CCY.includes(x.ccy)).slice(0, 50).map((x) => ({ t: Math.round(x.t / N.MIN) * N.MIN, name: x.name.trim().slice(0, 60), ccy: x.ccy }))
    };
  }
  return { KEY: 'news', CCY, clean };
});
