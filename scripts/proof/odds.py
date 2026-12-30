"""Turns football-data.co.uk prices into expected goals per team, saved as odds.csv for sources.py. Uses the prices collected before the match, never the closing ones.
Usage: python3 odds.py <.data dir> <season>=<csv file> ..."""
import sys, numpy as np, pandas as pd
from scipy.optimize import minimize
from scipy.stats import poisson
D = sys.argv[1]; K = np.arange(11)
FIX = {"Man United": "Man Utd", "Tottenham": "Spurs", "Nottingham Forest": "Nott'm Forest", "Ipswich": "Ipswich Town", "Coventry": "Coventry City", "Hull": "Hull City"}
def rates(h, d, a, o, u):
    p = 1 / np.array([h, d, a]); p /= p.sum(); q = (1 / o) / (1 / o + 1 / u)
    def f(x):
        g = np.outer(poisson.pmf(K, np.exp(x[0])), poisson.pmf(K, np.exp(x[1]))); t = np.add.outer(K, K)
        return (np.tril(g, -1).sum() - p[0]) ** 2 + (np.triu(g, 1).sum() - p[2]) ** 2 + (g[t > 2].sum() - q) ** 2
    return np.exp(minimize(f, [.4, .2], method="Nelder-Mead").x)
for arg in sys.argv[2:]:
    s, path = arg.split("="); e = pd.read_csv(path, encoding="utf-8-sig"); t = pd.read_csv(f"{D}/{s}/teams.csv"); ids = dict(zip(t.name, t.id)); short = {n.split()[0]: i for n, i in ids.items()}
    c = ["AvgH", "AvgD", "AvgA", "Avg>2.5", "Avg<2.5"]; e = e.dropna(subset=c); out = []
    for r in e.to_dict("records"):
        h, a = (ids.get(FIX.get(r[k], r[k]), ids.get(r[k], short.get(r[k].split()[0]))) for k in ("HomeTeam", "AwayTeam"))
        if not h or not a: raise SystemExit(f"Unknown club in {r['HomeTeam']} v {r['AwayTeam']}")
        x, y = rates(*[r[k] for k in c]); out.append([h, a, x, y])
    pd.DataFrame(out, columns=["h", "a", "olh", "ola"]).to_csv(f"{D}/{s}/odds.csv", index=False); print(s, len(out), "matches")
