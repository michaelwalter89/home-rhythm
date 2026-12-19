import * as M from './model.mjs'

const suggestions={
  'Walking':['Daily walk','Short walk','Long walk','Brisk walk','Bushwalk','Hiking'],
  'Running':['5 km run','Parkrun','Short run','Long run','Interval running','Trail running','Jogging'],
  'Strength and resistance':['Strength training','Gym session','Bodyweight exercises','Upper-body strength training','Lower-body strength training','Resistance band exercises','Core exercises'],
  'Swimming and water activities':['Swim','Lap swimming','Recreational swimming','Aqua aerobics'],
  'Mobility and mindful movement':['Yoga','Pilates','Stretching','Mobility exercises','Gentle movement','Physiotherapy exercises','Tai chi'],
  'Cycling':['Bike ride','Stationary cycling','Mountain biking','Cycling to work'],
  'Recreation and sport':['Tennis','Basketball','Soccer','Dancing','Group fitness class','Rock climbing','Other recreational sport']
}
export const kinds={open:'No target',count:'Sessions per cycle',daily:'Every day',days:'Selected weekdays',date:'Specific date'}
export const definition=(s,id)=>s.exercise.activities.find(a=>a.id===id)
export const plan=(s,id)=>s.exercise.plans.find(p=>p.id===id)
export const rows=w=>w.exercise||[]
export const match=(w,member,activity)=>rows(w).find(r=>r.member===member&&r.activity===activity)
export const hasPlan=(s,member,activity)=>s.exercise.plans.some(p=>p.member===member&&p.activity===activity)
export const visible=(s,member)=>s.exercise.plans.filter(p=>p.member===member&&p.active)
export const records=s=>[s.week,...s.archives].flatMap(w=>rows(w).flatMap(r=>r.events.map(e=>({w,r,e}))))
export const scheduled=(p,d)=>p.kind==='daily'||(p.kind==='days'&&p.days.includes(M.date(d).getUTCDay()))||(p.kind==='date'&&p.date===d)
export function target(p,w){
  if(p.kind==='open')return null
  if(p.kind==='count')return p.n
  if(p.kind==='date')return Number(M.contains(w,p.date))
  const n=M.lengthOf(w)
  if(p.kind==='daily')return n
  return Math.floor(n/7)*p.days.length+M.days(w,0,n%7).filter(d=>scheduled(p,d)).length
}
export function progress(r,w){
  const goal=target(r,w)
  const count=['open','count'].includes(r.kind)?r.events.length:
    new Set(r.events.map(e=>e.when.slice(0,10)).filter(d=>scheduled(r,d))).size
  return {count,goal,done:goal>0&&count>=goal}
}

// Optional, additive upgrade. Untouched households keep their original data shape.
export function enable(s,enabled){
  if(!s.exercise){
    if(!enabled)return
    const activities=Object.entries(suggestions).flatMap(([category,list])=>list.map(name=>({id:M.uid(),name,category})))
    s.exercise={activities,plans:[],enabled}
  }
  s.exercise.enabled=enabled
  refresh(s)
}
// The live preferences supply new cycles. Snapshots stay with each cycle,
// including zero-session plans. No exercise operation sets chore activity.
export function refresh(s){
  if(!s.exercise?.enabled)return
  for(const p of s.exercise.plans){
    const r=match(s.week,p.member,p.activity)
    if(r){Object.assign(r,M.copy(p));delete r.logOnly}
    else if(p.active&&M.person(s,p.member)?.active)(s.week.exercise??=[]).push({...M.copy(p),events:[]})
  }
}
export function rollover(s,previous){
  if(!s.exercise)return
  s.exercise.plans=s.exercise.plans.filter(p=>p.recurring)
  refresh(s)
  // A manual start moves today's records, even for paused or hidden plans.
  for(const r of rows(previous)){
    const carry=r.events.filter(e=>e.when.slice(0,10)>=s.week.start)
    if(!carry.length)continue
    r.events=r.events.filter(e=>e.when.slice(0,10)<s.week.start)
    const next=match(s.week,r.member,r.activity)
    if(next)next.events.push(...carry)
    else (s.week.exercise??=[]).push({...M.copy(r),active:false,logOnly:true,events:carry})
  }
}
export function editDefinition(s,id,name,category){
  name=name.trim();category=category.trim()
  if(!name||!category)throw Error('Enter an activity and a category.')
  if(s.exercise.activities.some(a=>a.id!==id&&a.name.toLowerCase()===name.toLowerCase()))throw Error('This activity is already in the library.')
  if(!id){
    const a={id:M.uid(),name,category}
    s.exercise.activities.push(a)
    return a
  }
  const a=definition(s,id)
  for(const p of s.exercise.plans)if(p.activity===id&&p.name===a.name)p.name=name
  Object.assign(a,{name,category})
  refresh(s)
  return a
}
const amount=v=>v===null||Number.isFinite(v)&&v>0
const validRule=p=>typeof p.kind==='string'&&Object.hasOwn(kinds,p.kind)&&typeof p.name==='string'&&p.name.trim()&&
  typeof p.notes==='string'&&amount(p.minutes)&&amount(p.km)&&typeof p.active==='boolean'&&typeof p.recurring==='boolean'&&
  Number.isInteger(p.n)&&p.n>=1&&p.n<=999&&Array.isArray(p.days)&&new Set(p.days).size===p.days.length&&
  p.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&(p.kind!=='days'||p.days.length)&&
  (p.kind!=='date'||M.validDay(p.date)&&!p.recurring)
export function savePlan(s,id,member,activity,rule){
  if(!M.person(s,member)?.active||!definition(s,activity))throw Error('Choose a person and an activity.')
  if(!validRule(rule))throw Error('Check the activity, target and selected days.')
  if(rule.kind==='date'&&!M.contains(s.week,rule.date))throw Error('Choose a date in this planning cycle.')
  const p=id&&plan(s,id)
  if(id){
    if(!p||p.member!==member||p.activity!==activity)throw Error('Reopen this plan and try again.')
    Object.assign(p,rule)
  }else{
    if(hasPlan(s,member,activity))throw Error('This person already has a plan for this activity. Check paused activities too.')
    s.exercise.plans.push({...rule,id:M.uid(),member,activity})
  }
  refresh(s)
}
export function move(s,id,owner,before){
  const list=s.exercise.plans,p=plan(s,id)
  if(!p||p.member!==owner||before===id)return
  list.splice(list.indexOf(p),1)
  const i=list.findIndex(a=>a.id===before&&a.member===owner)
  list.splice(i<0?list.length:i,0,p)
}
const validTime=when=>typeof when==='string'&&/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(when)&&M.validDay(when.slice(0,10))
export function find(s,id){return records(s).find(x=>x.e.id===id)}
export function remove(s,id){
  const item=find(s,id)
  if(!item)throw Error('This session has changed.')
  item.r.events.splice(item.r.events.indexOf(item.e),1)
  return item.e
}
export function record(s,activity,members,{when,minutes=null,km=null,notes=''},id='',now=M.clock(s.zone)){
  const a=definition(s,activity),old=id&&find(s,id)
  if(!a||!members.length||new Set(members).size!==members.length)throw Error('Select who took part.')
  if(id&&(!old||members.length!==1||old.e.member!==members[0]||old.e.activity!==activity))throw Error('Reopen the session and try again.')
  if(!id&&members.some(m=>!M.person(s,m)?.active))throw Error('Choose an active household member.')
  const w=[s.week,...s.archives].find(w=>M.contains(w,when.slice(0,10)))
  if(!w||!validTime(when)||when>now)throw Error('Choose a past or current time within household history.')
  if(!amount(minutes)||!amount(km))throw Error('Enter a positive value or leave it blank.')
  if(old)remove(s,id)
  return members.map(member=>{
    let r=match(w,member,activity)
    if(!r){
      // Joining a session does not enrol someone in a recurring plan.
      r={id:M.uid(),member,activity,logOnly:true,name:a.name,kind:'open',days:[],n:1,date:'',minutes:null,km:null,notes:'',active:false,recurring:false,events:[]}
      ;(w.exercise??=[]).push(r)
    }
    const e=old?old.e:{id:M.uid(),activity,member,zone:s.zone,name:r.name,estimate:r.minutes}
    Object.assign(e,{when,minutes,km,notes:notes.trim()})
    r.events.push(e)
    return e
  })
}
export function validate(s,check,unique){
  const weeks=[s.week,...s.archives]
  if(s.exercise===undefined)return check(weeks.every(w=>w.exercise===undefined))
  const x=s.exercise
  check(typeof x.enabled==='boolean')
  unique(x.activities)
  for(const a of x.activities)check(typeof a.name==='string'&&a.name.trim()&&typeof a.category==='string'&&a.category.trim())
  check(Array.isArray(x.plans)&&x.plans.every(p=>!('events' in p)&&!('logOnly' in p)))
  const seen=new Set()
  for(const list of [x.plans,...weeks.map(w=>w.exercise??[])]){
    unique(list)
    const pairs=new Set()
    for(const p of list){
      const pair=p.member+':'+p.activity
      check(validRule(p)&&M.person(s,p.member)&&definition(s,p.activity)&&!pairs.has(pair))
      pairs.add(pair)
    }
  }
  for(const w of weeks)for(const r of rows(w)){
    unique(r.events)
    for(const e of r.events){
      check(!seen.has(e.id)&&e.member===r.member&&e.activity===r.activity&&validTime(e.when)&&M.contains(w,e.when.slice(0,10)))
      check(typeof e.name==='string'&&typeof e.notes==='string'&&typeof e.zone==='string'&&amount(e.estimate)&&amount(e.minutes)&&amount(e.km))
      seen.add(e.id)
    }
  }
  if(x.enabled)for(const m of M.active(s))for(const p of visible(s,m.id))check(match(s.week,m.id,p.activity)?.id===p.id)
}
