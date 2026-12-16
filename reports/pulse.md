# HD Trading "Pulse" - mechanical version

Rules: experiments/pulse-preregistration.md. QQQ and SPY one-minute SIP bars, regular session, 2016-01 .. 2026-11 (QQQ 2741 sessions, SPY 2743). Cost $0.0045 per share and side. R = result / initial risk.

## Main version

### Main: daily + 1-hour trend, 15-minute order blocks, stop beyond the sweep

- QQQ: 152 trades, mean 0.009R, winners 39%, avg win / avg loss 1.56, profit factor 1.02, total 1.4R
- SPY: 187 trades, mean -0.093R, winners 37%, avg win / avg loss 1.37, profit factor 0.80, total -17.5R
- both: 339 trades, mean -0.047R, winners 38%, avg win / avg loss 1.47, profit factor 0.90, total -16.0R
- 2016-2020: 150 trades, mean -0.175R; 2021-2026: 189 trades, mean 0.054R
- by year (both): 2016 0.00 (26), 2017 -0.37 (26), 2018 -0.18 (29), 2019 -0.33 (40), 2020 0.06 (29), 2021 0.21 (30), 2022 0.31 (31), 2023 -0.12 (39), 2024 -0.06 (40), 2025 -0.24 (29), 2026 0.43 (20)
- exits: stop 161, trail/BE 157, 15:55 20, close 1; longs 227, shorts 112
- trades reaching +10R: 0; median risk 0.161% of the price
- funnel QQQ: zones 7684, sweeps 10377, engulf after a completed sweep 3474, blocked by trend 3269, trades 152
- funnel SPY: zones 7814, sweeps 10366, engulf after a completed sweep 3779, blocked by trend 3530, trades 187
- bootstrap (both): 95% lower bound of the mean -0.165R

- random direction (same entries, 100 repeats): mean -0.018R; the rules beat it in 28 of 100

## Variants (cannot turn a STOP into a GO)

### Stop under the engulfing candle

- QQQ: 140 trades, mean 0.031R, winners 33%, avg win / avg loss 2.16, profit factor 1.06, total 4.4R
- SPY: 155 trades, mean -0.145R, winners 28%, avg win / avg loss 1.84, profit factor 0.73, total -22.5R
- both: 295 trades, mean -0.061R, winners 31%, avg win / avg loss 2.02, profit factor 0.89, total -18.1R

### 1-hour order blocks

- QQQ: 144 trades, mean -0.141R, winners 36%, avg win / avg loss 1.30, profit factor 0.74, total -20.3R
- SPY: 166 trades, mean -0.194R, winners 30%, avg win / avg loss 1.51, profit factor 0.63, total -32.2R
- both: 310 trades, mean -0.170R, winners 33%, avg win / avg loss 1.41, profit factor 0.68, total -52.6R

### Daily trend only

- QQQ: 370 trades, mean 0.028R, winners 37%, avg win / avg loss 1.78, profit factor 1.06, total 10.3R
- SPY: 408 trades, mean 0.046R, winners 40%, avg win / avg loss 1.65, profit factor 1.10, total 18.8R
- both: 778 trades, mean 0.037R, winners 39%, avg win / avg loss 1.71, profit factor 1.08, total 29.1R
- 2016-2020: 343 trades, mean -0.075R; 2021-2026: 435 trades, mean 0.126R
- by year (both): 2016 0.06 (68), 2017 -0.13 (67), 2018 -0.11 (63), 2019 -0.33 (73), 2020 0.14 (72), 2021 0.12 (72), 2022 0.25 (73), 2023 0.18 (82), 2024 0.11 (81), 2025 -0.07 (75), 2026 0.19 (52)
- exits: trail/BE 384, 15:55 37, stop 356, close 1; longs 508, shorts 270
- trades reaching +10R: 0; median risk 0.163% of the price
- funnel QQQ: zones 7684, sweeps 9951, engulf after a completed sweep 3062, blocked by trend 2563, trades 370
- funnel SPY: zones 7814, sweeps 9831, engulf after a completed sweep 3278, blocked by trend 2699, trades 408
- bootstrap (both): 95% lower bound of the mean -0.049R

### Scaling in (up to 3 adds, R in units of the first trade's risk)

- QQQ: 152 trades, mean -0.011R, winners 38%, avg win / avg loss 1.59, profit factor 0.98, total -1.6R
- SPY: 187 trades, mean -0.135R, winners 36%, avg win / avg loss 1.25, profit factor 0.72, total -25.3R
- both: 339 trades, mean -0.079R, winners 37%, avg win / avg loss 1.42, profit factor 0.84, total -26.9R

### Main without costs

- QQQ: 152 trades, mean 0.032R, winners 39%, avg win / avg loss 1.63, profit factor 1.06, total 4.9R
- SPY: 187 trades, mean -0.072R, winners 37%, avg win / avg loss 1.44, profit factor 0.84, total -13.5R
- both: 339 trades, mean -0.026R, winners 38%, avg win / avg loss 1.54, profit factor 0.95, total -8.7R

## Verdict

**STOP** - QQQ 0.009R, SPY -0.093R, bootstrap lower bound -0.165R, beats random direction 28/100, halves -0.175R / 0.054R.

Author's screenshot for comparison: 59.5% winners, avg win / avg loss 3.21, profit factor 4.73. Ours (main, both): 38%, 1.47, 0.90.

## Checks
- 13 unit tests (test/pulse.test.ts): candles, swings known only two candles later, trend, order blocks, stop/BE/10R/15:55,
  gaps, shorts, and on real data: rule invariants, no overlapping trades, no look-ahead (changing all prices after a
  trade's entry leaves every earlier decision unchanged). 13 deliberate bugs planted; all caught except "no two-loss
  rule", which never triggers in the data (with and without it the 370 daily-only QQQ trades are identical).
- Independent Python re-implementation from the pre-registration text (scripts/research/xcheck_pulse.py): QQQ 2022-2024
  52 of 52 trades and SPY 2017-2019 60 of 60 trades identical to the digit (entry, risk, exit, R).
- Largest single result in the main version: +5.4R; 6 of 339 trades reached 3R; none reached the 10R exit.

## Reading
- Mechanical Pulse loses slightly after costs (-0.05R per trade) and does worse than trading the same moments in a random
  direction (beaten in only 28 of 100 runs). Without costs it is about zero (-0.03R).
- The two filters that make it "Pulse" fight each other: a sweep of the lows inside a bullish zone usually turns the
  1-hour structure down, so 94% of the triggers are blocked by the trend rule. With the daily trend only there are more
  trades and +0.04R per trade, still not distinguishable from zero (bootstrap lower bound -0.05R; 2016-2020 negative).
- The shape the guide promises (small losses, rare 10R+ runners) does not appear: losses are capped near -1R as designed,
  but winners are mostly 1-2R; in ten years no trade reached 10R.
- The author's screenshot (59.5% winners, win/loss 3.2, profit factor 4.7) is far from anything this rule set produces
  (38%, 1.5, 0.9). Either his discretion adds a large edge that the written rules do not contain, or the screenshot is
  not representative. The written guide alone does not give an edge on QQQ/SPY.
- Limits: regular session only (NQ futures trade almost 24 hours); one mechanical reading of discretionary concepts.
