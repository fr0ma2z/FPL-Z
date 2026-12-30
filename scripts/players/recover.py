from load import *
from functools import lru_cache
def recover(M,P,S,pl,TOL=.012,GAP=None):
    """Give an unlinked shot to a player only when shot count and xG in the match totals leave one answer."""
    S=S.merge(M[['match_id','home_team','away_team']],on='match_id').reset_index(drop=True)
    S['team']=np.where(S.is_home,S.home_team,S.away_team); S['how']=np.where(S.player_id.notna(),'source','')
    P=P[P.minutes_played>0].copy(); P['team']=P.player_id.map(pl.team_code)
    for c in ['total_shots','xg','goals']: P[c]=pd.to_numeric(P[c],errors='coerce').fillna(0)
    lk=S[S.player_id.notna()].groupby(['match_id','player_id']).agg(n=('xg','size'),x=('xg','sum'),g=('outcome',lambda o:(o=='goal').sum()))
    q=P.set_index(['match_id','player_id']).join(lk).fillna({'n':0,'x':0,'g':0}).reset_index()
    q['sn']=(q.total_shots-q.n).astype(int); q['sx']=q.xg-q.x; q['sg']=(q.goals-q.g).astype(int); stat={'one':0,'xg':0,'no':0}
    for (m,t),u in S[S.player_id.isna()].groupby(['match_id','team']):
        c=q[(q.match_id==m)&(q.team==t)&(q.sn>0)]
        ids=list(c.player_id); need=list(c.sn); sx=list(c.sx); sg=list(c.sg); idx=list(u.index); X=list(S.loc[idx,'xg']); G=list(S.loc[idx,'outcome']=='goal')
        if len(ids)==1 and need[0]==len(idx): S.loc[idx,'player_id']=ids[0]; S.loc[idx,'how']='count'; stat['one']+=len(idx); continue
        if not ids or sum(need)!=len(idx) or len(idx)>14: stat['no']+=len(idx); continue
        sols=[]
        def go(i,rem,ass):
            if len(sols)>20000: return
            if i==len(ids):
                e=max(abs(sum(X[k] for k in ass[a])-sx[a]) for a in range(len(ids))); ge=sum(abs(sum(G[k] for k in ass[a])-sg[a]) for a in range(len(ids))); sols.append((ge,e,ass)); return
            for cb in itertools.combinations(rem,need[i]): go(i+1,[r for r in rem if r not in cb],ass+[cb])
        go(0,list(range(len(idx))),[]); sols.sort(key=lambda z:z[:2])
        if len(sols)<=20000 and sols[0][0]==0 and sols[0][1]<TOL and (len(sols)==1 or sols[1][0]>0 or sols[1][1]>(max(.02,3*sols[0][1]) if GAP is None else sols[0][1]+GAP)):
            for a,cb in enumerate(sols[0][2]):
                for k in cb: S.loc[idx[k],'player_id']=ids[a]; S.loc[idx[k],'how']='xg'
            stat['xg']+=len(idx)
        elif len(sols)<=20000 and sols[0][0]==0 and sols[0][1]<.06:
            near=[z[2] for z in sols if z[0]==0 and z[1]<=sols[0][1]+.04]
            for k in range(len(idx)):
                who={next(a for a in range(len(ids)) if k in ass[a]) for ass in near}
                if len(who)==1: S.loc[idx[k],'player_id']=ids[who.pop()]; S.loc[idx[k],'how']='xg'; stat['xg']+=1
                else: stat['no']+=1
        else: stat['no']+=len(idx)
    return S,stat
if __name__=='__main__':
    import warnings; warnings.filterwarnings('ignore')
    M,P,S,K,pl,tm=load("2026-2027",range(1,19)); S2,st=recover(M,P,S,pl); print(st)
    g=S2[S2.outcome=='goal'].groupby('player_id').size(); 
    kk=K.drop_duplicates(['id','G'],keep='last').groupby('id').goals_scored.sum()
    d=(kk[kk>0].to_frame('fpl').join(g.rename('shots')).fillna(0)); d['n']=pl.web_name; print('goal mismatch',d[d.fpl!=d.shots].to_string())
    # self-test: hide known ids and see if the method restores them
    rng=np.random.default_rng(1); T=S.copy(); full=S.groupby('match_id').player_id.apply(lambda z:z.notna().all()); ok=S.match_id.isin(full[full].index)
    hide=ok&(rng.random(len(S))<.13); T.loc[hide,'player_id']=np.nan; T['true']=S.player_id
    R2,s2=recover(M,P,T,pl); h=R2[(R2.how.isin(['count','xg']))&R2.true.notna()]; print('selftest',hide.sum(),len(h),(h.player_id==h.true).mean())
