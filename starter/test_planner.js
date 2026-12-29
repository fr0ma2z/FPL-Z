const assert=require('node:assert/strict')
const {valid,best,compare,ep}=require('./planner.js')
const rules={1:[2,1,1],2:[5,3,5],3:[5,2,5],4:[3,1,3]}
const player=(id,position,x,team)=>({id,element_type:position,ep_next:x,team,eligible:true,status:'a',now_cost:55})
const s=[1,1,2,2,2,2,2,3,3,3,3,3,4,4,4].map((pos,i)=>player(i+1,pos,i===14?2.7:4,i%5+1))
const incoming=player(16,4,6.8,6)
const D={rules,limit:3,gw:2,ts:Object.fromEntries([1,2,3,4,5,6,7].map(i=>[i,{fixtures:{2:i===7?[]:[{}]}}])),
  ps:[...s,incoming,player(17,4,20,1),{...incoming,id:18,status:'d'},player(19,4,9,7),{...incoming,id:20,now_cost:56},player(21,3,18,6)]}
assert.ok(valid(s,rules,3))
assert.ok(!valid([...s.slice(0,-1),s[0]],rules,3))
assert.equal(ep({ep_next:null}),null)
assert.equal(best(s,rules).score,480)
const r=compare(D,s[14],55,0,0,s)
assert.equal(r.rows.length,1)
assert.equal(r.rows[0].p,incoming)
assert.equal(r.rows[0].net,16) // incoming also takes captaincy
assert.equal(r.rows[0].after.captain,incoming)
s[12].ep_next=9
const h=compare(D,s[14],55,0,0,s)
assert.equal(h.rows[0].net,-12)
assert.equal(compare(D,s[14],55,0,1,s).rows[0].net,28)
assert.throws(()=>compare(D,s[14],56,0,1,s))
assert.equal(compare({...D,ps:[incoming]},s[14],55,0,0,[]).rows[0].net,1)
console.log('Planner checks passed.')
