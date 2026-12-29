"""Produce a private, refresh-on-run dashboard. Python 3.10+, standard library."""
import argparse
import datetime as dt
import json
from pathlib import Path
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
UTC = dt.timezone.utc

def now():
    return dt.datetime.now(UTC).replace(microsecond=0).isoformat()

def read(path):
    req = Request("https://fantasy.premierleague.com/api/" + path,
                  headers={"User-Agent":"PersonalFPLResearch/0.1", "Accept":"application/json"})
    with urlopen(req, timeout=25) as r:
        return json.load(r)

def club_results(fixtures, club):
    done = sorted((f for f in fixtures if f["finished"] and club in (f["team_h"], f["team_a"])
                  and f["team_h_score"] is not None and f["team_a_score"] is not None),
                  key=lambda x: x["kickoff_time"] or "")
    result = []
    for f in done:
        a,b = f["team_h_score"], f["team_a_score"]
        if f["team_a"] == club:
            a,b = b,a
        result.append((a,b))
    form = "".join("W" if a>b else "D" if a==b else "L" for a,b in result)
    return dict(w=form.count("W"),d=form.count("D"),l=form.count("L"),
                gf=sum(a for a,b in result),ga=sum(b for a,b in result),
                cs=sum(b==0 for a,b in result),form=form[-5:])

def public_squad(entry, gw, get=read):
    if entry < 1 or not gw:
        raise ValueError("No released picks for this entry or gameweek.")
    while gw:
        picks=get(f"entry/{entry}/event/{gw}/picks/")
        if picks.get("active_chip") != "freehit":
            ids=[p["element"] for p in picks["picks"]]
            if len(ids)!=15 or len(set(ids))!=15:
                raise ValueError("Invalid pick count.")
            return ids,gw
        gw-=1
    raise ValueError("Enter the permanent squad manually.")

def board(b, fixtures):
    ts = {x["id"]:dict(name=x["name"],short=x["short_name"], **club_results(fixtures,x["id"]))
          for x in b["teams"]}
    nxt=next((e for e in b["events"] if e["is_next"]),None)
    cur=next((e["id"] for e in b["events"] if e["is_current"]),None)
    weeks=sorted(e["id"] for e in b["events"] if nxt and e["id"]>=nxt["id"])[:6]
    for t in ts.values():
        t["fixtures"]={w:[] for w in weeks}
    for f in sorted(fixtures,key=lambda x:x["kickoff_time"] or "z"):
        if f["event"] not in weeks:
            continue
        for s,v,o in [("h","H","a"),("a","A","h")]:
            ts[f["team_"+s]]["fixtures"][f["event"]].append(
              dict(opp=ts[f["team_"+o]]["short"],venue=v,when=f["kickoff_time"],
                   fdr=f.get("team_"+s+"_difficulty"),provisional=bool(f.get("provisional_start_time"))))
    players=[]
    for p in b["elements"]:
        row={k:p[k] for k in ("id","web_name","team","element_type","now_cost","status",
              "minutes","total_points","transfers_in_event","transfers_out_event","selected_by_percent")}
        for k in ("starts","ep_next","news","news_added","chance_of_playing_next_round","expected_goals",
                  "expected_assists","defensive_contribution","goals_scored","assists","form","clean_sheets",
                  "transfers_in","transfers_out","saves","bonus","cost_change_event"):
            row[k]=p.get(k)
        if p["team"] not in ts:
            raise ValueError("Unmatched FPL team ID.")
        row["eligible"]=bool(p.get("can_select") and p.get("can_transact") and not p.get("removed"))
        row["net"]=row["transfers_in_event"]-row["transfers_out_event"]
        players.append(row)
    if not players or len({p['id'] for p in players})!=len(players) or not fixtures:
        raise ValueError("Empty feed or duplicate players.")
    return dict(ts=ts,ps=players,cur=cur,gw=nxt["id"] if nxt else None,deadline=nxt["deadline_time"] if nxt else None,
                weeks=weeks,at=now(),types={x["id"]:x["singular_name_short"] for x in b["element_types"]},
                rules={x["id"]:[x["squad_select"],x["squad_min_play"],x["squad_max_play"]] for x in b["element_types"]},
                limit=b["game_settings"]["squad_team_limit"],squad=[],source="",eu=None,notice=[])

def render(data, dest):
    encoded=json.dumps(data,ensure_ascii=False,allow_nan=False).replace("<","\\u003c")
    text=(HERE/"dashboard.template.html").read_text(encoding="utf8").replace("/*DATA*/null",encoded)
    text=text.replace("/*PLANNER*/",(HERE/"planner.js").read_text(encoding="utf8"))
    temp=dest.with_suffix(".html.tmp")
    temp.write_text(text,encoding="utf8")
    temp.replace(dest)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    g=ap.add_mutually_exclusive_group()
    g.add_argument("--entry",type=int,help="Public FPL team ID, last released permanent picks only")
    g.add_argument("--squad",help="15 comma-separated current player IDs, overrides the need for a public entry")
    ap.add_argument("--europe",action="store_true",help="Also call API-Football, requires API_FOOTBALL_KEY")
    ap.add_argument("--minutes",action="store_true",help="Fetch player stats for each club's latest completed European game")
    opt=ap.parse_args()
    b=read("bootstrap-static/")
    data=board(b,read("fixtures/"))
    if opt.entry is not None:
        try:
            data["squad"],gw=public_squad(opt.entry,data["cur"])
            data["source"]=f"Released GW{gw} picks"
        except Exception as exc:
            data["notice"].append("Public picks unavailable. Use --squad for manual mode. "+type(exc).__name__)
    if opt.squad:
        data["squad"]=[int(x) for x in opt.squad.split(",")]
        data["source"]="Manually supplied squad"
    if opt.europe or opt.minutes:
        from europe import fetch
        try:
            year=int(min(e["deadline_time"] for e in b["events"])[:4])
            data["eu"]=fetch(year,opt.minutes)
        except Exception as exc:
            data["notice"].append("European update unavailable. Check key, plan and competition coverage. "+type(exc).__name__)
    dest=HERE/"dashboard.html"
    render(data,dest)
    print(f"{len(data['ps'])} player records. Open {dest}")
    for n in data['notice']:print(n)

if __name__=="__main__":
    main()
