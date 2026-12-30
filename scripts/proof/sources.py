"""Which extra data lowers the error, tested without the future. Usage: python3 sources.py <.data> <core data> <A|B|C>
Each data set trains the same learner on earlier gameweeks only. Differences are paired by gameweek."""
import sys, glob, os, numpy as np, pandas as pd, lightgbm as lgb, warnings
warnings.filterwarnings("ignore")
DATA, CORE, TEST = sys.argv[1:4]; YEAR = {"2024-25": "2024-2025", "2025-26": "2025-2026", "2026-27": "2026-2027"}
def deadline(s):
    f = pd.read_csv(f"{DATA}/{s}/fixtures.csv"); f["k"] = pd.to_datetime(f.kickoff_time, utc=True); return f[f.event.notna()].groupby("event").k.min() - pd.Timedelta(minutes=90)
def detail(s):
    y = YEAR[s]; g = lambda n: [f for f in glob.glob(f"{CORE}/{y}/**/{n}.csv", recursive=True) if "Tournament" not in f]
    m = pd.concat([pd.read_csv(f, low_memory=False)[["match_id", "kickoff_time"]] for f in g("matches")]).drop_duplicates("match_id")
    p = pd.concat([pd.read_csv(f, low_memory=False) for f in g("playermatchstats")]).drop_duplicates(["player_id", "match_id"]).merge(m, on="match_id")
    p["k"] = pd.to_datetime(p.kickoff_time, utc=True, errors="coerce"); p = p[p.k.notna()]; p["prem"] = p.match_id.str.contains("prem"); p["mins"] = pd.to_numeric(p.minutes_played, errors="coerce").fillna(0)
    c = ["xg", "xgot", "xa", "total_shots", "shots_on_target", "touches_opposition_box", "chances_created", "big_chances_missed"]; p[c] = p[c].apply(pd.to_numeric, errors="coerce").fillna(0); out = []
    for gw, dl in deadline(s).items():
        if gw < 4: continue
        q = p[p.k < dl]; d = (dl - q.k).dt.total_seconds() / 86400
        w = .5 ** (d / 50); W = q[c].mul(w, axis=0).groupby(q.player_id).sum(); M = (w * q.mins).groupby(q.player_id).sum() / 90
        o = W.div(M + 2, axis=0).add_prefix("d_"); cup = q[~q.prem]; dc = d[~q.prem]
        o["c_cup10"] = cup[dc <= 10].groupby("player_id").mins.sum(); o["c_all7"] = q[d <= 7].groupby("player_id").mins.sum(); o["c_all14"] = q[d <= 14].groupby("player_id").mins.sum(); o["c_rest"] = d[q.mins > 0].groupby(q.player_id[q.mins > 0]).min(); o["c_cup10"] = o.c_cup10.fillna(0)
        out.append(o.reset_index().rename(columns={"player_id": "id"}).assign(gw=gw))
    return pd.concat(out)
def load(s):
    d = pd.read_csv(f"{DATA}/proof/{s}.csv")
    if not os.path.exists(f"{DATA}/{s}/pre.csv"):
        x = pd.read_csv(f"{CORE}/{YEAR[s]}/playerstats/playerstats.csv", low_memory=False); x["gw"] += 1
        x = x.rename(columns={"chance_of_playing_next_round": "chance", "ep_next": "ep", "selected_by_percent": "owned", "transfers_in_event": "tin2"})[["id", "gw", "status", "chance", "ep", "owned", "tin2"]]; d = d.drop(columns=["status", "chance", "ep"]).merge(x, on=["id", "gw"], how="left")
    else:
        x = pd.read_csv(f"{DATA}/{s}/pre.csv").rename(columns={"tin": "tin2"})[["id", "gw", "owned", "tin2"]]; d = d.merge(x, on=["id", "gw"], how="left")
    d = d.merge(detail(s), on=["id", "gw"], how="left")
    d["chance"] = np.where(d.status == "a", 100, d.chance.fillna(-1)); d["st"] = d.status.map({"a": 0, "d": 1, "i": 2, "s": 3, "u": 4, "n": 4}); d["tin2"] = d.tin2 / d.groupby("gw").tin2.transform("sum")
    o = f"{DATA}/{s}/odds.csv"
    if os.path.exists(o):
        q = pd.read_csv(o); m = pd.read_csv(f"{DATA}/proof/{s}_matches.csv").merge(q, left_on=["home", "away"], right_on=["h", "a"])
        a = pd.concat([m.assign(team=m.home, o_own=m.olh, o_opp=m.ola), m.assign(team=m.away, o_own=m.ola, o_opp=m.olh)])[["gw", "team", "o_own", "o_opp"]].groupby(["gw", "team"]).mean().reset_index(); d = d.merge(a, on=["gw", "team"], how="left")
    m = pd.read_csv(f"{DATA}/proof/{s}_matches.csv"); z = pd.concat([m.assign(team=m.home, sc=m.hs, co=m["as"]), m.assign(team=m.away, sc=m["as"], co=m.hs)]).groupby(["gw", "team"])[["sc", "co"]].sum().reset_index(); d = d.merge(z, on=["gw", "team"], how="left")
    d["start"] = (d.starts > 0).astype(int); d["s"] = s; return d[d.recent == 1]
BASE = ["pos", "cost", "home", "xp", "pStart", "p60", "xMin", "own", "against", "app", "goals", "assists", "cs", "gc", "saves", "dc", "bonus", "rxg", "rxa", "rdc", "rbonus", "rsaves", "startMin", "f3", "f5", "last1", "min1", "min3"]
INJ = ["chance", "st"]; EXTRA = {"+ injury news": INJ, "+ injury, FPL estimate": INJ + ["ep"], "+ injury, crowd (owned, transfers)": INJ + ["owned", "tin2"], "+ injury, detailed xG and shots": INJ + ["d_" + c for c in ["xg", "xgot", "xa", "total_shots", "shots_on_target", "touches_opposition_box", "chances_created", "big_chances_missed"]], "+ injury, cup minutes and rest": INJ + ["c_cup10", "c_all7", "c_all14", "c_rest"], "+ injury, bookmaker odds": INJ + ["o_own", "o_opp"], "+ confirmed line-ups": INJ + ["start"], "IMPOSSIBLE: exact minutes known": INJ + ["start", "min"], "IMPOSSIBLE: minutes and final score known": INJ + ["start", "min", "sc", "co"]}
seasons = {"A": ["2024-25", "2025-26", "2026-27"], "B": ["2024-25", "2025-26"]}[TEST]; d = pd.concat([load(s) for s in seasons]).reset_index(drop=True); last = seasons[-1]
weeks = range(4, 18) if TEST == "A" else range(4, 39)
if "o_own" not in d: EXTRA.pop("+ injury, bookmaker odds")
if os.environ.get("ONLY"): EXTRA = {k: v for k, v in EXTRA.items() if k == "+ injury news" or os.environ["ONLY"] in k}
P = dict(objective="l2", learning_rate=.03, num_leaves=8, min_child_samples=150, feature_fraction=.6, bagging_fraction=.7, bagging_freq=1, lambda_l2=20, verbose=-1, num_threads=2)
def run(cols):
    out = []
    for i, gw in enumerate(weeks):
        if i % 4 == 0:
            tr = d[(d.s != last) | (d.gw < gw)]; ms = [lgb.train({**P, "seed": k}, lgb.Dataset(tr[cols], tr.pts), 220) for k in range(3)]
        te = d[(d.s == last) & (d.gw == gw)]; out.append(pd.Series(np.mean([m.predict(te[cols]) for m in ms], axis=0), index=te.index))
    return pd.concat(out)
te = d[(d.s == last) & d.gw.isin(weeks)]; y = te.pts; R = lambda p: np.sqrt(np.mean((p - y) ** 2)); A = lambda p: np.mean(np.abs(p - y))
res = {"today's model": te.xp, "today's model with live injury flags": te.xpInj, "learner, same data": run(BASE)}
if "o_own" in d:  # The odds put straight into the model's own formula, with no learner.
    a = te.avail; res["today's model, goals from odds"] = te.xpInj + a * ((te.goals + te.assists + te.bonus / 2) * (te.o_own / te.own - 1) + te.cs * (np.exp(te.against - te.o_opp) - 1) + te.gc * (te.o_opp / te.against - 1)).fillna(0)
for k, v in EXTRA.items(): res[k] = run(BASE + v)
ref = res["+ injury news"]; print(f"### test {last} GW{weeks[0]}-{weeks[-1]}, n={len(te)}")
for k, p in res.items():
    g = ((ref - y) ** 2 - (p - y) ** 2).groupby(te.gw).mean(); b = [(0 if k == "+ injury news" else g.mean() / (g.std() / np.sqrt(len(g))))]
    print(f"{k:40} rmse {R(p):.3f}  mae {A(p):.3f}  vs injury-only learner: {R(p)-R(ref):+.3f} (t={b[0]:.1f}, better in {int((g>0).sum())}/{len(g)} weeks)")
pd.DataFrame({**{k: v for k, v in res.items()}}).assign(gw=te.gw, id=te.id, s=last, pts=y).to_csv(f"{DATA}/proof/pred_{TEST}.csv", index=False)
