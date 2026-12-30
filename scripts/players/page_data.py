from feat import *
from sklearn.linear_model import LogisticRegression
import json,collections
M,P,S,K,pl,tm=load("2026-2027",range(1,19)); S,st=recover(M,P,S,pl); short=tm.short_name
P=P[pd.to_numeric(P.minutes_played,errors='coerce')>0].copy()
num=[c for c in P.columns if c not in('match_id','G')]; P[num]=P[num].apply(pd.to_numeric,errors='coerce')
P=P.merge(M[['match_id','home_team','away_team','home_score','away_score']],on='match_id'); P['team']=P.player_id.map(pl.team_code)
K=K.drop_duplicates(['id','G'],keep='last'); K['pos']=K.id.map(pl.position)
K['dc']=np.where(K.pos=='Goalkeeper',0,K.clearances_blocks_interceptions+K.tackles+np.where(K.pos.isin(['Midfielder','Forward']),K.recoveries,0))
n=P.groupby(['player_id','G']).size(); k=K[K.minutes>0].set_index(['id','G'])
cur=pd.read_csv(f"{R}2026-2027/playerstats.csv"); cur=cur.sort_values('gw').groupby('id').tail(1).set_index('id')
# last season's average pitch position, matched by the FPL player code
A=cat("2025-2026","average_positions",range(1,39)); p5=pd.read_csv(f"{R}2025-2026/players.csv").set_index('player_id')
a=A.groupby('player_id').agg(x=('x','mean'),y=('y','mean'),n=('x','size')); a=a[a.n>=5]; a['code']=p5.player_code; a=a.set_index('code')
# defcon chance: own record and venue, fitted on both seasons
D=pd.concat([pd.read_pickle(f'f_{s}.pkl') for s in('2025-2026','2026-2027')]); D=D[D.pg.isin(['D','M','F'])]
for g in 'DM': D['is'+g]=(D.pg==g).astype(int)
F=['isD','isM','r_dc','r_hit','home']; tr=D[(D.fmin>=60)&(D.G>=6)]; mu,sd=tr[F].mean(),tr[F].std(); lr=LogisticRegression(C=.3,max_iter=2000).fit((tr[F]-mu)/sd,tr.hit)
d6=pd.read_pickle('f_2026-2027.pkl'); rdc=d6.groupby('pg').dc.sum()/d6.groupby('pg').m90.sum(); f60=d6[d6.fmin>=60]; rh=f60.groupby('pg').hit.mean()
nx={}
for g in(18,19):
    fx=pd.read_csv(f"{R}2026-2027/By Tournament/Premier League/GW{g}/fixtures.csv")
    for r in fx.itertuples():
        if str(r.finished)=='True': continue
        for t,o,h in((r.home_team,r.away_team,1),(r.away_team,r.home_team,0)): nx.setdefault(int(t),[g,short[int(o)],h])
al={}
for g,v in P.groupby('player_id'): al[g]=v
out=[]; z=lambda v:0 if pd.isna(v) else v
for pid,v in al.items():
    ks=k.loc[pid] if pid in k.index.get_level_values(0) else None
    if ks is None or ks.minutes.sum()<90 or pid not in cur.index: continue
    pos={'Goalkeeper':'G','Defender':'D','Midfielder':'M','Forward':'F'}[pl.position[pid]]; mn=v.minutes_played.sum(); m90=ks.minutes.sum()/90; q=mn/90; c=cur.loc[pid]
    s=S[S.player_id==pid]; np_=s[s.situation!='penalty']; per=lambda col:round(float(v[col].sum())/q,2)
    h60=ks[ks.minutes>=60]; need=10 if pos=='D' else 12; hits=int((h60.dc>=need).sum())
    r_dc=(ks.dc.sum()+5*rdc[pos])/(m90+5); r_hit=(hits+5*rh[pos])/(len(h60)+5); t=int(pl.team_code[pid]); fx=nx.get(t)
    ch=None
    if pos!='G' and fx: X=(pd.Series([pos=='D',pos=='M',r_dc,r_hit,fx[2]],index=F).astype(float)-mu)/sd; ch=round(float(lr.predict_proba(pd.DataFrame([X]))[0,1])*100)
    e={'i':int(pid),'n':pl.web_name[pid],'f':f"{pl.first_name[pid]} {pl.second_name[pid]}",'t':short[t],'p':pos,'c':round(float(c.now_cost),1),'o':float(c.selected_by_percent),'pts':int(c.total_points),'mn':int(ks.minutes.sum()),'gp':int(len(v)),'st':int(ks.starts.sum()),
     'g':int(ks.goals_scored.sum()),'a':int(ks.assists.sum()),'xg':round(float(ks.expected_goals.sum()),2),'xa':round(float(ks.expected_assists.sum()),2),'cs':int(ks.clean_sheets.sum()),'sv':int(ks.saves.sum()),'bn':int(ks.bonus.sum()),
     'so':[None if pd.isna(c[x]) else int(c[x]) for x in('penalties_order','corners_and_indirect_freekicks_order','direct_freekicks_order')],
     'r':{'xgi':round(float((ks.expected_goals+ks.expected_assists).sum()/m90),2),'sh':per('total_shots'),'box':per('touches_opposition_box'),'cc':per('chances_created'),'f3':per('final_third_passes'),'cr':per('accurate_crosses'),'tch':per('touches'),
          'dc':round(float(ks.dc.sum()/m90),1),'cbi':round(float(ks.clearances_blocks_interceptions.sum()/m90),1),'tk':round(float(ks.tackles.sum()/m90),1),'rec':round(float(ks.recoveries.sum()/m90),1),'dr':per('dribbled_past'),'xgc':round(float(ks.expected_goals_conceded.sum()/m90),2),
          'km':round(float(v.distance_covered.sum())/1000/q,1),'spr':per('number_of_sprints')},
     'gd':int(round(z(v.duels_won.sum())/max(1,z(v.duels_won.sum())+z(v.duels_lost.sum()))*100)),'dn':int(z(v.duels_won.sum())+z(v.duels_lost.sum())),'ts':round(float(v.top_speed.max()),1),
     'ht':[hits,len(h60)],'ch':ch,'fx':fx,'tot':int(z(v.total_shots.sum())),
     's':[[int(x.G),short[int(x.away_team if x.is_home else x.home_team)],round(x.start_x,1),round(x.start_y,1),round(x.xg,2),{'goal':1,'save':2,'post':3}.get(x.outcome,0),{'assisted':0,'regular':0,'corner':1,'set-piece':1,'throw-in-set-piece':1,'free-kick':1,'fast-break':2,'penalty':3}[x.situation],{'head':1,'left-foot':2,'right-foot':3}.get(x.body_part,0)] for x in s.itertuples()]}
    if pos=='G': e['gk']=[round(float(z(v.goals_prevented.sum())),1),round(float(z(v.xgot_faced.sum())),1),int(z(v.high_claim.sum()))]
    cd=int(pl.player_code[pid])
    if cd in a.index: e['av']=[round(float(a.x[cd])),round(100-float(a.y[cd])),int(a.n[cd])]
    L=[]
    for x in v.sort_values('G').itertuples():
        one=n[(pid,x.G)]==1 and (pid,x.G) in k.index; q1=k.loc[(pid,x.G)] if one else None; hm=x.team==x.home_team
        L.append([int(x.G),short[int(x.away_team if hm else x.home_team)],int(hm),int(x.minutes_played),int(q1.event_points) if one else None,round(float(q1.expected_goals+q1.expected_assists),2) if one else None,int(z(x.total_shots)),int(z(x.touches_opposition_box)),int(q1.dc) if one else None])
    have={x[0] for x in L}
    for g,q1 in ks.iterrows():  # FPL has the match, the detailed file does not
        w=M[(M.G==g)&((M.home_team==t)|(M.away_team==t))]
        if g not in have and len(w)==1:
            w=w.iloc[0]; hm=w.home_team==t; L.append([int(g),short[int(w.away_team if hm else w.home_team)],int(hm),int(q1.minutes),int(q1.event_points),round(float(q1.expected_goals+q1.expected_assists),2),None,None,int(q1.dc)])
    L.sort(key=lambda x:x[0]); e['l']=L; out.append(e)
# rank inside the position, players with 450+ minutes
low={'dr','xgc'}
for pos in 'GDMF':
    grp=[e for e in out if e['p']==pos and e['mn']>=450]
    for m in out[0]['r']:
        vals=np.array([e['r'][m] for e in grp])
        for e in grp:
            b=(vals<e['r'][m]).mean() if m not in low else (vals>e['r'][m]).mean(); e.setdefault('k',{})[m]=int(round(100*b))
    for e in grp: e['of']=len(grp)
out.sort(key=lambda e:-e['pts']); open('players.json','w').write('[\n'+',\n'.join(json.dumps(e,ensure_ascii=False,separators=(',',':'),default=float) for e in out)+'\n]')
print(len(out),os.path.getsize('players.json'),st); b=[e for e in out if e['n'] in('Haaland','B.Fernandes','Gabriel')]; print([{k:v for k,v in e.items() if k not in('s','l')} for e in b]); print(b[0]['l'][:3],b[0]['s'][:3])
g=[e for e in out if e['p'] in'DM' and e['mn']>=700]; print(sorted([(e['ch'],e['n'],e['ht'],e['fx']) for e in g],reverse=True,key=lambda x:x[0])[:10])
# checks against FPL's own season totals
bad=[(e['n'],e['pts'],e['g'],int(cur.goals_scored[e['i']]),e['mn'],int(cur.minutes[e['i']])) for e in out if e['g']!=cur.goals_scored[e['i']] or e['mn']!=cur.minutes[e['i']]]; print('mismatch vs FPL totals',len(bad),bad[:5]); print('dc mismatch',sum(abs(round(e['r']['dc']*e['mn']/90)-cur.defensive_contribution[e['i']])>1 for e in out if e['p']!='G'))
