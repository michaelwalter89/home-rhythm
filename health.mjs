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
export const presets=['Morning','Breakfast','Lunch','Afternoon','Dinner','Bedtime']
const normal=s=>s.trim().toLowerCase()
const validLabel=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=60
export const pending=p=>!p.tracking&&['count','open'].includes(p.kind)
export const onDay=(p,date)=>!pending(p)&&(!p.tracking?.on||p.tracking.on===date)&&tracker.scheduled(p,date)
export function validTracking(t){
  if(!t||typeof t!=='object'||(t.datedTick!==undefined&&!M.validDay(t.datedTick))||(t.on!==''&&!M.validDay(t.on)))return false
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
  const checks=slots(p).map(slot=>{
    const event=events.find(e=>e.healthSlot===slot.key||
      (!e.healthSlot&&(!p.tracking||p.tracking.datedTick===day)&&slot.key==='once'))
    return {...slot,event}
  })
  const count=checks.filter(c=>c.event).length
  return {checks,events,count,done:checks.length>0&&count===checks.length}
}
function savePlan(s,id,member,activity,rule){
  if(!validTracking(rule.tracking))throw Error('Choose a daily target or select distinct occasions.')
  if(rule.tracking.on&&rule.kind!=='daily')throw Error('Choose a single date or weekdays.')
  const old=id&&tracker.plan(s,id)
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
    return slot
  })
  const saved=tracker.record(s,activity,members,data,id,now)
  saved.forEach((e,i)=>{
    const slot=selected[i]
    if(slot){e.healthSlot=slot.key;e.occasion=slot.label}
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
  const valid=p=>p.tracking===undefined||validTracking(p.tracking)&&
    (p.kind==='daily'||p.kind==='days'&&!p.tracking.on)
  check(s.health.plans.every(valid))
  check(s.health.dailyIntro===undefined||typeof s.health.dailyIntro==='boolean')
  for(const w of [s.week,...s.archives])for(const r of tracker.rows(w)){
    check(valid(r))
    const seen=new Set()
    for(const e of r.events){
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
