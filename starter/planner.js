// Only one normal transfer. Values are in tenths of a point or tenths of a million.
function ep(p){
  if(p.ep_next==null||String(p.ep_next).trim()===""||!Number.isFinite(+p.ep_next))return null
  return Math.round(Number(p.ep_next)*10)
}
function valid(s,rules,limit){
  return s.length===15 && s.every(Boolean) && new Set(s.map(p=>p.id)).size===15 &&
    Object.entries(rules).every(([k,v])=>s.filter(p=>p.element_type==k).length===v[0]) &&
    s.every(p=>s.filter(q=>q.team===p.team).length<=limit)
}
function best(s,rules){
  if(s.some(p=>ep(p)===null))return null
  const groups=Object.entries(rules).map(([k,[,min,max]])=>({
    min,max,players:s.filter(p=>p.element_type==k).sort((a,b)=>ep(b)-ep(a)||a.id-b.id)
  }))
  let win=null
  function pick(i,line){
    if(i===groups.length){
      if(line.length!==11)return
      const xi=[...line].sort((a,b)=>ep(b)-ep(a)||a.id-b.id)
      const score=xi.reduce((sum,p)=>sum+ep(p),ep(xi[0]))
      if(!win||score>win.score)win={score,captain:xi[0],xi}
      return
    }
    const {min,max,players}=groups[i]
    for(let n=min;n<=max;n++)pick(i+1,line.concat(players.slice(0,n)))
  }
  pick(0,[])
  return win
}
function compare(D,out,sell,bank,ft,squad){
  const full=squad.length>0, hit=ft===0?40:0
  if(![sell,bank,ft].every(Number.isInteger)||ft<0||ft>5||sell<1||sell>out.now_cost||bank<0)throw Error('Check sale value, bank and free transfers.')
  if(full && (!valid(squad,D.rules,D.limit)||!squad.includes(out)))throw Error('Review the 15 players and club limits first.')
  const before=full?best(squad,D.rules):{score:ep(out)}
  if(before?.score==null)throw Error('FPL projections are incomplete for this squad.')
  const rows=[]
  for(const p of D.ps){
    if(p.id===out.id || p.element_type!==out.element_type || p.now_cost>sell+bank ||
       !p.eligible || p.status!=='a' || (p.chance_of_playing_next_round!=null&&p.chance_of_playing_next_round<100) ||
       ep(p)===null || squad.includes(p) || !D.ts[p.team].fixtures[D.gw]?.length)continue
    const next=squad.map(x=>x===out?p:x)
    if(full&&!valid(next,D.rules,D.limit))continue
    const after=full?best(next,D.rules):{score:ep(p)}
    rows.push({p,net:after.score-before.score-hit,gross:after.score-before.score,
               left:sell+bank-p.now_cost,after})
  }
  return {before,rows:rows.sort((a,b)=>b.net-a.net||b.left-a.left||a.p.id-b.p.id),hit}
}
if(typeof module!=='undefined')module.exports={best,valid,ep,compare}
