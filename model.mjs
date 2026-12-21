import {catalogue} from './library.mjs'
import * as Exercise from './exercise.mjs'
import Health from './health.mjs'

export const trackers=()=>[Exercise,Health]
const allRows=w=>[...w.rows,...trackers().flatMap(t=>t.rows(w))]
export const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(36)).join('-')
export const copy=x=>JSON.parse(JSON.stringify(x))
export const date=d=>new Date(d+'T12:00:00Z')
export const iso=d=>d.toISOString().slice(0,10)
export function plus(d,n,unit='day'){
  const x=date(d)
  if(unit==='month'){
    x.setUTCMonth(x.getUTCMonth()+n+1,0)
    x.setUTCDate(Math.min(date(d).getUTCDate(),x.getUTCDate()))
  }else x.setUTCDate(x.getUTCDate()+n*(unit==='week'?7:1))
  return iso(x)
}
export const monday=d=>plus(d,-((date(d).getUTCDay()+6)%7))
// Calendar dates in the household zone. The reset date belongs to the next board.
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(+date(d))&&iso(date(d))===d
export const span=(a,b)=>(date(b)-date(a))/86400000
export const lengthOf=w=>span(w.start,w.reset)
export const lastDay=w=>plus(w.reset,-1)
export const contains=(w,d)=>d>=w.start&&d<w.reset
export const days=(w,offset=0,count=lengthOf(w))=>Array.from({length:Math.min(count,lengthOf(w)-offset)},(_,i)=>plus(w.start,offset+i))
export const weekday=d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][date(d).getUTCDay()]
export const cycle=start=>({start,reset:plus(start,7),activity:false,rows:[]})
export function clock(zone,at=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(at)
  const get=k=>parts.find(p=>p.type===k).value
  return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour').replace('24','00')+':'+get('minute')
}
export const today=s=>clock(s.zone).slice(0,10)
export const active=s=>s.members.filter(m=>m.active)
// Allocation destinations are independent of who can record a completion.
export const responsibilities=s=>['pool',...active(s).map(m=>m.id),...(s.showOther===false?[]:['other'])]
export const columns=s=>[...responsibilities(s),'later']
export const reservedName=name=>name.trim().toLowerCase()==='other'
function releaseAssignments(s,id){
  // Only change current placement and defaults. Completion snapshots and
  // archived boards still refer to the original person and allocation.
  for(const c of s.chores)if(c.owner===id)c.owner='pool'
  for(const r of s.week.rows)if(r.owner===id){
    if(finished(r,s.week))r.completedOwner=id
    r.owner='pool'
  }
}
export function setOther(s,show){
  if(!show)releaseAssignments(s,'other')
  s.showOther=show
}
export function removeMember(s,id){
  const m=person(s,id)
  if(!m||!m.active)throw Error('Choose an active household member.')
  if(active(s).length===1)throw Error('Keep at least one active household member.')
  releaseAssignments(s,id)
  if(s.focusMember===id)delete s.focusMember
  m.active=false
}
export function saveMember(s,id,name,colour,reactivate=false){
  const m=id?person(s,id):null
  if(id&&!m)throw Error('This member could not be found.')
  name=name.trim()
  if(reservedName(name))throw Error('Other is reserved for external helpers. Choose a different name.')
  if(!name||s.members.some(p=>p!==m&&p.name.toLowerCase()===name.toLowerCase()))throw Error('Use a distinct name for each person.')
  if(m){
    m.name=name
    m.colour=colour
    if(reactivate){m.active=true;for(const t of trackers())t.refresh(s)}
  }else s.members.push({id:uid(),name,colour,active:true})
}
export function reorderMember(s,id,step){
  const members=active(s),i=members.findIndex(p=>p.id===id)
  if(i<0||!members[i+step])return
  const a=s.members.indexOf(members[i]),b=s.members.indexOf(members[i+step])
  s.members[a]=members[i+step]
  s.members[b]=members[i]
}
export const person=(s,id)=>s.members.find(m=>m.id===id)
export const label=(s,id)=>({pool:'Unallocated',other:'Other',later:'Not this cycle'})[id]||(person(s,id)||{}).name||'Unknown'
export const chore=(s,id)=>s.chores.find(c=>c.id===id)
export const row=(w,id)=>w.rows.find(r=>r.id===id)
export const target=(c,w)=>c.kind==='daily'?lengthOf(w):c.kind==='weekly'?c.n:1
export const freq=c=>({daily:'Daily',weekly:c.n+(c.n===1?' time':' times')+' per cycle',once:'One-off',
 interval:'Every '+(c.n===1?'':c.n+' ')+c.unit+(c.n===1?'':'s')})[c.kind]
export function initial(zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'){
  const day=clock(zone).slice(0,10)
  return {format:2,zone,name:'',members:[],chores:catalogue(day),showTime:true,showOther:true,archives:[],
    week:cycle(day),demo:false,setup:1}
}
export function events(s,id){
  const out=[]
  for(const w of [s.week,...s.archives]){
    for(const r of w.rows) if(!id||r.id===id) for(const event of r.events) out.push({event,w,r})
  }
  return out.sort((a,b)=>b.event.when.localeCompare(a.event.when))
}
export function latest(s,id){
  for(const w of [s.week,...s.archives]){
    const r=row(w,id)
    if(r&&r.events.length)return r.events.reduce((a,e)=>e.when>a?e.when:a,'').slice(0,10)
  }
  return ''
}
function lastDates(s){
  const dates=new Map()
  for(const w of [s.week,...s.archives]){
    for(const r of w.rows)if(r.events.length&&!dates.has(r.id)){
      dates.set(r.id,r.events.reduce((v,e)=>e.when>v?e.when:v,'').slice(0,10))
    }
  }
  return dates
}
export function due(s,c,dates){
  if(c.kind==='weekly'||c.kind==='daily')return c.due>s.week.start?c.due:s.week.start
  const last=dates?dates.get(c.id):latest(s,c.id)
  if(!last)return c.due
  return c.kind==='once'?null:plus(last,c.n,c.unit)
}
function snapshot(c){
  const {id,name,category,kind,unit,n,minutes}=c
  return {id,name,category,kind,unit,n,minutes}
}
export const finished=(r,w)=>r.events.length>=target(r,w)&&!r.again
// Reconcile only the open board. Closed weeks keep their own rule and order.
export function sync(s,dates=lastDates(s)){
  const w=s.week,end=lastDay(w), owners=columns(s)
  const keep=new Set()
  for(const c of s.chores){
    let r=row(w,c.id)
    if(c.status!=='active'&&(!r||!r.events.length))continue
    const next=due(s,c,dates)
    if(!(next&&next<=end)&&!(r&&(r.events.length||r.early||r.pinned)))continue
    keep.add(c.id)
    if(!r){
      r={...snapshot(c),owner:owners.includes(c.owner)?c.owner:'pool',events:[],early:false,laterOn:''}
      w.rows.push(r)
    }
    if(!owners.includes(r.owner))r.owner='pool'
    // A change of recurrence type after a completion takes effect next cycle.
    if(!r.events.length||r.kind===c.kind)Object.assign(r,snapshot(c))
    if(r.kind!=='weekly')delete r.cycleTarget
    else if(r.cycleTarget)r.n=r.cycleTarget
    if(r.kind==='weekly')packSlots(r)
    r.retired=c.status!=='active'
    r.again=!!(!r.retired&&r.kind==='interval'&&c.kind==='interval'&&r.events.length&&next&&next<=end)
    if(r.completedOwner&&!finished(r,w))delete r.completedOwner
  }
  w.rows=w.rows.filter(r=>keep.has(r.id))
}
export function move(s,id,owner,before,day=today(s)){
  const w=s.week,r=row(w,id)
  if(!r||!columns(s).includes(owner)||before===id)return
  if(owner!==r.owner)delete r.completedOwner
  if(owner!==r.owner)r.laterOn=owner==='later'?day:''
  r.owner=owner
  w.rows.splice(w.rows.indexOf(r),1)
  const i=w.rows.findIndex(a=>a.id===before&&a.owner===owner)
  w.rows.splice(i<0?w.rows.length:i,0,r)
  w.activity=true
}
export function bring(s,c){
  c.status='active'
  if(!row(s.week,c.id))s.week.rows.push({...snapshot(c),owner:columns(s).includes(c.owner)?c.owner:'pool',events:[],early:true,laterOn:''})
  else row(s.week,c.id).early=true
  sync(s)
}
export function setTarget(s,id,n){
  const r=row(s.week,id)
  if(!r||r.kind!=='weekly'||!Number.isInteger(n)||n<1||n>999)throw Error('Choose a target between 1 and 999.')
  if(n===chore(s,id).n&&chore(s,id).kind==='weekly')delete r.cycleTarget
  else r.cycleTarget=n
  r.n=n
  sync(s)
}
export function setReset(s,reset,day=today(s)){
  const w=s.week
  if(!validDay(reset)||!contains(w,day)||reset<=day)throw Error('Choose a reset date after today.')
  if(allRows(w).some(r=>r.events.some(e=>e.when.slice(0,10)>=reset)))throw Error('Choose a date after the last recorded completion.')
  // A shorter window must not remove already allocated future cards.
  const dates=lastDates(s)
  for(const r of w.rows){
    if(!r.events.length&&due(s,chore(s,r.id),dates)>=reset)r.pinned=true
    else delete r.pinned
  }
  w.reset=reset
  sync(s,dates)
}
export function finishWeek(w){
  for(const r of w.rows){
    r.deferred=null
    if(!w.activity||finished(r,w)||r.retired||r.outside)continue
    r.deferred={date:r.laterOn||lastDay(w),reason:r.owner==='later'?'Deliberate':'Unfinished',
      outstanding:r.again?1:target(r,w)-r.events.length}
  }
}
function closeCycle(s,dates){
  const w=s.week
  for(const r of w.rows){
    const next=due(s,chore(s,r.id),dates)
    if(!r.events.length&&next>=w.reset&&!r.early)r.outside=true
    if(r.again&&next>=w.reset)r.again=false
  }
  for(const r of w.rows)if(r.completedOwner){
    if(finished(r,w))r.owner=r.completedOwner
    delete r.completedOwner
  }
  finishWeek(w)
  s.archives.unshift(w)
  s.week=cycle(w.reset)
  for(const t of trackers())t.rollover(s,w)
  sync(s,dates)
}
export function roll(s,day=today(s)){
  if(day<s.week.start)throw Error('The device date is before this board. Check the clock or household time zone.')
  if(day<s.week.reset)return false
  if(s.setup){s.week=cycle(day);return true}
  const dates=lastDates(s)
  while(day>=s.week.reset)closeCycle(s,dates)
  return true
}
// A manual start partitions calendar days, never records. Today's ticks follow
// their date to the new board, retaining their IDs, attribution and rule snapshots.
export function startToday(s,day=today(s)){
  const w=s.week
  if(!contains(w,day)||day===w.start)throw Error('This cycle already starts today.')
  if(allRows(w).some(r=>r.events.some(e=>e.when.slice(0,10)>day)))throw Error('Check the device date before starting a new cycle.')
  const carry=[]
  w.reset=day
  for(const r of w.rows){
    const events=r.events.filter(e=>e.when.startsWith(day))
    if(events.length){
      r.events=r.events.filter(e=>!e.when.startsWith(day))
      const next={...r,events,early:true,laterOn:r.laterOn===day?day:''}
      delete next.cycleTarget
      carry.push(next)
      if(r.kind==='weekly')packSlots(r)
      if(r.kind==='interval')recheckInterval(w,r)
    }
    if(r.laterOn===day)r.laterOn=''
  }
  closeCycle(s,lastDates(s))
  for(const r of carry){
    const fresh=row(s.week,r.id)
    if(fresh)Object.assign(fresh,r)
    else s.week.rows.push(r)
  }
  s.week.activity=carry.length>0
  sync(s)
}
function packSlots(r){
  if(r.events.some(e=>e.slot>=Math.max(r.n,r.events.length))){
    r.events.slice().sort((a,b)=>a.slot-b.slot).forEach((e,i)=>e.slot=i)
  }
}
function recheckInterval(w,r){
  const last=r.events.map(e=>e.when.slice(0,10)).sort().pop()
  r.again=!!(last&&plus(last,r.n,r.unit)<w.reset)
}
export function streak(s,id){
  const r=row(s.week,id)
  if(r&&finished(r,s.week))return 0
  let n=0
  for(const w of s.archives){
    const old=row(w,id)
    if(!old||!old.deferred)break
    n++
  }
  return n
}
export function record(s,w,r,{by,helper='',when,id,slot},now=clock(s.zone)){
  if(!when||!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(when)||!validDay(when.slice(0,10))||!contains(w,when.slice(0,10))||when>now)throw Error('Choose a time in this cycle that has already passed.')
  if(by!=='other'&&!person(s,by))throw Error('Choose who completed this chore.')
  if(r.kind==='daily'&&r.events.some(e=>e.id!==id&&e.when.slice(0,10)===when.slice(0,10)))throw Error('This day already has a completion. Tap it to make a correction.')
  if(r.kind==='once'&&!id&&r.events.length)throw Error('This one-off chore is already complete.')
  const old=id&&r.events.find(e=>e.id===id)
  if(id&&!old)throw Error('This record has changed. Please try again.')
  const e=old||{id:uid(),rule:snapshot(r),owner:r.owner,ownerName:label(s,r.owner),created:new Date().toISOString()}
  if(!old&&r.kind==='weekly'){
    const used=new Set(r.events.map(x=>x.slot))
    let n=Number.isInteger(slot)&&slot>=0&&slot<r.n?slot:0
    while(used.has(n))n++
    e.slot=n
  }
  Object.assign(e,{when,zone:old?old.zone:s.zone,by,who:label(s,by),helper:by==='other'?helper.trim():''})
  if(!old)r.events.push(e)
  w.activity=true
  reconcile(s,w,r)
  return e
}
export function remove(s,w,r,id){
  r.events=r.events.filter(e=>e.id!==id)
  if(r.kind==='weekly'){
    // After deleting a tick, fill any gap from occurrences beyond the target.
    const extras=r.events.filter(e=>e.slot>=r.n).sort((a,b)=>a.slot-b.slot)
    const used=new Set(r.events.map(e=>e.slot))
    let i=0
    for(const extra of extras){
      used.delete(extra.slot)
      while(used.has(i))i++
      extra.slot=i;used.add(i)
    }
  }
  reconcile(s,w,r)
}
function reconcile(s,w,r){
  if(w!==s.week){
    if(r.kind==='interval')recheckInterval(w,r)
    finishWeek(w)
  }
  sync(s)
}
export function example(){
  const s=initial(),day=today(s),now=clock(s.zone)
  s.week=cycle(plus(day,-3))
  s.name='Example household';s.setup=0;s.demo=true
  s.members=['Alex','Sam'].map((name,i)=>({name,id:uid(),colour:i,active:true}))
  const ids=columns(s)
  const lists=[
    ['Shop for groceries','Water indoor plants','Clean shower','Change bed sheets'],
    ['Make dinner','Vacuum floors','Put a load of washing on','Empty bathroom bin'],
    ['Unload dishwasher','Mow lawn','Fold clothes','Plan meals'],
    ['Sweep veranda','Wash towels','Pick up fallen branches'],
    ['Clean windows','Clean oven']
  ]
  const presets=new Map()
  lists.forEach((names,i)=>names.forEach(name=>{
    const c=s.chores.find(c=>c.name===name)
    c.status='active';presets.set(name,c)
    if(name==='Put a load of washing on')c.name='Wash clothes'
  }))
  sync(s)
  lists.forEach((names,i)=>names.forEach(name=>move(s,presets.get(name).id,ids[i])))
  for(const [name,count,by] of [['Make dinner',3,1],['Unload dishwasher',4,2],['Empty bathroom bin',1,1],['Plan meals',1,2],['Wash towels',1,3],['Fold clothes',1,2],['Put a load of washing on',2,1]]){
    const r=row(s.week,presets.get(name).id)
    for(let i=0;i<count;i++){
      const d=plus(s.week.start,i)
      if(d>day&&r.kind==='daily')break
      record(s,s.week,r,{by:ids[i===1?3-by:by],when:d>=day?now:d+'T10:00'})
    }
  }
  return s
}

