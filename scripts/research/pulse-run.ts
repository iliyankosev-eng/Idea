// experiments/pulse-preregistration.md - HD Trading "Pulse", mechanical version, QQQ (primary) and SPY.
import { writeFileSync } from "node:fs";
import { loadMinuteBars } from "../../src/data/intraday.js";
import { COST_PER_SHARE as C } from "../../src/daytrade/dt.js";
import { completeSessions, loadCalendar, toSessions } from "../../src/intraday/sessions.js";
import { context, randomDirection, runPulse, type Ctx, type POpts, type PTrade } from "../../src/social/pulse.js";

const D = "data/branch", cal = loadCalendar(`${D}/daily/alpaca/calendar.csv`);
const SYMS = ["QQQ", "SPY"] as const;
const cx: Record<string, Ctx> = {};
for (const s of SYMS) cx[s] = context(completeSessions(toSessions(loadMinuteBars(D, s, "2016-01", "2026-11", "alpaca"), cal), cal).kept);

const M: POpts = { stop: "sweep", zoneTf: 15, dailyOnly: false, adds: false, cost: C };
const out: string[] = [];
const say = (s = "") => { out.push(s); console.log(s); };
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
function stats(r: number[]) {
  const w = r.filter((x) => x > 0), l = r.filter((x) => x <= 0);
  const gw = w.reduce((a, b) => a + b, 0), gl = -l.reduce((a, b) => a + b, 0);
  return { n: r.length, mean: mean(r), win: w.length / r.length, ratio: mean(w) / -mean(l), pf: gw / gl, sum: gw - gl };
}
function bootLow(r: number[]) { // 2.5% quantile of the mean, 10,000 resamples
  const ms: number[] = [];
  for (let b = 0; b < 10000; b++) { let s = 0; for (let i = 0; i < r.length; i++) s += r[Math.floor(rnd() * r.length)]!; ms.push(s / r.length); }
  ms.sort((a, b) => a - b);
  return ms[Math.floor(0.025 * ms.length)]!;
}
const f = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : "-");
const pct = (v: number) => `${(100 * v).toFixed(0)}%`;
function block(name: string, o: POpts, detail: boolean): { all: PTrade[]; by: Record<string, PTrade[]> } {
  const by: Record<string, PTrade[]> = {}, funnel: Record<string, Record<string, number>> = {};
  for (const s of SYMS) { funnel[s] = {}; by[s] = runPulse(cx[s]!, o, funnel[s]); }
  const all = SYMS.flatMap((s) => by[s]!);
  say(`### ${name}`); say();
  for (const s of [...SYMS, "both"] as const) {
    const ts = s === "both" ? all : by[s]!, st = stats(ts.map((t) => t.r));
    say(`- ${s}: ${st.n} trades, mean ${f(st.mean)}R, winners ${pct(st.win)}, avg win / avg loss ${f(st.ratio, 2)}, profit factor ${f(st.pf, 2)}, total ${f(st.sum, 1)}R`);
  }
  if (detail) {
    const r = all.map((t) => t.r), h1 = all.filter((t) => t.date < "2021").map((t) => t.r), h2 = all.filter((t) => t.date >= "2021").map((t) => t.r);
    say(`- 2016-2020: ${h1.length} trades, mean ${f(mean(h1))}R; 2021-2026: ${h2.length} trades, mean ${f(mean(h2))}R`);
    say(`- by year (both): ${[...new Set(all.map((t) => t.date.slice(0, 4)))].sort().map((y) => { const x = all.filter((t) => t.date.startsWith(y)).map((t) => t.r); return `${y} ${f(mean(x), 2)} (${x.length})`; }).join(", ")}`);
    say(`- exits: ${Object.entries(all.reduce<Record<string, number>>((a, t) => ((a[t.why] = (a[t.why] ?? 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(", ")}; longs ${all.filter((t) => t.dir === 1).length}, shorts ${all.filter((t) => t.dir === -1).length}`);
    say(`- trades reaching +10R: ${all.filter((t) => t.r >= 9.5).length}; median risk ${f(all.map((t) => t.risk / t.entry).sort((a, b) => a - b)[Math.floor(all.length / 2)]! * 100, 3)}% of the price`);
    say(`- funnel QQQ: ${Object.entries(funnel.QQQ!).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    say(`- funnel SPY: ${Object.entries(funnel.SPY!).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    say(`- bootstrap (both): 95% lower bound of the mean ${f(bootLow(r))}R`);
  }
  say();
  return { all, by };
}

say("# HD Trading \"Pulse\" - mechanical version");
say();
say(`Rules: experiments/pulse-preregistration.md. QQQ and SPY one-minute SIP bars, regular session, 2016-01 .. 2026-11 (QQQ ${cx.QQQ!.ss.length} sessions, SPY ${cx.SPY!.ss.length}). Cost $${C.toFixed(4)} per share and side. R = result / initial risk.`);
say();
say("## Main version");
say();
const main = block("Main: daily + 1-hour trend, 15-minute order blocks, stop beyond the sweep", M, true);
// random direction
let better = 0;
const mainMean = mean(main.all.map((t) => t.r));
const rmeans: number[] = [];
for (let k = 0; k < 100; k++) {
  const r = SYMS.flatMap((s) => randomDirection(cx[s]!, main.by[s]!, M, rnd));
  const m = mean(r); rmeans.push(m); if (mainMean > m) better++;
}
say(`- random direction (same entries, 100 repeats): mean ${f(mean(rmeans))}R; the rules beat it in ${better} of 100`);
say();
writeFileSync("reports/pulse-dump.json", JSON.stringify(main.all.map((t) => ({ d: t.date, m: t.entryMin, dir: t.dir, e: t.entry, k: t.risk, x: t.exit, xm: t.exitMin, r: t.r }))));
say("## Variants (cannot turn a STOP into a GO)");
say();
block("Stop under the engulfing candle", { ...M, stop: "engulf" }, false);
block("1-hour order blocks", { ...M, zoneTf: 60 }, false);
block("Daily trend only", { ...M, dailyOnly: true }, true);
block("Scaling in (up to 3 adds, R in units of the first trade's risk)", { ...M, adds: true }, false);
block("Main without costs", { ...M, cost: 0 }, false);

const q = stats(main.by.QQQ!.map((t) => t.r)), sp = stats(main.by.SPY!.map((t) => t.r));
const h1 = mean(main.all.filter((t) => t.date < "2021").map((t) => t.r)), h2 = mean(main.all.filter((t) => t.date >= "2021").map((t) => t.r));
const lo = bootLow(main.all.map((t) => t.r));
const go = q.mean > 0 && sp.mean > 0 && lo > 0 && better >= 95 && h1 > 0 && h2 > 0;
say("## Verdict");
say();
say(`**${go ? "GO (paper test)" : "STOP"}** - QQQ ${f(q.mean)}R, SPY ${f(sp.mean)}R, bootstrap lower bound ${f(lo)}R, beats random direction ${better}/100, halves ${f(h1)}R / ${f(h2)}R.`);
say();
say(`Author's screenshot for comparison: 59.5% winners, avg win / avg loss 3.21, profit factor 4.73. Ours (main, both): ${pct(stats(main.all.map((t) => t.r)).win)}, ${f(stats(main.all.map((t) => t.r)).ratio, 2)}, ${f(stats(main.all.map((t) => t.r)).pf, 2)}.`);
writeFileSync("reports/pulse.md", out.join("\n") + "\n");
