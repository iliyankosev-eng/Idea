// How much do two bot/backtest differences cost DT3 (09:50 entry, FOMC skipped) over 2016-2026?
// (a) the bot enters ~35 s after 09:50 (upper bound: next bar's open, 09:51); (b) the bot exits at 15:55, the test at the close.
import { readFileSync, readdirSync } from "node:fs";
import { loadMinuteBars } from "../../src/data/intraday.js";
import { completeSessions, loadCalendar, toSessions, type Session } from "../../src/intraday/sessions.js";

const D = "data/branch";
const fomc = new Set((JSON.parse(readFileSync("scripts/fomc-dates.json", "utf8")) as { dates: string[] }).dates);
const cal = loadCalendar(`${D}/daily/alpaca/calendar.csv`);
const last = readdirSync(`${D}/intraday/alpaca/QQQ/1m`).filter((f) => f.endsWith(".csv.gz")).sort().at(-1)!.slice(0, 7);
const ss = completeSessions(toSessions(loadMinuteBars(D, "QQQ", "2016-01", last, "alpaca"), cal), cal).kept.filter((s) => !fomc.has(s.date));

function day(s: Session, entryMin: number, exitMin: number | null): number | null {
  if (s.minute[0] !== 570 || s.minute[4] !== 574) return null;
  const i0 = s.minute.indexOf(entryMin);
  if (i0 < 5) return null;
  const o0 = s.o[0]!, c4 = s.c[4]!;
  if (c4 === o0) return null;
  const dir = c4 > o0 ? 1 : -1;
  const stop = dir === 1 ? Math.min(...s.l.slice(0, 5)) : Math.max(...s.h.slice(0, 5));
  const i590 = s.minute.indexOf(590);
  for (let i = 5; i < i590; i++) if (dir === 1 ? s.l[i]! <= stop : s.h[i]! >= stop) return null;
  const entry = s.o[i0]!, risk = dir * (entry - stop);
  if (!(risk > 0)) return null;
  const iEnd = exitMin === null ? -1 : s.minute.indexOf(exitMin);
  let exit = exitMin === null || iEnd < 0 ? s.c[s.c.length - 1]! : s.o[iEnd]!;
  for (let i = i0; i < s.minute.length; i++) {
    if (exitMin !== null && iEnd >= 0 && i >= iEnd) break;
    if (dir * (s.o[i]! - stop) <= 0 && i > i0) { exit = s.o[i]!; break; }
    if (dir === 1 ? s.l[i]! <= stop : s.h[i]! >= stop) { exit = stop; break; }
  }
  return (dir * (exit - entry)) / risk;
}
const variants: [string, number, number | null][] = [["test: 09:50 open, exit at the close", 590, null], ["exit 15:55 (bot)", 590, 955], ["entry 09:51 open (delay upper bound)", 591, null], ["both: 09:51 entry, 15:55 exit", 591, 955]];
for (const [name, e, x] of variants) {
  const r = ss.map((s) => day(s, e, x)).filter((v): v is number => v !== null);
  const recent = ss.filter((s) => s.date >= "2024-01").map((s) => day(s, e, x)).filter((v): v is number => v !== null);
  const m = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
  console.log(`${name}: ${r.length} trades, mean ${m(r).toFixed(3)}R/trade, win ${(100 * r.filter((v) => v > 0).length / r.length).toFixed(0)}%; 2024+: ${recent.length} trades, mean ${m(recent).toFixed(3)}R`);
}
