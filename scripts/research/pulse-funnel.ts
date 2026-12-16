import { loadMinuteBars } from "../../src/data/intraday.js";
import { completeSessions, loadCalendar, toSessions } from "../../src/intraday/sessions.js";
import { context, runPulse, trendAt } from "../../src/social/pulse.js";
const D = "data/branch";
const cal = loadCalendar(`${D}/daily/alpaca/calendar.csv`);
const ss = completeSessions(toSessions(loadMinuteBars(D, "QQQ", "2024-01", "2024-12", "alpaca"), cal), cal).kept;
const cx = context(ss); const n: Record<string, number> = {};
const ts = runPulse(cx, { stop: "sweep", zoneTf: 15, dailyOnly: false, adds: false, cost: 0.0045 }, n);
console.log(ss.length, "sessions", n, ts.length);
let agree = 0, dU = 0; for (let si = 1; si < ss.length; si++) { const d = trendAt(cx.kd, si - 1); if (d !== 0) dU++; }
let h = 0, hn = 0; for (let k = 0; k < cx.g60.length; k++) { const t = trendAt(cx.k60, k); if (t !== 0) hn++; h++; }
console.log("daily trend nonzero days", dU, "of", ss.length, "; 1h trend nonzero", hn, "of", h);
