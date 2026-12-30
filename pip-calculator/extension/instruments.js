/*
 * Instrument presets and currencies.
 *
 * contract = units per 1.0 lot, so a price move of 1.00 is worth `contract`
 *            in the quote currency for 1.0 lot.
 * pip      = the price move the trader calls "1 pip" or "1 point".
 * point    = 1 point as MetaTrader counts it (0.00001 for EURUSD, 0.01 for gold). Same as pip when left out.
 * varies   = brokers disagree on this contract size, so ask the user to check it.
 */
(function (root) {
  'use strict';

  const CURRENCIES = {
    USD: { symbol: '$', name: 'US dollar' },
    EUR: { symbol: '€', name: 'Euro' },
    GBP: { symbol: '£', name: 'British pound' },
    AED: { symbol: 'AED', name: 'UAE dirham' },
    INR: { symbol: '₹', name: 'Indian rupee' },
    AUD: { symbol: 'A$', name: 'Australian dollar' },
    CAD: { symbol: 'C$', name: 'Canadian dollar' },
    CHF: { symbol: 'CHF', name: 'Swiss franc' },
    NZD: { symbol: 'NZ$', name: 'New Zealand dollar' },
    JPY: { symbol: '¥', name: 'Japanese yen' }
  };

  // Which currency is written first in a market pair (GBPUSD, not USDGBP).
  const PAIR_ORDER = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'AED', 'INR', 'JPY'];

  /*
   * Starting exchange rates: units per 1 US dollar, from the European Central Bank
   * (AED is its fixed peg). They only keep the math working offline. The screen marks
   * them as estimates until the user types today's rate. Refresh before each release.
   */
  const DEFAULT_RATES = {
    date: '2026-12-29',
    perUSD: { USD: 1, EUR: 0.93791, GBP: 0.78236, AUD: 1.5368, NZD: 1.8634, CAD: 1.4384, CHF: 0.86682, AED: 3.6725, INR: 93.573, JPY: 162.79 }
  };
  // Every pair as { USDJPY: { v: '161.95', est: true }, ... }
  function estimatedRates() {
    const out = {}, r = DEFAULT_RATES.perUSD;
    PAIR_ORDER.forEach((a, i) => PAIR_ORDER.slice(i + 1).forEach((b) => (out[a + b] = { v: String(Number((r[b] / r[a]).toPrecision(5))), est: true })));
    return out;
  }

  const INSTRUMENTS = {};
  const add = (sym, name, group, spec) => {
    INSTRUMENTS[sym] = Object.assign(
      { sym, name, group, base: null, quote: 'USD', contract: 1, pip: 1, digits: 2, step: 0.01, min: 0.01, unit: 'lots', pipName: 'points', varies: false },
      spec
    );
  };

  const FOREX = (
    'EURUSD GBPUSD USDJPY USDCHF USDCAD AUDUSD NZDUSD ' +
    'EURGBP EURJPY EURCHF EURAUD EURCAD EURNZD ' +
    'GBPJPY GBPCHF GBPAUD GBPCAD GBPNZD ' +
    'AUDJPY AUDCAD AUDCHF AUDNZD NZDJPY NZDCAD NZDCHF CADJPY CADCHF CHFJPY USDINR'
  ).split(' ');
  FOREX.forEach((s) => {
    const base = s.slice(0, 3);
    const quote = s.slice(3);
    const jpy = quote === 'JPY';
    const inr = quote === 'INR';
    add(s, CURRENCIES[base].name + ' / ' + CURRENCIES[quote].name, 'Forex', {
      base, quote, contract: 100000, pip: jpy || inr ? 0.01 : 0.0001, point: jpy ? 0.001 : inr ? 0.0001 : 0.00001, digits: jpy ? 3 : inr ? 4 : 5, pipName: 'pips'
    });
  });

  add('XAUUSD', 'Gold', 'Metals', { contract: 100, pip: 0.1, point: 0.01, pipName: 'pips', varies: true });
  add('XAGUSD', 'Silver', 'Metals', { contract: 5000, pip: 0.01, point: 0.001, digits: 3, pipName: 'pips', varies: true });

  add('US100', 'NAS100, USTEC, Nasdaq 100', 'Indices', { varies: true });
  add('US30', 'Dow Jones 30 (DJ30, WS30)', 'Indices', { varies: true });
  add('SPX500', 'S&P 500 (US500)', 'Indices', { varies: true });
  add('US2000', 'Russell 2000', 'Indices', { varies: true });
  add('GER40', 'DAX 40 (DE40)', 'Indices', { quote: 'EUR', varies: true });
  add('UK100', 'FTSE 100', 'Indices', { quote: 'GBP', varies: true });
  add('JP225', 'Nikkei 225', 'Indices', { quote: 'JPY', varies: true });

  add('USOIL', 'WTI crude oil', 'Energy', { contract: 1000, pip: 0.01, varies: true });
  add('UKOIL', 'Brent crude oil', 'Energy', { contract: 1000, pip: 0.01, varies: true });

  add('BTCUSD', 'Bitcoin', 'Crypto', { varies: true });
  add('ETHUSD', 'Ethereum', 'Crypto', { varies: true });
  add('SOLUSD', 'Solana', 'Crypto', { pip: 0.01, varies: true });
  add('XRPUSD', 'XRP', 'Crypto', { pip: 0.0001, digits: 4, varies: true });
  add('BNBUSD', 'BNB', 'Crypto', { pip: 0.01, varies: true });
  add('LTCUSD', 'Litecoin', 'Crypto', { pip: 0.01, varies: true });
  add('BCHUSD', 'Bitcoin Cash', 'Crypto', { pip: 0.01, varies: true });
  add('AVAXUSD', 'Avalanche', 'Crypto', { pip: 0.01, digits: 3, varies: true });
  add('LINKUSD', 'Chainlink', 'Crypto', { pip: 0.01, digits: 3, varies: true });
  add('DOTUSD', 'Polkadot', 'Crypto', { pip: 0.001, digits: 4, varies: true });
  add('ADAUSD', 'Cardano', 'Crypto', { pip: 0.0001, digits: 5, varies: true });
  add('DOGEUSD', 'Dogecoin', 'Crypto', { pip: 0.0001, digits: 5, varies: true });

  const api = { CURRENCIES, PAIR_ORDER, INSTRUMENTS, DEFAULT_RATES, estimatedRates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Instruments = api;
})(typeof self !== 'undefined' ? self : this);
