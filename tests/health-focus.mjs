import assert from 'node:assert/strict'
import * as M from '../model.mjs'
import H,{groupedChecks,periodAt,slotGroup,moveGroup,tick,validStarts,dayView} from '../health.mjs'
import {validate} from '../storage.mjs'
import {monthPlan} from '../monthly.mjs'

const day='2026-12-21',zone='Australia/Melbourne'
for(const [time,current,earlier] of [
  ['00:00','evening',[]],['04:59','evening',[]],['05:00','morning',[]],['10:59','morning',[]],
  ['11:00','lunch',['morning']],['14:59','lunch',['morning']],
  ['15:00','evening',['morning','lunch']],['23:59','evening',['morning','lunch']]
])assert.deepEqual(periodAt(day+'T'+time),{current,earlier})
const starts=['06:15','12:05','17:10']
assert(validStarts(starts))
assert.equal(periodAt(day+'T15:00',starts).current,'lunch')
for(const ts of [['5:00','11:00','19:00'],['05:00','05:00','17:00'],['05:00','12:00','24:00'],[],null])
  assert(!validStarts(ts))
for(const [instant,wall] of [
  ['2026-04-04T15:59Z','2026-04-05T02:59'],['2026-04-04T16:00Z','2026-04-05T02:00'],
  ['2026-10-03T15:59Z','2026-10-04T01:59'],['2026-10-03T16:00Z','2026-10-04T03:00'],
  ['2026-12-21T13:00Z','2026-12-22T00:00']
]){
  assert.equal(M.clock(zone,new Date(instant)),wall)
  assert.deepEqual(periodAt(wall),{current:'evening',earlier:[]})
}
console.log('PASS boundaries, custom starts, household midnight and both Melbourne daylight saving transitions')

const s=M.initial(zone)
Object.assign(s,{name:'Test',setup:0,week:M.cycle(day),members:[{id:'a',name:'Test',colour:0,active:true}]})
H.enable(s,true)
const labels=['Dinner','Morning','Breakfast','Lunch','Bedtime','Afternoon','After lunch','Custom']
H.savePlan(s,'','a',s.health.activities[0].id,{name:'Morning sample',kind:'daily',days:[],date:'',n:1,active:true,
  notes:'',recurring:true,minutes:null,km:null,tracking:{on:'',mode:'named',labels,amount:{value:'2.50',unit:'mL'}}})
const p=s.health.plans[0],original=M.copy(s)
let g=groupedChecks(s,p,day)
assert.deepEqual([...g.values()].map(v=>v.checks.map(c=>c.index)),[[0,4],[1,2],[3],[5,6,7]])
assert.deepEqual(s,original)
assert.equal(slotGroup(p,'once'),'none')
const event=tick(s,p,day,g.get('evening').checks[0].index,day+'T17:00')
assert.equal(event.occasion,'Dinner')
assert.throws(()=>tick(s,p,day,0,day+'T17:00'))
const before=M.copy(event)
moveGroup(p,'morning','lunch')
moveGroup(p,'evening','none')
H.refresh(s)
g=groupedChecks(s,p,day)
assert.equal(g.get('none').count,1)
assert.equal(g.get('lunch').checks.length,3)
assert.deepEqual(event,before)
assert.equal(dayView(s,p,day).count,1)
assert.equal(s.health.plans.length,1)
const sheet=monthPlan(s,{month:'2026-12',members:['a'],modules:['health'],routines:[p.id],progress:true},day)
assert.deepEqual(sheet.sections[0].groups.map(g=>g.label),['Not allocated','Lunch'])
assert.equal(sheet.sections[0].groups[0].rows.filter(r=>r.marks.get(day)==='done').length,1)
s.health.starts=starts
s.health.views={a:'auto'}
assert.deepEqual(validate(M.copy(s)),s)
for(const bad of [{views:{a:'invalid'}},{views:{ghost:'lunch'}},{starts:starts.slice().reverse()}]){
  const copy=M.copy(s)
  Object.assign(copy.health,bad)
  assert.throws(()=>validate(copy))
}
for(const bad of [{'label/fake':'morning'},{'label/lunch':'later'},[]]){
  const copy=M.copy(s)
  copy.health.plans[0].tracking.groups=bad
  assert.throws(()=>validate(copy))
}
M.roll(s,M.plus(day,7))
assert.deepEqual(s.archives[0].health[0].events,[before])
assert.equal(groupedChecks(s,p,s.week.start).get('none').count,0)
assert.deepEqual(validate(M.copy(s)),s)
console.log('PASS split checks, overrides, saved amount, print, backup validation and cycle isolation')
