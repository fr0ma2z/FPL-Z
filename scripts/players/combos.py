import pandas as pd,numpy as np,warnings; warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression,PoissonRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
a,b=[pd.read_pickle(f'f_{s}.pkl') for s in('2025-2026','2026-2027')]
for d in(a,b):
    for k in ['head','setp','fast','openfoot','left','centre','right']: d['mx_'+k]=d['r_p_'+k]*(d['ot_c_'+k]-1); d['sh_'+k]=d['r_p_'+k]/(d.r_p_npx+.02)
    d['matchup_type']=sum(d['r_p_'+k]*d['ot_c_'+k] for k in['head','setp','fast','openfoot'])/(sum(d['r_p_'+k] for k in['head','setp','fast','openfoot'])+1e-6)/d.ot_c_npx
    d['matchup_side']=sum(d['r_p_'+k]*d['ot_c_'+k] for k in['left','centre','right'])/(sum(d['r_p_'+k] for k in['left','centre','right'])+1e-6)/d.ot_c_npx
    for g in 'DMF': d['is'+g]=(d.pg==g).astype(int)
    d['oa_dc']=np.where(d.pg=='D',d.ot_a_dc_D,d.ot_a_dc_M)
def rows(d,pg,gmin): return d[(d.fmin>=60)&d.pg.isin(list(pg))&(d.G>=gmin)&(d.apps>=3)]
def boot(diff,g,n=2000):
    s=pd.DataFrame({'d':diff,'g':g}).groupby('g').d.agg(['sum','size']).values; r=np.random.default_rng(0); i=r.integers(0,len(s),(n,len(s))); z=s[i,0].sum(1)/s[i,1].sum(1); return np.percentile(z,[2.5,97.5])
def run(title,pg,y,base,extra,kind):
    tr,te=rows(a,pg,6),rows(b,pg,5); Y,Z=(tr[y],te[y]); print(f'\n## {title}: train {len(tr)}, test {len(te)}, mean {Z.mean():.3f}')
    def fit(c):
        m=make_pipeline(StandardScaler(),LogisticRegression(C=.3,max_iter=2000) if kind=='bin' else PoissonRegressor(alpha=.01,max_iter=2000)); m.fit(tr[c],Y); 
        return m.predict_proba(te[c])[:,1] if kind=='bin' else m.predict(te[c])
    z=Z.values.astype(float)
    def loss(p): p=np.clip(p,1e-4,None if kind!='bin' else 1-1e-4); return -(z*np.log(p)+(1-z)*np.log(1-p)) if kind=='bin' else 2*(np.where(z>0,z*np.log(np.where(z>0,z,1)/p),0)-z+p)
    L0=loss(np.full(len(z),0)+tr.groupby('pg')[y].mean().reindex(te.pg).values); B=loss(fit(base)); print(f'position average {L0.mean():.4f}  own record {B.mean():.4f}')
    out={}
    for n,c in extra.items():
        p=fit(base+c); l=loss(p); lo,hi=boot(l-B,te.G.astype(str)+te.team.astype(str)); print(f'+ {n:34s}{l.mean():.4f}  change {100*(l.mean()/B.mean()-1):+.2f}%  95% [{100*lo/B.mean():+.2f},{100*hi/B.mean():+.2f}]'); out[n]=p
    return te,out
pos=['isD','isM']
te,o=run('Defcon reached (60+ min)','DM','hit',pos+['r_dc','r_hit'],{'home':['home'],'opponent gives up dc':['oa_dc'],'opponent possession, long balls':['ot_poss','ot_longb'],'own team possession, xG against':['mt_poss','mt_c_npx'],'clearances+recoveries split':['r_clearances','r_recoveries'],'all of these':['home','oa_dc','ot_poss','ot_longb','mt_poss','mt_c_npx','r_clearances','r_recoveries']},'bin')
te=te.assign(p=o['all of these']); q=pd.qcut(te.p,5); print(te.groupby(q).agg(n=('hit','size'),forecast=('p','mean'),happened=('hit','mean')))
te['oq']=pd.qcut(te.oa_dc,4,labels=['low','2','3','high']); print(te.groupby(['pg','oq']).hit.agg(['mean','size']).unstack(0)); print(te.groupby(['pg','home']).hit.mean())
base=['isD','isM','r_expected_goals','r_expected_assists','home']
ex={'opponent xG against':['ot_c_npx'],'+ box touches, chances created':['ot_c_npx','r_touches_opposition_box','r_chances_created','r_total_shots'],'+ shot type vs opp weakness':['ot_c_npx','matchup_type'],'+ side vs opp weakness':['ot_c_npx','matchup_side'],'+ opp box touches allowed':['ot_c_npx','ot_a_box'],'+ own team xG':['ot_c_npx','mt_for_npx'],'all':['ot_c_npx','r_touches_opposition_box','r_chances_created','r_total_shots','matchup_type','matchup_side','ot_a_box','mt_for_npx']}
run('xG+xA in the match','DMF','xgi',base,ex,'poi')
for d in(a,b): d['ret']=((d.fg+d.fa)>0).astype(int)
te,o=run('Goal or assist','DMF','ret',base,ex,'bin')
for k,n in(('head','headers'),('setp','set plays'),('fast','fast breaks')):
    for d in(a,b): d['y_'+k]=d['p_'+k]
    run('xG from '+n,'DMF','y_'+k,['isD','isM','r_p_'+k,'home','ot_c_npx'],{'opponent weakness to it':['ot_c_'+k]},'poi')
