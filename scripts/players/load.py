import pandas as pd, numpy as np, os, itertools
R=os.path.expanduser("~/data/core/data/")
def cat(season,name,gws):
    out=[]
    for g in gws:
        p=f"{R}{season}/By Tournament/Premier League/GW{g}/{name}.csv"
        if os.path.exists(p) and os.path.getsize(p)>5:
            d=pd.read_csv(p)
            if len(d): out.append(d.assign(G=g))
    return pd.concat(out,ignore_index=True)
def load(season,gws):
    M=cat(season,"matches",gws); M=M[M.finished.astype(str)=="True"].drop_duplicates("match_id")
    P=cat(season,"playermatchstats",gws).drop_duplicates(["player_id","match_id"])
    S=cat(season,"shots",gws)
    K=cat(season,"player_gameweek_stats",gws)
    pl=pd.read_csv(f"{R}{season}/players.csv").set_index("player_id")
    tm=pd.read_csv(f"{R}{season}/teams.csv").set_index("code")
    return M,P,S,K,pl,tm
