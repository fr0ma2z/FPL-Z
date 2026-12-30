"""What the error measures, and how low it can go. Usage: python3 accuracy.py <proof dir>"""
import sys, numpy as np, pandas as pd
D = sys.argv[1]
r = lambda e: float(np.sqrt(np.mean(np.square(e)))); a = lambda e: float(np.mean(np.abs(e)))
for s in ["2025-26", "2026-27"]:
    d = pd.read_csv(f"{D}/{s}.csv"); d["ep"] = d.ep * np.where(d.games > 0, 1, 0)
    pool = d[d.recent == 1]; print(f"\n##### {s} rows {len(d)} pool {len(pool)}")
    groups = {"played recently (the 2.72 measure)": pool, "  of which GW12-17": pool[pool.gw.between(12, 17)], "everyone in the game": d, "started": d[d.starts > 0], "played 60+": d[d["min"] >= 60], "expected starters (p>=.7)": pool[pool.pStart >= .7]}
    for n, x in groups.items():
        y = x.dropna(subset=["ep"])
        print(f"{n:38} n={len(x):5} | FPL Z rmse {r(x.xp-x.pts):.3f} mae {a(x.xp-x.pts):.3f} | +injuries {r(x.xpInj-x.pts):.3f} {a(x.xpInj-x.pts):.3f} | FPL's own {r(y.ep-y.pts):.3f} {a(y.ep-y.pts):.3f} | always average {r(x.pts-x.pts.mean()):.3f}")
    print("Spread if every probability in the model were exactly right: rmse %.3f mae %.3f" % (np.sqrt(pool.simVar.mean()), pool.simMae.mean()))
    h = pool.dropna(subset=["pts5"]).copy(); print("5-gameweek total: rmse per gameweek %.3f mae %.3f" % (r(h.xpInj5 - h.pts5) / 5, a(h.xpInj5 - h.pts5) / 5))
