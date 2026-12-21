import * as M from './model.mjs'
import {icon} from './icons.mjs'
import {timeGroups,timeOf,presets,pending,onDay,dayView,tick,amountUnits,planAmount,amountLabel} from './health.mjs'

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
    const extra=view.events.filter(e=>!view.checks.some(c=>c.event===e))
    return `<div class="healthChecks ${group(p.member)}">${view.checks.map(({label,event},i)=>{
      const action=event?'xUncheck:'+event.id:'xDaily:'+p.id+':'+day+','+i
      const amount=amountLabel(event?event.plannedAmount:p.tracking?.amount)
      const caption=label+(amount?' · '+amount:'')
      const title=(event?'Undo':'Record')+' · '+p.name+' · '+caption+' · '+destination(p.member)
      const content=`<span class="check ${event?'marked':''}">${event?icon('tick',16):''}</span><span>${esc(caption)}</span>`
      return button(action,content,'healthTick',title,'role="checkbox" aria-checked="'+!!event+'"')
    }).join('')}</div>
      ${extra.length?`<small class="healthEarlier">Also recorded today · ${extra.map(e=>esc((e.occasion||'Earlier record')+' '+e.when.slice(11))).join(', ')}</small>`:''}`
  }
  function card(p,day,view){
    const status=view.count+'/'+view.checks.length+(view.done?' · Complete':'')
    return `<article data-id="${p.id}" class="card multi ${view.done?'done':''}">
      <div class="line">${button('xDetail:'+p.id,`<strong>${esc(p.name)}</strong><small>${status}</small>`,'cardname')}
      ${button('xMove:'+p.id,icon('grip',21),'grip','Reorder '+p.name)}</div>
      ${checks(p,view,day)}</article>`
  }
  function board({members,focus,include,toolbar}){
    const s=state(),day=today()
    let needsChoice=false
    const lanes=members.map(([id,name])=>{
      const list=s.health.plans.filter(p=>p.member===id)
      const visible=list.filter(p=>!p.hidden&&p.active)
      const due=visible.filter(p=>onDay(p,day)),other=visible.filter(p=>!pending(p)&&!onDay(p,day))
      const review=visible.filter(pending),paused=list.filter(p=>!p.active&&!p.hidden)
      const more=(title,items)=>items.length?`<details><summary>${title} (${items.length})</summary>
        ${items.map(p=>button('xDetail:'+p.id,esc(p.name),'item')).join('')}</details>`:''
      if(review.length)needsChoice=true
      const cards=due.map(p=>({p,view:dayView(s,p,day)})).filter(({view})=>include(view.done))
      const sections=timeGroups.map(([key,label])=>{
        const items=cards.filter(({p})=>timeOf(p)===key)
        if(!items.length)return ''
        return `<div class="timeGroup" data-time="${key}"><h3>${label}</h3>
          <div class="groupCards">${items.map(({p,view})=>card(p,day,view)).join('')}</div></div>`
      }).join('')
      const rest=focus&&!sections&&!review.length?'<p class="rest">Nothing left for today</p>':''
      return `<section class="lane ${group(id)}" data-lane="${id}" aria-label="${esc(name)}">
        <div class="lanehead">${badge(id)}<h2>${esc(name)}</h2>${button('xAdd:'+id,icon('plus'),'round','Add routine for '+name)}</div>
        <div class="stack">${sections}${rest}
        ${review.map(p=>button('xEdit:'+p.id,`<span>${esc(p.name)}<small>Choose daily schedule</small></span>`,'outline healthReview')).join('')}
        ${!focus&&!due.length&&!review.length?button('xAdd:'+id,list.length?'Nothing scheduled today · Add routine':'Choose routines','empty'):''}
        ${focus?'':more('Other dates',other)+more('Paused',paused)}
        ${!focus&&list.some(p=>p.hidden)?button('xHidden:'+id,'Hidden plans','text hiddenPlans'):''}</div></section>`
    }).join('')
    const intro=needsChoice&&!s.health.dailyIntro?`<div class="healthIntro">
      <span>Health now starts fresh each day. Choose a schedule for your earlier plans. Your previous records are in History.</span>
      ${button('xIntro','Got it','text')}</div>`:''
    const date=`<span class="dates">Today · ${M.weekday(day)} ${fmt(day,true)}</span>`
    return (focus?'':heading('Health',button('xAdd',icon('plus')+'Add routine','primary'),date)+intro)+toolbar(date)+
      `<div class="board" aria-label="Health plans"><div class="lanes">${lanes}</div></div>`
  }
  function custom(v=''){
    return `<div class="healthCustom">${field('custom',customLabel,v,'maxlength="60" required')}
      ${button('xDropLabel',icon('close'),'round','Remove occasion')}</div>`
  }
  function fields(p,copy){
    const t=p?.tracking,mode=t?.mode||(p&&!pending(p)?'once':'')
    const amount=copy?null:t?.amount
    const frequency=t?.on||p?.kind==='date'?'date':p?.kind==='days'?'days':p&&!pending(p)?'daily':''
    const labels=t?.mode==='named'?t.labels:[]
    const choices=(values,name,checked)=>values.map(([k,v])=>`<label class="inline">
      <input type="checkbox" name="${name}" value="${esc(k)}" ${checked.includes(k)?'checked':''}>${esc(v)}</label>`).join('')
    return `${p&&pending(p)?`<p>${description(p)}. Choose how to track it now. Earlier records stay in History.</p>`:''}
      ${select('tracking','Track as',[['','Choose tracking'],['once','Once per day'],['repeat','Multiple times per day'],['named','Named occasions']],mode,'required')}
      <div data-health="repeat">${field('count','Times per day',mode==='repeat'?t.count:'','required type="number" inputmode="numeric" min="2" max="99"')}</div>
      <fieldset data-health="named"><legend>Occasions</legend><div class="xDays">${choices(presets.map(v=>[v,v]),'occasion',labels)}</div>
        <div id="customLabels">${labels.filter(v=>!presets.includes(v)).map(custom).join('')}</div>
        ${button('xAddLabel',icon('plus')+'Custom occasion','text')}</fieldset>
      ${select('frequency','Schedule',[['','Choose days'],['daily','Every day'],['days','Selected weekdays'],['date','One date']],frequency,'required')}
      <fieldset data-health="days"><legend>Days</legend><div class="xDays">${choices([1,2,3,4,5,6,0].map(i=>[i,weekdays[i]]),'days',p?.days||[])}</div></fieldset>
      <div data-health="date">${field('date','Date',t?.on||p?.date||today(),'required type="date"')}</div>
      ${select('timeGroup','Time of day (optional)',timeGroups,copy||!p?'none':timeOf(p))}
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
    if(d.tracking==='named')tracking.labels=[...all.getAll('occasion'),...all.getAll('custom')].map(v=>v.trim())
    if(d.frequency==='days'&&!all.has('days'))throw Error('Select at least one weekday.')
    // A dated plan is kept until its chosen day even across a household reset.
    return {tracking,timeGroup:d.timeGroup,kind:d.frequency==='days'?'days':'daily',n:1,days:all.getAll('days').map(Number),date:'',recurring:true}
  }
  function change(f){
    if(f.id==='xPlan'){
      for(const box of f.querySelectorAll('[data-health]')){
        box.hidden=![f.elements.tracking.value,f.elements.frequency.value].includes(box.dataset.health)
        for(const input of box.querySelectorAll('input'))input.disabled=box.hidden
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
    }else if(a==='xDropLabel')element.closest('.healthCustom').remove()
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
