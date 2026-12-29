"""Create an offline walkthrough from invented players, prices and matches."""
from run import board,render,HERE
def sample():
    clubs=['Oak Vale','Fairford','Riverside','Whitestone','Eastfield','Northbank']
    teams=[dict(id=i+1,name=n,short_name=n[:3].upper()) for i,n in enumerate(clubs)]
    types=[dict(id=i+1,singular_name_short=n,squad_select=q,squad_min_play=a,squad_max_play=b) for i,(n,q,a,b) in enumerate(
         [('GK',2,1,1),('DEF',5,3,5),('MID',5,2,5),('FWD',3,1,3)])]
    events=[dict(id=i,is_next=i==2,is_current=i==1,deadline_time=None) for i in range(1,8)]
    f=[dict(team_h=h,team_a=a,event=i,kickoff_time=None,finished=i==1,team_h_score=2 if i==1 else None,
            team_a_score=0 if i==1 else None,team_h_difficulty=3,team_a_difficulty=4) for i in range(1,8)
       for h,a in [((j+i)%6+1,(j+i+3)%6+1) for j in range(3)]]
    ps=[]
    for i,n in enumerate('Vale Field North Stroud Lark Mead Ash Grove Banks Moss Lake Ridge Elm Flint Reed Stone Finch Wood Beck Marsh Hill Green Day Dale Pike'.split()):
        pos=([1]*2+[2]*5+[3]*5+[4]*3+[4,1,1,2,2,2,3,3,3,4])[i]
        x=[5,2,5,4,4,4,3,6,6,5,4,3,9,6,2.7,6.8,3,4,4,4,4,6,5,3,5][i]
        p=dict(id=i+1,web_name=n,element_type=pos,team=(i%5+1) if i<15 else (6 if i==15 else (i%6+1)),
               now_cost=55,minutes=90,total_points=(i*13)%12,starts=1,selected_by_percent=str(1+i),ep_next=str(x),
               can_select=True,can_transact=True,transfers_in_event=50000 if i==14 else (i*701)%5300,
               transfers_out_event=(i*347)%4400,status='d' if i==14 else 'a',news='Fitness test pending' if i==14 else '',
               expected_goals=round(i*.023,2),expected_assists=round(i*.013,2),defensive_contribution=i%14)
        ps.append(p)
    data=board(dict(teams=teams,events=events,element_types=types,elements=ps,game_settings={'squad_team_limit':3}),f)
    data.update(demo=True,squad=list(range(1,16)),source='Fictional team',notice=['Offline demo · All clubs, players and figures are invented. For real data run python3 run.py. Try selling Reed for £5.5m with £0.0m in the bank, then compare 0 and 1 free transfers.'])
    return data
if __name__=='__main__':render(sample(),HERE/'example.html')
