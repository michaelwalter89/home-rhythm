import * as M from './model.mjs'

// One tracker per module. Keys select separate catalogues, plans and snapshots
// in the original home and weeks stores. An absent module is off by default.
export function createTracker(key,suggestions){
  // Count plans keep the person's weekly intention, even on a short or long cycle.
  // An optional override lives only on that cycle's row. Version 7 used the same
  // count, so its open and archived targets need no conversion or recalculation.
  const kinds={open:'No target',count:'Weekly count',daily:'Every day',days:'Selected weekdays',date:'Specific date'}
  const scheduled=(p,d)=>p.kind==='daily'||(p.kind==='days'&&p.days.includes(M.date(d).getUTCDay()))||(p.kind==='date'&&p.date===d)
  function target(p,w){
    if(p.kind==='open')return null
    if(p.kind==='count')return p.cycleTarget??p.n
    if(p.kind==='date')return Number(M.contains(w,p.date))
    const n=M.lengthOf(w)
    if(p.kind==='daily')return n
    return Math.floor(n/7)*p.days.length+M.days(w,0,n%7).filter(d=>scheduled(p,d)).length
  }
  function progress(r,w){
    const goal=target(r,w)
    const count=['open','count'].includes(r.kind)?r.events.length:
      new Set(r.events.map(e=>e.when.slice(0,10)).filter(d=>scheduled(r,d))).size
    return {count,goal,done:goal>0&&count>=goal}
  }

  const definition=(s,id)=>s[key].activities.find(a=>a.id===id)
  const plan=(s,id)=>s[key].plans.find(p=>p.id===id)
  const rows=w=>w[key]||[]
  const match=(w,member,activity)=>rows(w).find(r=>r.member===member&&r.activity===activity)
  const hasPlan=(s,member,activity)=>s[key].plans.some(p=>p.member===member&&p.activity===activity)
  const visible=(s,member)=>s[key].plans.filter(p=>p.member===member&&p.active&&!p.hidden)
  function setTarget(s,id,n){
    const p=plan(s,id),r=p&&match(s.week,p.member,p.activity)
    if(!r||r.kind!=='count'||n!==null&&(!Number.isInteger(n)||n<1||n>999))throw Error('Choose a target between 1 and 999.')
    if(n===null)delete r.cycleTarget
    else r.cycleTarget=n
  }
  const records=s=>[s.week,...s.archives].flatMap(w=>rows(w).flatMap(r=>r.events.map(e=>({w,r,e}))))
  // Optional, additive upgrade. Untouched households keep their original data shape.
  function enable(s,enabled){
    if(!s[key]){
      if(!enabled)return
      const activities=Object.entries(suggestions).flatMap(([category,list])=>list.map(name=>({id:M.uid(),name,category})))
      s[key]={activities,plans:[],enabled}
    }
    s[key].enabled=enabled
    refresh(s)
  }
  // The live preferences supply new cycles. Snapshots stay with each cycle,
  // including zero-session plans. No personal routine operation sets chore activity.
  function refresh(s){
    if(!s[key]?.enabled)return
    for(const p of s[key].plans){
      const r=match(s.week,p.member,p.activity)
      if(r){
        if(p.kind!=='count')delete r.cycleTarget
        Object.assign(r,M.copy(p))
        delete r.logOnly
      }
      else if(p.active&&M.person(s,p.member)?.active)(s.week[key]??=[]).push({...M.copy(p),events:[]})
    }
  }
  function rollover(s,previous){
    if(!s[key])return
    s[key].plans=s[key].plans.filter(p=>p.recurring)
    refresh(s)
    // A manual start moves today's records, even for paused or hidden plans.
    for(const r of rows(previous)){
      const carry=r.events.filter(e=>e.when.slice(0,10)>=s.week.start)
      if(!carry.length)continue
      r.events=r.events.filter(e=>e.when.slice(0,10)<s.week.start)
      const next=match(s.week,r.member,r.activity)
      if(next)next.events.push(...carry)
      else {
        const log={...M.copy(r),active:false,logOnly:true,events:carry}
        delete log.cycleTarget
        const current=s.week[key]??=[]
        current.push(log)
      }
    }
  }
  function editDefinition(s,id,name,category){
    name=name.trim();category=category.trim()
    if(!name||!category)throw Error('Enter an activity and a category.')
    if(s[key].activities.some(a=>a.id!==id&&a.name.toLowerCase()===name.toLowerCase()))throw Error('This activity is already in the library.')
    if(!id){
      const a={id:M.uid(),name,category}
      s[key].activities.push(a)
      return a
    }
    const a=definition(s,id)
    for(const p of s[key].plans)if(p.activity===id&&p.name===a.name)p.name=name
    Object.assign(a,{name,category})
    refresh(s)
    return a
  }
  const amount=v=>v===null||Number.isFinite(v)&&v>0
  const validRule=p=>(p.hidden===undefined||typeof p.hidden==='boolean')&&
    (p.cycleTarget===undefined||p.kind==='count'&&Number.isInteger(p.cycleTarget)&&p.cycleTarget>=1&&p.cycleTarget<=999)&&
    typeof p.kind==='string'&&Object.hasOwn(kinds,p.kind)&&typeof p.name==='string'&&p.name.trim()&&
    typeof p.notes==='string'&&amount(p.minutes)&&amount(p.km)&&typeof p.active==='boolean'&&typeof p.recurring==='boolean'&&
    Number.isInteger(p.n)&&p.n>=1&&p.n<=999&&Array.isArray(p.days)&&new Set(p.days).size===p.days.length&&
    p.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&(p.kind!=='days'||p.days.length)&&
    (p.kind!=='date'||M.validDay(p.date)&&!p.recurring)
  function savePlan(s,id,member,activity,rule){
    if(!M.person(s,member)?.active||!definition(s,activity))throw Error('Choose a person and an activity.')
    if('cycleTarget' in rule||!validRule(rule))throw Error('Check the activity, target and selected days.')
    if(rule.kind==='date'&&!M.contains(s.week,rule.date))throw Error('Choose a date in this planning cycle.')
    const p=id&&plan(s,id)
    if(id){
      if(!p||p.member!==member||p.activity!==activity)throw Error('Reopen this plan and try again.')
      Object.assign(p,rule)
    }else{
      if(hasPlan(s,member,activity))throw Error('This person already has a plan for this activity. Check paused activities too.')
      s[key].plans.push({...rule,id:M.uid(),member,activity})
    }
    refresh(s)
  }
  function move(s,id,owner,before){
    const list=s[key].plans,p=plan(s,id)
    if(!p||p.member!==owner||before===id)return
    list.splice(list.indexOf(p),1)
    const i=list.findIndex(a=>a.id===before&&a.member===owner)
    list.splice(i<0?list.length:i,0,p)
  }
  const validTime=when=>typeof when==='string'&&/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(when)&&M.validDay(when.slice(0,10))
  function find(s,id){return records(s).find(x=>x.e.id===id)}
  function remove(s,id){
    const item=find(s,id)
    if(!item)throw Error('This session has changed.')
    item.r.events.splice(item.r.events.indexOf(item.e),1)
    return item.e
  }
  function record(s,activity,members,{when,minutes=null,km=null,notes=''},id='',now=M.clock(s.zone)){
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
        ;(w[key]??=[]).push(r)
      }
      const e=old?old.e:{id:M.uid(),activity,member,zone:s.zone,name:r.name,estimate:r.minutes}
      Object.assign(e,{when,minutes,km,notes:notes.trim()})
      r.events.push(e)
      return e
    })
  }
  function validate(s,check,unique){
    const weeks=[s.week,...s.archives]
    if(s[key]===undefined)return check(weeks.every(w=>w[key]===undefined))
    const x=s[key]
    check(typeof x.enabled==='boolean')
    unique(x.activities)
    for(const a of x.activities)check(typeof a.name==='string'&&a.name.trim()&&typeof a.category==='string'&&a.category.trim())
    check(Array.isArray(x.plans)&&x.plans.every(p=>!('events' in p)&&!('logOnly' in p)&&!('cycleTarget' in p)))
    const seen=new Set()
    for(const list of [x.plans,...weeks.map(w=>w[key]??[])]){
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
    if(x.enabled)for(const p of x.plans){
      if(p.active&&M.person(s,p.member).active)check(match(s.week,p.member,p.activity)?.id===p.id)
    }
  }
  return {key,kinds,scheduled,target,progress,definition,plan,rows,match,hasPlan,visible,records,
    enable,refresh,rollover,editDefinition,savePlan,setTarget,move,find,remove,record,validate}
}
