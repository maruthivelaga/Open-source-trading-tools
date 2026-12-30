# TradingView publishing text

TradingView does not allow outside links, website names or company names in a script's title, description, release notes, code or chart. This also covers links with UTM tags. Only Premium members may put a link in their profile **Signature**, which TradingView shows under every script. If you have one, use:

`https://tradingmonsterai.com/?utm_source=tradingview&utm_medium=signature&utm_campaign=lot_size_calculator`

Publish as **private** first. A public script can be edited for only 15 minutes.

## Title

Lot Size Calculator with Costs and Daily Loss Limit

## Description

This script tells you how many lots to trade so that hitting your stop costs no more than the risk you chose. Click your entry and stop on the chart when you add it. The panel then shows the trade size, the loss at the stop, the profit at the target, the reward for each 1 risked and the break-even price.

WHAT IT ADDS
Many size calculators leave out trading costs, so the real loss is bigger than planned. This one includes spread and commission in the size, always rounds down to the lot step, and makes the trade smaller when a daily loss limit is close. If something does not fit, it shows the reason instead of a number.

HOW IT CALCULATES
Loss per lot = (stop distance + spread) x units in 1 lot x exchange rate + commission.
Lots = risk / loss per lot, rounded down.
For a pair that starts with your account currency, such as USDJPY on a USD account, the rate is taken at the stop price, because that is where the loss happens.

HOW TO USE IT
1. Add it to the chart, click your entry, then your stop. A stop below the entry is a buy.
2. In the settings, enter your balance, account currency and risk in percent or money.
3. Enter spread and commission if your broker charges them.
4. Check "Units in 1 lot" in your broker's contract details. Brokers differ on gold, indices and crypto.

LIMITS
It is a calculator. It gives no signals and places no orders. Prices can slip past a stop, and the loss is then bigger. Exchange rates are daily rates. When you change the symbol, set the entry and stop again.

For education only, not financial advice.

## Chart picture

- Use XAUUSD on 15 minutes with an entry, stop and target, so the panel and the three lines are easy to see.
- Remove every other indicator. Keep the symbol, timeframe and script name visible, and leave the settings the reader needs easy to see.
- Do not add a logo, a website name or decoration.
