// HD Trading "Pulse Strategy", mechanical version: experiments/pulse-preregistration.md.
// Long rules are described; shorts are the exact mirror. Everything is decided on completed candles only.
import type { Session } from "../intraday/sessions.js";

export type Dir = 1 | -1;
export interface G { s: number; start: number; endIdx: number; o: number; h: number; l: number; c: number } // endIdx: last minute index (inclusive) in session s

/** Candles of `len` minutes from 09:30 for every session, in time order (the last one of a day may be shorter). */
export function buildCandles(ss: readonly Session[], len: number): G[] {
  const out: G[] = [];
  ss.forEach((x, si) => {
    let cur: G | null = null;
    for (let i = 0; i < x.minute.length; i++) {
      const m = x.minute[i]!;
      if (m < 570 || m >= 960) continue;
      const start = 570 + Math.floor((m - 570) / len) * len;
      if (cur && cur.start === start) { cur.h = Math.max(cur.h, x.h[i]!); cur.l = Math.min(cur.l, x.l[i]!); cur.c = x.c[i]!; cur.endIdx = i; }
      else { cur = { s: si, start, endIdx: i, o: x.o[i]!, h: x.h[i]!, l: x.l[i]!, c: x.c[i]! }; out.push(cur); }
    }
  });
  return out;
}

/** Daily bars (one per session) in the same shape. */
export function buildDaily(ss: readonly Session[]): G[] {
  return ss.map((x, si) => ({ s: si, start: 570, endIdx: x.minute.length - 1, o: x.o[0]!, h: Math.max(...x.h), l: Math.min(...x.l), c: x.c[x.c.length - 1]! }));
}

export interface Swings { hi: boolean[]; lo: boolean[] }
/** Swing high at j: high strictly above the 2 candles before and the 2 after (known once candle j+2 has closed). */
export function swings(g: readonly G[]): Swings {
  const hi = g.map(() => false), lo = g.map(() => false);
  for (let j = 2; j + 2 < g.length; j++) {
    const h = g[j]!.h, l = g[j]!.l;
    hi[j] = h > g[j - 1]!.h && h > g[j - 2]!.h && h > g[j + 1]!.h && h > g[j + 2]!.h;
    lo[j] = l < g[j - 1]!.l && l < g[j - 2]!.l && l < g[j + 1]!.l && l < g[j + 2]!.l;
  }
  return { hi, lo };
}

/** Per candle k: the last two swing highs/lows known after k has closed (swing j known when j + 2 <= k). */
export interface Known { sh: number[]; sh2: number[]; sl: number[]; sl2: number[] } // NaN if not enough
export function knownAfter(g: readonly G[], sw: Swings): Known {
  const sh: number[] = [], sh2: number[] = [], sl: number[] = [], sl2: number[] = [];
  let a = NaN, b = NaN, c = NaN, d = NaN;
  for (let k = 0; k < g.length; k++) {
    const j = k - 2;
    if (j >= 0 && sw.hi[j]) { b = a; a = g[j]!.h; }
    if (j >= 0 && sw.lo[j]) { d = c; c = g[j]!.l; }
    sh.push(a); sh2.push(b); sl.push(c); sl2.push(d);
  }
  return { sh, sh2, sl, sl2 };
}
/** Trend after candle k: 1 rising highs and lows, -1 falling, 0 otherwise. */
export function trendAt(kn: Known, k: number): -1 | 0 | 1 {
  if (k < 0) return 0;
  const a = kn.sh[k]!, b = kn.sh2[k]!, c = kn.sl[k]!, d = kn.sl2[k]!;
  if ([a, b, c, d].some(Number.isNaN)) return 0;
  if (a > b && c > d) return 1;
  if (a < b && c < d) return -1;
  return 0;
}

/** Order-block candle for a break at k in direction dir: the most recent opposing candle among k-9..k. */
export function obCandle(g: readonly G[], k: number, dir: Dir): number {
  for (let j = k; j >= Math.max(0, k - 9); j--) if (dir === 1 ? g[j]!.c < g[j]!.o : g[j]!.c > g[j]!.o) return j;
  return -1;
}

export interface POpts {
  stop: "sweep" | "engulf";
  zoneTf: 15 | 60;
  dailyOnly: boolean;
  adds: boolean;
  cost: number; // per share and side
}
export interface PTrade { si: number; ei: number; date: string; dir: Dir; entryMin: number; entry: number; risk: number; exit: number; exitMin: number; r: number; units: number; why: string }

/** Everything precomputed for one symbol. */
export interface Ctx {
  ss: readonly Session[];
  g5: G[]; k5: Known; g15: G[]; k15: Known; g60: G[]; k60: Known; daily: G[]; kd: Known;
  at5: Map<string, number>; at15: Map<string, number>; at60: Map<string, number>; // "s:minuteIdx" -> candle completing there
}
export function context(ss: readonly Session[]): Ctx {
  const g5 = buildCandles(ss, 5), g15 = buildCandles(ss, 15), g60 = buildCandles(ss, 60), daily = buildDaily(ss);
  const idx = (g: G[]) => new Map(g.map((x, k) => [`${x.s}:${x.endIdx}`, k] as const));
  return { ss, g5, k5: knownAfter(g5, swings(g5)), g15, k15: knownAfter(g15, swings(g15)), g60, k60: knownAfter(g60, swings(g60)), daily, kd: knownAfter(daily, swings(daily)), at5: idx(g5), at15: idx(g15), at60: idx(g60) };
}

/** Manage one trade minute by minute (stop, +1R breakeven, 5-minute order-block trail, 10R, 15:55; optional adds). */
export function manage(cx: Ctx, si: number, ei: number, dir: Dir, stop0: number, o: POpts): { exit: number; exitIdx: number; r: number; units: number; why: string } {
  const x = cx.ss[si]!, entry = x.o[ei]!, risk = dir * (entry - stop0);
  let stop = stop0, next = stop0, be = false, why = "stop";
  const units: number[] = [entry]; // entry price of every unit
  let pendingAdd = false, exit = NaN, exitIdx = -1;
  for (let i = ei; i < x.minute.length; i++) {
    stop = next;
    if (pendingAdd) { units.push(x.o[i]!); pendingAdd = false; }
    if (x.minute[i]! >= 955) { exit = x.o[i]!; exitIdx = i; why = "15:55"; break; }
    const tgt = entry + dir * 10 * risk;
    if (dir * (x.o[i]! - stop) <= 0) { exit = x.o[i]!; exitIdx = i; why = be ? "trail/BE" : "stop"; break; }
    if (dir === 1 ? x.l[i]! <= stop : x.h[i]! >= stop) { exit = stop; exitIdx = i; why = be ? "trail/BE" : "stop"; break; }
    if (dir === 1 ? x.h[i]! >= tgt : x.l[i]! <= tgt) { exit = tgt; exitIdx = i; why = "10R"; break; }
    if (!be && (dir === 1 ? x.h[i]! >= entry + risk : x.l[i]! <= entry - risk)) { be = true; next = dir === 1 ? Math.max(next, entry) : Math.min(next, entry); }
    const k = cx.at5.get(`${si}:${i}`);
    if (be && k !== undefined) {
      const lvl = dir === 1 ? cx.k5.sh[k - 1] : cx.k5.sl[k - 1]; // swing known before this candle closed
      if (lvl !== undefined && !Number.isNaN(lvl) && dir * (cx.g5[k]!.c - lvl) > 0) {
        const j = obCandle(cx.g5, k, dir);
        if (j >= 0) {
          const cand = dir === 1 ? cx.g5[j]!.l - 0.01 : cx.g5[j]!.h + 0.01;
          if (dir * (cand - next) > 0) {
            next = cand;
            if (o.adds && units.length < 4 && i + 1 < x.minute.length) {
              const locked = units.reduce((a, u) => a + dir * (next - u), 0), addRisk = dir * (x.c[i]! - next);
              if (addRisk > 0 && addRisk <= locked) pendingAdd = true;
            }
          }
        }
      }
    }
  }
  if (exitIdx < 0) { exitIdx = x.minute.length - 1; exit = x.c[exitIdx]!; why = "close"; }
  const pnl = units.reduce((a, u) => a + dir * (exit - u) - 2 * o.cost, 0);
  return { exit, exitIdx, r: pnl / risk, units: units.length, why };
}

interface Zone { dir: Dir; lo: number; hi: number; from: number; born: number; used: boolean } // from: global 5m-time key of the OB candle start
interface Sweep { zone: Zone; level: number; k: number; low: number; done: boolean }
const key = (s: number, minute: number) => s * 1000 + minute;

/** All trades for one symbol. `n` (optional) counts how many setups reach each step. */
export function runPulse(cx: Ctx, o: POpts, n: Record<string, number> = {}): PTrade[] {
  const inc = (k: string) => { n[k] = (n[k] ?? 0) + 1; };
  const { ss, g5 } = cx, gz = o.zoneTf === 15 ? cx.g15 : cx.g60, kz = o.zoneTf === 15 ? cx.k15 : cx.k60, atz = o.zoneTf === 15 ? cx.at15 : cx.at60;
  let zones: Zone[] = [];
  const sweeps: Sweep[] = [], out: PTrade[] = [];
  const takenLow = new Set<number>(), takenHigh = new Set<number>(); // 5m swing candles already swept
  const sw5 = swings(g5);
  let h60 = -1, busyUntil = { s: -1, i: -1 };
  for (let si = 0; si < ss.length; si++) {
    const x = ss[si]!;
    let losses = 0;
    const dTrend = trendAt(cx.kd, si - 1);
    for (let i = 0; i < x.minute.length; i++) {
      const k60 = cx.at60.get(`${si}:${i}`);
      if (k60 !== undefined) h60 = k60;
      // zones
      const kz2 = atz.get(`${si}:${i}`);
      if (kz2 !== undefined) {
        const c = gz[kz2]!;
        for (const z of zones) if (!z.used && (z.dir === 1 ? c.c < z.lo : c.c > z.hi)) z.used = true; // invalidated
        for (const dir of [1, -1] as Dir[]) {
          const lvl = dir === 1 ? kz.sh[kz2 - 1] : kz.sl[kz2 - 1];
          if (lvl === undefined || Number.isNaN(lvl) || !(dir * (c.c - lvl) > 0)) continue;
          if (zones.some((z) => z.dir === dir && z.born === kz2)) continue;
          const j = obCandle(gz, kz2, dir);
          if (j < 0) continue;
          // one break per swing level: skip if the previous candle already closed beyond the same level
          const prevLvl = dir === 1 ? kz.sh[kz2 - 2] : kz.sl[kz2 - 2];
          if (kz2 >= 1 && prevLvl === lvl && dir * (gz[kz2 - 1]!.c - lvl) > 0) continue;
          inc("zones");
          zones.push({ dir, lo: gz[j]!.l, hi: gz[j]!.h, from: key(gz[j]!.s, gz[j]!.start), born: kz2, used: false });
        }
        // keep the 3 newest active zones per direction, at most 5 sessions old
        for (const dir of [1, -1] as Dir[]) {
          const act = zones.filter((z) => z.dir === dir && !z.used && si - gz[z.born]!.s <= 5);
          for (const z of zones) if (z.dir === dir && !z.used && !act.slice(-3).includes(z)) z.used = true;
        }
        zones = zones.filter((z) => !z.used);
      }
      const k = cx.at5.get(`${si}:${i}`);
      if (k === undefined) continue;
      const c = g5[k]!;
      // sweeps in progress
      for (const sw of sweeps) {
        if (sw.done && k > sw.k + 12) continue;
        sw.low = sw.zone.dir === 1 ? Math.min(sw.low, c.l) : Math.max(sw.low, c.h);
        if (!sw.done && k <= sw.k + 6 && sw.zone.dir * (c.c - sw.level) > 0) sw.done = true;
      }
      // new sweeps of internal liquidity (known 5m swings inside an active zone)
      for (const z of zones) {
        if (z.used) continue;
        // walking back from the newest known swing; `beyond` = most extreme price of the candles after j (before k)
        let beyond = k >= 2 ? (z.dir === 1 ? Math.min(g5[k - 1]!.l, g5[k - 2]!.l) : Math.max(g5[k - 1]!.h, g5[k - 2]!.h)) : NaN;
        for (let j = k - 3; j >= 0 && key(g5[j]!.s, g5[j]!.start) >= z.from; j--) {
          const isSw = z.dir === 1 ? sw5.lo[j] : sw5.hi[j], lvl = z.dir === 1 ? g5[j]!.l : g5[j]!.h, taken = z.dir === 1 ? takenLow : takenHigh;
          const after = beyond;
          beyond = z.dir === 1 ? Math.min(beyond, g5[j + 1]!.l, g5[j]!.l) : Math.max(beyond, g5[j + 1]!.h, g5[j]!.h);
          if (!isSw || taken.has(j) || lvl < z.lo || lvl > z.hi) continue;
          const afterJ = z.dir === 1 ? Math.min(after, g5[j + 1]!.l) : Math.max(after, g5[j + 1]!.h);
          if (z.dir * (lvl - afterJ) > 0) { taken.add(j); continue; } // already taken out earlier
          if (z.dir * (lvl - (z.dir === 1 ? c.l : c.h)) > 0) {
            taken.add(j);
            inc("sweeps");
            sweeps.push({ zone: z, level: lvl, k, low: z.dir === 1 ? c.l : c.h, done: z.dir * (c.c - lvl) > 0 });
          }
        }
      }
      // engulfing trigger after a completed sweep
      if (k < 1) continue;
      const p = g5[k - 1]!;
      for (const sw of sweeps) {
        const z = sw.zone, dir = z.dir;
        if (z.used || !sw.done || k <= sw.k || k > sw.k + 12) continue;
        const engulf = dir === 1 ? c.c > c.o && p.c < p.o && c.c >= p.o && c.o <= p.c && c.l <= z.hi : c.c < c.o && p.c > p.o && c.c <= p.o && c.o >= p.c && c.h >= z.lo;
        if (!engulf) continue;
        inc("engulf after a completed sweep");
        const hTrend = trendAt(cx.k60, h60);
        const allowed = o.dailyOnly ? dTrend === dir : dTrend === dir && hTrend === dir;
        if (!allowed) { inc("blocked by trend"); continue; }
        z.used = true;
        const ei = i + 1;
        if (ei >= x.minute.length || x.minute[ei]! < 580 || x.minute[ei]! > 900) continue;
        if (si === busyUntil.s && ei <= busyUntil.i) continue;
        if (losses >= 2) continue;
        const d: Dir = dir;
        const entry = x.o[ei]!;
        const raw = o.stop === "sweep" ? sw.low : dir === 1 ? c.l : c.h;
        const stop = dir === 1 ? raw - 0.01 : raw + 0.01;
        const risk = dir * (entry - stop);
        if (!(risk >= 0.0005 * entry && risk <= 0.01 * entry)) continue;
        inc("trades");
        const m = manage(cx, si, ei, d, stop, o);
        out.push({ si, ei, date: x.date, dir: d, entryMin: x.minute[ei]!, entry, risk, exit: m.exit, exitMin: x.minute[m.exitIdx]!, r: m.r, units: m.units, why: m.why });
        busyUntil = { s: si, i: m.exitIdx };
        if (m.r < -0.25) losses++; else losses = 0;
        break;
      }
      // drop finished sweeps
      for (let q = sweeps.length - 1; q >= 0; q--) { const sw = sweeps[q]!; if (sw.zone.used || k > sw.k + 12 || (!sw.done && k > sw.k + 6)) sweeps.splice(q, 1); }
    }
  }
  return out;
}

/** Random-direction control: the same entry moments and stop distances, direction by coin flip, same management. */
export function randomDirection(cx: Ctx, trades: readonly PTrade[], o: POpts, rnd: () => number): number[] {
  return trades.map((t) => {
    const d: Dir = rnd() < 0.5 ? 1 : -1;
    return manage(cx, t.si, t.ei, d, t.entry - d * t.risk, o).r;
  });
}
