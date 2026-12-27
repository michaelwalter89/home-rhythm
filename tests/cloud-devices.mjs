import {initializeTestEnvironment} from '@firebase/rules-unit-testing'
import {doc,setDoc} from 'firebase/firestore'
import assert from 'node:assert/strict'
import * as M from '../model.mjs'
import H,{tick} from '../health.mjs'
import * as E from '../exercise.mjs'
import {house} from '../cloud/firebase.mjs'
import {download,exchange,retryDelay,waiting} from '../cloud-sync.mjs'
import {checked,Conflict,diff,reconcile,replay} from '../cloud-records.mjs'

const env=await initializeTestEnvironment({projectId:'demo-rhythm',firestore:{host:'127.0.0.1',port:8080}})
const [a,b,id]=[M.uid(),M.uid(),M.uid()]
const as=(uid,h=id)=>house(env.authenticatedContext(uid,{firebase:{sign_in_provider:'password'}}).firestore(),h,uid)
const A=as(a),B=as(b)
const day=M.today({zone:'Australia/Melbourne'}),now=day+'T00:00'
const s=M.example()
delete s.demo
s.zone='Australia/Melbourne'
s.week=M.cycle(day)
const person=s.members[0].id
for(const c of s.chores.slice(0,3))Object.assign(c,{kind:'daily',due:day,status:'active',owner:person})
M.sync(s)
const rule={name:'Sample',notes:'',minutes:null,km:null,active:true,kind:'daily',days:[],date:'',n:1,recurring:true}
for(const t of [E,H]){
  t.enable(s,true)
  t.savePlan(s,'',person,s[t.key].activities[0].id,{...rule,...(t===H?{tracking:{mode:'named',labels:['Breakfast','Dinner'],amount:{value:'1.5',unit:'mL'},on:''}}:{})})
}
const mark=(state,n,date=day)=>M.record(state,state.week,M.row(state.week,'c'+n),{by:person,when:date+'T00:00'},now)
function device(home,init){
  let cache=M.copy(init)
  const step=(h=home)=>exchange(h,cache,async (old,next)=>{assert.equal(cache,old);cache=next;return true})
  return {get data(){return cache.state},get cache(){return cache},
    edit(fn){fn(cache.state);cache.dirty=true},step,
    async sync(){for(let n=0;n<8;n++)if(await step()==='current')return;assert.fail('no convergence')}}
}
try{
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore()
    for(const uid of [a,b])await setDoc(doc(db,'pilots',uid),{enabled:true})
  })
  s.chores[0].notes='Example text. '.repeat(8000)
  const body=JSON.stringify(checked(s))
  await A.create(body)
  await A.create(body,true)
  await A.invite(b);await B.accept()
  const x=device(A,await download(A)),y=device(B,await download(B))
  assert.deepEqual(x.data,s);assert.deepEqual(y.data,s)
  x.edit(t=>mark(t,0))
  y.edit(t=>tick(t,t.health.plans[0],day,0,now))
  await Promise.all([x.sync(),y.sync()]);await x.sync();await y.sync()
  assert.deepEqual(x.data,y.data)
  assert.equal(x.data.week.health[0].events.length,1)
  assert.equal(x.data.week.rows.find(r=>r.id==='c0').events.length,1)
  assert.equal(x.cache.v,2)
  assert((await A.pull(0,2)).every(op=>op.body.length<4000))
  console.log('PASS multi-part migration, verification, resume, simultaneous different checks, incremental hydration')
  x.edit(t=>tick(t,t.health.plans[0],day,1,now))
  y.edit(t=>tick(t,t.health.plans[0],day,1,now))
  await x.sync()
  await assert.rejects(y.sync,Conflict)
  assert.equal((await download(B)).state.week.health[0].events.length,2)
  const z=device(B,await download(B))
  x.edit(t=>H.remove(t,t.week.health[0].events[0].id))
  z.edit(t=>E.record(t,t.exercise.plans[0].activity,[person],{when:now},'',now))
  await x.sync();await z.sync();await x.sync()
  assert.deepEqual(z.data,x.data)
  assert.equal(x.data.week.health[0].events.length,1)
  assert.equal(x.data.week.exercise[0].events.length,1)
  const stale=device(B,await download(B))
  stale.edit(t=>{t.week.health[0].events[0].notes='offline'})
  x.edit(t=>H.remove(t,t.week.health[0].events[0].id))
  await x.sync()
  await assert.rejects(stale.sync,Conflict)
  assert.equal((await download(B)).state.week.health[0].events.length,0)
  console.log('PASS conflicting duplicate, deletion vs offline edit, independent exercise, no resurrection')
  x.edit(t=>mark(t,1))
  for(const code of ['resource-exhausted','unavailable']){
    await assert.rejects(x.step({...A,push:async()=>{throw Object.assign(Error(),{code})}}),{code})
    assert(waiting(x.cache));assert(retryDelay({code},3)>=10000)
  }
  await assert.rejects(x.step({...A,push:async(...args)=>{await A.push(...args);throw Error('interrupted')}}))
  x.edit(t=>mark(t,2))
  const reboot=device(A,x.cache)
  await reboot.sync()
  assert.deepEqual(reboot.data,(await download(B)).state)
  assert.equal(M.row(reboot.data.week,'c1').events.length,1)
  console.log('PASS simulated quota, outage, lost acknowledgement, durable retry and later offline change')
  const off=device(B,await download(B))
  off.edit(t=>{
    Object.assign(t.chores[2],{kind:'weekly',n:4})
    M.move(t,'c2','pool',null,day)
    M.sync(t)
  })
  reboot.edit(t=>{M.removeMember(t,t.members[1].id);M.sync(t)})
  await reboot.sync()
  await off.sync()
  await reboot.sync()
  assert.deepEqual(reboot.data,off.data)
  assert.equal(reboot.data.chores[2].n,4)
  assert.equal(M.row(reboot.data.week,'c2').owner,'pool')
  assert.equal(reboot.data.members[1].active,false)
  assert.equal(M.row(reboot.data.week,'c2').events.length,1)
  console.log('PASS offline recurrence edit, reallocation and household member archival')
  const base=M.copy(s),past=M.plus(day,-35)
  base.week=M.cycle(past)
  for(const c of base.chores)c.due=past
  M.sync(base);E.refresh(base);H.refresh(base)
  const another=M.uid(),ah=as(a,another),bh=as(b,another)
  await ah.create(JSON.stringify(checked(base)))
  await ah.invite(b);await bh.accept()
  const first=device(ah,await download(ah)),second=device(bh,await download(bh))
  await Promise.all([first.sync(),second.sync()])
  const ended=await download(ah)
  assert.equal(ended.v,1)
  assert.equal(ended.state.archives.length,5)
  assert.deepEqual(ended.state,first.data)
  assert.deepEqual(ended.state,second.data)
  console.log('PASS concurrent automatic rollovers committed exactly once')
  const late=M.copy(base),rolled=M.copy(base)
  M.roll(rolled,day)
  mark(late,0,past)
  tick(late,late.health.plans[0],past,0,past+'T09:00')
  M.roll(late,day)
  mark(rolled,1)
  const merged=reconcile(base,late,rolled)
  assert.equal(merged.archives.length,5)
  assert.equal(merged.archives.at(-1).health[0].events.length,1)
  assert.equal(merged.week.health[0].events.length,0)
  assert.equal(M.row(merged.archives.at(-1),'c0').deferred.outstanding,6)
  assert.deepEqual(replay(rolled,diff(rolled,merged)),merged)
  const other=M.copy(base)
  M.setReset(other,M.plus(past,5),past)
  assert.throws(()=>reconcile(base,other,rolled),Conflict)
  console.log('PASS five-cycle offline gap, aligned rollovers, deferrals, daily Health, conflicting reset')
}finally{await env.cleanup()}
