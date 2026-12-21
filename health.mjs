import {createTracker} from './routines.mjs'

// Names only. No plans, frequencies, doses or targets are added to a household.
import * as M from './model.mjs'

const tracker=createTracker('health',{
  'Supplements':['Vitamin C','Vitamin D','Magnesium','Iron','Multivitamin','Daily supplements'],
  'Movement and rehabilitation':['Pelvic floor exercises','Physiotherapy exercises','Rehabilitation exercises','Stretching'],
  'Mindful moments':['Meditation','Breathing exercises','Mindfulness','Journalling'],
  'Personal care':['Flossing','Interdental brushing','Saline nasal rinse','Skincare','Evening wind-down'],
  'Monitoring':['Blood pressure monitoring']
})

// Cycles remain storage partitions only. A check belongs to a household date,
// a person, an activity and an explicit slot, regardless of cycle length.
export const timeGroups=[['none','Not allocated'],['morning','Breakfast / morning'],['lunch','Lunch'],['evening','Dinner / evening']]
export const timeOf=p=>p.timeGroup??'none'
const validGroup=p=>p.timeGroup===undefined||timeGroups.some(([key])=>key===p.timeGroup)
// Display preferences never participate in scheduling or slot identity.
export const periods=[['auto','Auto'],['morning','Morning'],['lunch','Lunch'],['evening','Evening'],['all','All day']]
export const defaultStarts=['05:00','11:00','15:00']
export const validStarts=v=>Array.isArray(v)&&v.length===3&&v.every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))&&v[0]<v[1]&&v[1]<v[2]
export function periodAt(clock,starts=defaultStarts){
  const time=clock.slice(11,16)
  // Between midnight and morning the evening filter shows today's records.
  if(time<starts[0])return {current:'evening',earlier:[]}
  if(time<starts[1])return {current:'morning',earlier:[]}
  if(time<starts[2])return {current:'lunch',earlier:['morning']}
  return {current:'evening',earlier:['morning','lunch']}
}
const recognised=new Map([['label/morning','morning'],['label/breakfast','morning'],
  ['label/lunch','lunch'],['label/dinner','evening'],['label/bedtime','evening']])
export const slotGroup=(p,key)=>p.tracking?.groups?.[key]??recognised.get(key)??timeOf(p)
export function moveGroup(p,source,target){
  if(!timeGroups.some(([key])=>key===target))throw Error('Choose a time group.')
  const checks=slots(p)
  if(p.tracking?.mode!=='named'||!p.tracking.groups&&checks.every(c=>!recognised.has(c.key))){
    p.timeGroup=target
    return
  }
  // Drag just this displayed subset, leaving other occasions in their groups.
  const moved=checks.filter(c=>slotGroup(p,c.key)===source)
  for(const {key} of moved)(p.tracking.groups??={})[key]=target
}
export const presets=['Morning','Breakfast','Lunch','Afternoon','Dinner','Bedtime']
export const amountUnits=['Quantity','mL','tablets','capsules','drops','sprays','puffs','scoops','mg','g','micrograms','units']
// Keep the entered decimal exact. No calculations or conversions between units.
function validAmount(a){
  return a&&typeof a.value==='string'&&/^\d{1,9}(?:\.\d{1,6})?$/.test(a.value)&&
    Number(a.value)>0&&amountUnits.includes(a.unit)
}
export function planAmount(value,unit){
  value=value.trim().replace(',','.').replace(/^\./,'0.')
  if(!value&&!unit)return
  if(!validAmount({value,unit}))throw Error('Enter a positive amount and choose a unit, or leave both blank.')
  return {value,unit}
}
export function amountLabel(a){
  if(!a)return ''
  if(a.unit==='Quantity')return 'Qty '+a.value
  const unit=Number(a.value)===1?a.unit.replace(/s$/,''):a.unit
  return a.value+' '+unit
}
const normal=s=>s.trim().toLowerCase()
const validLabel=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=60
export const pending=p=>!p.tracking&&['count','open'].includes(p.kind)
export const onDay=(p,date)=>!pending(p)&&(!p.tracking?.on||p.tracking.on===date)&&tracker.scheduled(p,date)
export function validTracking(t){
  if(t?.amount!==undefined&&!validAmount(t.amount))return false
  if(!t||typeof t!=='object'||(t.datedTick!==undefined&&!M.validDay(t.datedTick))||(t.on!==''&&!M.validDay(t.on)))return false
  if(t.groups!==undefined){
    if(t.mode!=='named'||!Array.isArray(t.labels)||!t.labels.every(validLabel)||
       !t.groups||typeof t.groups!=='object'||Array.isArray(t.groups))return false
    const keys=new Set(t.labels.map(v=>'label/'+normal(v)))
    if(!Object.entries(t.groups).every(([key,g])=>keys.has(key)&&timeGroups.some(([id])=>id===g)))return false
  }
  if(t.mode==='once')return true
  if(t.mode==='repeat')return Number.isInteger(t.count)&&t.count>=2&&t.count<=99
  return t.mode==='named'&&Array.isArray(t.labels)&&t.labels.length>0&&t.labels.length<=99&&
    t.labels.every(validLabel)&&new Set(t.labels.map(normal)).size===t.labels.length
}
export function slots(p){
  if(pending(p))return []
  const t=p.tracking
  if(t?.mode==='named')return t.labels.map(label=>({key:'label/'+normal(label),label}))
  if(t?.mode==='repeat')return Array.from({length:t.count},(_,i)=>({key:'number/'+(i+1),label:String(i+1)}))
  return [{key:'once',label:'Once'}]
}
function entries(s,member,activity,day){
  const w=M.contains(s.week,day)?s.week:s.archives.find(w=>M.contains(w,day))
  return w?tracker.match(w,member,activity)?.events.filter(e=>e.when.slice(0,10)===day)||[]:[]
}
export function dayView(s,p,day){
  const events=entries(s,p.member,p.activity,day)
  const checks=slots(p).map((slot,index)=>{
    const event=events.find(e=>e.healthSlot===slot.key||
      (!e.healthSlot&&(!p.tracking||p.tracking.datedTick===day)&&slot.key==='once'))
    return {...slot,event,index}
  })
  const count=checks.filter(c=>c.event).length
  return {checks,events,count,done:checks.length>0&&count===checks.length}
}
// Keep the original index. The first visible check may be the last slot.
export function groupedChecks(s,p,day){
  const groups=new Map()
  const {events,checks}=dayView(s,p,day)
  for(const check of checks){
    const key=slotGroup(p,check.key)
    if(!groups.has(key))groups.set(key,{checks:[],count:0,done:true})
    const group=groups.get(key)
    group.checks.push(check)
    if(check.event)group.count++
    else group.done=false
  }
  // Only unmatched older entries belong in the "Also recorded" note.
  if(groups.size)groups.values().next().value.events=events.filter(e=>!checks.some(c=>c.event===e))
  return groups
}
function savePlan(s,id,member,activity,rule){
  if(!validGroup(rule))throw Error('Choose a time group.')
  if(!validTracking(rule.tracking))throw Error('Choose a daily target or select distinct occasions.')
  if(rule.tracking.on&&rule.kind!=='daily')throw Error('Choose a single date or weekdays.')
  const old=id&&tracker.plan(s,id)
  // Editing just a group must not reorder an older plan's custom labels.
  if(old?.tracking?.mode==='named'&&rule.tracking.mode==='named'){
    const labels=old.tracking.labels
    if(labels.length===rule.tracking.labels.length&&labels.every(v=>rule.tracking.labels.includes(v))){
      rule.tracking.labels=labels.slice()
    }
  }
  if(old?.tracking?.datedTick)rule.tracking.datedTick=old.tracking.datedTick
  if(old&&!old.tracking&&onDay(old,M.today(s))&&entries(s,member,activity,M.today(s)).some(e=>!e.healthSlot)){
    rule.tracking.datedTick=M.today(s)
  }
  tracker.savePlan(s,id,member,activity,rule)
}
// Explicit selections only. Unlabelled old logs never fill a newly named
// occasion. Keep a genuinely dated single tick linked when its plan is edited.
function record(s,activity,members,data,id='',now=M.clock(s.zone)){
  const day=data.when.slice(0,10),old=id&&tracker.find(s,id)?.e
  const selected=members.map(member=>{
    const p=s.health.plans.find(p=>p.member===member&&p.activity===activity)
    const options=p&&!pending(p)&&onDay(p,day)?slots(p):[]
    const key=old?old.healthSlot:data.slots?.get(member)
    const slot=old?(key?{key,label:old.occasion}:null):options.find(o=>o.key===key)
    if(!old&&((options.length&&!slot)||(!options.length&&key)))throw Error('Choose the check for each person.')
    if(slot&&entries(s,member,activity,day).some(e=>e.id!==id&&
        (e.healthSlot===slot.key||(!e.healthSlot&&(!p?.tracking||p.tracking.datedTick===day)&&slot.key==='once')))){
      throw Error('That check is already recorded for this day.')
    }
    // A past entry cannot safely infer a previous plan from today's settings.
    const amount=!old&&slot&&day===now.slice(0,10)?p?.tracking?.amount:null
    return {slot,amount}
  })
  const saved=tracker.record(s,activity,members,data,id,now)
  saved.forEach((e,i)=>{
    const {slot,amount}=selected[i]
    if(slot){e.healthSlot=slot.key;e.occasion=slot.label}
    if(amount)e.plannedAmount={...amount}
  })
  return saved
}
export function tick(s,p,day,index,now=M.clock(s.zone)){
  if(!p.active||day!==now.slice(0,10)||!onDay(p,day))throw Error('Reopen today’s routines before recording.')
  const slot=slots(p)[index]
  if(!slot)throw Error('Reopen this routine.')
  return record(s,p.activity,[p.member],{when:now,slots:new Map([[p.member,slot.key]])},'',now)[0]
}
function validate(s,check,unique){
  tracker.validate(s,check,unique)
  if(!s.health)return
  const valid=p=>validGroup(p)&&(p.tracking===undefined||validTracking(p.tracking)&&
    (p.kind==='daily'||p.kind==='days'&&!p.tracking.on))
  check(s.health.plans.every(valid))
  const {starts,views}=s.health
  check(starts===undefined||validStarts(starts))
  check(views===undefined||views&&typeof views==='object'&&!Array.isArray(views)&&
    Object.entries(views).every(([id,mode])=>M.person(s,id)&&periods.some(([k])=>mode===k)))
  check(s.health.dailyIntro===undefined||typeof s.health.dailyIntro==='boolean')
  for(const w of [s.week,...s.archives])for(const r of tracker.rows(w)){
    check(valid(r))
    const seen=new Set()
    for(const e of r.events){
      if(e.plannedAmount!==undefined)check(e.healthSlot&&validAmount(e.plannedAmount))
      if(e.healthSlot===undefined&&e.occasion===undefined)continue
      check(validLabel(e.occasion)&&(
        e.healthSlot==='once'&&e.occasion==='Once'||
        e.healthSlot==='number/'+e.occasion&&/^[1-9][0-9]?$/.test(e.occasion)||
        e.healthSlot==='label/'+normal(e.occasion)))
      const key=e.when.slice(0,10)+':'+e.healthSlot
      check(!seen.has(key));seen.add(key)
    }
  }
}
export default {...tracker,savePlan,record,validate}
