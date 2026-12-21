import assert from 'node:assert/strict'
import {webcrypto} from 'node:crypto'
import * as M from '../model.mjs'
import Health,{pending,tick,onDay,dayView,slots} from '../health.mjs'
import * as Exercise from '../exercise.mjs'
import {validate} from '../storage.mjs'
import {createTracker} from '../routines.mjs'

globalThis.crypto??=webcrypto
const date='2026-12-21',now=date+'T12:37'
const s=M.initial('Australia/Melbourne')
s.week=M.cycle('2026-12-14')
s.name='Synthetic home'
s.setup=0
s.members=['a','b'].map((id,colour)=>({id,colour,name:id,active:true}))
const legacy=createTracker('health',{Test:['Routine']})
legacy.enable(s,true)
const activity=s.health.activities[0].id
const rule={name:'Routine',kind:'count',days:[],date:'',n:3,active:true,notes:'sample',recurring:true,minutes:null,km:null}
legacy.savePlan(s,'','a',activity,rule)
legacy.savePlan(s,'','b',activity,{...rule,kind:'days',n:1,days:[1,3]})
const [a,b]=s.health.plans
Exercise.enable(s,true)
Exercise.savePlan(s,'','a',s.exercise.activities[0].id,rule)
const last='2026-12-19T14:52'
legacy.record(s,activity,['a'],{when:last},'',last)
M.roll(s,date)
legacy.record(s,activity,['a','b'],{when:now},'',now)
const before=M.copy(s)
assert.deepEqual(validate(M.copy(s)),s)
assert(pending(a))
assert.deepEqual(slots(a),[])
assert(!pending(b)&&dayView(s,b,date).done)
assert(!onDay(b,'2026-12-22'))
assert.throws(()=>tick(s,b,date,0,now))
const set=(mode,extra={})=>Health.savePlan(s,a.id,'a',activity,{...rule,kind:'daily',n:1,tracking:{mode,on:'',...extra}})
set('repeat',{count:3})
assert.equal(dayView(s,a,date).count,0)
assert.deepEqual(s.archives,before.archives)
assert.deepEqual(s.week.exercise,before.week.exercise)
assert.deepEqual(s.week.rows,before.week.rows)
const first=tick(s,a,date,0,now)
assert.throws(()=>tick(s,a,date,0,now))
assert.throws(()=>tick(s,a,date,1,'2026-12-22T00:00'))
tick(s,a,date,2,now)
assert.equal(dayView(s,a,date).count,2)
set('repeat',{count:2})
assert.equal(dayView(s,a,date).count,1)
assert(Health.find(s,first.id))
set('repeat',{count:3})
tick(s,a,date,1,now)
assert(dayView(s,a,date).done)
Health.remove(s,first.id)
assert(!dayView(s,a,date).done)
assert.throws(()=>set('named',{labels:['Lunch','LUNCH']}))
set('named',{labels:['Breakfast','Lunch','Dinner']})
assert.equal(dayView(s,a,date).count,0)
const meal=tick(s,a,date,1,now)
assert.equal(meal.occasion,'Lunch')
assert(!dayView(s,a,date).checks[0].event)
assert.equal(meal.when,now)
assert.equal(meal.member,'a')
set('named',{labels:['Dinner','Lunch','Custom']})
assert.equal(dayView(s,a,date).count,1)
assert(dayView(s,b,date).done)
assert.deepEqual(validate(M.copy(s)),s)
const duplicate=M.copy(s)
const row=duplicate.week.health.find(x=>x.id===a.id)
row.events.push({...meal,id:'duplicate'})
assert.throws(()=>validate(duplicate))
const bad=M.copy(s)
bad.health.plans[0].tracking.labels=['']
assert.throws(()=>validate(bad))
const saved=Health.records(s).map(x=>x.e.id).sort()
M.setReset(s,'2027-01-05',date)
assert.equal(dayView(s,a,date).count,1)
M.setReset(s,'2026-12-22',date)
M.roll(s,'2026-12-22')
assert.equal(dayView(s,a,'2026-12-22').count,0)
assert.equal(dayView(s,a,date).checks[1].event.id,meal.id)
assert.deepEqual(Health.records(s).map(x=>x.e.id).sort(),saved)
set('once')
const next='2026-12-23'
tick(s,a,next,0,next+'T10:10')
M.startToday(s,next)
assert(dayView(s,a,next).done)
assert.deepEqual(validate(M.copy(s)),s)
assert.equal(M.clock('Australia/Melbourne',new Date('2026-10-03T14:00:00Z')),'2026-10-04T00:00')
console.log('PASS legacy and dated plans, independent members, targets, slots, duplicates, undo, date and reset changes, manual split, archive preservation and backup validation')

const {planAmount,amountLabel}=await import('../health.mjs')
assert.equal(planAmount('',''),undefined)
for(const [n,u] of [['0','mL'],['-1','units'],['','tablets'],['2',''],['5','unknown'],['1e2','mg']]){
  assert.throws(()=>planAmount(n,u))
}
assert.equal(amountLabel(planAmount('1','tablets')),'1 tablet')
assert.equal(amountLabel(planAmount('.5','mL')),'0.5 mL')
const morning={labels:['Morning'],amount:planAmount('2','tablets')}
set('named',morning)
const time=next+'T10:45'
const event=tick(s,a,next,0,time)
assert.equal(amountLabel(event.plannedAmount),'2 tablets')
assert.equal(dayView(s,a,next).checks.length,1)
assert(dayView(s,a,next).done)
assert.throws(()=>tick(s,a,next,0,time))
set('named',{labels:['Morning'],amount:planAmount('1,25','mL')})
Health.record(s,activity,['a'],{when:time,notes:'Edited'},event.id,time)
assert.equal(amountLabel(event.plannedAmount),'2 tablets')
assert.deepEqual(validate(M.copy(s)),s)
const invalid=M.copy(s)
invalid.health.plans[0].tracking.amount.unit='unknown'
assert.throws(()=>validate(invalid))
const damaged=M.copy(s)
Health.find(damaged,event.id).e.plannedAmount.value='-1'
assert.throws(()=>validate(damaged))
const future='2026-12-24'
assert.equal(amountLabel(tick(s,a,future,0,future+'T09:00').plannedAmount),'1.25 mL')
set('once')
assert(!a.tracking.amount)
assert.equal(amountLabel(event.plannedAmount),'2 tablets')
assert.deepEqual(validate(M.copy(s)),s)
console.log('PASS optional amounts, decimals, one morning check, preserved past values and validation')

// Presentation preferences are optional on older exports and independent of records.
const focus=M.copy(s)
focus.focusMember='a'
focus.showCompleted=true
focus.health.plans[0].timeGroup='lunch'
assert.deepEqual(validate(M.copy(focus)),focus)
const past=M.copy(focus.archives)
M.removeMember(focus,'a')
assert.equal(focus.focusMember,undefined)
focus.focusMember='a'
assert.equal(validate(focus).focusMember,undefined)
assert.deepEqual(focus.archives,past)
assert.throws(()=>validate({...focus,showCompleted:'false'}))
const badGroup=M.copy(focus)
badGroup.health.plans[0].timeGroup='unknown'
assert.throws(()=>validate(badGroup))
console.log('PASS optional preferences, deactivation fallback and time group validation')
