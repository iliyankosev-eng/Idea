# Pre-registration: HD Trading "Pulse Strategy", mechanical version (16.12.2026)

Source: "The Pulse Strategy" guide (HD Trading, Edition 2, 2026), its cheat sheet and flow chart (PDFs sent by Iliyan).
Claim: "$440K+ in verified payouts trading the exact system in this guide"; one account screenshot shows 59.5% winners,
average win / average loss 3.21, profit factor 4.73. The guide is discretionary ("order blocks", "liquidity",
"structure"). Below is OUR exact reading of it, written BEFORE running on data. If it fails, the author can say the
zones were marked differently; that limit is accepted and will be stated.

## Data
QQQ (primary, the guide trades NQ = Nasdaq-100 futures) and SPY (secondary), Alpaca SIP one-minute bars, regular
session 09:30-16:00, full sessions only, 2016-01 .. 2026-11. Futures trade almost 24 hours; we see only the regular
session (stated limitation). Higher timeframes are built from these bars: 5-minute, 15-minute and 1-hour candles from
09:30 (the last hour candle is 15:30-16:00), and daily bars = session open/high/low/close. Candles run on across days.

## Building blocks (long side; shorts are the exact mirror)
- Swing high/low: a candle whose high (low) is strictly above (below) the highs (lows) of the 2 candles before and the
  2 candles after it. It becomes known only when the 2nd candle after it has closed (no look-ahead).
- Trend of a timeframe: bullish if its last two known swing highs AND last two known swing lows are rising; bearish if
  both are falling; otherwise no trend.
- Direction (step 1): daily trend (completed days only) and 1-hour trend (completed candles only) are both bullish ->
  longs only; both bearish -> shorts only; anything else -> no trade. (The 4-hour chart is dropped: a 6.5-hour session
  does not give clean 4-hour candles.)
- Order block (step 2): when a completed 15-minute candle closes above the latest known 15-minute swing high (break of
  structure), the order block is the most recent down-close 15-minute candle (close < open) among the 10 candles up to
  and including the breaking one. Zone = that candle's [low, high]. The zone stays active until a 15-minute candle closes
  below its low, until it has been traded once, or for 5 sessions. At most the 3 newest zones are kept.
- Liquidity inside the zone: a known 5-minute swing low whose low lies inside [zone low, zone high] and whose candle
  starts at or after the order-block candle, not yet taken out.
- Sweep (step 3): a completed 5-minute candle trades below that internal low; the sweep is complete when that candle or
  one of the next 6 closes back above the internal low. Sweep low = lowest low from the sweep candle to the entry.
- Engulfing trigger (step 4): within 12 five-minute candles after the sweep candle, a completed 5-minute candle with
  close > open whose previous candle has close < open, with close >= previous open and open <= previous close, and
  whose low is at or below the zone high. Direction filter must still allow longs at that moment.
- Entry: the open of the next one-minute bar after the engulfing candle closes. Entries only 09:40-15:00 New York time.

## Stop and management (steps 5-8), checked minute by minute on one-minute bars
- Stop (main): sweep low - $0.01 (cheat sheet and flow chart: "stop beyond the sweep"). Variant: engulfing candle's
  low - $0.01 (guide chapter 05). Skip the trade if risk < 0.05% or > 1% of the entry price (about 10-200 NQ points,
  the range of the guide's sizing tables).
- Breakeven: once a bar's high reaches entry + 1R, the stop moves to the entry from the next bar.
- Trailing (after breakeven): when a 5-minute candle completed after the entry closes above the latest known 5-minute
  swing high, the stop moves to (most recent down-close 5-minute candle among the 10 up to the breaking one).low - $0.01,
  only upwards, from the next bar.
- Exits: stop (filled at the stop, or at the bar's open if it opens beyond it); 10R target; otherwise at 15:55.
  The stop is checked before the target inside a bar.
- One trade at a time per symbol. Two losses in a row (R < -0.25) = no more trades that day.
- Cost: COST_PER_SHARE ($0.0045) per share and side, as in every other intraday test. Result per trade in R.

## Variants (reported, cannot turn a STOP into a GO)
Stop under the engulfing candle; 1-hour order blocks instead of 15-minute; daily trend only; scaling in (on each
trail move after breakeven, add 1 unit if units added x (add price - new stop) <= locked profit of the open units, at
most 3 adds; result in units of the first trade's risk); no costs.

## Controls and verdict
- Random direction: the same entry moments, direction by coin flip, stop at the same distance on the other side, same
  management mirrored (100 repeats).
- Bootstrap (10,000) of the mean R per trade, pooled over QQQ and SPY.
- GO (worth a paper test) only if ALL hold for the main version: mean R > 0 on QQQ and on SPY; pooled bootstrap 95%
  interval above 0; better than random direction in >= 95 of 100 repeats; mean R > 0 in 2016-2020 and in 2021-2026.
  Otherwise STOP. Also reported next to the author's screenshot: % winners, average win / average loss, profit factor.
