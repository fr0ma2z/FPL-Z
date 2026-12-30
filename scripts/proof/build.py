"""Builds the test data from two public archives, with no request to FPL.
1. Extends the current season past the vaastav archive with FPL-Core-Insights.
2. Saves what FPL showed before each deadline: its own estimate, injury flags and transfers.
Usage: python3 -I build.py <.data dir> <core data dir> <app snapshot json>"""
import json, sys
import pandas as pd
DATA, CORE, SNAP = sys.argv[1:4]
snap = json.load(open(SNAP))
NAMES = {"2025-26": "2025-2026", "2026-27": "2026-2027"}

def pre(season):
    """The last copy saved during gameweek g-1 was taken before the deadline of g, so it cannot contain g."""
    d = pd.read_csv(f"{CORE}/{NAMES[season]}/playerstats.csv", low_memory=False)
    o = d[["id", "gw", "status", "chance_of_playing_next_round", "news", "ep_next", "transfers_in_event", "selected_by_percent", "form"]].copy()
    o["gw"] += 1
    o.columns = ["id", "gw", "status", "chance", "news", "ep", "tin", "owned", "form"]
    o.to_csv(f"{DATA}/{season}/pre.csv", index=False)
    return o

def extend():
    fx = pd.DataFrame(snap["fixtures"])
    out = pd.DataFrame({"id": fx.id, "event": fx.gw, "team_h": fx.home, "team_a": fx.away, "team_h_score": fx.hs, "team_a_score": fx["as"], "kickoff_time": fx.kickoff, "provisional_start_time": fx.provisional, "started": fx.started, "finished": fx.finished, "team_h_difficulty": fx.fdrHome, "team_a_difficulty": fx.fdrAway})
    out.to_csv(f"{DATA}/2026-27/fixtures.csv", index=False)
    old = pd.read_csv(f"{DATA}/2026-27/vaastav_gw10.csv", low_memory=False)
    keep = ["name", "position", "element", "round", "fixture", "was_home", "value", "minutes", "starts", "goals_scored", "assists", "expected_goals", "expected_assists", "expected_goals_conceded", "clean_sheets", "goals_conceded", "defensive_contribution", "saves", "bonus", "yellow_cards", "total_points", "transfers_in"]
    code = {c["code"]: c["id"] for c in snap["clubs"]}
    P = {"Goalkeeper": "GK", "Defender": "DEF", "Midfielder": "MID", "Forward": "FWD"}
    new, doubles = [], 0
    for gw in range(11, 18):
        base = f"{CORE}/2026-2027/By Gameweek/GW{gw}"
        s = pd.read_csv(f"{base}/player_gameweek_stats.csv", low_memory=False)
        p = pd.read_csv(f"{base}/players.csv").drop_duplicates("player_id").set_index("player_id")
        f = fx[fx.gw == gw]; games = {}
        for r in f.itertuples(): games.setdefault(r.home, []).append((r.id, True)); games.setdefault(r.away, []).append((r.id, False))
        doubles += sum(len(v) > 1 for v in games.values())
        for r in s.to_dict("records"):
            if r["id"] not in p.index: continue
            t = code.get(p.team_code[r["id"]]); pos = P.get(p.position[r["id"]]); g = games.get(t)
            if not g or not pos: continue
            n = lambda k: 0 if pd.isna(r[k]) else r[k]
            new.append([r["web_name"], pos, r["id"], gw, g[0][0], g[0][1], round(r["now_cost"] * 10), *[n(k) for k in ["minutes", "starts", "goals_scored", "assists", "expected_goals", "expected_assists", "expected_goals_conceded", "clean_sheets", "goals_conceded", "defensive_contribution", "saves", "bonus", "yellow_cards", "event_points"]], n("transfers_in")])
    new = pd.DataFrame(new, columns=keep)
    both = pd.concat([old[keep], new]); both["was_home"] = both.was_home.astype(bool)
    both.to_csv(f"{DATA}/2026-27/gws_merged_gw.csv", index=False)
    print("doubles", doubles, "rows", both.groupby("round").size().to_dict())
    # Checks: totals must equal what FPL itself shows for the season.
    live = {p["id"]: p for p in snap["players"]}
    done18 = set(); 
    for f in snap["fixtures"]:
        if f["gw"] == 18 and f["finished"]: done18 |= {f["home"], f["away"]}
    tot = both.groupby("element")[["total_points", "minutes", "goals_scored", "expected_goals"]].sum(); bad = {k: 0 for k in tot}; n = 0
    for i, r in tot.iterrows():
        l = live.get(i)
        if not l or l["team"] in done18: continue
        n += 1
        for k, v in {"total_points": l["points"], "minutes": l["minutes"], "goals_scored": l["goals"], "expected_goals": l["xg"]}.items(): bad[k] += abs(r[k] - v) > .05
    print("season totals against FPL:", n, "players, mismatches", bad)
    o = pre("2026-27"); m = old[["element", "round", "transfers_in"]].merge(o, left_on=["element", "round"], right_on=["id", "gw"])
    print("transfers, archive vs saved before deadline, corr", round(m.transfers_in.corr(m.tin), 3), "ratio", round(m.tin.sum() / m.transfers_in.sum(), 3))
extend(); pre("2025-26")
for s in NAMES:
    g = pd.read_csv(f"{DATA}/{s}/gws_merged_gw.csv", low_memory=False).groupby(["element", "round"])[["total_points", "minutes"]].sum().reset_index()
    m = g.merge(pd.read_csv(f"{DATA}/{s}/pre.csv"), left_on=["element", "round"], right_on=["id", "gw"]); m = m[m["round"] >= 4]
    prev = g.assign(round=g["round"] + 1).rename(columns={"total_points": "last"})[["element", "round", "last"]]; m = m.merge(prev, on=["element", "round"], how="left")
    print(s, "leak test: estimate vs target week", round(m.ep.corr(m.total_points), 3), "vs week before", round(m.ep.corr(m["last"]), 3), "| flagged out (0%) who then played:", int(((m.chance == 0) & (m.minutes > 0)).sum()), "of", int((m.chance == 0).sum()))
