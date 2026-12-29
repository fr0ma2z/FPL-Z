"""Optional API-Football v3 adapter. Provider names stay separate from FPL until IDs are reviewed."""
import os,json,datetime as dt
from urllib.request import Request,build_opener,HTTPRedirectHandler
from urllib.parse import urlencode

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def get(route,**params):
    key=os.getenv("API_FOOTBALL_KEY")
    if not key:raise ValueError("Set API_FOOTBALL_KEY in the local environment.")
    req=Request("https://v3.football.api-sports.io/"+route+"?"+urlencode(params),
                headers={"x-apisports-key":key,"Accept":"application/json"})
    with build_opener(NoRedirect()).open(req,timeout=25) as response:
        payload=json.load(response)
    if payload.get("errors") or payload.get("paging",{}).get("total",1)>1:
        raise ValueError("Provider error or unhandled pagination.")
    return payload["response"]

def player_rows(payload,team):
    rows=[]
    for side in payload:
        if side["team"]["id"]!=team: continue
        for p in side.get("players",[]):
            stats=p.get("statistics") or []
            if not stats:continue
            s=stats[0]
            rows.append(dict(name=p["player"]["name"],providerId=p["player"]["id"],
                       mins=(s.get("games") or {}).get("minutes"),goals=(s.get("goals") or {}).get("total"),
                       assists=(s.get("goals") or {}).get("assists")))
    return rows

def fetch(season, minutes=False, call=get):
    targets={"uefa champions league":"UCL","uefa europa league":"UEL",
             "uefa europa conference league":"UECL","uefa conference league":"UECL"}
    competitions={}
    for row in call("leagues",season=season):
        name=row["league"]["name"].strip().lower()
        label="PL" if name=="premier league" and row["country"]["name"]=="England" else targets.get(name)
        if label:
            if label in competitions:raise ValueError("Ambiguous competition.")
            coverage=next(s["coverage"] for s in row["seasons"] if s["year"]==season)
            competitions[label]=(row["league"]["id"],coverage)
    if set(competitions)!={"PL","UCL","UEL","UECL"}:raise ValueError("Missing competition.")
    teams={x["team"]["id"]:x["team"]["name"] for x in call("teams",league=competitions["PL"][0],season=season)}
    if len(teams)!=20:raise ValueError("Incomplete Premier League coverage.")
    results=[];notes=[];cache={}
    for comp in ("UCL","UEL","UECL"):
        cid,cov=competitions[comp]
        fixtures=call("fixtures",league=cid,season=season)
        if not fixtures:
            notes.append(comp+" has no returned fixtures.");continue
        for tid,name in teams.items():
            matches={}
            for f in fixtures:
                if f["league"]["id"]!=cid or f["league"]["season"]!=season:
                    raise ValueError("Fixture season or league mismatch.")
                home=f["teams"]["home"]["id"]==tid
                if not home and f["teams"]["away"]["id"]!=tid:continue
                info=f["fixture"];status=info["status"]["short"]
                if status not in ("FT","AET","PEN","NS","TBD"):continue
                a,b=("home","away") if home else ("away","home")
                matches[info["id"]]=dict(id=info["id"],date=info["date"] if status!="TBD" else None,
                    opp=f["teams"][b]["name"],venue="H" if home else "A",round=f['league']['round'],
                    done=status in ("FT","AET","PEN"),gf=f["goals"][a],ga=f["goals"][b])
            if not matches:continue
            bydate=sorted(matches.values(),key=lambda x:x["date"] or "z")
            past=[m for m in bydate if m["done"] and m["gf"] is not None and m["ga"] is not None]
            future=[m for m in bydate if not m["done"]]
            entry=dict(team=name,providerId=tid,competition=comp,past=past,future=future,players=[])
            if minutes and past:
                if cov.get("fixtures",{}).get("statistics_players"):
                    fid=past[-1]["id"]
                    try:
                        if fid not in cache:cache[fid]=call("fixtures/players",fixture=fid)
                        entry["players"]=player_rows(cache[fid],tid)
                    except (OSError,ValueError,KeyError):
                        notes.append("Stats failed for "+name)
                else:notes.append("No player coverage for "+name)
            results.append(entry)
    if not results:notes.append("No verified Premier League matches in the returned competitions.")
    return dict(season=season,clubs=results,notes=notes,at=dt.datetime.now(dt.timezone.utc).isoformat())
