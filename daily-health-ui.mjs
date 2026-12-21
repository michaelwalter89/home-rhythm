import * as M from './model.mjs'
import {icon} from './icons.mjs'
import {timeGroups,timeOf,periods,periodAt,groupedChecks,presets,pending,onDay,dayView,tick,amountUnits,planAmount,amountLabel} from './health.mjs'

const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const customLabel='Custom occasion'
export function dailyHealth(X,{state,esc,button,field,select,heading,fmt,badge,group,people,destination,
  modal,toast,commit,render}){
  const today=()=>M.today(state())
  function description(p){
    if(pending(p))return p.kind==='count'?'Previous target · '+p.n+' per week':'Previously tracked without a target'
    const days=p.tracking?.on?fmt(p.tracking.on,true):p.kind==='date'?fmt(p.date,true):
      p.kind==='days'?p.days.map(i=>weekdays[i]).join(', '):'Every day'
    const how=p.tracking?.mode==='named'?p.tracking.labels.join(', '):p.tracking?.mode==='repeat'?p.tracking.count+' times':'Once'
    const amount=amountLabel(p.tracking?.amount)
    return days+' · '+how+(amount?' · '+amount+' per check':'')
  }
  function checks(p,view,day){
    const extra=(view.events||[]).filter(e=>!view.checks.some(c=>c.event===e))
    return `<div class="healthChecks ${group(p.member)}">${view.checks.map(({label,event,index})=>{
      const action=event?'xUncheck:'+event.id:'xDaily:'+p.id+':'+day+','+index
      const amount=amountLabel(event?event.plannedAmount:p.tracking?.amount)
      const caption=label+(amount?' · '+amount:'')
      const title=(event?'Undo':'Record')+' · '+p.name+' · '+caption+' · '+destination(p.member)
      const content=`<span class="check ${event?'marked':''}">${event?icon('tick',16):''}</span><span>${esc(caption)}</span>`
      return button(action,content,'healthTick',title,'role="checkbox" aria-checked="'+!!event+'"')
    }).join('')}</div>
      ${extra.length?`<small class="healthEarlier">Also recorded today · ${extra.map(e=>esc((e.occasion||'Earlier record')+' '+e.when.slice(11))).join(', ')}</small>`:''}`
  }
  function card(p,day,view,key,compact){
    const status=compact&&view.checks.length===1?'':`<small>${view.count}/${view.checks.length}${view.done?' · Complete':''}</small>`
    return `<article data-id="${p.id}" class="card multi ${view.done?'done':''}">
      <div class="line">${button('xDetail:'+p.id,`<strong>${esc(p.name)}</strong>${status}`,'cardname')}
      ${button('xMove:'+p.id+':'+key,icon('grip',21),'grip','Reorder '+p.name)}</div>
      ${checks(p,view,day)}</article>`
  }
  function board({members,focus,include,toolbar}){
    const s=state(),clock=M.clock(s.zone),day=clock.slice(0,10)
    const {current,earlier}=periodAt(clock,s.health.starts)
    const mode=focus&&s.health.views?.[focus]||'all'
    const period=mode==='auto'?current:mode
    const selector=focus?`<div class="periods" role="group" aria-label="Health view">
      ${periods.map(([id,name])=>button('period:'+id,name,'','',`aria-pressed="${mode===id}"`)).join('')}</div>`:''
    let needsChoice=false
    const lanes=members.map(([id,name])=>{
      const list=s.health.plans.filter(p=>p.member===id)
      const visible=list.filter(p=>!p.hidden&&p.active)
      const due=visible.filter(p=>onDay(p,day)),other=visible.filter(p=>!pending(p)&&!onDay(p,day))
      const review=visible.filter(pending),paused=list.filter(p=>!p.active&&!p.hidden)
      const more=(title,items)=>items.length?`<details><summary>${title} (${items.length})</summary>
        ${items.map(p=>button('xDetail:'+p.id,esc(p.name),'item')).join('')}</details>`:''
      if(review.length)needsChoice=true
      const filtered=period!=='all'
      const cards=new Map(timeGroups.map(([key])=>[key,[]])),previous=[]
      for(const p of due){
        const missing=[]
        for(const [key,view] of groupedChecks(s,p,day)){
          if(filtered&&key!==period&&earlier.includes(key)){
            missing.push(...view.checks.filter(c=>!c.event).map(c=>p.tracking?.mode!=='named'
              ?timeGroups.find(([id])=>id===key)[1]:c.label))
          }
          if(filtered&&key!==period&&key!=='none')continue
          if(include(view.done))cards.get(key).push(card(p,day,view,key,filtered))
        }
        if(missing.length)previous.push(`<li>${esc(p.name)} · ${esc([...new Set(missing)].join(', '))}</li>`)
      }
      const earlierList=previous.length?`<details class="earlierList"><summary>${previous.length} earlier routine${previous.length===1?'':'s'} not recorded</summary>
        <ul>${previous.join('')}</ul><small>Today’s records only. Review individual checks in All day.</small></details>`:''
      function section([key,label]){
        const items=cards.get(key)
        if(!items.length&&key!==period)return ''
        return `<div class="timeGroup" data-time="${key}"><h3>${label}</h3>
          <div class="groupCards">${items.join('')||'<p class="muted">No open checks in this period</p>'}</div></div>`
      }
      const sections=filtered?section(timeGroups.find(([k])=>k===period)):timeGroups.map(section).join('')
      const unassigned=filtered&&cards.get('none').length?`<details class="unassigned"><summary>Not allocated (${cards.get('none').length})</summary>
        ${section(timeGroups[0])}</details>`:''
      const rest=focus&&!sections&&!review.length?'<p class="rest">Nothing left for today</p>':''
      return `<section class="lane ${group(id)}" data-lane="${id}" aria-label="${esc(name)}">
        <div class="lanehead">${badge(id)}<h2>${esc(name)}</h2>${button('xAdd:'+id,icon('plus'),'round','Add routine for '+name)}</div>
        <div class="stack ${filtered?'onePeriod':''}">${earlierList}${sections}${unassigned}${rest}
        ${review.map(p=>button('xEdit:'+p.id,`<span>${esc(p.name)}<small>Choose daily schedule</small></span>`,'outline healthReview')).join('')}
        ${!focus&&!due.length&&!review.length?button('xAdd:'+id,list.length?'Nothing scheduled today · Add routine':'Choose routines','empty'):''}
        ${focus?'':more('Other dates',other)+more('Paused',paused)}
        ${!focus&&list.some(p=>p.hidden)?button('xHidden:'+id,'Hidden plans','text hiddenPlans'):''}</div></section>`
    }).join('')
    const intro=needsChoice&&!s.health.dailyIntro?`<div class="healthIntro">
      <span>Health now starts fresh each day. Choose a schedule for your earlier plans. Your previous records are in History.</span>
      ${button('xIntro','Got it','text')}</div>`:''
    const date=`<span class="dates">Today · ${M.weekday(day)} ${fmt(day,true)}</span>`
    return (focus?'':heading('Health',button('xAdd',icon('plus')+'Add routine','primary'),date)+intro)+toolbar(date+selector)+
      `<div class="board" aria-label="Health plans"><div class="lanes">${lanes}</div></div>`
  }
  function override(label,group=''){
    return select('displayGroup','Display group for '+esc(label||'custom occasion'),
      [['','Use occasion'],...timeGroups],group)
  }
  function custom(v='',group=''){
    return `<div class="customRow"><div class="healthCustom">${field('custom',customLabel,v,'maxlength="60" required')}
      ${button('xDropLabel',icon('close'),'round','Remove occasion')}</div>
      ${override(v,group)}</div>`
  }
  function fields(p,copy){
    const t=p?.tracking,mode=t?.mode||(p&&!pending(p)?'once':'')
    const amount=copy?null:t?.amount
    const frequency=t?.on||p?.kind==='date'?'date':p?.kind==='days'?'days':p&&!pending(p)?'daily':''
    const labels=t?.mode==='named'?t.labels:[]
    const assigned=v=>copy?'':t?.groups?.['label/'+v.toLowerCase()]
    const choices=(values,name,checked)=>values.map(([k,v])=>`<label class="inline">
      <input type="checkbox" name="${name}" value="${esc(k)}" ${checked.includes(k)?'checked':''}>${esc(v)}</label>`).join('')
    return `${p&&pending(p)?`<p>${description(p)}. Choose how to track it now. Earlier records stay in History.</p>`:''}
      ${select('tracking','Track as',[['','Choose tracking'],['once','Once per day'],['repeat','Multiple times per day'],['named','Named occasions']],mode,'required')}
      <div data-health="repeat">${field('count','Times per day',mode==='repeat'?t.count:'','required type="number" inputmode="numeric" min="2" max="99"')}</div>
      <fieldset data-health="named"><legend>Occasions</legend><small>Display groups only change where checks appear. Unrecognised occasions use the group below.</small>
        <div class="occasionOptions">${presets.map(v=>`<div>${choices([[v,v]],'occasion',labels)}${override(v,assigned(v))}</div>`).join('')}</div>
        <div id="customLabels">${labels.filter(v=>!presets.includes(v)).map(v=>custom(v,assigned(v))).join('')}</div>
        ${button('xAddLabel',icon('plus')+'Custom occasion','text')}</fieldset>
      ${select('frequency','Schedule',[['','Choose days'],['daily','Every day'],['days','Selected weekdays'],['date','One date']],frequency,'required')}
      <fieldset data-health="days"><legend>Days</legend><div class="xDays">${choices([1,2,3,4,5,6,0].map(i=>[i,weekdays[i]]),'days',p?.days||[])}</div></fieldset>
      <div data-health="date">${field('date','Date',t?.on||p?.date||today(),'required type="date"')}</div>
      ${select('timeGroup','<span id="groupCaption">Time of day (optional)</span>',timeGroups,copy||!p?'none':timeOf(p))}
      <div class="xPair">
        ${field('amount','Amount per check (optional)',amount?.value,'inputmode="decimal" maxlength="16" autocomplete="off"')}
        ${select('amountUnit','Unit',[['','Choose unit'],...amountUnits.map(u=>[u,u])],amount?.unit||'')}
      </div>`
  }
  function rule(d,all){
    const tracking={mode:d.tracking,on:d.frequency==='date'?d.date:''}
    const amount=planAmount(d.amount,d.amountUnit)
    if(amount)tracking.amount=amount
    if(d.tracking==='repeat')tracking.count=Number(d.count)
    if(d.tracking==='named'){
      tracking.labels=[...all.getAll('occasion'),...all.getAll('custom')].map(v=>v.trim())
      const groups=all.getAll('displayGroup')
      tracking.labels.forEach((label,i)=>{
        if(groups[i])(tracking.groups??={})['label/'+label.toLowerCase()]=groups[i]
      })
    }
    if(d.frequency==='days'&&!all.has('days'))throw Error('Select at least one weekday.')
    // A dated plan is kept until its chosen day even across a household reset.
    return {tracking,timeGroup:d.timeGroup,kind:d.frequency==='days'?'days':'daily',n:1,days:all.getAll('days').map(Number),date:'',recurring:true}
  }
  function change(f){
    if(f.id==='xPlan'){
      for(const box of f.querySelectorAll('[data-health]')){
        box.hidden=![f.elements.tracking.value,f.elements.frequency.value].includes(box.dataset.health)
        for(const input of box.querySelectorAll('input,select'))input.disabled=box.hidden
      }
      f.querySelector('#groupCaption').textContent=f.elements.tracking.value==='named'?'Group for unrecognised occasions':'Time of day (optional)'
      for(const input of f.querySelectorAll('[name=occasion]')){
        const choice=input.closest('div').querySelector('select')
        choice.disabled=choice.parentNode.hidden=input.disabled||!input.checked
      }
    }
    if(f.id==='xSession'&&!f.dataset.id)participantFields(f)
  }
  function participantFields(f){
    const data=new FormData(f),activity=data.get('activity'),day=(data.get('when')||'').slice(0,10)
    const s=state(),box=f.querySelector('[data-checks]')
    if(!box)return
    box.innerHTML=data.getAll('participant').map(member=>{
      const p=s.health.plans.find(p=>p.activity===activity&&p.member===member)
      if(!p||!M.validDay(day)||!onDay(p,day))return ''
      const {checks}=dayView(s,p,day),name='slot-'+member
      const available=checks.filter(c=>!c.event)
      const options=available.map(c=>[c.key,c.label])
      if(!available.length)return '<small>'+esc(destination(member))+' · All checks already recorded.</small>'
      const amount=day===today()?amountLabel(p.tracking?.amount):''
      return select(name,destination(member)+' · Check'+(amount?' · '+amount:''),[['','Choose a check'],...options],
        checks.length===1?checks[0].key:data.get(name)||'','required')
    }).join('')
  }
  function action(a,id,extra,save,element){
    const s=state()
    if(a==='xAddLabel'){
      const list=document.querySelector('#customLabels')
      list.insertAdjacentHTML('beforeend',custom())
      list.lastElementChild.querySelector('input').focus()
    }else if(a==='xDropLabel')element.closest('.customRow').remove()
    else if(a==='xIntro')return save(()=>{s.health.dailyIntro=true},'',{undo:false})
    else if(a==='xDaily'){
      const [day,n]=extra.split(',')
      if(day!==today()){render();return toast('A new day has started. Please check today’s routine.')}
      // The visible check is its own feedback and opens Undo. A floating
      // notification here could cover the next check on a short tablet.
      const p=X.plan(s,id)
      const opts={activity:false,exact:true,undo:p.hidden}
      return commit(()=>{
        const event=tick(s,p,day,Number(n))
        if(p.hidden)opts.edit='xEvent:'+event.id
      },p.hidden?'Completion saved':'',opts)
    }else if(a==='xUncheck'){
      const event=X.find(s,id)?.e
      if(!event)return render()
      modal('Undo completion?',`<p>${esc(event.name)} · ${esc(destination(event.member))}<br>
        ${esc([event.occasion||'Once',amountLabel(event.plannedAmount)].filter(Boolean).join(' · '))} · ${fmt(event.when.slice(0,10),true)} · ${esc(event.when.slice(11))}</p>
        <footer>${button('close','Cancel','outline')}${button('xEvent:'+event.id,'Edit','outline')}
        ${button('xRemove:'+event.id,'Undo completion','primary')}</footer>`)
    }
  }
  function dateNav(day){
    const s=state(),first=(s.archives.at(-1)||s.week).start
    return `<div class="healthNav">
      ${button('xDay:'+M.plus(day,-1),'‹','round','Previous day',day<=first?'disabled':'')}
      <label>${M.weekday(day)} ${fmt(day,true)}<input name="day" type="date" value="${day}" min="${first}" max="${today()}" aria-label="History date"></label>
      ${button('xDay:'+M.plus(day,1),'›','round','Next day',day>=today()?'disabled':'')}
      ${day!==today()?button('xDay','Today','text'):''}</div>`
  }
  return {board,fields,change,rule,action,checks,dateNav,description}
}
