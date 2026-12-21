import {dailyHealth} from './daily-health-ui.mjs'
import {timeGroups,moveGroup,groupedChecks,onDay,pending,dayView,amountLabel} from './health.mjs'
import * as M from './model.mjs'
import {icon} from './icons.mjs'

const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const optional=v=>v?Number(v):null
const totals=(values,key)=>Number(values.reduce((sum,v)=>sum+(v[key]||0),0).toFixed(3))
// Shared board, editor and history. The tracker selects the storage namespace.
export function routineUI(X,title,{state,esc,button,field,select,options,submit,heading,resetButton,fmt,range,badge,group,people,destination,
  indicator,dayOffset,modal,toast,commit,render}){
  const key=X.key,health=key==='health'
  const item=health?'routine':'activity',log=health?'completion':'session'
  const recordTitle=health?'Record completion':'Record session'
  const savedMessage=health?'Completion saved':'Session saved'
  const daily=health&&dailyHealth(X,{state,esc,button,field,select,heading,fmt,badge,group,people,destination,modal,toast,commit,render})
  let filters={},limit=60,historyDay=''
  const sessions=n=>n+' '+log+(n===1?'':'s')
  const measurements=(v,show=true)=>[show&&v.minutes&&v.minutes+' min',v.km&&v.km+' km'].filter(Boolean).join(' · ')
  const summary=(r,w)=>{
    const {goal,count}=X.progress(r,w),extras=r.events.length-Math.min(count,goal)
    if(goal===null||!goal)return sessions(r.events.length)
    return Math.min(count,goal)+' of '+goal+(extras?' · '+extras+' extra':'')
  }
  const save=(fn,message,opts={})=>commit(fn,message,{activity:false,exact:true,undo:true,...opts})
  const categories=()=>[...new Set(state()[key].activities.map(a=>a.category))]
  const schedule=p=>p.kind==='date'?fmt(p.date,true):p.kind==='days'?p.days.map(d=>weekdays[d]).join(', '):
    p.kind==='daily'?'Daily':p.kind==='count'?p.n+'× per week':'No target'
  const notes=value=>`<label>Notes (optional)<textarea name="notes" rows="2" maxlength="2000">${esc(value)}</textarea></label>`
  function amounts(v,actual=false){
    if(health)return ''
    const prefix=actual?'Actual':'Planned'
    return `<div class="xPair">${field('minutes',prefix+' minutes',v?.minutes,'type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="Optional"')}
      ${field('km',prefix+' km',v?.km,'type="number" min="0.001" step="0.001" inputmode="decimal" placeholder="Optional"')}</div>`
  }
  function checks(r){
    const s=state(),w=s.week,today=M.today(s)
    const dated=['days','daily','date'].includes(r.kind)
    let html=''
    if(dated){
      const total=M.lengthOf(w),offset=dayOffset(today)
      const dates=r.kind==='date'?(M.contains(w,r.date)?[r.date]:[]):M.days(w,offset,14).filter(d=>X.scheduled(r,d))
      const events=new Map(r.events.map(e=>[e.when.slice(0,10),e]))
      html=dates.map(d=>indicator(r,events.get(d),d,String(+d.slice(8)),d===today,d>today)).join('')
      if(!dates.length)html='<small>Outside these dates</small>'
      if(r.kind!=='date'&&total>14){
        html+=`<div class="datePager">${button('dates:'+r.id+':'+(offset-14),'‹','round','Previous dates',offset?'':'disabled')}
          ${fmt(M.plus(w.start,offset))} – ${fmt(M.plus(w.start,Math.min(total,offset+14)-1))}
          ${button('dates:'+r.id+':'+(offset+14),'›','round','Later dates',offset+14<total?'':'disabled')}</div>`
      }
    }else{
      const n=r.kind==='open'?r.events.length+1:Math.max(r.events.length,X.target(r,w))
      const start=Math.max(0,Math.min(n-10,r.events.length-5))
      for(let i=start;i<Math.min(n,start+10);i++)html+=indicator(r,r.events[i],'now',r.kind==='open'?'':String(i+1))
    }
    return `<div class="checks ${dated?'daily':''}">${html}
      ${button('xSession:'+r.id,icon('plus',18),'extra','Add '+log+' or record together · '+r.name)}</div>`
  }
  function card(p){
    const s=state(),r=X.match(s.week,p.member,p.activity)
    const info=[p.kind!=='open'&&p.kind!=='count'&&schedule(p),summary(r,s.week),r.cycleTarget&&'Adjusted',measurements(p,s.showTime),!p.recurring&&'This cycle only'].filter(Boolean)
    return `<article data-id="${p.id}" class="card multi ${X.progress(r,s.week).done?'done':''}">
      <div class="line">${button('xDetail:'+p.id,`<strong>${esc(p.name)}</strong><small>${info.map(v=>'<span>'+esc(v)+'</span>').join('')}</small>`,'cardname')}
      ${button('xMove:'+p.id,icon('grip',21),'grip','Reorder '+p.name)}</div>${checks(r)}</article>`
  }
  function complete(s,p){
    return health?dayView(s,p,M.today(s)).done:X.progress(X.match(s.week,p.member,p.activity),s.week).done
  }
  function board(view){
    if(health)return daily.board(view)
    const s=state(),{members,focus,include,toolbar}=view
    const lanes=members.map(([id,name])=>{
      const active=X.visible(s,id),personal=s[key].plans.filter(p=>p.member===id)
      const plans=active.filter(p=>include(complete(s,p)))
      const paused=personal.filter(p=>!p.active&&!p.hidden),hidden=personal.some(p=>p.hidden)
      return `<section class="lane ${group(id)}" data-lane="${id}" aria-label="${esc(name)}">
        <div class="lanehead">${badge(id)}<h2>${esc(name)}</h2>${button('xAdd:'+id,icon('plus'),'round','Add '+item+' for '+name)}</div>
        <div class="stack">${plans.map(card).join('')}
        ${focus&&!plans.length?'<p class="rest">Nothing left on this list</p>':''}
        ${!focus&&!active.length?button('xAdd:'+id,'Choose activities','empty'):''}
        ${!focus&&paused.length?`<details><summary>Paused (${paused.length})</summary>${paused.map(p=>button('xDetail:'+p.id,esc(p.name),'item')).join('')}</details>`:''}
        ${!focus&&hidden?button('xHidden:'+id,'Hidden plans','text hiddenPlans'):''}
        </div></section>`
    }).join('')
    const dates='<span class="dates">'+range(s.week)+'</span>'
    return (focus?'':heading(title,button('xAdd',icon('plus')+'Add '+item,'primary'),dates+resetButton()))+toolbar(dates)+
      `<div class="board" aria-label="${title} plans"><div class="lanes">${lanes}</div></div>`
  }
  function library(member=''){
    const items=state()[key].activities
    modal('Add '+item,button('xPlan::'+member,icon('plus')+'Custom '+item,'text')+
      categories().map(cat=>`<details><summary>${esc(cat)}</summary>${items.filter(a=>a.category===cat).map(a=>
        `<div class="librow">${button('xPlan:'+a.id+':'+member,esc(a.name),'item')}
        ${button('xLibrary:'+a.id,icon('edit',17),'round','Edit library entry · '+a.name)}</div>`).join('')}</details>`).join(''))
  }
  const categoryField=value=>field('category','Category',value,'required maxlength="80" list="xCategories" placeholder="Choose or type a new category"')+
    `<datalist id="xCategories">${options(categories().map(c=>[c,c]))}</datalist>`
  function editLibrary(a){
    modal('Edit library '+item,`<form id="xLibrary" data-id="${a.id}">
      ${field('name',health?'Routine name':'Activity name',a.name,'required maxlength="100"')}${categoryField(a.category)}
      <small>Renaming updates plans that use the original name. Personal names and past records stay unchanged.</small>
      <footer>${submit('Save '+item)}</footer></form>`)
  }
  function editPlan(activity,member,p,copy=false){
    const s=state(),a=X.definition(s,activity),editing=p&&!copy
    const existing=s[key].plans.find(item=>item.member===member&&item.activity===activity)
    if(!editing&&existing)return detail(existing)
    const choices=people().filter(([m])=>!X.hasPlan(s,m,activity))
    if(!editing&&!choices.length)return toast('Everyone already has this plan. Check their cards, paused or hidden plans.')
    const kind=p?.kind||(!health&&a?.name==='Daily walk'?'daily':'open')
    modal(editing?'Edit plan':copy?'Copy '+item:'Add '+item,`<form id="xPlan" data-id="${editing?p.id:''}" data-activity="${activity}">
      ${editing?'<strong>'+esc(destination(member))+'</strong>':select('member','Plan for',choices,member)}
      ${field('name',health?'Routine name':'Activity name',p?.name||a?.name,'required maxlength="100"')}
      ${a?'':categoryField('Custom')}
      ${health?daily.fields(p,copy):`${select('frequency','Frequency',Object.entries(X.kinds),kind)}
      <div data-frequency="count">${field('count','Times per week',p?.kind==='count'?p.n:'','type="number" inputmode="numeric" required min="1" max="999"')}
        <small>Shorter or longer cycles keep this number. Tap the card and choose Adjust target to change this cycle only.</small>
        ${editing&&X.match(s.week,p.member,p.activity)?.cycleTarget?'<small>A separate target is set for this cycle.</small>':''}</div>
      <div data-frequency="days" class="xDays">${[1,2,3,4,5,6,0].map(i=>`<label class="inline"><input type="checkbox" name="days" value="${i}" ${p?.days.includes(i)?'checked':''}>${weekdays[i]}</label>`).join('')}</div>
      <div data-frequency="date">${field('date','Date this cycle',p?.date||M.today(s),`type="date" required min="${s.week.start}" max="${M.lastDay(s.week)}"`)}</div>
      <label class="inline"><input type="checkbox" name="recurring" ${!p||p.recurring?'checked':''}>Repeat in future cycles</label>`}
      ${amounts(p)}${notes(copy?'':p?.notes)}
      <div class="otherPref"><label class="inline"><input type="checkbox" name="hidden" ${p?.hidden?'checked':''}>Hide from the shared board</label>
        <small>Anyone using this device can still open Hidden plans, the library or History. Backups include hidden data.</small></div>
      <footer>${submit(editing?'Save plan':copy?'Copy '+item:'Add to plan')}</footer></form>`)
    change(document.querySelector('#xPlan [name=frequency]'))
  }
  function hiddenPlans(member){
    const plans=state()[key].plans.filter(p=>p.member===member&&p.hidden)
    modal('Hidden plans',`<p>${esc(destination(member))} · Tap a name to record or edit. Anyone on this device can open this list.</p>
      ${plans.map(p=>button('xDetail:'+p.id,esc(p.name)+(p.active?'':' · Paused'),'item')).join('')}`)
  }
  function adjust(p){
    const s=state(),r=X.match(s.week,p.member,p.activity)
    modal('Adjust target',`<form id="xTarget" data-id="${p.id}">
      <p>${esc(p.name)} · ${esc(destination(p.member))}<br>${range(s.week)} · ${r.events.length} recorded</p>
      ${field('count','Times this cycle',X.target(r,s.week),'type="number" required min="1" max="999" inputmode="numeric"')}
      <small>Your weekly target stays at ${p.n}. This change lasts until the next reset, even if you move the reset date. All completions stay saved.</small>
      <footer>${r.cycleTarget?button('xDefault:'+p.id,'Use weekly target','outline'):''}${submit('Save target')}</footer></form>`)
  }
  function neighbours(s,p,source){
    return X.visible(s,p.member).filter(other=>{
      if(!health)return s.showCompleted||!complete(s,other)
      const day=M.today(s)
      const view=onDay(other,day)&&groupedChecks(s,other,day).get(source)
      return view&&(s.showCompleted||!view.done)
    })
  }
  function detail(p,moving=false,source=''){
    const s=state(),r=X.match(s.week,p.member,p.activity)
    const peers=moving?neighbours(s,p,source):[],i=peers.indexOf(p)
    const copy=people().some(([m])=>!X.hasPlan(s,m,p.activity))?button('xCopy:'+p.id,'Copy to another person','text'):''
    if(moving)return modal('Reorder '+p.name,`<div class="actions" data-source="${source}">
      ${button('xShift:'+p.id+':-1',icon('up')+'Move up','outline','',i?'':'disabled')}
      ${button('xShift:'+p.id+':1',icon('down')+'Move down','outline','',i<peers.length-1?'':'disabled')}</div>
      ${health?'<h3>Time of day for these checks</h3><div class="actions" data-source="'+source+'">'+timeGroups.map(([key,name])=>
        button('xGroup:'+p.id+':'+key,name,'outline','',source===key?'disabled':'')).join('')+'</div>':''}${copy}`)
    if(health){
      const day=M.today(s),view=dayView(s,p,day)
      return modal(p.name,`<strong>${esc(destination(p.member))}</strong><p>${esc(daily.description(p))}</p>
        ${p.notes?'<p class="notes">'+esc(p.notes)+'</p>':''}
        ${p.active&&onDay(p,day)?daily.checks(p,view,day):''}
        <div class="actions">${button('xEdit:'+p.id,pending(p)?'Choose daily schedule':'Edit plan','outline')}
        ${button('xPause:'+p.id,p.active?'Pause':'Resume','text')}${copy}</div>
        <h3>Today · ${fmt(day,true)}</h3>
        ${view.events.slice().sort(newest).map(sessionLine).join('')||'<p>No completions recorded.</p>'}
        ${button('xSession:'+p.id,icon('plus')+'Record completion','text')}`)
    }
    const info=[schedule(p),r?.cycleTarget&&r.cycleTarget+' this cycle',measurements(p)&&'Planned '+measurements(p),!p.recurring&&'This cycle only'].filter(Boolean)
    modal(p.name,`<strong>${esc(destination(p.member))}</strong><p>${esc(info.join(' · '))}</p>
      ${p.notes?'<p class="notes">'+esc(p.notes)+'</p>':''}
      <div class="actions">${button('xSession:'+p.id,icon('plus')+recordTitle,'primary')}
      ${button('xEdit:'+p.id,'Edit plan','outline') }
      ${p.kind==='count'&&p.active?button('xTarget:'+p.id,'Adjust target','outline'):''}
      ${button('xPause:'+p.id,p.active?'Pause':'Resume','text')}${copy}</div>
      <h3>This cycle</h3>${r?.events.length?r.events.slice().sort(newest).map(sessionLine).join(''):'<p>No '+log+'s recorded.</p>'}`)
  }
  function sessionForm(p,e){
    const s=state(),a=e?.activity||p?.activity,now=M.clock(s.zone)
    const participants=e?'<strong>'+esc(destination(e.member))+'</strong>':
      `<div>Record for<div class="people">${people().map(([m,name])=>`<label><input type="checkbox" name="participant" value="${m}" ${m===p?.member?'checked':''}><span>${badge(m)}${esc(name)}</span></label>`).join('')}</div></div>`
    modal(e?'Edit '+log:recordTitle,`<form id="xSession" data-id="${e?.id||''}">
      ${a?`<strong>${esc(e?.name||p.name)}</strong><input type="hidden" name="activity" value="${a}">`:
        select('activity',health?'Routine':'Activity',[['',health?'Choose a routine':'Choose an activity'],...activityOptions()],'','required')}
      ${participants}
      ${field('when','Date and time',e?.when||now,`type="datetime-local" required min="${(s.archives.at(-1)||s.week).start}T00:00" max="${now}"`)}
      <small>${esc(e?.zone||s.zone)}${e?.estimate?' · Planned '+e.estimate+' min':''}</small>
      ${health?(e?esc([e.occasion,e.plannedAmount&&'Planned '+amountLabel(e.plannedAmount)].filter(Boolean).join(' · ')):'<div data-checks></div>'):''}
      ${amounts(e,true)}${notes(e?.notes)}
      <footer>${e?button('xRemove:'+e.id,'Remove '+log,'danger'):''}${submit('Save '+log)}</footer></form>`)
    if(health&&!e)daily.change(document.querySelector('#xSession'))
  }
  const newest=(a,b)=>b.when.localeCompare(a.when)
  const activityOptions=()=>state()[key].activities.map(a=>[a.id,a.name]).sort((a,b)=>a[1].localeCompare(b[1]))
  function sessionLine(e){
    const info=[health&&e.occasion,health&&e.plannedAmount&&'Planned '+amountLabel(e.plannedAmount),fmt(e.when.slice(0,10),true)+' · '+e.when.slice(11),measurements(e)&&'Recorded '+measurements(e),e.estimate&&'Planned '+e.estimate+' min'].filter(Boolean)
    return button('xEvent:'+e.id,`${badge(e.member)}<div><strong>${esc(e.name)} · ${esc(destination(e.member))}</strong>
      <small>${esc(info.join(' · '))}</small>${e.notes?'<small class="notes">'+esc(e.notes)+'</small>':''}</div>`+icon('edit',17),'item')
  }
  function historyView(){
    const s=state(),all=[s.week,...s.archives],f=filters
    const year=Number(M.today(s).slice(0,4)),first=Number(all.at(-1).start.slice(0,4))
    const pick=(key,label,pairs)=>select(key,label,pairs,f[key]||'')
    const day=historyDay||M.today(s)
    const period=pick('period','Period',[...(health?[['','Day'],['all','All dates']]:[['','All dates']]),['cycle','Planning cycle'],['month','Month'],['year','Year'],['custom','Date range']])
    const dates={
      cycle:()=>pick('cycle','Cycle',all.map(w=>[w.start,range(w)])),
      month:()=>field('month','Month',f.month,'type="month"'),
      year:()=>pick('year','Year',Array.from({length:year-first+1},(_,i)=>[String(year-i),year-i])),
      custom:()=>field('from','From',f.from,'type="date"')+field('to','To',f.to,'type="date"')
    }
    const controls=`<form id="xFilters" class="filters">
      ${pick('member','Person',[['','Everyone'],...s.members.map(m=>[m.id,destination(m.id)+(m.active?'':' (inactive)')])])}
      ${pick('activity',health?'Routine':'Activity',[['',health?'All routines':'All activities'],...activityOptions()])}
      ${period}${dates[f.period]?.()||''}
      ${health&&!f.period?daily.dateNav(day):''}</form>`
    const prefix=health&&!f.period?day:f.period==='month'?f.month:f.period==='year'?f.year:''
    const from=prefix||(f.period==='custom'&&f.from)||'',to=prefix?prefix+'-99-99':(f.period==='custom'&&f.to)||'9999-12-31'
    const inRange=all.filter(w=>(f.period!=='cycle'||w.start===f.cycle)&&w.start<=to&&M.lastDay(w)>=from)
    const plans=inRange.flatMap(w=>X.rows(w).filter(r=>(!f.member||r.member===f.member)&&(!f.activity||r.activity===f.activity)).map(r=>({w,r})))
    const list=plans.flatMap(({r})=>r.events).filter(e=>e.when.slice(0,10)>=from&&e.when.slice(0,10)<=to).sort(newest)
    const freq=new Map()
    for(const e of list)freq.set(e.activity,(freq.get(e.activity)||0)+1)
    const total=measurements({minutes:totals(list,'minutes'),km:totals(list,'km')})
    const estimates=totals(list.filter(e=>!e.minutes),'estimate')
    const planned=plans.filter(({r})=>!r.logOnly&&(!health||f.period&&!r.tracking))
    return controls+`<section class="panel"><h2>${sessions(list.length)}</h2>
      ${total?'<p>Recorded · '+total+'</p>':''}
      ${estimates?'<small>Planned only · '+estimates+' min for sessions without recorded time</small>':''}
      <small>${esc(Array.from(freq,([id,n])=>X.definition(s,id).name+' × '+n).join(' · '))}</small>
      ${list.slice(0,limit).map(sessionLine).join('')}
      ${list.length>limit?button('xMore','Show more','outline'):''}</section>
      ${planned.length?`<details class="panel"><summary>Plans for matching cycles</summary>
        ${planned.map(({r,w})=>`<div class="item"><div>${esc(r.name)} · ${esc(destination(r.member))}
          <small>${range(w)} · ${schedule(r)} · ${summary(r,w)}${r.active?'':' · Paused'}${measurements(r)?' · Planned '+measurements(r):''}</small></div></div>`).join('')}</details>`:''}`
  }
  function change(el){
    const f=el.form
    if(health&&['xPlan','xSession'].includes(f?.id))return daily.change(f)
    if(health&&f?.id==='xFilters'&&el.name==='day'){
      if(el.value&&el.validity.valid){historyDay=el.value===M.today(state())?'':el.value;limit=60;render()}
      return
    }
    if(f?.id==='xPlan'&&el.name==='frequency'){
      for(const box of f.querySelectorAll('[data-frequency]')){
        box.hidden=box.dataset.frequency!==el.value
        for(const input of box.querySelectorAll('input'))input.disabled=box.hidden
      }
      f.elements.recurring.parentElement.hidden=el.value==='date'
    }
    if(f?.id==='xFilters'){
      filters=Object.fromEntries(new FormData(f))
      if(el.name==='period'){
        const s=state(),today=M.today(s)
        Object.assign(filters,{cycle:s.week.start,year:today.slice(0,4),month:today.slice(0,7),from:s.week.start,to:today})
      }
      limit=60;render()
    }
  }
  function form(f,d){
    if(f.id==='xFilters')return
    const s=state(),id=f.dataset.id,all=new FormData(f)
    if(f.id==='xTarget')return save(()=>X.setTarget(s,id,Number(d.count)),'Cycle target updated')
    if(f.id==='xLibrary')return save(()=>X.editDefinition(s,id,d.name,d.category),'Library updated')
    const measures={minutes:optional(d.minutes),km:optional(d.km),notes:d.notes.trim()}
    if(f.id==='xPlan')return save(()=>{
      const activity=f.dataset.activity||X.editDefinition(s,'',d.name,d.category).id
      const member=id?X.plan(s,id).member:d.member
      X.savePlan(s,id,member,activity,{name:d.name.trim(),...(health?daily.rule(d,all):{kind:d.frequency,n:+d.count||1,days:all.getAll('days').map(Number),
        date:d.date||'',recurring:d.frequency!=='date'&&!!d.recurring}),active:id?X.plan(s,id).active:true,hidden:!!d.hidden,...measures})
    },health&&!d.hidden?'':'Plan saved')
    if(f.id==='xSession'){
      const old=id&&X.find(s,id)
      return save(()=>X.record(s,d.activity,old?[old.e.member]:all.getAll('participant'),{when:d.when,...measures,slots:health?new Map(all.getAll('participant').map(m=>[m,d['slot-'+m]])):undefined},id),
        savedMessage,{all:(old&&old.w!==s.week)||d.when.slice(0,10)<s.week.start?'merge':false})
    }
  }
  function move(id,owner,before,time,source){
    const s=state(),p=X.plan(s,id)
    if(!p||p.member!==owner)return
    const regroup=health&&time&&time!==source
    return save(()=>{
      if(regroup){
        moveGroup(p,source,time)
        X.refresh(s)
      }
      X.move(s,id,owner,before)
    },regroup?'Time of day updated':'Order updated')
  }
  function act(a,id,extra,element){
    if(health&&a==='xDay'){
      historyDay=id===M.today(state())?'':id;limit=60;return render()
    }
    if(health&&['xIntro','xAddLabel','xDropLabel','xDaily','xUncheck'].includes(a))return daily.action(a,id,extra,save,element)
    const s=state(),p=X.plan(s,id)
    switch(a){
      case 'xAdd':return library(id)
      case 'xHidden':return hiddenPlans(id)
      case 'xTarget':return adjust(p)
      case 'xDefault':return save(()=>X.setTarget(s,id,null),'Weekly target restored')
      case 'xPlan':return editPlan(id,extra)
      case 'xEdit':return editPlan(p.activity,p.member,p)
      case 'xCopy':return editPlan(p.activity,'',p,true)
      case 'xLibrary':return editLibrary(X.definition(s,id))
      case 'xDetail':return detail(p)
      case 'xMove':return detail(p,true,extra)
      case 'xGroup':if(health)return move(id,p.member,undefined,extra,element.parentElement.dataset.source)
      break
      case 'xShift':{
        const peers=neighbours(s,p,element.parentElement.dataset.source)
        return move(id,p.member,peers[peers.indexOf(p)+(extra==='1'?2:-1)]?.id)
      }
      case 'xPause':return save(()=>{p.active=!p.active;X.refresh(s)},p.active?'Plan paused':'Plan resumed')
      case 'xTick':{
        const now=M.clock(s.zone),when=extra==='now'?now:extra+now.slice(10)
        const opts={activity:false,exact:true,undo:true}
        return commit(()=>{
          const [e]=X.record(s,p.activity,[p.member],{when})
          opts.edit='xEvent:'+e.id
        },savedMessage,opts)
      }
      case 'xSession':return sessionForm(p)
      case 'xEvent':return sessionForm(null,X.find(s,id).e)
      case 'xRemove':return save(()=>X.remove(s,id),health?'Completion removed':'Session removed',{all:X.find(s,id).w===s.week?false:'merge'})
      case 'xMore':limit+=60;return render()
    }
  }
  function reset(){limit=60;filters={};historyDay=''}
  return {board,historyView,recordTitle,move,act,form,change,reset}
}
