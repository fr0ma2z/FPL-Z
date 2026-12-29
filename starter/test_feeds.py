import unittest
from run import public_squad,club_results,board
from europe import fetch

class Tests(unittest.TestCase):
    def test_reverses_free_hit(self):
        def fake(p):
            return {'active_chip':'freehit'} if '/event/3/' in p else {'picks':[{'element':n} for n in range(15)]}
        self.assertEqual(public_squad(123,3,fake)[1],2)
    def test_incomplete_picks(self):
        with self.assertRaises(ValueError):public_squad(123,1,lambda p:{'picks':[]})
    def test_results(self):
        f=dict(team_h=1,team_a=2,finished=True,team_h_score=0,team_a_score=2,kickoff_time='2026-11-01')
        self.assertEqual(club_results([f,dict(f,finished=False)],2)['cs'],1)
        self.assertEqual(club_results([f],1)['form'],'L')
    def test_double_blank_and_tbd(self):
        b=dict(teams=[dict(id=i,name=str(i),short_name=str(i)) for i in (1,2)],
           game_settings={'squad_team_limit':3},element_types=[],
           events=[dict(id=i,is_current=False,is_next=i==1,deadline_time='2026-11-01') for i in (1,2)],
           elements=[dict(id=1,web_name='Test',team=1,element_type=1,now_cost=45,status='a',minutes=0,
                     total_points=0,transfers_in_event=3,transfers_out_event=8,selected_by_percent='0.1')])
        f=dict(team_h=1,team_a=2,finished=False,kickoff_time=None,event=1)
        v=board(b,[f,dict(f,kickoff_time='2026-12-01'),dict(f,event=None)])
        self.assertEqual(v['ps'][0]['net'],-5)
        self.assertEqual(len(v['ts'][1]['fixtures'][1]),2)
        self.assertFalse(v['ts'][2]['fixtures'][2])
    def test_provider(self):
        def call(path,**kw):
            if path=='leagues':
                return [dict(country={'name':'England'},league=dict(id=i,name=n),
                       seasons=[dict(year=2026,coverage={'fixtures':{'statistics_players':True}})])
                       for i,n in enumerate(['Premier League','UEFA Champions League','UEFA Europa League','UEFA Conference League'])]
            if path=='teams':return [dict(team=dict(id=i,name='T'+str(i))) for i in range(20)]
            if path=='fixtures':
                return [dict(league=dict(id=kw['league'],season=2026,round='Group'),
                    teams=dict(home=dict(id=kw['league'],name='Home'),away=dict(id=50,name='Visitors')),
                    fixture=dict(id=kw['league'],date='2026-11-01',status=dict(short='FT')),goals=dict(home=1,away=0))]
            if path=='fixtures/players':
                return [dict(team=dict(id=kw['fixture']),players=[dict(player=dict(id=3,name='X'),
                        statistics=[dict(games=dict(minutes=60),goals=dict(total=1))])])]
        eu=fetch(2026,True,call)
        self.assertEqual(len(eu['clubs']),3)
        self.assertEqual(eu['clubs'][0]['players'][0]['mins'],60)
        self.assertIsNone(eu['clubs'][0]['players'][0]['assists'])
    def test_incomplete_coverage(self):
        with self.assertRaises(ValueError):fetch(2026,call=lambda *a,**kw:[])

if __name__=='__main__':unittest.main()
