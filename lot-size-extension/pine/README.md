# Lot Size Calculator for TradingView

**Click your entry and your stop on the chart, and see how many lots to trade.** Works for forex, gold (XAUUSD), indices (US100, US30), crypto, stocks and futures.

![Pine Script v6](https://img.shields.io/badge/Pine%20Script-v6-F59E0B) ![License: MIT](https://img.shields.io/badge/License-MIT-10B981)

The size is always rounded **down**, with spread and commission included, so a normal stop-out costs no more than the risk you chose.

## What you see

For a gold buy at 2650 with the stop at 2640, a 10,000 USD account and 1% risk:

| Lot Size Calculator | Buy |
|---|---|
| **Trade size** | **0.1 lots** |
| Loss at stop | 100.00 USD |
| Profit at target | 200.00 USD |
| Reward for 1 risked | 2.00 |
| Stop distance | 100.0 pips |
| Break-even price | 2650.00 |
| Units in 1 lot | 100 |
| Costs | Not entered |

It also draws your entry, stop and target on the chart.

## Install

1. Open [`lot_size_calculator.pine`](lot_size_calculator.pine) and copy all of it.
2. In TradingView, open a chart and then the **Pine Editor**.
3. Paste the code over what is there, save it, and choose **Add to chart**.
4. Click your entry price on the chart, then your stop loss.
5. Open the indicator's settings and enter your balance, account currency and risk.

A stop below the entry is a buy. A stop above it is a sell.

## Features

- Risk by percent or by a fixed amount of money
- 10 account currencies: USD, EUR, GBP, AED, INR, AUD, CAD, CHF, NZD, JPY
- Spread and commission included in the size, the profit and the break-even price
- Your own target price, or an automatic one such as 2 times the risk
- Daily loss limit: the trade is made smaller if it could lose more than you may still lose today
- Your broker's lot step, smallest order and largest order
- A clear message instead of a wrong number when something does not fit, such as a target on the wrong side

## Check your broker's lot size first

Brokers do not agree on gold, indices and crypto. One lot of US100 can be 1, 10 or 100 units, so the wrong number makes a trade 10 or 100 times too big. The script starts with these values:

| Market | Units in 1 lot | 1 pip or point |
|---|---|---|
| Forex | 100,000 | 0.0001 (0.01 for JPY and INR pairs) |
| Gold | 100 | 0.10 |
| Silver | 5,000 | 0.01 |
| Oil | 1,000 | 0.01 |
| Indices (US100, US30, GER40 and others) | 1 | 1.00 |
| BTC, ETH | 1 | 1.00 |
| Futures | the contract's own size | the smallest price step |
| Everything else | 1 | the smallest price step |

If your broker's contract details say something else, type it in **Units in 1 lot** under **My broker**.

## How it is calculated

```
loss per lot = (stop distance + spread) x units in 1 lot x exchange rate + commission
lots         = risk / loss per lot, rounded down to the lot step
```

Example: EURUSD, 100 USD risk, 10-pip stop, 1.5-pip spread and 7 USD commission.
One lot can lose 100 + 15 + 7 = 122 USD, so the size is 0.81 lots, and the loss at the stop is 98.82 USD.

## Good to know

- **It is a calculator.** It gives no buy or sell signals and places no orders.
- **Prices can slip.** In fast markets a stop can fill at a worse price, and the loss is then bigger.
- **Exchange rates** come from TradingView's daily rates. If your account currency is the first one in the pair, such as USDJPY on a USD account, the price itself is used.
- **When you change the symbol,** set the entry and stop again. The script warns you if the old prices are far from the new chart.
- **With the entry at 0,** it uses the live price, so the size changes as the price moves.

## How it was tested

More than 2,000 random trades on 47 markets and 10 account currencies were compared with a separate calculation, using an open-source Pine engine.

## More free trading tools

[TradingMonsterAI.com](https://tradingmonsterai.com/?utm_source=github&utm_medium=readme&utm_campaign=lot_size_calculator)

## Contributing

Found a wrong number? Open an issue with the symbol, your settings, the result you got and the result you expected.

## License

[MIT](LICENSE). Use it, change it and share it. Keep the copyright notice.

## Disclaimer

For education only. This is not financial advice, and trading can lose you money. Check every number against your broker's contract details before you trade.

"TradingView" and "Pine Script" are trademarks of TradingView, Inc. This project is not connected to TradingView.
