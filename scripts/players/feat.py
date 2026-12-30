"""One row per player and match with only what was known before kick-off. Used by the defcon and attack tests."""
import warnings; warnings.filterwarnings('ignore')
from recover import *
import sys
def build(season,gws):
    M,P,S,K,pl,tm=load(season,gws)
    if S.player_id.isna().any(): S,_=recover(M,P,S,pl)
    else:
        S=S.merge(M[['match_id','home_team','away_team']],on='match_id'); S['team']=np.where(S.is_home,S.home_team,S.away_team)
    S['opp']=np.where(S.is_home,S.away_team,S.home_team)
    P=P[pd.to_numeric(P.minutes_played,errors='coerce')>0].copy(); P=P.merge(M[['match_id','home_team','away_team','kickoff_time']],on='match_id')
    # club from the gameweek player list is not dated, so use the match itself
    P['team']=P.player_id.map(pl.team_code); P=P[(P.team==P.home_team)|(P.team==P.away_team)]
    P['home']=(P.team==P.home_team).astype(int); P['opp']=np.where(P.home==1,P.away_team,P.home_team); P['pos']=P.player_id.map(pl.position)
    n=P.groupby(['player_id','G']).match_id.transform('size')
    k=K.drop_duplicates(['id','G'],keep='last')[['id','G','minutes','defensive_contribution','expected_goals','expected_assists','goals_scored','assists','starts','total_points','clearances_blocks_interceptions','tackles','recoveries']].rename(columns={'id':'player_id','minutes':'fmin','goals_scored':'fg','assists':'fa','tackles':'ftk','recoveries':'frec'})
    P=P[n==1].merge(k,on=['player_id','G']); P=P[P.fmin>0]
    for c in ['touches_opposition_box','touches','chances_created','total_shots','final_third_passes','accurate_crosses','xgot','clearances','recoveries']: P[c]=pd.to_numeric(P[c],errors='coerce').fillna(0)
    np_=S[S.situation!='penalty']
    P=P.drop(columns=['xgot'])
    def add(name,sel): 
        nonlocal P
        P=P.merge(sel.groupby(['match_id','player_id']).xg.sum().rename(name).reset_index(),on=['match_id','player_id'],how='left'); P[name]=P[name].fillna(0)
    kinds={'head':np_.body_part=='head','setp':np_.situation.isin(['corner','set-piece','throw-in-set-piece','free-kick']),'fast':np_.situation=='fast-break','openfoot':(np_.body_part!='head')&np_.situation.isin(['assisted','regular']),
           'left':np_.start_y<42,'centre':np_.start_y.between(42,58),'right':np_.start_y>58,'npx':np_.xg>=0}
    for a,b in kinds.items(): add('p_'+a,np_[b])
    T=[]
    for a,b in kinds.items(): T.append(np_[b].groupby(['match_id','opp']).xg.sum().rename('c_'+a))
    mt=pd.concat([M[['match_id','G','home_team']].rename(columns={'home_team':'club'}),M[['match_id','G','away_team']].rename(columns={'away_team':'club'})])
    mt=mt.merge(pd.concat(T,axis=1).reset_index().rename(columns={'opp':'club'}),on=['match_id','club'],how='left').fillna(0)
    A=np_.groupby(['match_id','team']).xg.sum().rename('for_npx').reset_index().rename(columns={'team':'club'}); mt=mt.merge(A,on=['match_id','club'],how='left').fillna(0)
    P['dc']=np.where(P.pos=='Goalkeeper',0,P.clearances_blocks_interceptions+P.ftk+np.where(P.pos.isin(['Midfielder','Forward']),P.frec,0)); P['xgi']=P.expected_goals+P.expected_assists
    # defensive contributions each club gives up to an opponent position, and box touches allowed
    d=P.assign(pg=P.pos.map({'Goalkeeper':'G','Defender':'D','Midfielder':'M','Forward':'F'})); P['pg']=d.pg
    for g in 'DM': mt=mt.merge(d[d.pg==g].groupby(['match_id','opp']).agg(**{'a_dc_'+g:('dc','sum'),'a_mn_'+g:('fmin','sum')}).reset_index().rename(columns={'opp':'club'}),on=['match_id','club'],how='left')
    b=d.groupby(['match_id','opp']).touches_opposition_box.sum().rename('a_box').reset_index().rename(columns={'opp':'club'}); mt=mt.merge(b,on=['match_id','club'],how='left').fillna(0)
    for h,a in(('home','away'),('away','home')):
        q=M[['match_id',f'{h}_team',f'{h}_possession',f'{h}_accurate_long_balls',f'{h}_total_shots']].set_axis(['match_id','club','poss','longb','shots'],axis=1); T2=q if h=='home' else pd.concat([T2,q])
    mt=mt.merge(T2,on=['match_id','club'],how='left')
    mt=mt.sort_values(['club','G']); cols=[c for c in mt if c not in('match_id','G','club','home_team')]
    prior=mt[cols].mean(); 
    for c in cols:
        g=mt.groupby('club')[c]; cs=g.cumsum()-mt[c]; cn=g.cumcount(); mt['t_'+c]=(cs+4*prior[c])/(cn+4)/prior[c]
    tc=['t_'+c for c in cols]
    P=P.merge(mt[['match_id','club']+tc].rename(columns={'club':'opp',**{c:'o'+c for c in tc}}),on=['match_id','opp']).merge(mt[['match_id','club']+tc].rename(columns={'club':'team',**{c:'m'+c for c in tc}}),on=['match_id','team'])
    P=P.sort_values(['player_id','G']); P['m90']=P.fmin/90
    P['hit']=(P.dc>=np.where(P.pg=='D',10,12)).astype(int)
    g=P.groupby('player_id'); P['pm']=g.m90.cumsum()-P.m90; P['apps']=g.cumcount()
    P['avgmin']=((g.fmin.cumsum()-P.fmin)+60*2)/(P.apps+2)
    for c in ['dc','xgi','expected_goals','expected_assists','touches_opposition_box','touches','chances_created','total_shots','final_third_passes','accurate_crosses','clearances','recoveries']+['p_'+a for a in kinds]:
        r=P.groupby('pg')[c].transform('sum')/P.groupby('pg').m90.transform('sum'); P['r_'+c]=(g[c].cumsum()-P[c]+5*r)/(P.pm+5)
    f=P.fmin>=60; P['f']=f.astype(int); P['h6']=P.hit*P.f; r=P[f].groupby('pg').hit.mean(); P['r_hit']=(g.h6.cumsum()-P.h6+5*P.pg.map(r))/(g.f.cumsum()-P.f+5)
    P['season']=season; return P
if __name__=='__main__':
    build(sys.argv[1],range(1,39)).to_pickle(f'f_{sys.argv[1]}.pkl')
