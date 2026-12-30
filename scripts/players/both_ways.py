import re
s=open('combos.py').read().split("pos=['isD','isM']")[0]; exec(s)
B=['isD','isM','r_expected_goals','r_expected_assists','home','ot_c_npx']; X=['r_touches_opposition_box','r_chances_created','r_total_shots']
for n,m in(('train 25/26 test 26/27',0),('reverse',1)):
    if m: a,b=b,a
    run(n,'DMF','xgi',B,{'touches,chances,shots':X,'touches only':X[:1],'type':['matchup_type'],'side':['matchup_side']},'poi')
    run(n+' defcon','DM','hit',['isD','isM','r_dc','r_hit'],{'home':['home'],'opp':['oa_dc'],'poss':['ot_poss','ot_longb']},'bin')
