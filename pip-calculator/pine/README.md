# Pip Calculator and Ruler for TradingView

**See what one pip is worth on any chart, in your own currency, and measure the pips and money between two prices.** Works for forex, gold (XAUUSD), indices (US100, US30), crypto, stocks and futures.

![Pine Script v6](https://img.shields.io/badge/Pine%20Script-v6-F59E0B) ![License: MIT](https://img.shields.io/badge/License-MIT-10B981)

## What you see

For 1 lot of gold on a USD account, with the ruler from 2650 to 2660:

| Pip Calculator | 1 lot |
|---|---|
| **1 pip (0.1)** | **10.00 USD** |
| Price moves by 1.00 | 100.00 USD |
| Units in 1 lot | 100 |
| Usual bar (14) | the average size of the last 14 bars, in pips |
| Today's range | today's high to low, in pips |
| Buy result | 100 pips = 1,000.00 USD |

## Install

1. Open [`pip_ruler.pine`](pip_ruler.pine) and copy all of it.
2. In TradingView, open a chart and then the **Pine Editor**.
3. Paste the code over what is there, save it, and choose **Add to chart**.
4. Open the indicator's settings and enter your lots and account currency.
5. To use the ruler, type an entry price and an exit price, and choose Buy or Sell.

## Features

- Value of one pip for your lot size, in USD, EUR, GBP, AED, INR, AUD, CAD, CHF, NZD or JPY
- A ruler that draws both prices and shows the pips and the profit or loss
- The size of a usual bar and of today's range in pips, to help you judge whether a stop is too tight
- Your own pip size and lot size, for brokers that count differently

## Is a gold pip 0.10 or 0.01?

Brokers disagree, and mixing them up makes your pips 10 times wrong. The script uses 0.10 for gold. If your broker uses 0.01, type it in **Size of 1 pip**. The row **Price moves by 1.00** is the same either way, so you can always check with it.

The script starts with these values:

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

Lot sizes for gold, indices and crypto also differ between brokers. Check your contract details, and type your own number in **Units in 1 lot** if needed.

## How it is calculated

```
value of 1 pip = pip size x units in 1 lot x lots x exchange rate
ruler result   = pips between the two prices x value of 1 pip
```

Example: EURUSD with 1 lot on a USD account is 0.0001 x 100,000 x 1 = 10 USD for each pip.

## Good to know

- **It is a calculator.** It gives no buy or sell signals and places no orders.
- **Spread and commission are not included** in the ruler result.
- **Exchange rates** come from TradingView's daily rates. If your account currency is the first one in the pair, such as USDJPY on a USD account, the price itself is used.
- **The panel updates with the live price,** so today's range and the usual bar can change until the bar closes.

## How it was tested

More than 600 random cases on 47 markets and 10 account currencies were compared with a separate calculation, using an open-source Pine engine.

## More free trading tools

[TradingMonsterAI.com](https://tradingmonsterai.com/?utm_source=github&utm_medium=readme&utm_campaign=pip_calculator)

## Contributing

Found a wrong number? Open an issue with the symbol, your settings, the result you got and the result you expected.

## License

[MIT](LICENSE). Use it, change it and share it. Keep the copyright notice.

## Disclaimer

For education only. This is not financial advice, and trading can lose you money. Check every number against your broker's contract details before you trade.

"TradingView" and "Pine Script" are trademarks of TradingView, Inc. This project is not connected to TradingView.
