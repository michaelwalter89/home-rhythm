import assert from 'node:assert/strict'
import * as M from '../model.mjs'
import * as E from '../exercise.mjs'
import H,{tick} from '../health.mjs'
import {createTracker} from '../routines.mjs'
import {calendar,monthPlan} from '../monthly.mjs'
import {validate} from '../storage.mjs'

const s=M.initial('Australia/Melbourne')
const start='2028-02-02',now='2028-02-04T12:00'
Object.assign(s,{name:'Demo',setup:0,week:M.cycle(start),members:['a','b'].map((id,colour)=>({id,name:id,active:true,colour}))})
s.week.reset='2028-02-11'
for(const [month,count] of [['2027-02',28],['2028-02',29],['2028-04',30],['2028-05',31]]){
  const cal=calendar(s,month)
  assert.equal(cal.dates.length,count)
  assert.equal(cal.dates.at(-1),month+'-'+count)
}
const range=calendar(s,'2028-02')
assert.deepEqual(range.cycles.map(w=>w.start),[start,'2028-02-11','2028-02-18','2028-02-25'])
assert.throws(()=>calendar(s,'2028-13'))
const chore=(i,kind,n,due=start)=>Object.assign(s.chores[i],{
  name:'Chore '+i,owner:'a',status:'active',kind,n,due,unit:'day',notes:'Task note',minutes:10})
chore(0,'weekly',2)
chore(1,'daily',1)
chore(2,'interval',6)
chore(3,'once',1,'2028-02-24')
chore(4,'once',1,'2028-04-01')
chore(5,'interval',1,'2028-01-31').unit='month'
chore(6,'once',1)
M.sync(s)
M.move(s,'c0','b',undefined,start)
M.move(s,'c6','later',undefined,start)
M.setTarget(s,'c0',3)
for(const i of [0,1,2])M.record(s,s.week,M.row(s.week,'c'+i),{by:'a',when:now},now)
const common={kind:'count',days:[],date:'',n:2,active:true,notes:'Test note',recurring:true,minutes:null,km:null}
E.enable(s,true)
H.enable(s,true)
for(const m of ['a','b']){
  E.savePlan(s,'',m,s.exercise.activities[0].id,{...common,name:'Swim',minutes:25,km:1.5,n:m==='a'?2:3})
}
E.setTarget(s,s.exercise.plans[0].id,4)
E.record(s,s.exercise.activities[0].id,['a'],{when:now},'',now)
E.savePlan(s,'','a',s.exercise.activities[1].id,{...common,name:'Yoga',kind:'days',days:[2,5]})
E.savePlan(s,'','a',s.exercise.activities[2].id,{...common,name:'Walk',kind:'daily',recurring:false})
E.savePlan(s,'','a',s.exercise.activities[3].id,{...common,name:'Hidden',hidden:true})
const health=(i,rule)=>H.savePlan(s,'','a',s.health.activities[i].id,{...common,kind:'daily',name:'Health '+i,...rule})
health(0,{timeGroup:'morning',tracking:{on:'',mode:'named',labels:['First','Second'],amount:{unit:'mL',value:'1.5'}}})
health(1,{timeGroup:'lunch',tracking:{on:'',mode:'repeat',count:3}})
health(2,{timeGroup:'evening',tracking:{on:'2028-02-29',mode:'once'}})
health(3,{tracking:{on:'',mode:'once'},hidden:true})
health(4,{tracking:{on:'',mode:'once'}})
const legacy=createTracker('health',{})
legacy.savePlan(s,'','a',s.health.activities[5].id,{...common,name:'Earlier weekly plan'})
tick(s,s.health.plans[0],now.slice(0,10),1,now)
tick(s,s.health.plans[1],now.slice(0,10),2,now)
const opts={month:'2028-02',members:['a','b'],modules:['chores','health','exercise'],routines:s.health.plans.filter((_,i)=>i!==4).map(p=>p.id),progress:true,notes:true,minutes:true}
const before=M.copy(validate(s))
const plan=monthPlan(s,opts,now.slice(0,10))
const lines=(p,who='a')=>p.sections.filter(x=>x.name===who).flatMap(x=>x.groups.flatMap(g=>g.rows))
const match=(name,who)=>lines(plan,who).filter(r=>r.name===name)
const row=(name,who)=>match(name,who)[0]
assert.deepEqual(row('Chore 0','b').marks.get(start),{goal:3,count:1})
assert(!row('Chore 0').marks.has(start))
assert.equal(row('Chore 0').marks.get('2028-02-11').goal,2)
assert.equal(row('Chore 1').marks.get('2028-02-04'),'done')
assert.deepEqual([...row('Chore 2').marks],[['2028-02-04','done'],['2028-02-10','due'],['2028-02-16','estimate'],['2028-02-22','estimate'],['2028-02-28','estimate']])
const late=monthPlan(s,opts,'2028-02-20')
assert(!lines(late).find(r=>r.name==='Chore 2').marks.has('2028-02-16'))
assert.equal(row('Chore 3').marks.get('2028-02-24'),'due')
assert(!row('Chore 4')&&!row('Chore 6'))
assert.equal(row('Chore 5').marks.get('2028-02-29'),'estimate')
assert.deepEqual(row('Swim').marks.get(start),{goal:4,count:1})
assert.equal(row('Swim','b').marks.get(start).goal,3)
assert.equal(row('Swim').marks.get('2028-02-11').goal,2)
assert(row('Swim').detail.includes('25 min · 1.5 km'))
assert.equal(row('Walk').marks.size,9)
assert([...row('Yoga').marks.keys()].every(d=>['Tue','Fri'].includes(M.weekday(d))))
assert(!row('Hidden')&&!row('Health 3')&&!row('Health 4'))
assert.equal(match('Health 0').length,2)
assert.equal(match('Health 0')[1].marks.get('2028-02-04'),'done')
assert.match(row('Health 0').detail,/First · 1.5 mL/)
assert.equal(match('Health 1').length,3)
assert.equal(match('Health 1')[2].marks.get('2028-02-04'),'done')
assert.deepEqual([...row('Health 2').marks.keys()],['2028-02-29'])
assert.deepEqual([...row('Earlier weekly plan').marks.values()],[{goal:2,count:0}])
assert(plan.sections.some(x=>x.notes.length))
const blank=monthPlan(s,{...opts,progress:false,notes:false,minutes:false})
assert(blank.sections.every(x=>!x.notes.length))
for(const r of lines(blank)){
  assert(!r.detail.includes('min'))
  for(const v of r.marks.values())assert(v!=='done'&&!v.count)
}
assert.deepEqual(s,before)
const next=M.copy(s)
M.roll(next,'2028-02-11')
const advanced=monthPlan(next,opts)
assert.equal(lines(advanced).filter(r=>r.name==='Chore 5'&&r.type==='cycle').length,1)
assert.equal(lines(advanced).find(r=>r.name==='Health 0'&&r.detail.includes('Second')).marks.get('2028-02-04'),'done')
next.health.enabled=false
assert(!monthPlan(next,opts).sections.some(x=>x.key==='health'))
console.log('PASS calendar lengths, projections, targets, schedules, amounts, history, privacy and immutable exports')
