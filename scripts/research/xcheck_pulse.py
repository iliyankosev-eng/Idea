"""Independent re-implementation of experiments/pulse-preregistration.md (main version), written from the text of the
pre-registration, for cross-checking src/social/pulse.ts. Usage: python3 xcheck_pulse.py SYMBOL FROM_MONTH TO_MONTH
Prints one line per trade: date entry_minute dir entry risk exit exit_minute r"""
import csv, gzip, sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
SYM, FROM, TO = sys.argv[1], sys.argv[2], sys.argv[3]
COST = 0.0035 + 0.001
D = "data/branch"

def months(a, b):
    y, m = int(a[:4]), int(a[5:])
    while f"{y:04d}-{m:02d}" <= b:
        yield f"{y:04d}-{m:02d}"
        m += 1
        if m == 13: y, m = y + 1, 1

cal = {}
with open(f"{D}/daily/alpaca/calendar.csv") as f:
    for r in csv.DictReader(f):
        o, c = r["open"], r["close"]
        cal[r["date"]] = (int(o[:2]) * 60 + int(o[3:]), int(c[:2]) * 60 + int(c[3:]))

sess = {}
for mo in months(FROM, TO):
    with gzip.open(f"{D}/intraday/alpaca/{SYM}/1m/{mo}.csv.gz", "rt") as f:
        for r in csv.DictReader(f):
            t = datetime.fromtimestamp(int(r["t"]) / 1000, timezone.utc).astimezone(NY)
            if t.weekday() >= 5: continue
            mi = t.hour * 60 + t.minute
            if mi < 570 or mi > 959: continue
            d = t.strftime("%Y-%m-%d")
            if d not in cal or mi >= cal[d][1]: continue
            sess.setdefault(d, []).append((mi, float(r["o"]), float(r["h"]), float(r["l"]), float(r["c"])))
days = [d for d in sorted(sess) if len(sess[d]) >= 0.5 * (cal[d][1] - cal[d][0])]
S = [sorted(sess[d]) for d in days]

def candles(L):
    out = []  # dict: s, start, end (last minute index), o h l c
    for si, bars in enumerate(S):
        cur = None
        for i, (mi, o, h, l, c) in enumerate(bars):
            st = 570 + (mi - 570) // L * L
            if cur and cur["start"] == st:
                cur["h"] = max(cur["h"], h); cur["l"] = min(cur["l"], l); cur["c"] = c; cur["end"] = i
            else:
                cur = dict(s=si, start=st, end=i, o=o, h=h, l=l, c=c); out.append(cur)
    return out

def swing_flags(g):
    n = len(g); hi = [False] * n; lo = [False] * n
    for j in range(2, n - 2):
        hi[j] = all(g[j]["h"] > g[q]["h"] for q in (j - 2, j - 1, j + 1, j + 2))
        lo[j] = all(g[j]["l"] < g[q]["l"] for q in (j - 2, j - 1, j + 1, j + 2))
    return hi, lo

def known(g, hi, lo, k):
    """last two swing highs and lows known after candle k closed (swing j known when j+2 <= k)"""
    hs = [g[j]["h"] for j in range(0, k - 1) if hi[j]]
    ls = [g[j]["l"] for j in range(0, k - 1) if lo[j]]
    return hs[-2:], ls[-2:]

class Known:  # incremental version of known() for speed; checked against known() below on a sample
    def __init__(self, g, hi, lo):
        self.h, self.l = [], []
        a = b = c = d = None
        for k in range(len(g)):
            j = k - 2
            if j >= 0 and hi[j]: b, a = a, g[j]["h"]
            if j >= 0 and lo[j]: d, c = c, g[j]["l"]
            self.h.append((b, a)); self.l.append((d, c))
    def trend(self, k):
        if k < 0: return 0
        (b, a), (d, c) = self.h[k], self.l[k]
        if None in (a, b, c, d): return 0
        if a > b and c > d: return 1
        if a < b and c < d: return -1
        return 0
    def last_hi(self, k): return self.h[k][1] if k >= 0 else None
    def last_lo(self, k): return self.l[k][1] if k >= 0 else None

g5, g15, g60 = candles(5), candles(15), candles(60)
daily = [dict(s=si, h=max(b[2] for b in bars), l=min(b[3] for b in bars)) for si, bars in enumerate(S)]
h5, l5 = swing_flags(g5); K5 = Known(g5, h5, l5)
K15 = Known(g15, *swing_flags(g15)); K60 = Known(g60, *swing_flags(g60)); KD = Known(daily, *swing_flags(daily))
# sanity: incremental == direct on a few candles
for k in (10, 200, len(g5) - 1):
    hs, ls = known(g5, h5, l5, k + 1)
    assert (hs[-1] if hs else None) == K5.last_hi(k), "incremental swings differ"
end5 = {(c["s"], c["end"]): k for k, c in enumerate(g5)}
end15 = {(c["s"], c["end"]): k for k, c in enumerate(g15)}
end60 = {(c["s"], c["end"]): k for k, c in enumerate(g60)}

def ob(g, k, d):
    for j in range(k, max(0, k - 9) - 1, -1):
        if (g[j]["c"] < g[j]["o"]) if d == 1 else (g[j]["c"] > g[j]["o"]): return j
    return -1

def manage(si, ei, d, stop0):
    bars = S[si]; entry = bars[ei][1]; risk = d * (entry - stop0)
    stop = nxt = stop0; be = False
    for i in range(ei, len(bars)):
        stop = nxt
        mi, o, h, l, c = bars[i]
        if mi >= 955: return o, mi, (d * (o - entry) - 2 * COST) / risk
        if d * (o - stop) <= 0: return o, mi, (d * (o - entry) - 2 * COST) / risk
        if (l <= stop) if d == 1 else (h >= stop): return stop, mi, (d * (stop - entry) - 2 * COST) / risk
        tgt = entry + d * 10 * risk
        if (h >= tgt) if d == 1 else (l <= tgt): return tgt, mi, (d * (tgt - entry) - 2 * COST) / risk
        if not be and ((h >= entry + risk) if d == 1 else (l <= entry - risk)):
            be = True; nxt = max(nxt, entry) if d == 1 else min(nxt, entry)
        k = end5.get((si, i))
        if be and k is not None:
            lvl = K5.last_hi(k - 1) if d == 1 else K5.last_lo(k - 1)
            if lvl is not None and d * (g5[k]["c"] - lvl) > 0:
                j = ob(g5, k, d)
                if j >= 0:
                    cand = g5[j]["l"] - 0.01 if d == 1 else g5[j]["h"] + 0.01
                    if d * (cand - nxt) > 0: nxt = cand
    mi, o, h, l, c = bars[-1]
    return c, mi, (d * (c - entry) - 2 * COST) / risk

zones, sweeps, taken = [], [], set()
h60 = -1; busy = (-1, -1)
for si, bars in enumerate(S):
    losses = 0; dtr = KD.trend(si - 1)
    for i in range(len(bars)):
        if (si, i) in end60: h60 = end60[(si, i)]
        kz = end15.get((si, i))
        if kz is not None:
            c = g15[kz]
            for z in zones:
                if not z["used"] and ((c["c"] < z["lo"]) if z["d"] == 1 else (c["c"] > z["hi"])): z["used"] = True
            for d in (1, -1):
                lvl = K15.last_hi(kz - 1) if d == 1 else K15.last_lo(kz - 1)
                if lvl is None or not d * (c["c"] - lvl) > 0: continue
                prev = K15.last_hi(kz - 2) if d == 1 else K15.last_lo(kz - 2)
                if kz >= 1 and prev == lvl and d * (g15[kz - 1]["c"] - lvl) > 0: continue  # same level already broken
                j = ob(g15, kz, d)
                if j < 0: continue
                zones.append(dict(d=d, lo=g15[j]["l"], hi=g15[j]["h"], frm=(g15[j]["s"], g15[j]["start"]), born_s=c["s"], used=False))
            for d in (1, -1):
                act = [z for z in zones if z["d"] == d and not z["used"] and si - z["born_s"] <= 5]
                keep = act[-3:]
                for z in zones:
                    if z["d"] == d and not z["used"] and z not in keep: z["used"] = True
            zones = [z for z in zones if not z["used"]]
        k = end5.get((si, i))
        if k is None: continue
        c = g5[k]
        for sw in sweeps:
            if sw["done"] and k > sw["k"] + 12: continue
            sw["x"] = min(sw["x"], c["l"]) if sw["z"]["d"] == 1 else max(sw["x"], c["h"])
            if not sw["done"] and k <= sw["k"] + 6 and sw["z"]["d"] * (c["c"] - sw["lvl"]) > 0: sw["done"] = True
        for z in zones:
            if z["used"]: continue
            d = z["d"]
            for j in range(k - 3, -1, -1):
                if (g5[j]["s"], g5[j]["start"]) < z["frm"]: break
                if not (l5[j] if d == 1 else h5[j]) or (d, j) in taken: continue
                lvl = g5[j]["l"] if d == 1 else g5[j]["h"]
                if lvl < z["lo"] or lvl > z["hi"]: continue
                after = [g5[q]["l"] if d == 1 else g5[q]["h"] for q in range(j + 1, k)]
                if after and ((min(after) < lvl) if d == 1 else (max(after) > lvl)): taken.add((d, j)); continue
                if (c["l"] < lvl) if d == 1 else (c["h"] > lvl):
                    taken.add((d, j))
                    sweeps.append(dict(z=z, lvl=lvl, k=k, x=c["l"] if d == 1 else c["h"], done=d * (c["c"] - lvl) > 0))
        if k >= 1:
            p = g5[k - 1]
            for sw in sweeps:
                z = sw["z"]; d = z["d"]
                if z["used"] or not sw["done"] or k <= sw["k"] or k > sw["k"] + 12: continue
                if d == 1: eng = c["c"] > c["o"] and p["c"] < p["o"] and c["c"] >= p["o"] and c["o"] <= p["c"] and c["l"] <= z["hi"]
                else: eng = c["c"] < c["o"] and p["c"] > p["o"] and c["c"] <= p["o"] and c["o"] >= p["c"] and c["h"] >= z["lo"]
                if not eng: continue
                if not (dtr == d and K60.trend(h60) == d): continue
                z["used"] = True
                ei = i + 1
                if ei >= len(bars) or bars[ei][0] < 580 or bars[ei][0] > 900: continue
                if si == busy[0] and ei <= busy[1]: continue
                if losses >= 2: continue
                entry = bars[ei][1]
                stop = sw["x"] - 0.01 if d == 1 else sw["x"] + 0.01
                risk = d * (entry - stop)
                if not (0.0005 * entry <= risk <= 0.01 * entry): continue
                x, xm, r = manage(si, ei, d, stop)
                print(days[si], bars[ei][0], d, f"{entry:.4f}", f"{risk:.4f}", f"{x:.4f}", xm, f"{r:.6f}")
                busy = (si, next(q for q in range(len(bars)) if bars[q][0] == xm))
                losses = losses + 1 if r < -0.25 else 0
                break
        sweeps = [sw for sw in sweeps if not (sw["z"]["used"] or k > sw["k"] + 12 or (not sw["done"] and k > sw["k"] + 6))]
