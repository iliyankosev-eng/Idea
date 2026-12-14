# DT3: what the bot's timing costs (14.12.2026)

Script: scripts/research/dt3-exec-gap.ts. QQQ SIP minute bars 2016-01 .. 2026-12-11, FOMC days skipped, no target, R per trade.

- Backtest (entry at the 09:50 open, exit at the close): 1585 trades, +0.120R per trade (2024+: +0.156R).
- Exit at 15:55 like the bot: +0.129R (2024+: +0.161R) - the earlier exit costs nothing.
- Entry one minute late (09:51 open): +0.088R (2024+: +0.094R) - a quarter to 40% of the edge is gone.

The bot waits until 09:50:35 before it sends the DT3 order (src/bot/run.ts, waitUntil(openMin + 20, 35, ...)).
Live (reports/tracking.md, 14.10-11.12): bot entries 4.8 bp worse than the 09:50 open on average; 20 trades sum -6.81R
for the bot vs -3.61R for the same rule on SIP bars. Sending the order within a few seconds after 09:50:00 is the
cheapest improvement available; it needs the delayed SIP bars for 09:30-09:34 to be readable at 09:50:0x (check first).
