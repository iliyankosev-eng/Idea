import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadMinuteBars } from "../src/data/intraday.js";
import { completeSessions, loadCalendar, toSessions, type Session } from "../src/intraday/sessions.js";
import { buildCandles, buildDaily, context, knownAfter, manage, obCandle, runPulse, swings, trendAt, type G, type POpts } from "../src/social/pulse.js";

const O: POpts = { stop: "sweep", zoneTf: 15, dailyOnly: false, adds: false, cost: 0 };
/** One session 09:30-16:00 from per-minute closes; open = previous close, high/low = max/min(open, close) +/- wick. */
function session(date: string, closes: number[], wick = 0.02): Session {
  const minute: number[] = [], o: number[] = [], h: number[] = [], l: number[] = [], c: number[] = [];
  closes.forEach((v, i) => { const op = i ? closes[i - 1]! : v; minute.push(570 + i); o.push(op); c.push(v); h.push(Math.max(op, v) + wick); l.push(Math.min(op, v) - wick); });
  return { symbol: "T", date, minute, o, h, l, c, v: closes.map(() => 100) };
}
const flat = (n: number, v = 100) => Array.from({ length: n }, () => v);
const g = (h: number, l: number, o = (h + l) / 2, c = (h + l) / 2): G => ({ s: 0, start: 570, endIdx: 0, o, h, l, c });

describe("pulse building blocks", () => {
  it("5-minute candles and daily bars", () => {
    const s = session("2020-01-02", Array.from({ length: 390 }, (_, i) => 100 + i * 0.01));
    const c5 = buildCandles([s], 5);
    expect(c5.length).toBe(78);
    expect(c5[0]!.o).toBeCloseTo(100, 10); expect(c5[0]!.c).toBeCloseTo(100.04, 10); expect(c5[0]!.endIdx).toBe(4);
    expect(c5[0]!.h).toBeCloseTo(100.06, 10);
    expect(buildCandles([s], 60).length).toBe(7); // last hour candle is 15:30-16:00
    const d = buildDaily([s])[0]!;
    expect(d.o).toBe(100); expect(d.c).toBeCloseTo(103.89, 10);
  });
  it("swings are strict and become known two candles later", () => {
    const xs = [g(10, 9), g(11, 9), g(15, 9), g(12, 9), g(11, 9), g(15, 9), g(14, 9)];
    const sw = swings(xs);
    expect(sw.hi).toEqual([false, false, true, false, false, false, false]); // 5 equal to 2 -> not a swing (needs j+2 too)
    const kn = knownAfter(xs, sw);
    expect(kn.sh[3]).toBeNaN(); expect(kn.sh[4]).toBe(15);
  });
  it("trend: rising highs and lows -> 1, falling -> -1, mixed -> 0", () => {
    expect(trendAt({ sh: [12], sh2: [10], sl: [8], sl2: [7] }, 0)).toBe(1);
    expect(trendAt({ sh: [9], sh2: [10], sl: [6], sl2: [7] }, 0)).toBe(-1);
    expect(trendAt({ sh: [12], sh2: [10], sl: [6], sl2: [7] }, 0)).toBe(0);
    expect(trendAt({ sh: [12], sh2: [NaN], sl: [8], sl2: [7] }, 0)).toBe(0);
  });
  it("order block = most recent opposing candle within 10", () => {
    const xs = [g(2, 1, 1.9, 1.1), g(3, 2, 2.1, 2.9), g(4, 3, 3.1, 3.9)];
    expect(obCandle(xs, 2, 1)).toBe(0);
    expect(obCandle(xs, 2, -1)).toBe(2);
  });
});

describe("pulse trade management", () => {
  // day: flat at 100, entry at minute index 10 (09:40) long with stop 99.50 (risk 0.50)
  const mk = (path: number[]) => { const cl = [...flat(10), ...path]; while (cl.length < 390) cl.push(cl[cl.length - 1]!); return context([session("2020-01-02", cl, 0)]); };
  it("stop: -1R minus costs", () => {
    const cx = mk([100, 99.8, 99.4, 99.4]);
    const r = manage(cx, 0, 10, 1, 99.5, { ...O, cost: 0.005 });
    expect(r.exit).toBe(99.5); expect(r.r).toBeCloseTo(-1 - 0.01 / 0.5, 10); expect(r.why).toBe("stop");
  });
  it("+1R moves the stop to the entry from the next bar", () => {
    const cx = mk([100, 100.6, 100.2, 99.9, 99.0]);
    const r = manage(cx, 0, 10, 1, 99.5, O);
    expect(r.exit).toBe(100); expect(r.r).toBeCloseTo(0, 10);
  });
  it("the stop is checked before +1R inside the same bar", () => {
    const cl = [...flat(10), 100]; const s = session("2020-01-02", [...cl, ...flat(379, 100)], 0);
    (s.h as number[])[11] = 100.7; (s.l as number[])[11] = 99.3; // one bar touches both
    const r = manage(context([s]), 0, 10, 1, 99.5, O);
    expect(r.exit).toBe(99.5);
  });
  it("10R target and the 15:55 exit", () => {
    expect(manage(mk([100, 102, 105.5, 106]), 0, 10, 1, 99.5, O).why).toBe("10R");
    const r = manage(mk([100, 100.3]), 0, 10, 1, 99.5, O);
    expect(r.why).toBe("15:55"); expect(r.r).toBeCloseTo(0.6, 10);
  });
  it("a gap through the stop fills at the open", () => {
    const s = session("2020-01-02", [...flat(11), 99.0, ...flat(378, 99)], 0);
    (s.o as number[])[11] = 99.2;
    expect(manage(context([s]), 0, 10, 1, 99.5, O).exit).toBe(99.2);
  });
  it("short side mirrors the long side", () => {
    const cx = mk([100, 100.2, 100.6, 100.6]);
    const r = manage(cx, 0, 10, -1, 100.5, O);
    expect(r.exit).toBe(100.5); expect(r.r).toBeCloseTo(-1, 10);
  });
});

const D = "data/branch";
describe.skipIf(!existsSync(`${D}/intraday/alpaca/QQQ/1m/2020-01.csv.gz`))("pulse on real data (QQQ 2020-2024)", () => {
  const cal = loadCalendar(`${D}/daily/alpaca/calendar.csv`);
  const ss = completeSessions(toSessions(loadMinuteBars(D, "QQQ", "2020-01", "2024-12", "alpaca"), cal), cal).kept;
  const cx = context(ss), ts = runPulse(cx, O);
  it("rules hold for every trade", () => {
    expect(ts.length).toBeGreaterThan(50);
    for (const t of ts) {
      expect((t.entryMin - 570) % 5).toBe(0); // the minute after a completed 5-minute candle
      expect(t.entryMin).toBeGreaterThanOrEqual(580); expect(t.entryMin).toBeLessThanOrEqual(900);
      expect(t.risk / t.entry).toBeGreaterThanOrEqual(0.0005); expect(t.risk / t.entry).toBeLessThanOrEqual(0.01);
      expect(trendAt(cx.kd, t.si - 1)).toBe(t.dir); // daily trend agrees
      expect(t.r).toBeGreaterThanOrEqual(-1.0001 - 1e-9 - (t.dir * (ss[t.si]!.o[t.ei]! - t.entry))); // never worse than -1R unless gapped
    }
    for (let q = 1; q < ts.length; q++) { const a = ts[q - 1]!, b = ts[q]!; if (a.si === b.si) expect(b.ei).toBeGreaterThan(cx.ss[a.si]!.minute.indexOf(a.exitMin)); }
    const byDay = new Map<string, number[]>(); for (const t of ts) (byDay.get(t.date) ?? byDay.set(t.date, []).get(t.date)!).push(t.r);
    for (const rs of byDay.values()) for (let q = 2; q < rs.length; q++) expect(rs[q - 1]! < -0.25 && rs[q - 2]! < -0.25).toBe(false);
  });
  it("daily-trend-only variant: trades never overlap", () => {
    const td = runPulse(cx, { ...O, dailyOnly: true });
    expect(td.length).toBeGreaterThan(ts.length);
    for (let q = 1; q < td.length; q++) { const x = td[q - 1]!, y = td[q]!; if (x.si === y.si) expect(y.ei).toBeGreaterThan(cx.ss[x.si]!.minute.indexOf(x.exitMin)); }
  });
  it("no look-ahead: changing the future does not change earlier decisions", () => {
    const t0 = ts[Math.floor(ts.length / 2)]!;
    const cut = ss.map((s, si) => {
      if (si < t0.si) return s;
      const keep = si === t0.si ? t0.ei + 1 : 0, f = (a: number[]) => a.map((v, i) => (i < keep ? v : v * 1.37));
      return { ...s, o: f(s.o), h: f(s.h), l: f(s.l), c: f(s.c) };
    });
    const ts2 = runPulse(context(cut), O);
    const before = (xs: typeof ts) => xs.filter((t) => t.si < t0.si || (t.si === t0.si && t.ei <= t0.ei)).map((t) => [t.si, t.ei, t.dir, t.entry, t.risk]);
    expect(before(ts2)).toEqual(before(ts));
  });
});
