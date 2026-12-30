"""Do the stated chances come true? Usage: python3 calibration.py <proof dir>"""
import sys, numpy as np, pandas as pd
from scipy.stats import poisson
D = sys.argv[1]; S = ["2025-26", "2026-27"]
m = pd.concat([pd.read_csv(f"{D}/{s}_matches.csv") for s in S]).dropna(subset=["hs"]); k = np.arange(12)
G = [np.outer(poisson.pmf(k, h), poisson.pmf(k, a)) for h, a in zip(m.lh, m.la)]
P = np.array([[np.tril(g, -1).sum(), np.trace(g), np.triu(g, 1).sum()] for g in G]); y = np.where(m.hs > m["as"], 0, np.where(m.hs == m["as"], 1, 2)); Y = np.eye(3)[y]; b = Y.mean(0)
print("matches", len(m), "| log loss FPL Z %.3f, always-average %.3f" % (-np.log(P[range(len(y)), y]).mean(), -np.log(b[y]).mean()), "| favourite won %.0f%%, forecast %.0f%%" % (100 * (P.argmax(1) == y).mean(), 100 * P.max(1).mean()))
print("goals forecast %.2f actual %.2f; draws forecast %.3f actual %.3f" % ((m.lh + m.la).mean(), (m.hs + m["as"]).mean(), P[:, 1].mean(), b[1]))
def tab(p, z, edges, n):
    print(n); q = pd.cut(p, edges); print(pd.DataFrame({"p": p, "z": z}).groupby(q, observed=True).agg(n=("p", "size"), forecast=("p", "mean"), actual=("z", "mean")).round(3).to_string())
cs = np.r_[np.exp(-m.la), np.exp(-m.lh)]; z = np.r_[m["as"] == 0, m.hs == 0].astype(float); tab(cs, z, [0, .15, .25, .35, .45, 1], "clean sheet")
d = pd.concat([pd.read_csv(f"{D}/{s}.csv") for s in S]); d = d[(d.recent == 1) & (d.pStart > .5) & (d.avail > .9)]
print("likely starters", len(d), "sim mean %.2f xp %.2f actual %.2f" % (d.simMean.mean(), d.xpInj.mean(), d.pts.mean()), "| inside 80%% range %.1f%%, below %.1f%%, above %.1f%%" % (100 * ((d.pts >= d.sim10) & (d.pts <= d.sim90)).mean(), 100 * (d.pts < d.sim10).mean(), 100 * (d.pts > d.sim90).mean()))
tab(d.sim6, (d.pts >= 6).astype(float), [-1, .05, .1, .15, .2, .25, .3, 1], "6 or more points"); tab(d.simTen, (d.pts >= 10).astype(float), [-1, .02, .05, .08, .12, .2, 1], "10 or more points")
