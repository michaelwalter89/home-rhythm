import {catalogue} from './library.mjs'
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
export const days=w=>Array.from({length:7},(_,i)=>plus(w,i))
export function clock(zone,at=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(at)
  const get=k=>parts.find(p=>p.type===k).value
  return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour').replace('24','00')+':'+get('minute')
}
export const today=s=>clock(s.zone).slice(0,10)
export const active=s=>s.members.filter(m=>m.active)
export const columns=s=>['pool',...active(s).map(m=>m.id),'other','later']
export const person=(s,id)=>s.members.find(m=>m.id===id)
export const label=(s,id)=>({pool:'Unallocated',other:'Other',later:'Not this week'})[id]||(person(s,id)||{}).name||'Unknown'
export const chore=(s,id)=>s.chores.find(c=>c.id===id)
export const row=(w,id)=>w.rows.find(r=>r.id===id)
export const target=c=>c.kind==='daily'?7:c.kind==='weekly'?c.n:1
export const freq=c=>({daily:'Daily',weekly:c.n+(c.n===1?' time':' times')+' a week',once:'One-off',
 interval:'Every '+(c.n===1?'':c.n+' ')+c.unit+(c.n===1?'':'s')})[c.kind]
export function initial(zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'){
  const day=clock(zone).slice(0,10)
  return {format:1,zone,name:'',members:[],chores:catalogue(day),showTime:true,archives:[],
    week:{start:monday(day),activity:false,rows:[]},demo:false,setup:1}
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
export const finished=r=>r.events.length>=target(r)&&!r.again
// Reconcile only the open board. Closed weeks keep their own rule and order.
export function sync(s,dates=lastDates(s)){
  const w=s.week,end=plus(w.start,6), owners=columns(s)
  const keep=new Set()
  for(const c of s.chores){
    let r=row(w,c.id)
    if(c.status!=='active'&&(!r||!r.events.length))continue
    const next=due(s,c,dates)
    if(!(next&&next<=end)&&!(r&&(r.events.length||r.early)))continue
    keep.add(c.id)
    if(!r){
      r={...snapshot(c),owner:owners.includes(c.owner)?c.owner:'pool',events:[],early:false,laterOn:''}
      w.rows.push(r)
    }
    if(!owners.includes(r.owner))r.owner='pool'
    // A change of recurrence type after a completion takes effect next week.
    if(!r.events.length||r.kind===c.kind)Object.assign(r,snapshot(c))
    if(r.kind==='weekly'&&r.events.some(e=>e.slot>=Math.max(r.n,r.events.length))){
      r.events.slice().sort((a,b)=>a.slot-b.slot).forEach((e,i)=>e.slot=i)
    }
    r.retired=c.status!=='active'
    r.again=!!(!r.retired&&r.kind==='interval'&&c.kind==='interval'&&r.events.length&&next&&next<=end)
  }
  w.rows=w.rows.filter(r=>keep.has(r.id))
}
export function move(s,id,owner,before,day=today(s)){
  const w=s.week,r=row(w,id)
  if(!r||!columns(s).includes(owner)||before===id)return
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
export function finishWeek(w){
  for(const r of w.rows){
    r.deferred=null
    if(!w.activity||finished(r)||r.retired)continue
    r.deferred={date:r.laterOn||plus(w.start,6),reason:r.owner==='later'?'Deliberate':'Unfinished',
      outstanding:r.again?1:target(r)-r.events.length}
  }
}
export function roll(s,day=today(s)){
  const start=monday(day)
  if(start<s.week.start)throw Error('The device date is before this board. Check the clock or household time zone.')
  if(start===s.week.start)return false
  if(s.setup){s.week={start,activity:false,rows:[]};return true}
  const dates=lastDates(s)
  while(s.week.start<start){
    finishWeek(s.week)
    s.archives.unshift(s.week)
    s.week={start:plus(s.week.start,7),activity:false,rows:[]}
    sync(s,dates)
  }
  return true
}
export function streak(s,id){
  const r=row(s.week,id)
  if(r&&finished(r))return 0
  let n=0
  for(const w of s.archives){
    const old=row(w,id)
    if(!old||!old.deferred)break
    n++
  }
  return n
}
export function record(s,w,r,{by,helper='',when,id,slot},now=clock(s.zone)){
  if(!when||monday(when.slice(0,10))!==w.start||when>now)throw Error('Choose a time in this week that has already passed.')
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
    if(r.kind==='interval'){
      const last=r.events.map(e=>e.when.slice(0,10)).sort().pop()
      r.again=!!(last&&plus(last,r.n,r.unit)<=plus(w.start,6))
    }
    finishWeek(w)
  }
  sync(s)
}
export function example(){
  const s=initial(),day=today(s),now=clock(s.zone)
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

