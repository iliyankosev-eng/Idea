# Noise band: live bot vs backtest replay

Days: 2026-11-12, 2026-11-13, 2026-11-16, 2026-11-17, 2026-11-18, 2026-11-19, 2026-11-20, 2026-11-23, 2026-11-24, 2026-11-25, 2026-11-30, 2026-12-01, 2026-12-02, 2026-12-03, 2026-12-04, 2026-12-07, 2026-12-08, 2026-12-09, 2026-12-10, 2026-12-11, 2026-12-14, 2026-12-15, 2026-12-16, 2026-12-17, 2026-12-18, 2026-12-21, 2026-12-22, 2026-12-23, 2026-12-28, 2026-12-29, 2026-12-30 (SIP minute bars available up to 2026-12-30).

| Day | Checks | Same decision | Live trades | Live $ | Live % of NB capital | Backtest % (same rules, no costs) | Backtest – live |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-12 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-11-13 | 12 | 12/12 | 1 | 106 | 0.41% | 0.39% | -0.02 pts |
| 2026-11-16 | 11 | 10/11 | 3 | -160 | -0.62% | -0.59% | 0.04 pts |
| 2026-11-17 | 12 | 12/12 | 3 | -203 | -0.79% | -0.64% | 0.15 pts |
| 2026-11-18 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-11-19 | 12 | 11/12 | 2 | 78 | 0.31% | 0.33% | 0.03 pts |
| 2026-11-20 | 12 | 12/12 | 1 | 797 | 3.19% | 2.91% | -0.28 pts |
| 2026-11-23 | 4 | 4/4 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-11-24 | 11 | 11/11 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-11-25 | 11 | 11/11 | 1 | -27 | -0.11% | -0.01% | 0.10 pts |
| 2026-11-30 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-01 | 12 | 12/12 | 1 | -108 | -0.43% | -0.44% | -0.02 pts |
| 2026-12-02 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-03 | 12 | 12/12 | 1 | 18 | 0.07% | 0.10% | 0.03 pts |
| 2026-12-04 | 12 | 12/12 | 1 | -4 | -0.02% | -0.01% | 0.01 pts |
| 2026-12-07 | 11 | 11/11 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-08 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-09 | 12 | 12/12 | 1 | -48 | -0.19% | -0.13% | 0.06 pts |
| 2026-12-10 | 12 | 12/12 | 2 | 136 | 0.54% | 0.63% | 0.09 pts |
| 2026-12-11 | 12 | 12/12 | 0 | 0 | 0.00% | 0.22% | 0.22 pts |
| 2026-12-14 | 12 | 12/12 | 2 | -116 | -0.46% | -0.40% | 0.06 pts |
| 2026-12-15 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-16 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-17 | 12 | 12/12 | 1 | 392 | 1.54% | 1.33% | -0.20 pts |
| 2026-12-18 | 12 | 12/12 | 1 | 131 | 0.51% | 0.47% | -0.04 pts |
| 2026-12-21 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-22 | 12 | 12/12 | 1 | -64 | -0.25% | -0.23% | 0.03 pts |
| 2026-12-23 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-28 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-29 | 12 | 12/12 | 0 | 0 | 0.00% | 0.00% | 0.00 pts |
| 2026-12-30 | 12 | 12/12 | 1 | -27 | -0.11% | -0.11% | -0.00 pts |

Total: live 3.59% of NB capital, backtest replay 3.84% (before costs).
Timing: the bot's decision price (QQQ last trade at HH:MM:00) vs the backtest's execution price (open of minute HH:MM), signed so that positive = worse for the bot: average -0.0 bp over 37 orders.

Notes (20.11.2026):
- 58 of 59 checks gave the same decision. The one difference (16.11 15:00): the bot saw QQQ at 664.08 at 15:00:02, 4 cents above the
  lower band 664.04; the minute bar closed at 663.99 (below). A tick-level coin flip, not a bug.
- 16.11 14:30: the bot's run started 45 minutes late (GitHub delay) and skipped that check.
- Live minus backtest over 12-18.11: -0.17 points of the noise-band capital, i.e. costs and timing are small. The losses of
  16-17.11 are what the rules themselves produce on those days ("whipsaw" days), not an execution problem.

Notes (23.11.2026, rerun with 19-20.11):
- 19.11 13:00: the second coin-flip difference. The bot saw QQQ at 651.37, 10 cents under the lower band 651.47, and went
  short; the minute bar closed at 651.89 (above), so the replay stayed flat. Same kind as 16.11, not a bug.
- 20.11: live +$797 (+3.19% of NB capital) vs replay +2.91%; the bot's fills were slightly better than minute opens.
- 12-20.11 together: 72 of 74 checks identical; live +2.49% vs replay +2.41% of the NB capital, i.e. live is 0.08 points
  ahead. Execution and costs are not eating the strategy.
- 23.11: GitHub stopped starting runs from 10:28 to 13:58 New York time (the account's free Actions minutes ran out; the
  repository was made public at ~14:15). 8 noise-band checks were skipped; the checks that ran (10:00, 14:30, 15:00, 15:30)
  all said "no position". Rerun with 23.11 once its minute bars are on the data branch.

Notes (24.11.2026, rerun with 23.11):
- 23.11: the replay walks all 12 checks of the day, including the 8 that GitHub skipped, and stays flat all day (0.00%).
  So the outage did not cost a noise-band trade. The 4 checks that ran match 4/4.
- 24.11: the 15:00 check ran and decided "flat", but GitHub refused the log push (Internal Server Error), so that line
  is missing from botlog; issue #3 was opened by the alarm. Harmless.

Notes (25.11.2026, rerun with 24.11):
- 24.11: 11/11 checks identical (the 15:00 log line is missing, see above); flat all day, replay flat too.
- 12-24.11: 87 of 89 checks identical.
- 25.11: no bot run was created for the 11:00 check at all (cron-job.org -> GitHub dispatch, 15:58 UTC); the noise band
  stayed short from 10:30 to 11:30. GitHub also rejected that day's data-branch push once ("fatal error in
  commit_refs_rules"); the data job was re-run. Replay 25.11 when its minute bars arrive.

Notes (27.11.2026, rerun with 25.11):
- 25.11: the replay would have covered the short at the 11:00 check (QQQ 610.41, back above the lower band 609.11);
  without that run the bot covered at 11:30, QQQ about 0.15% higher. Live -0.11% vs replay -0.01% of NB capital: the
  missing run cost about 0.10 points (~$25). The 11 checks that did run match 11/11.
- 12-25.11: 98 of 100 checks identical; live +2.38% vs replay +2.40% of NB capital.

Notes (01.12.2026, rerun with 30.11):
- 30.11: 12/12 checks identical, flat all day in both. 12-30.11: 110 of 112 checks identical.
- The script now loads minute files up to the month of the last day asked (it stopped at 2026-11 before), so December
  days work.

Notes (02.12.2026, rerun with 1.12):
- 1.12: 12/12 checks identical; the one trade (long 10:00, out 10:30) -0.43% live vs -0.44% replay.
- 12.11-1.12: 122 of 124 checks identical; live +1.96% vs replay +1.96% of NB capital.
- Correction: the 01.12 change to this script had an inline comment that swallowed the end of the line, so the second
  run that day failed silently and the report kept the numbers of the first (valid) run. Fixed (comment on its own
  line) and the exit code is now checked.

Notes (03.12.2026, rerun with 2.12):
- 2.12: 12/12 checks identical, flat all day in both. 12.11-2.12: 134 of 136 checks identical.

Notes (04.12.2026, rerun with 3.12):
- 3.12: 12/12 checks identical; the trade (long 11:30, out 13:00) +0.07% live vs +0.10% replay.
- 12.11-3.12: 146 of 148 checks identical; live +2.03% vs replay +2.06% of NB capital.

Notes (07.12.2026, rerun with 4.12):
- 4.12: 12/12 checks identical; the short (10:30-11:00) -0.02% live vs -0.01% replay. 12.11-4.12: 158 of 160 identical.
- 7.12: the 14:30 check run was created by GitHub but stayed "queued" and never started (checks at 14:00 and 15:00 were
  flat, QQQ ~642 between the bands 639/662). Replay 7.12 when its minute bars arrive.

Notes (08.12.2026, rerun with 7.12):
- 7.12: 11/11 checks identical; the replay walks all 12 checks incl. the 14:30 one that never ran and stays flat all
  day (0.00%), so the stuck run cost nothing. 12.11-7.12: 169 of 171 identical.

Notes (09.12.2026, rerun with 8.12):
- 8.12: 12/12 checks identical, flat all day in both. 12.11-8.12: 181 of 183 identical.

Notes (10.12.2026, rerun with 9.12):
- 9.12: 12/12 checks identical; the long (10:00-10:30) -0.19% live vs -0.13% replay (fills a bit worse than minute
  opens). 12.11-9.12: 193 of 195 identical; live +1.82% vs replay +1.92% of NB capital.

Notes (14.12.2026, rerun with 10-11.12):
- 10.12: 12/12 identical; live +0.54% vs replay +0.63%. 11.12: 12/12 identical; the live column shows 0 only because
  no check run logged that day's fills (the 11.12 report never ran); the real trade was long 65 @ 262.48 -> 263.22,
  +$48 (~+0.19% of NB capital) vs replay +0.22%. 12.11-11.12: 217 of 219 checks identical; live ≈ +2.55% (with 11.12)
  vs replay +2.78% of NB capital.

Notes (15.12.2026, rerun with 14.12):
- 14.12: 12/12 identical; two trades, live -0.46% vs replay -0.40%. 12.11-14.12: 229 of 231 checks identical; live
  +1.90% (≈ +2.09% with the 11.12 trade that has no logged fills) vs replay +2.37% of NB capital.

Notes (16.12.2026, rerun with 15.12):
- 15.12: 12/12 identical, flat all day in both. 12.11-15.12: 241 of 243 checks identical.

Notes (17.12.2026, rerun with 16.12):
- 16.12: 12/12 identical, flat all day in both. 12.11-16.12: 253 of 255 checks identical.

Notes (18.12.2026, rerun with 17.12):
- 17.12: 12/12 identical; the long held to the close made +1.54% live vs +1.33% replay (live filled better).
  12.11-17.12: 265 of 267 checks identical; live +3.44% (≈ +3.63% with the 11.12 trade whose fills were never logged)
  vs replay +3.71% of NB capital.

Notes (21.12.2026, rerun with 18.12):
- 18.12: 12/12 identical; the long (11:30 to the close) +0.51% live vs +0.47% replay.
  12.11-18.12: 277 of 279 checks identical; live +3.95% (≈ +4.14% with the 11.12 trade) vs replay +4.18% of NB capital.

Notes (22.12.2026, rerun with 21.12):
- 21.12: 12/12 identical, flat all day in both. 12.11-21.12: 289 of 291 checks identical.

Notes (23.12.2026, rerun with 22.12):
- 22.12: 12/12 identical; the short (12:30-13:00) -0.25% live vs -0.23% replay. 12.11-22.12: 301 of 303 checks
  identical; live +3.70% (≈ +3.89% with the 11.12 trade) vs replay +3.95% of NB capital.

Notes (24.12.2026, rerun with 23.12):
- 23.12: 12/12 identical, flat all day in both. 12.11-23.12: 313 of 315 checks identical. 24.12 was an early-close day:
  the noise band correctly skipped it.

Notes (29.12.2026, rerun with 28.12):
- 28.12: 12/12 identical, flat all day in both. 12.11-28.12: 325 of 327 checks identical (24.12 left out: early close,
  the noise band correctly skipped it).

Notes (30.12.2026, rerun with 29.12):
- 29.12: 12/12 identical, flat all day in both. 12.11-29.12: 337 of 339 checks identical.

Notes (31.12.2026, rerun with 30.12):
- 30.12: 12/12 identical; the short (14:00-15:30) -0.11% live vs -0.11% replay. 12.11-30.12: 349 of 351 checks
  identical; live +3.59% (≈ +3.78% with the 11.12 trade) vs replay +3.84% of NB capital.
