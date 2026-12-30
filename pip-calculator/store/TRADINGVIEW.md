# TradingView publishing text

TradingView does not allow outside links, website names or company names in a script's title, description, release notes, code or chart. This also covers links with UTM tags. Only Premium members may put a link in their profile **Signature**, which TradingView shows under every script. If you have one, use:

`https://tradingmonsterai.com/?utm_source=tradingview&utm_medium=signature&utm_campaign=pip_calculator`

Publish as **private** first. A public script can be edited for only 15 minutes.

## Title

Pip Calculator and Ruler

## Description

This script shows what one pip is worth on your chart in your account currency. A ruler measures the pips and the profit or loss between two prices.

WHAT IT ADDS
Brokers disagree on what a pip is for gold (0.10 or 0.01) and on how big one lot is for indices and crypto. The panel shows the sizes it uses, lets you change them, and always shows what a 1.00 price move is worth, which stays the same whatever you call a pip. It also shows the average bar and today's range in pips, to help you judge a stop distance.

HOW IT CALCULATES
Value of 1 pip = pip size x units in 1 lot x lots x exchange rate.
Ruler result = pips between the two prices x value of 1 pip.
The usual bar is the 14-bar average true range divided by the pip size.

HOW TO USE IT
1. Add it to the chart and enter your lots and account currency.
2. For the ruler, enter an entry price and an exit price, and choose Buy or Sell.
3. Check "Units in 1 lot" and "Size of 1 pip" against your broker's contract details.

LIMITS
It is a calculator. It gives no signals and places no orders. The ruler does not include spread or commission. Exchange rates are daily rates. Today's range and the usual bar keep changing until the bar closes.

For education only, not financial advice.

## Chart picture

- Use XAUUSD on 15 minutes with the ruler drawn between two clear prices.
- Remove every other indicator. Keep the symbol, timeframe and script name visible, and leave the settings the reader needs easy to see.
- Do not add a logo, a website name or decoration.
