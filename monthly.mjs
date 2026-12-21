// A read-only projection. Never roll the real board, even to print a future month.
import * as M from './model.mjs'
import * as E from './exercise.mjs'
import Health,{timeGroups,timeOf,slotGroup,slots,onDay,pending,amountLabel} from './health.mjs'

export const modules={chores:'Chores',exercise:'Exercise',health:'Health'}
export const enabled=(s,key)=>key==='chores'||!!s[key]?.enabled
export const printable=p=>p.active&&!p.hidden
const short=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',timeZone:'UTC'})
export const stamp=d=>short.format(M.date(d))
export const spanLabel=w=>stamp(w.start)+' – '+stamp(M.lastDay(w))
const when=e=>e.when.slice(0,10)
const join=parts=>parts.filter(Boolean).join(' · ')
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const schedule=p=>p.tracking?.on||p.kind==='date'?'One date':
  p.kind==='days'?p.days.map(i=>weekdays[i]).join(', '):'Daily'

export function calendar(s,month){
  const start=month+'-01'
  if(!M.validDay(start)||start<'1900-01-01'||start>'9998-12-01')throw Error('Choose a valid month and year.')
  const reset=M.plus(start,1,'month'),dates=M.days({start,reset})
  const cycles=[...s.archives].reverse().concat(s.week).filter(w=>w.start<reset&&w.reset>start)
  // Jump straight to the relevant week even for a distant month.
  const first=M.plus(s.week.reset,Math.max(0,Math.floor(M.span(s.week.reset,start)/7))*7)
  for(let day=first;day<reset;day=M.plus(day,7))cycles.push({...M.cycle(day),projected:true})
  const label=M.date(start).toLocaleDateString('en-AU',{timeZone:'UTC',month:'long',year:'numeric'})
  return {start,reset,dates,cycles,label}
}

// First known due date follows the last actual completion. Dashed boxes after
// it show a conditional pattern only, assuming each occurrence happens on time.
function intervalDates(s,c,cal,today,add){
  const current=M.row(s.week,c.id)
  const first=M.due(s,c)
  if(!M.validDay(first))return
  let due=first
  if(c.kind==='interval'&&c.unit!=='month'&&due<cal.start){
    const step=c.n*(c.unit==='week'?7:1)
    due=M.plus(due,Math.ceil(M.span(due,cal.start)/step)*step)
  }
  while(M.validDay(due)&&due<cal.reset){
    const here=due<s.week.reset
    if(due>=cal.start&&(due===first||due>=today)&&(!here||current&&due>=s.week.start)){
      // An earlier manual placement takes priority for that occurrence.
      const early=due===first&&current&&!current.events.length&&cal.cycles.includes(s.week)
      const owner=here||early?current.owner:c.owner
      add(owner,due,due===first?'due':'estimate')
    }
    if(c.kind==='once')break
    due=M.plus(due,c.n,c.unit)
  }
  // Keep a carried or brought-forward card in its actual cycle, without
  // pretending its due date changed. Never carry an extra copy into each week.
  if(current&&!current.events.length&&cal.cycles.includes(s.week)&&
      (first<s.week.start||first>=cal.reset&&first>=s.week.reset)){
    add(current.owner,null,'carry',first)
  }
}

export function monthPlan(s,opts,today=M.today(s)){
  const cal=calendar(s,opts.month)
  const {dates,cycles}=cal
  const selected=key=>enabled(s,key)&&opts.modules.includes(key)
  const owners=M.active(s).filter(m=>opts.members.includes(m.id)).map(m=>m.id)
  if(selected('chores')&&opts.pool)owners.push('pool')
  if(selected('chores')&&opts.other&&s.showOther!==false)owners.push('other')
  // Resolve due dates only once per active definition, regardless of the
  // number of selected people or the number of cycles in their history.
  const dueByChore=new Map()
  if(selected('chores'))for(const c of s.chores){
    if(c.status!=='active'||!['once','interval'].includes(c.kind))continue
    const due=[]
    intervalDates(s,c,cal,today,(owner,date,mark,first)=>due.push({owner,date,mark,first}))
    dueByChore.set(c.id,due)
  }
  const sections=[]
  for(const owner of owners){
    for(const key of Object.keys(modules)){
      if(!selected(key)||key!=='chores'&&!M.person(s,owner))continue
      const rows=new Map(),notes=new Map()
      const line=(p,type,detail,slot='',group='')=>{
        const id=JSON.stringify([p.id,p.name,type,detail,slot,group])
        if(!rows.has(id))rows.set(id,{name:p.name,type,detail,group,marks:new Map()})
        if(opts.notes&&!notes.has(p.id)){
          const live=key==='chores'?M.chore(s,p.id):s[key].plans.find(plan=>plan.id===p.id)
          if(live?.notes)notes.set(p.id,{name:live.name,text:live.notes})
        }
        return rows.get(id)
      }
      const measure=p=>join([opts.minutes&&p.minutes&&p.minutes+' min',p.km&&p.km+' km'])
      function target(p,w,goal,detail,group=''){
        const count=opts.progress?p.events?.length||0:0
        const row=line(p,'cycle',detail,'',group)
        row.marks.set(w.start,{goal,count})
      }
      function dated(p,days,events,group){
        const health=key==='health'
        const checks=health?slots(p):[{key:'day'}]
        const used=new Set()
        for(const day of days){
          if(health?!onDay(p,day):!E.scheduled(p,day))continue
          const recorded=events.filter(e=>when(e)===day)
          for(const slot of checks){
            const event=health?recorded.find(e=>e.healthSlot===slot.key||
              (!e.healthSlot&&slot.key==='once'&&(!p.tracking||p.tracking.datedTick===day))):recorded[0]
            if(event)used.add(event)
            const amount=health&&amountLabel(event?event.plannedAmount:p.tracking?.amount)
            const label=slot.key==='once'?'':slot.label
            const detail=join([schedule(p),label,amount,measure(p)])
            line(p,'day',detail,slot.key,health?slotGroup(p,slot.key):group).marks.set(day,event?'done':'due')
          }
        }
        // An earlier check can survive a change of schedule or occasion.
        for(const e of events)if(!used.has(e)&&days.includes(when(e))){
          const detail=join(['Recorded',e.occasion,amountLabel(e.plannedAmount)])
          line(p,'day',detail,e.id,health?slotGroup(p,e.healthSlot):group).marks.set(when(e),'done')
        }
      }
      if(key==='chores'){
        for(const c of s.chores){
          if(c.status!=='active')continue
          for(const w of cycles){
            const r=w.projected?c:M.row(w,c.id)
            if(!r||r.owner!==owner||r.retired||r.outside||w.projected&&c.due>=w.reset)continue
            const events=opts.progress?r.events||[]:[]
            if(r.kind==='weekly')target(r,w,r.n,join(['Per cycle',measure(r)]))
            else if(r.kind==='daily'){
              for(const d of dates)if(M.contains(w,d)&&(!w.projected||d>=c.due)){
                line(r,'day',join(['Daily',measure(r)])).marks.set(d,events.some(e=>when(e)===d)?'done':'due')
              }
            }else if(!w.projected){
              const detail=join([M.freq(r),measure(r)])
              for(const e of r.events)if(dates.includes(when(e))){
                line(r,'day',detail).marks.set(when(e),opts.progress?'done':'due')
              }
            }
          }
          // A deferred one-off is one task even if it appears on many boards.
          for(const entry of dueByChore.get(c.id)||[]){
            if(entry.owner!==owner)continue
            const detail=join([M.freq(c),measure(c)])
            if(entry.mark==='carry')target(c,s.week,1,join([detail,'Due '+stamp(entry.first)]))
            else line(c,'day',detail).marks.set(entry.date,entry.mark)
          }
        }
      }else{
        const health=key==='health',tracker=health?Health:E
        for(const plan of s[key].plans){
          if(!printable(plan)||plan.member!==owner||health&&!opts.routines.includes(plan.id))continue
          for(const w of cycles){
            if(w.projected&&(!plan.recurring||health&&pending(plan)))continue
            const p=w.projected?plan:tracker.match(w,owner,plan.activity)
            if(!p||p.id!==plan.id||!printable(p)||p.logOnly)continue
            const group=health?timeOf(p):''
            const events=opts.progress?p.events||[]:[]
            if(p.kind==='count'||p.kind==='open'){
              const detail=join([p.kind==='open'?'No target':health?'Previous weekly target':'Per cycle',measure(p)])
              target(p,w,tracker.target(p,w),detail,group)
            }else dated(p,dates.filter(d=>M.contains(w,d)),events,group)
          }
        }
      }
      if(rows.size){
        const member=M.person(s,owner)
        const name=M.label(s,owner)+(member&&M.reservedName(member.name)?' (member)':'')
        const groups=key==='health'?timeGroups:[['','']]
        sections.push({name,key,groups:groups.map(([id,label])=>({
          label,rows:[...rows.values()].filter(r=>r.group===id)
        })).filter(g=>g.rows.length),notes:[...notes.values()]})
      }
    }
  }
  return {...cal,sections,current:spanLabel(s.week),next:s.week.reset,progress:opts.progress}
}
