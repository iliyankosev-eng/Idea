// Trades of the main Pulse version for one symbol and month range, in the format of xcheck_pulse.py.
import { loadMinuteBars } from "../../src/data/intraday.js";
import { COST_PER_SHARE as C } from "../../src/daytrade/dt.js";
import { completeSessions, loadCalendar, toSessions } from "../../src/intraday/sessions.js";
import { context, runPulse } from "../../src/social/pulse.js";
const [sym, from, to] = process.argv.slice(2) as [string, string, string];
const D = "data/branch", cal = loadCalendar(`${D}/daily/alpaca/calendar.csv`);
const ss = completeSessions(toSessions(loadMinuteBars(D, sym, from, to, "alpaca"), cal), cal).kept;
for (const t of runPulse(context(ss), { stop: "sweep", zoneTf: 15, dailyOnly: false, adds: false, cost: C }))
  console.log(t.date, t.entryMin, t.dir, t.entry.toFixed(4), t.risk.toFixed(4), t.exit.toFixed(4), t.exitMin, t.r.toFixed(6));
