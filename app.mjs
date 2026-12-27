import {cloudUI} from './cloud-ui.mjs'
import {defaultStarts,validStarts,periodAt,periods} from './health.mjs'
import {printPlanner} from './print-plan.mjs'
import {distribution} from './distribution.mjs'
import {choreSearch} from './chore-search.mjs'
import {routineUI} from './exercise-ui.mjs'
import * as M from './model.mjs'
import * as DB from './storage.mjs'
import {categories} from './library.mjs'
import {icon} from './icons.mjs'
const $=(q,base=document)=>base.querySelector(q), $$=(q,base=document)=>Array.from(base.querySelectorAll(q))
const app=$('#app'),overlay=$('#overlay'),notice=$('#notice')
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const button=(act,body,cls='',title='',extra='')=>`<button type="button" data-act="${esc(act)}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''} ${extra}>${body}</button>`
const options=(pairs,value)=>pairs.map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('')
const field=(name,label,value='',extra='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`
const select=(name,label,pairs,value,extra='')=>`<label>${label}<select name="${name}" ${extra}>${options(pairs,value)}</select></label>`
const fmt=(d,year=false)=>d?M.date(d).toLocaleDateString('en-AU',{timeZone:'UTC',day:'numeric',month:'short',...(year?{year:'numeric'}:{})}):'None'
function range(w){
  const d=w.start,end=M.lastDay(w)
  if(d===end)return fmt(d,true)
  return (d.slice(0,7)===end.slice(0,7)?String(+d.slice(8)):fmt(d,d.slice(0,4)!==end.slice(0,4)))+' – '+fmt(end,true)
}
const colours=['Sage','Blue','Terracotta','Lavender','Honey','Rose','Teal','Stone']
const nav={board:'Chore board',library:'Chore library',exercise:'Exercise',health:'Health',history:'History',settings:'Settings'}
let s,page='board',busy=false,undo=null,timer,backFocus,installPrompt,registration
let distributionPeriod='current'
let query='',filter='all',category='',who='',period='',historyMode='events',historyLimit=60
const get=id=>M.chore(s,id),current=id=>M.row(s.week,id),label=id=>M.label(s,id)
const displayName=m=>M.reservedName(m.name)?m.name+' (member)':m.name
const destination=id=>M.person(s,id)?displayName(M.person(s,id)):label(id)
const people=()=>M.active(s).map(m=>[m.id,displayName(m)])
const group=id=>M.person(s,id)?'c'+M.person(s,id).colour:id
const badge=id=>`<span class="badge ${group(id)}">${M.person(s,id)?esc(Array.from(label(id))[0].toUpperCase()):icon(id,19)}</span>`
const heading=(title,actions='',subtitle='')=>`<div class="heading"><div><h1>${esc(title)}</h1>${subtitle}</div><div class="actions">${actions}</div></div>`
const addButton=()=>button('add',icon('plus')+'Add chore','primary')
const submit=title=>`<button type="submit" class="primary">${title}</button>`
const closeButton=()=>button('close',icon('close'),'round','Close')
function modal(title,content){
  notice.hidden=true
  if(overlay.hidden)backFocus=document.activeElement
  overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1"><header><h2 id="dialog-title">${esc(title)}</h2>${closeButton()}</header>${content}</section>`
  overlay.hidden=false;app.setAttribute('inert','');document.body.classList.add('locked')
  $('section',overlay).focus()
}
function close(){
  imported=null
  overlay.hidden=true;overlay.innerHTML='';app.removeAttribute('inert');document.body.classList.remove('locked')
  if(backFocus&&backFocus.isConnected)backFocus.focus({preventScroll:true})
  if(!busy&&page==='health'&&s)checkCycle()
}
function toast(message,controls=''){
  clearTimeout(timer);notice.hidden=false;notice.innerHTML=`<span>${esc(message)}</span>${controls}`
  timer=setTimeout(()=>notice.hidden=true,controls?8000:4500)
}
const error=e=>toast(e.message||'Could not save. Check free space on this device.')
function fatal(e){
  close()
  app.innerHTML=`<main><h1>Home Rhythm</h1><p>${esc(e.message||e)}</p><p>Check the device clock and allow site storage, then reload.</p>${button('reload','Reload','primary')} ${s&&!s.demo&&!s.setup?button('backup','Save backup','outline'):''}</main>`
}
function capture(all=false){
  return {...M.copy({...s,archives:[]}),archives:all?M.copy(s.archives):s.archives}
}
async function commit(fn,message='',opts={}){
  if(busy)return
  busy=true
  const previous=capture(opts.all)
  try{
    if(!M.contains(s.week,M.today(s))){
      s.archives=s.archives.slice()
      M.roll(s)
      if(!s.demo)await DB.save(s,'merge')
      visibleOffset=null;undo=null;close();render()
      toast('A new cycle has started. Please make your change again.');return
    }
    fn()
    if(!s.setup&&opts.activity!==false)s.week.activity=true
    if(!s.setup&&!opts.exact)M.sync(s)
    if(!s.demo)await DB.save(s,opts.all||false)
    if(!opts.view)undo=opts.undo?{data:previous,all:opts.all}:null
    close();render(opts.view==='person')
    if(message)toast(message,(opts.edit?button(opts.edit,'Edit'):'')+(undo?button('undo',icon('undo',17)+'Undo'):''))
    else notice.hidden=true
  }catch(e){
    s=previous
    if(/Another tab|device date/.test(e.message))fatal(e)
    else error(e)
  }finally{busy=false}
}
const routineViews=Object.fromEntries(M.trackers().map(t=>[t.key,routineUI(t,nav[t.key],{state:()=>s,esc,button,field,select,options,submit,heading,resetButton,fmt,range,badge,group,people,destination,
  indicator,dayOffset,modal,toast,commit,render})]))
let historyTab=0
const historyKeys=['board','exercise','health']
const selectedRoutine=()=>routineViews[page==='history'?historyKeys[historyTab]:page]
function resetRoutines(){
  historyTab=0
  for(const view of Object.values(routineViews))view.reset()
}
function historyHeader(){
  if(!s.health?.enabled&&!s.exercise?.enabled)return heading('History')
  const tab=selectedRoutine()
  const tabs=historyKeys.map((key,i)=>{
    if(i&&!s[key]?.enabled)return ''
    return button('xTab:'+i,i?nav[key]:'Chores','outline','',`aria-pressed="${historyTab===i}"`)
  })
  return heading('History',tab?button('xSession',icon('plus')+tab.recordTitle,'primary'):'')+
    '<div class="actions xTabs">'+tabs.join('')+'</div>'
}
// Only dashboard rendering uses this filter. History, allocation, targets and
// end-of-cycle calculations always see the full data set.
const focused=()=>M.person(s,s.focusMember)?.active?s.focusMember:''
function switcher(focus){
  const choices=[['','Household'],...people()]
  return '<div class="switcher" role="group" aria-label="Dashboard view">'+choices.map(([id,name])=>
    button('focus:'+id,esc(name),id?group(id):'','',`aria-pressed="${focus===id}"`)).join('')+'</div>'
}
function dashboard(){
  const focus=focused()
  let completed=0
  function include(done){
    if(done)completed++
    return !done||s.showCompleted
  }
  function toolbar(date=''){
    const toggle=completed||s.showCompleted?button('completed',(s.showCompleted?'Hide':'Show')+' completed ('+completed+')',
      'completedToggle','',`aria-pressed="${!!s.showCompleted}"`):''
    return `<div class="viewStrip">${focus?date:switcher(focus)}${toggle}</div>`
  }
  return {focus,members:people().filter(([id])=>!focus||id===focus),include,toolbar}
}
function changeView(change,view){
  return commit(change,'',{activity:false,exact:true,view})
}
function render(reset=false){
  const clock=M.clock(s.zone)
  renderedDay=clock.slice(0,10)
  renderedPeriod=page==='health'?periodAt(clock,s.health?.starts).current:''
  const expanded=!reset?$$('.onePeriod details[open]').map(el=>el.className):[]
  scheduleHealthRefresh()
  const opened=$$("details[data-cat][open]").map(el=>el.dataset.cat),scroll=window.scrollY
  const board=$('.board'),left=board?board.scrollLeft:0,top=board?board.scrollTop:0
  const logo=`<div class="brand"><img src="./mark.svg" alt="">Home Rhythm</div>`
  const boardPage=!s.setup&&(page==='board'||!!routineViews[page])
  const focus=boardPage&&focused()
  app.classList.toggle('showBoard',boardPage)
  app.classList.toggle('personal',!!focus)
  if(s.setup){
    app.innerHTML=`<header class="top">${logo}${button('restore',icon('restore')+'Restore backup','quiet')}</header>${setup()}`
  }else{
    const tabs=Object.entries(nav).filter(([id])=>(!focus||historyKeys.includes(id))&&(!routineViews[id]||s[id]?.enabled)).map(([id,name])=>button('page:'+id,(focus?'':icon(id))+`<span>${focus&&id==='board'?'Chores':name}</span>`,page===id?'selected':'','',page===id?'aria-current="page"':'')).join('')
    const banner=s.demo&&!focus?`<aside class="welcome"><div>${icon('leaf',23)}<div><strong>Try the example board</strong><span>Set up your home to start saving your own chores.</span></div></div><div>${button('restore','Restore backup','quiet')}${button('start','Set up my home','setup-btn')}</div></aside>`:''
    app.innerHTML=`<header class="top">${focus?switcher(focus):logo}<nav class="${s.health?.enabled&&s.exercise?.enabled?'sixTabs':''}">${tabs}</nav>${focus?'':button('page:settings',icon('home',18)+`<span>${esc(s.name)}</span>`,'house')}</header>${cloud.badge()}
      <main class="${page}Page ${routineViews[page]?'routinePage boardPage':''}">${banner}${boardPage?(routineViews[page]?.board||boardView)(dashboard()):({library,history:historyPage,settings})[page]()}</main>`
    const selected=$('.switcher [aria-pressed=true]')
    if(selected){
      const strip=selected.parentNode
      strip.scrollLeft=selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2
    }
  }
  for(const name of expanded){
    const details=$('.onePeriod details.'+name)
    if(details)details.open=true
  }
  if($('.board')&&!reset){$('.board').scrollLeft=left;$('.board').scrollTop=top}
  if(s.setup===2&&opened.length){for(const el of $$("details[data-cat]"))el.open=opened.includes(el.dataset.cat);window.scrollTo(0,scroll)}
  if(page==='settings')checkOffline()
  if(reset)window.scrollTo(0,0)
}
let visibleOffset=null,renderedDay='',renderedPeriod=''
const dateLabel=d=>M.validDay(d)?M.weekday(d)+' '+fmt(d,d.slice(0,4)!==M.today(s).slice(0,4)):''
function dayOffset(today){
  const last=Math.floor((M.lengthOf(s.week)-1)/14)*14
  const offset=visibleOffset===null?Math.floor(M.span(s.week.start,today)/14)*14:visibleOffset
  return Math.max(0,Math.min(last,offset))
}
function previewCycle(reset){
  const w={start:s.week.start,reset}
  const count=M.lengthOf(w)
  $('#cyclePreview').textContent=M.validDay(reset)&&reset>M.today(s)
    ?range(w)+' · '+count+(count===1?' day':' days')+'. The following reset is '+dateLabel(M.plus(reset,7))+'.'
    :'Choose a date after today.'
}
function cycleDialog(){
  const today=M.today(s),same=s.week.start===today
  modal('Planning cycle',`<form id="cycle">
    ${field('resetDate','Next reset',s.week.reset,`type="date" required min="${M.plus(today,1)}" max="9999-12-24"`)}
    <small>Resets at 12 am at the start of the selected date in ${esc(s.zone)}. To include Friday, choose Saturday.</small>
    <div class="cyclePreview" id="cyclePreview" aria-live="polite"></div>
    <p>Your allocations and ticks stay in place. Later cycles last seven days. Tap a card name to adjust its target.${s.exercise?.enabled?' Weekly Exercise counts stay fixed. Daily and weekday Exercise plans follow the dates.':''}</p>
    <footer>${button('close','Cancel','quiet')}${submit('Save reset date')}</footer>
  </form><div class="manualStart">${same?'<small>This cycle already starts today. You can start a new one tomorrow.</small>':button('startNow','Start a new cycle today','outline')}</div>`)
  previewCycle(s.week.reset)
}
function confirmCycle(){
  const today=M.today(s)
  modal('Start a new cycle today?',`<p>The current board through ${fmt(M.plus(today,-1),true)} will move to History. Today’s completions stay on the new board. Other chores return to their default allocations and targets.</p>
    <p>Next reset · <strong>${dateLabel(M.plus(today,7))}</strong></p>
    <footer>${button('cycle','Back','outline')}${button('confirmCycle','Start new cycle','primary')}</footer>`)
}
function targetDialog(r){
  const c=get(r.id)
  modal('Adjust target',`<form id="target" data-id="${r.id}">
    <p>${esc(r.name)} · ${r.events.length} already recorded</p>
    ${field('count','Times this cycle',r.n,'type="number" min="1" max="999" required')}
    <small>All completions will be kept. The next cycle uses the usual frequency of ${esc(M.freq(c))}. Use Edit to change the usual frequency.</small>
    <footer>${button('detail:'+r.id,'Back','outline')}${submit('Save target')}</footer>
  </form>`)
}

function resetButton(){
  return button('cycle',icon('calendar',19)+'<span>Next reset <strong>'+dateLabel(s.week.reset)+'</strong></span>'+icon('edit',15),'resetDate','Next reset '+dateLabel(s.week.reset)+'. Change planning cycle')
}
function boardView({focus,include,toolbar}){
  const tools=button('undo',icon('undo'),'outline round','Undo last change',undo?'':'disabled')+addButton()
  const reset=resetButton()
  const title=heading('This cycle',tools,'<span class="dates">'+range(s.week)+'</span>'+reset)
  const lanes=(focus?[focus]:M.columns(s)).map(id=>{
    const assigned=s.week.rows.filter(r=>r.owner===id)
    const rows=assigned.filter(r=>include(M.finished(r,s.week)))
    return `<section class="lane ${group(id)}" data-lane="${id}" aria-label="${esc(destination(id))}">
      <div class="lanehead">${badge(id)}<h2>${esc(destination(id))}</h2><span>${rows.length}</span></div>
      <div class="stack">${rows.map(card).join('')}${!assigned.length&&!focus?button('empty:'+id,icon('plus',17)+(id==='pool'?'Add chore':'Move a chore here'),'empty'):''}</div>${focus&&!rows.length?'<p class="rest">Nothing left on this list</p>':''}</section>`
  }).join('')
  return (focus?'':title)+toolbar('<span class="dates">'+range(s.week)+'</span>')+`<div class="board" aria-label="Cycle chores"><div class="lanes">${lanes}</div></div>`+
    (!focus&&!s.week.rows.length?`<p class="hint">Nothing due this cycle. ${button('page:library','Browse the chore library','text')}</p>`:'')
}
function indicator(r,e,key,caption='',highlight=false,disabled=false){
  const by=e&&(e.member||e.by)
  const name=e?e.helper||label(by):''
  const action=r.activity?(e?'xEvent:'+e.id:'xTick:'+r.id+':'+key):(e?'editEvent:'+e.id:'log:'+r.id+':'+key)
  const title=(e?'Edit completion by '+name:'Record completion')+' · '+r.name+(caption?' · '+caption:'')
  const checked=e?`<span class="check marked ${group(by)}">${icon('tick',16)}</span>`:`<span class="check">${esc(caption)}</span>`
  if(r.kind==='daily'||r.activity&&key!=='now'){
    const day=M.weekday(key)
    const content='<span class="dow">'+day.slice(0,2)+'</span>'+checked+(e?'<span class="markedDate">'+caption+'</span>':'')
    return button(action,content,'indicator dated'+(highlight?' today':''),(e?'Edit completion by '+name:'Record completion')+' · '+r.name+' · '+day+' '+fmt(key,true),disabled?'disabled':'')
  }
  return button(action,checked,'indicator '+(highlight?'today':''),title,disabled?'disabled':'')
}
function checksFor(r){
  const today=M.today(s),daily=r.kind==='daily',multiple=r.kind==='weekly'
  let checks=''
  if(daily){
    const total=M.lengthOf(s.week),offset=dayOffset(today)
    const records=new Map(r.events.map(e=>[e.when.slice(0,10),e]))
    checks=M.days(s.week,offset,14).map(d=>indicator(r,records.get(d),d,String(+d.slice(8)),d===today,d>today)).join('')
    if(total>14){
      const prev=button('dates:'+r.id+':'+(offset-14),'‹','round','Previous dates',offset?'':'disabled')
      const next=button('dates:'+r.id+':'+(offset+14),'›','round','Later dates',offset+14<total?'':'disabled')
      checks+='<div class="datePager">'+prev+fmt(M.plus(s.week.start,offset))+' – '+fmt(M.plus(s.week.start,Math.min(total,offset+14)-1))+next+'</div>'
    }
  }else if(multiple){
    const n=Math.max(r.n,r.events.length)
    for(let i=0;i<n;i++)checks+=indicator(r,r.events.find(e=>e.slot===i),String(i),String(i+1))
    checks+=button('log:'+r.id+':now',icon('plus',17),'extra','Add another occurrence of '+r.name)
  }
  return checks
}
function card(r){
  const done=M.finished(r,s.week),count=M.streak(s,r.id),daily=r.kind==='daily'
  const multiple=daily||r.kind==='weekly'
  const time=s.showTime&&r.minutes?`<span>${icon('time',14)}${r.minutes} min</span>`:''
  const checks=checksFor(r)
  const defer=count?`<span>${icon('later',14)}Deferred ${count===1?'once':count===2?'twice':count+' cycles'}</span>`:''
  const repeat=multiple?`<span>${daily?'Daily':r.n+'× this cycle'}</span>`:''
  const sub=[repeat,time,defer,r.again||(r.pinned&&!r.events.length&&M.due(s,get(r.id))>=s.week.reset)?'Due '+fmt(M.due(s,get(r.id))):''].filter(Boolean).join('')
  return `<article data-id="${r.id}" class="card ${done?'done':''} ${multiple?'multi':''}">
    <div class="line">${multiple?'':indicator(r,done?r.events[r.events.length-1]:null,'now')}
    ${button('detail:'+r.id,`<strong>${esc(r.name)}</strong>${sub?'<small>'+sub+'</small>':''}`,'cardname')}
    ${button('move:'+r.id,icon('grip',21),'grip','Move '+r.name)}</div>
    ${multiple?`<div class="checks ${daily?'daily':''}">${checks}</div>`:''}
  </article>`
}
function visiblePeers(r){
  return s.week.rows.filter(a=>a.owner===r.owner&&(s.showCompleted||!M.finished(a,s.week)))
}
function chooser(r){
  const peers=visiblePeers(r),i=peers.indexOf(r)
  modal('Move '+r.name,`<div class="choices">${M.columns(s).map(id=>button('place:'+r.id+':'+id,badge(id)+esc(destination(id))+(r.owner===id?icon('tick'):''),'choice')).join('')}</div>
    <div class="actions">${button('shift:'+r.id+':-1',icon('up')+'Move up','outline','',i?'':'disabled')}${button('shift:'+r.id+':1',icon('down')+'Move down','outline','',i<peers.length-1?'':'disabled')}</div>`)
}
function place(id,owner,before){
  const r=current(id)
  if(!r)return
  const msg=r.owner===owner?'Order updated':'Moved to '+destination(owner)
  return commit(()=>M.move(s,id,owner,before),msg,{undo:true})
}


const eventBy=id=>M.events(s).find(x=>x.event.id===id)
function log(r,key){
  const now=M.clock(s.zone),when=r.kind==='daily'?key+now.slice(10):now,slot=Number(key)
  if(!M.active(s).some(m=>m.id===r.owner))return completion(r,when,null,s.week,slot)
  const opts={undo:true}
  return commit(()=>{
    const e=M.record(s,s.week,r,{by:r.owner,when,slot})
    opts.edit='editEvent:'+e.id
  },'Completed by '+label(r.owner),opts)
}
function completion(r,when,e,w=s.week,slot){
  const by=e?e.by:r.owner
  const choices=people()
  if(e&&M.person(s,e.by)&&!M.person(s,e.by).active)choices.push([e.by,label(e.by)+' (inactive)'])
  const dateMax=[M.lastDay(w),M.today(s)].sort()[0]
  modal(r.name,`<form id="completion" data-slot="${slot}" data-id="${r.id}" data-event="${e?e.id:''}">
    <fieldset><legend>Who completed it?</legend><div class="people">${[...choices,['other','Other']].map(([id,name])=>
      `<label><input type="radio" name="by" value="${id}" ${id===by?'checked':''} required><span>${badge(id)}${esc(name)}</span></label>`).join('')}</div></fieldset>
    <div id="helper" ${by!=='other'?'hidden':''}>${field('helper','Helper’s name (optional)',e?e.helper:'','maxlength="80"')}</div>
    <div class="two">${field('date','Date',when.slice(0,10),`type="date" required min="${w.start}" max="${dateMax}"`)}${field('time','Time',when.slice(11),'type="time" required')}</div>
    <small>${esc(e?e.zone:s.zone)} · Responsible at ${e?'completion':'present'} · ${esc(e?e.ownerName:label(r.owner))}</small>
    <footer>${e?button('remove:'+e.id,'Remove record','danger'):''}${submit(e?'Save changes':'Mark complete')}</footer>
  </form>`)
}
function saveCompletion(f,data){
  const old=f.dataset.event&&eventBy(f.dataset.event)
  const w=old?old.w:s.week,r=old?old.r:current(f.dataset.id)
  return commit(()=>M.record(s,w,r,{by:data.by,helper:data.helper,when:data.date+'T'+data.time,id:f.dataset.event,slot:Number(f.dataset.slot)}),old?'Completion updated':'Completed by '+(data.helper&&data.by==='other'?data.helper:label(data.by)),{undo:true,all:w!==s.week,activity:w===s.week})
}
function nextDue(c){
  const r=current(c.id)
  if(c.status!=='active')return 'Paused'
  if(c.kind==='daily'||c.kind==='weekly'){
    if(r&&M.finished(r,s.week))return fmt(s.week.reset,true)
    if(!r)return fmt(c.due,true)
    if(c.kind==='weekly')return 'This cycle'
    const marked=new Set(r.events.map(e=>e.when.slice(0,10)))
    let d=s.week.start
    while(marked.has(d))d=M.plus(d,1)
    return fmt(d,true)
  }
  const d=M.due(s,c)
  return d?fmt(d,true):'Complete'
}
function activityLine({event:e}){
  const name=e.helper||e.who||label(e.by)
  return button('editEvent:'+e.id,badge(e.by)+`<div><strong>${esc(e.rule.name)}</strong>
    <small>${esc(name)} · ${fmt(e.when.slice(0,10),true)}, ${esc(e.when.slice(11))}${e.rule.minutes?' · '+e.rule.minutes+' min':''}</small>
    <small>${esc(M.freq(e.rule))} · Assigned to ${esc(e.ownerName)}</small></div>`+icon('edit',17),'item')
}
function deferrals(id){
  const results=[]
  for(const w of s.archives)for(const r of w.rows)if((!id||id===r.id)&&r.deferred)results.push({w,r})
  return results
}
function defLine({r}){
  return button('detail:'+r.id,badge('later')+`<div><strong>${esc(r.name)}</strong><small>${fmt(r.deferred.date,true)} · ${r.deferred.reason}</small>
    <small>${esc(M.freq(r))} · ${r.events.length} complete · ${r.deferred.outstanding} outstanding</small></div>`,'item')
}
function detail(c){
  const r=current(c.id),history=M.events(s,c.id),defs=deferrals(c.id)
  const details=[['Category',c.category],['Frequency',M.freq(c)],['Time per occurrence',c.minutes?c.minutes+' min':'Unspecified'],
    ['Responsible',r?destination(r.owner):'Off the board'],['Default',destination(c.owner)],['Last completed',fmt(M.latest(s,c.id),true)],
    ['Next due',nextDue(c)],['Created',fmt(c.created,true)],['Status',statusText(c)]]
  const info=details.map(([key,val])=>`<dt>${key}</dt><dd>${esc(val)}</dd>`).join('')
  modal(c.name,`<div class="actions">${button('edit:'+c.id,icon('edit')+'Edit','primary')}
    ${r?button('move:'+c.id,icon('move')+'Move','outline'):c.kind==='once'&&history.length?'':button('bring:'+c.id,'Bring forward','outline')}
    ${button('duplicate:'+c.id,'Duplicate','outline')}</div>
    ${c.description?`<p class="notes">${esc(c.description)}</p>`:''}
    ${r&&['daily','weekly'].includes(r.kind)?'<h3>This cycle</h3><div class="checks expanded '+(r.kind==='daily'?'daily':'')+'">'+checksFor(r)+'</div>':''}
    ${r&&r.kind==='weekly'?button('target:'+r.id,'Adjust target · '+r.n+' this cycle','outline'):''}
    <dl>${info}</dl>${r&&r.kind!==c.kind?'<p>New frequency starts at the next reset.</p>':''}
    <h3>Notes</h3><p class="notes">${esc(c.notes||'No notes yet.')}</p>
    <details open><summary>Completions (${history.length})</summary>${history.slice(0,10).map(activityLine).join('')||'<p>No completions recorded.</p>'}
      ${history.length>10?`<details><summary>Earlier completions</summary>${history.slice(10).map(activityLine).join('')}</details>`:''}</details>
    <details><summary>Deferrals (${defs.length}) · ${M.streak(s,c.id)} consecutive</summary>${defs.map(defLine).join('')||'<p>No deferrals recorded.</p>'}</details>
    <footer>${c.status!=='archived'?button('status:'+c.id+':archived','Archive','quiet'):''}
    ${button('status:'+c.id+':'+(c.status==='active'?'inactive':'active'),c.status==='active'?'Deactivate':'Activate','outline')}</footer>`)
}
const statusText=c=>c.status==='active'&&c.kind==='once'&&M.latest(s,c.id)?'Completed':c.status[0].toUpperCase()+c.status.slice(1)
// An existing card keeps its current column, even when Add chore was opened
// from a different column. Bringing a future chore forward uses its default.
function matchAction(c){
  if(c.status==='inactive')return 'Activate'
  if(c.status==='archived')return 'Reactivate'
  if(s.setup)return 'Edit'
  if(current(c.id))return 'Locate'
  return statusText(c)==='Completed'?'View':'Bring forward'
}
function matchInfo(c){
  const r=current(c.id),status=statusText(c)
  const where=r?destination(r.owner):!s.setup&&status==='Active'?'Not due · '+nextDue(c):''
  return `<div><strong>${esc(c.name)}</strong><small>${esc(M.freq(c))} · ${esc(status)}${where?' · '+esc(where):''}</small></div>`
}
function suggest(f,limit=3){
  const results=f.querySelector('.choreMatches')
  const matches=f.searchChores(f.elements.name.value)
  results.hidden=!matches.length
  results.innerHTML=matches.length?'<strong>In your library</strong>'+matches.slice(0,limit).map(({chore:c})=>{
    const action=matchAction(c)
    const info=button('inspectMatch:'+c.id,matchInfo(c),'item')
    const use=button('useMatch:'+c.id,action,'text',action+' '+c.name)
    return `<div class="librow">${info}${use}</div>`
  }).join('')+(matches.length>limit?button('moreMatches:'+(limit+5),'Show more','text'):''):''
}
function locate(id){
  close()
  if(page!=='board'){page='board';render(true)}
  const card=$$('.board .card').find(el=>el.dataset.id===id)
  if(!card)return detail(get(id))
  card.classList.add('located')
  $('.cardname',card).focus({preventScroll:true})
  card.scrollIntoView({block:'center',inline:'center'})
}
function useMatch(c){
  if(c.status!=='active'){
    const message=c.status==='archived'?'Chore reactivated':'Chore activated'
    return commit(()=>{c.status='active'},message,{undo:!s.setup})
  }
  if(s.setup)return editor(c)
  if(current(c.id))return locate(c.id)
  if(statusText(c)==='Completed')return detail(c)
  return commit(()=>M.bring(s,c),'Added to this cycle',{undo:true}).then(()=>{
    if(overlay.hidden&&current(c.id))locate(c.id)
  })
}
// Keep the actual form, including notes, open sections and unsaved choices,
// so looking at a suggestion or declining the warning doesn't lose the draft.
function withDraft(open){
  const original=$('section',overlay),scroll=original.scrollTop,focus=document.activeElement
  open()
  const back=document.createElement('button')
  back.type='button';back.className='text';back.textContent='Back to new chore'
  $('header',overlay).after(back)
  back.onclick=()=>{
    overlay.replaceChildren(original)
    original.scrollTop=scroll
    focus.focus({preventScroll:true})
  }
}
function confirmDuplicate(c,f,d){
  const effect={
    Activate:'Activate this chore with its saved settings.',
    Reactivate:'Reactivate this chore with its saved settings.',
    Locate:'Show this card on the board in its current column.',
    'Bring forward':'Bring this chore forward into the current cycle.',
    View:'View the completed chore and its history.',
    Edit:'Open this chore for editing.'
  }[matchAction(c)]
  withDraft(()=>modal('Similar chore found',`<p>This chore may already exist in your library. Would you like to use the existing chore instead?</p>
    <div class="matchPreview">${matchInfo(c)}<small>${effect}</small></div>
    <footer>${button('useMatch:'+c.id,'Use existing chore','primary')}
    <button type="button" class="outline" id="createAnyway">Create new anyway</button></footer>`))
  $('#createAnyway').onclick=()=>saveChore(f,d,true)
}

function editor(source,duplicate=false,placeIn=''){
  const d=M.today(s)
  const c=source?{...source}:{name:'',category:'General',kind:'interval',n:1,unit:'week',minutes:null,due:d,owner:'pool',status:'active',description:'',notes:''}
  if(duplicate){c.name+=' (copy)';c.status='active';c.due=d}
  if(s.setup)c.status='active'
  modal(!source?'Add chore':duplicate?'Duplicate chore':'Edit chore',`<form id="editor" data-place="${esc(placeIn)}" data-id="${source&&!duplicate?source.id:''}">
    ${field('name','Chore name',c.name,'required maxlength="120" autocomplete="off"')}
    ${!source||duplicate?'<div class="choreMatches" aria-live="polite" hidden></div>':''}
    ${field('category','Category',c.category,'list="categories" required maxlength="90"')}
    <datalist id="categories">${options(allCategories().map(x=>[x,x]))}</datalist>
    ${select('kind','Frequency',[['daily','Daily'],['weekly','Times per cycle'],['interval','Every few days, weeks or months'],['once','One-off']],c.kind)}
    <div id="repeat" class="two">${field('n','Every',c.n,'type="number" min="1" max="999" required')}
    ${select('unit','Unit',[['day','Days'],['week','Weeks'],['month','Months']],c.unit)}</div>
    <div class="two">${field('due','Initial due date',c.due,'type="date" min="1900-01-01" max="9999-12-31" required')}
    ${field('minutes','Minutes (optional)',c.minutes,'type="number" min="1" max="10080"')}</div>
    ${select('owner','Default responsibility',M.responsibilities(s).map(id=>[id,destination(id)]),c.owner)}
    ${source&&!duplicate&&current(source.id)?'<small>A new default applies at the next reset. Use Move to change this cycle’s allocation. Changing frequency type after a completion also takes effect at the next reset.</small>':''}
    ${s.setup?'':select('status','Status',[['active','Active'],['inactive','Inactive'],['archived','Archived']],c.status)}
    <details ${c.notes||c.description?'open':''}><summary>Description and notes</summary>
    <label>Description<textarea name="description" rows="2">${esc(c.description)}</textarea></label>
    <label>Notes<textarea name="notes" rows="3">${esc(c.notes)}</textarea></label></details>
    <footer>${submit(!source||duplicate?'Add chore':'Save chore')}</footer></form>`)
  repeatFields()
  if(!source||duplicate){
    const f=$('#editor')
    f.searchChores=choreSearch(s.chores)
    if(c.name)suggest(f)
  }
}
function repeatFields(){
  const f=$('#editor'),kind=f.elements.kind.value
  $('#repeat').hidden=!['weekly','interval'].includes(kind)
  f.elements.n.disabled=$('#repeat').hidden
  f.elements.unit.parentElement.hidden=kind!=='interval'
  f.elements.n.parentElement.firstChild.textContent=kind==='weekly'?'Times per cycle':'Every'
}
function saveChore(f,d,confirmed=false){
  const c=get(f.dataset.id)
  if(!d.name.trim()||!d.category.trim())return toast('Enter a name and category.')
  if(!c&&!confirmed){
    const match=choreSearch(s.chores)(d.name).find(m=>m.duplicate)
    if(match)return confirmDuplicate(match.chore,f,d)
  }
  const next={...d,name:d.name.trim(),category:d.category.trim(),status:d.status||'active',minutes:+d.minutes||null,n:+d.n||1}
  return commit(()=>{
    if(c){
      const r=current(c.id)
      if(r&&r.cycleTarget&&c.n!==next.n&&next.kind==='weekly')delete r.cycleTarget
      Object.assign(c,next)
    }
    else {
      const newChore={...next,id:M.uid(),created:M.today(s)}
      s.chores.unshift(newChore)
      if(f.dataset.place&&!s.setup){
        M.sync(s)
        if(current(newChore.id))M.move(s,newChore.id,f.dataset.place)
      }
    }
  },c?'Chore saved':'Chore added',{undo:!s.setup})
}
function allCategories(){return [...new Set([...categories,'General',...s.chores.map(c=>c.category)])]}
function library(){
  return heading('Chore library',addButton())+`<div class="filters">
    <label class="search">${icon('search')}<input id="query" type="search" aria-label="Search chores" placeholder="Search chores" value="${esc(query)}"></label>
    <select id="filter" aria-label="Filter by status">${options([['all','All statuses'],['active','Active'],['inactive','Inactive'],['archived','Archived'],['due','On the board'],['completed','Completed one-offs']],filter)}</select>
    <select id="category" aria-label="Filter by category">${options([['','All categories'],...allCategories().map(x=>[x,x])],category)}</select></div>
    <div id="results">${results()}</div>`
}
function results(){
  const list=s.chores.filter(c=>(!category||category===c.category)&&
    (filter==='all'||filter==='due'&&current(c.id)||filter===c.status||filter==='completed'&&statusText(c)==='Completed')&&
    (c.name+' '+c.category+' '+c.notes+' '+c.description).toLowerCase().includes(query.trim().toLowerCase()))
  const groups=[...new Set(list.map(c=>c.category))]
  return groups.map(cat=>`<section class="panel"><h2>${esc(cat)}</h2>${list.filter(c=>c.category===cat).map(c=>`<div class="librow">
    ${button('detail:'+c.id,`<div><strong>${esc(c.name)}</strong><small>${M.freq(c)}${c.minutes?' · '+c.minutes+' min':''} · ${statusText(c)}${c.status==='active'&&statusText(c)!=='Completed'?' · Due '+esc(nextDue(c)):''}</small></div>`,'item')}
    ${button('edit:'+c.id,icon('edit',18),'round','Edit '+c.name)}
    ${button('status:'+c.id+':'+(c.status==='active'?'inactive':'active'),`<span></span>`,'switch '+(c.status==='active'?'on':''),(c.status==='active'?'Deactivate ':'Activate ')+c.name,'role="switch" aria-checked="'+(c.status==='active')+'"')}</div>`).join('')}</section>`).join('')||'<p>No matching chores.</p>'
}
function estimate({count,minutes,missing}){
  if(!count)return '–'
  if(count===missing)return 'Unknown'
  return [minutes>=60?Math.floor(minutes/60)+' h':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ')
}
function shareBar(amount,total,label){
  return `<span class="shareMetric"><span>${label}</span><progress aria-hidden="true" max="${total||1}" value="${amount}"></progress></span>`
}
function shareRow(p,totals){
  const person=M.person(s,p.id)
  const name=destination(p.id)+(person&&!person.active?' (inactive)':'')
  const label=`<span class="shareName">${badge(p.id)}<span>${esc(name)}</span></span>`
  const cells=label+shareBar(p.count,totals.count,p.count)+shareBar(p.minutes,totals.minutes,estimate(p))
  const cls='shareRow '+group(p.id)
  if(!p.count)return `<div class="${cls} shareGrid">${cells}</div>`
  return `<details class="${cls}"><summary class="shareGrid">${cells}</summary>
    <ul>${p.items.map(i=>`<li><span>${i.count} × ${esc(i.name)}</span><span>${estimate(i)}</span></li>`).join('')}</ul>
    ${p.missing?`<small>${p.missing} of ${p.count} without a time estimate</small>`:''}</details>`
}
function sharePanel(title,totals,completed){
  const unit=completed?'completion':'occurrence'
  const amount=totals.count+' '+unit+(totals.count===1?'':'s')
  const duration=totals.minutes?' · '+estimate(totals)+' estimated':''
  const missing=totals.missing?`<small class="missingTime">${totals.missing} of ${totals.count} without a time estimate</small>`:''
  return `<section class="panel sharePanel"><h2>${title}</h2>
    ${totals.count?`<p>${amount}${duration}</p>${missing}
      <div class="shareGrid shareHead"><span>${completed?'Completed by':'Allocated to'}</span><span>Count</span><span>Est. time</span></div>
      ${totals.rows.map(p=>shareRow(p,totals)).join('')}`:`<p>${completed?'No completions recorded for this period.':'Nothing left on the active board.'}</p>`}</section>`
}
function distributionView(){
  const {completed,remaining,setAside}=distribution(s,distributionPeriod)
  return `<div class="sharePanels">${sharePanel('Completed',completed,true)}
    ${remaining?sharePanel('Still planned',remaining,false):''}</div>
    ${setAside?`<small>${setAside} set aside in “Not this cycle” and excluded from the plan.</small>`:''}
    <small class="shareNote">Tap a name to see the chores. Each bar shows a share of the column total. Time uses saved estimates. These figures leave out unrecorded work and can’t measure effort or fairness.</small>`
}

function historyPage(){
  if(selectedRoutine())return historyHeader()+selectedRoutine().historyView()
  const weeks=[s.week,...s.archives]
  const showShares=historyMode==='distribution'
  const cycles=showShares
    ?[['current','This cycle · '+range(s.week)],['','All cycles'],...s.archives.map(w=>[w.start,range(w)])]
    :[['','All cycles'],...weeks.map(w=>[w.start,range(w)+(!w.activity?' · No activity':'')])]
  const controls=`<div class="filters"><select id="historyMode" aria-label="History view">${options([['events','Completions'],['distribution','Chore distribution'],['deferrals','Deferrals'],['weeks','Planning cycles']],historyMode)}</select>
  <select id="period" aria-label="Cycle">${options(cycles,showShares?distributionPeriod:period)}</select>
  ${historyMode==='events'?`<select id="who" aria-label="Completed by">${options([['','Everyone'],...s.members.map(m=>[m.id,displayName(m)+(m.active?'':' (inactive)')]),['other','Other']],who)}</select>`:''}</div>`
  if(showShares)return historyHeader()+controls+distributionView()
  const match=w=>!period||w.start===period
  let content
  if(historyMode==='weeks'){
    content=weeks.filter(match).map(w=>`<details class="panel" ${period||w===s.week?'open':''}><summary>${range(w)} · ${!w.activity?'No recorded activity':w===s.week?'Current':'Archived'}</summary>
      ${w.rows.map(r=>`<div class="item"><div><strong>${esc(r.name)}</strong><small>${esc(destination(r.completedOwner||r.owner))} · ${M.freq(r)}${r.minutes?' · '+r.minutes+' min':''}</small>
      <small>${r.events.length} recorded of ${M.target(r,w)}${r.outside?' · Due later':r.deferred?' · '+r.deferred.reason+' · '+r.deferred.outstanding+' outstanding':r.retired?' · Paused':''}</small></div></div>`).join('')||'<p>No chores due.</p>'}
      </details>`).join('')
  }else{
    const records=historyMode==='events'?M.events(s).filter(x=>match(x.w)&&(!who||x.event.by===who)):deferrals().filter(x=>match(x.w))
    content=`<section class="panel">${records.slice(0,historyLimit).map(historyMode==='events'?activityLine:defLine).join('')||'<p>No matching records.</p>'}
      ${records.length>historyLimit?button('more','Show more','outline'):''}</section>`
  }
  return historyHeader()+controls+content
}

function otherPreference(){
  return `<div class="otherPref"><label class="inline"><input type="checkbox" name="showOther" ${s.showOther!==false?'checked':''} aria-describedby="otherHelp">Show Other column</label>
    <small id="otherHelp">Display a separate column for chores completed by friends, relatives, visitors or external helpers.</small>
    <small class="otherWarning" hidden>Hiding this column returns its cards to Unallocated and clears its default assignments. Completions stay in History.</small></div>`
}
function setup(){
  if(s.setup===1)return `<main class="onboard"><p class="eyebrow">Step 1 of 2</p><h1>Who’s at home?</h1>
    <p>Give your household a name and add the people who share this board. You can make changes later.</p>
    <form id="family" class="panel">${field('name','Household name',s.name,'required maxlength="60" placeholder="Our home"')}
    <h3>Household members</h3><div id="members">${(s.members.length?s.members:[{name:'',colour:0,id:M.uid()}]).map(memberInputs).join('')}</div>
    ${button('newPerson',icon('plus')+'Add another person','text')}
    ${otherPreference()}
    <footer>${submit('Choose chores')}</footer></form></main>`
  const selected=s.chores.filter(c=>c.status==='active').length
  return `<main class="onboard"><p class="eyebrow">Step 2 of 2</p><h1>Choose your chores</h1>
    <p>Pick a whole category or just the chores you need. Tap a name to adjust the frequency, minutes or default responsibility.</p>
    <div class="setupbar">${button('back','Back','quiet')}${addButton()}${button('finish','Open board ('+selected+')','primary')}</div>
    ${allCategories().map(cat=>{
      const items=s.chores.filter(c=>c.category===cat)
      if(!items.length)return ''
      const count=items.filter(c=>c.status==='active').length
      return `<details class="panel" data-cat="${esc(cat)}"><summary>${esc(cat)} <small>${count} / ${items.length}</small></summary>
      ${button('bulk:'+items[0].id,count===items.length?'Clear category':'Select category','text')}
      ${items.map(c=>`<div class="librow"><label class="tickbox"><input type="checkbox" data-pick="${c.id}" aria-label="Select ${esc(c.name)}" ${c.status==='active'?'checked':''}></label>
      ${button('edit:'+c.id,`<div><strong>${esc(c.name)}</strong><small>${M.freq(c)}${c.minutes?' · '+c.minutes+' min':''}</small></div>`+icon('edit',17),'item')}</div>`).join('')}</details>`
    }).join('')}</main>`
}
function memberInputs(m){
  return `<div class="member" data-member="${m.id}"><input name="person" aria-label="Person’s name" required maxlength="40" placeholder="First name" value="${esc(m.name)}">
    <select aria-label="Colour" name="colour" class="tint c${m.colour}">${options(colours.map((c,i)=>[i,c]),m.colour)}</select>${button('dropPerson',icon('close'),'round','Remove person')}</div>`
}
function family(f,data){
  const members=$$('.member',f).map(a=>({id:a.dataset.member,name:$('input',a).value.trim(),colour:+$('select',a).value,active:true}))
  if(!data.name.trim()||!members.length||members.some(p=>!p.name))return toast('Please enter a household name and at least one person.')
  if(members.some(m=>M.reservedName(m.name)))return toast('Other is reserved for external helpers. Choose a different name.')
  if(new Set(members.map(p=>p.name.toLowerCase())).size!==members.length)return toast('Use distinct names to tell people apart.')
  return commit(()=>{
    s.name=data.name.trim();s.members=members;s.setup=2
    M.setOther(s,!!data.showOther)
    for(const c of s.chores)if(!M.columns(s).includes(c.owner))c.owner='pool'
    window.scrollTo(0,0)
  })
}
const planner=printPlanner({state:()=>s,modal,button,select,esc,submit,toast})
function healthHours(){
  const starts=s.health?.starts||defaultStarts
  return `<details id="healthHours" ${s.health?.enabled?'':'hidden'}><summary>Personal Health display times</summary>
    <small>Auto uses these start times in your household time zone. Evening continues until morning. These filters leave routine schedules and records unchanged.</small>
    <fieldset class="periodTimes" ${s.health?.enabled?'':'disabled'}>${['Morning','Lunch','Evening'].map((label,i)=>
      field('period'+i,label+' starts',starts[i],'type="time" required')).join('')}</fieldset></details>`
}
const cloud=cloudUI({button,field,esc,modal,close,toast,state:()=>s,backup,
  available:()=>!busy&&!drag&&overlay.hidden&&!$('#prefs[data-edited]'),
  async apply(persist){
    busy=true
    try{
      const next=await persist()
      if(next){
        s=next
        undo=null
        notice.hidden=true
        if(routineViews[page]&&!s[page]?.enabled)home()
        if(page==='history'&&!s[historyKeys[historyTab]]?.enabled)resetRoutines()
        render()
      }
      return true
    }finally{busy=false}
  }
})
function settings(){
  const active=M.active(s),inactive=s.members.filter(m=>!m.active)
  const zones=Intl.supportedValuesOf?Intl.supportedValuesOf('timeZone'):['Australia/Melbourne','Australia/Sydney','Australia/Perth','Australia/Brisbane','Australia/Adelaide','Australia/Darwin','Australia/Hobart','Pacific/Auckland']
  return heading('Settings',button('planOpen',icon('calendar')+'Print plan','outline'))+`<div class="settingsGrid"><div><section class="panel"><h2>Household</h2>
    <form id="prefs">${field('name','Household name',s.name,'required maxlength="60"')}
      ${field('zone','Time zone',s.zone,'required list="zones"')}<datalist id="zones">${options([...zones,'UTC'].map(z=>[z,z]))}</datalist>
      <small>Resets happen at the start of the selected date (12 am) in this time zone. Tap Next reset on the board to change it.</small>
      <label class="inline"><input type="checkbox" name="showTime" ${s.showTime?'checked':''}>Show minutes on cards</label>
      ${otherPreference()}
      <div class="otherPref"><label class="inline"><input type="checkbox" name="exercise" ${s.exercise?.enabled?'checked':''}>Show Exercise</label>
        <small>Plan movement together or individually. Hiding Exercise keeps your plans and history.</small></div>
      <div class="otherPref"><label class="inline"><input type="checkbox" name="health" ${s.health?.enabled?'checked':''}>Show Health</label>
        <small>Choose personal routines and set your own targets. Hiding Health keeps your plans and history.</small></div>
      ${healthHours()}
      ${submit('Save settings')}</form></section>
    <section class="panel"><h2>People</h2>${active.map((m,i)=>`<div class="librow">
      ${button('person:'+m.id,badge(m.id)+esc(displayName(m))+icon('edit',16),'item')}
      ${button('order:'+m.id+':-1',icon('up'),'round','Move '+m.name+' up',i?'':'disabled')}
      ${button('order:'+m.id+':1',icon('down'),'round','Move '+m.name+' down',i<active.length-1?'':'disabled')}</div>`).join('')}
      ${button('person',icon('plus')+'Add person','text')}
      ${inactive.length?`<details class="inactive"><summary>Inactive members (${inactive.length})</summary>
        ${inactive.map(m=>`<div class="librow">${button('person:'+m.id,badge(m.id)+esc(displayName(m))+icon('edit',16),'item')}
          ${button('reactivate:'+m.id,'Reactivate','text','Reactivate '+m.name)}</div>`).join('')}</details>`:''}</section></div>
    <div>${cloud.panel()}<section class="panel"><h2>Data and backups</h2>
      <p>${s.demo?'This example resets on reload. Set up your home to save changes.':'Your household lives in this browser on this device. Clearing site data, losing the tablet or changing web addresses can leave you without your records.'}</p>
      <p>Save a backup regularly. The file includes your full history and is unencrypted. Keep it private. ${cloud.active()?'Disconnect to restore a backup to the separate local board.':'Restoring replaces all current data.'}</p>
      <div class="actions">${s.demo?'':button('backup',icon('save')+'Save backup','primary')}${cloud.active()?'':button('restore',icon('restore')+'Restore backup','outline')}</div>
    </section><section class="panel"><h2>Using Home Rhythm</h2>
      <p id="cacheState" role="status">Offline files not confirmed. Keep this page open while online.</p>
      <p>On an Android tablet, open the browser menu and choose Install and create shortcut, Add to Home screen or Install app. Landscape gives you the most room.</p>
      ${installPrompt?button('install','Install app','primary'):''}
      <p>Drag the six dots to move a card, or tap them to pick a column. Tap a tick to correct a record. A named person’s tick saves straight away. Use Edit to change who did it.</p>
      ${s.exercise?.enabled?'<p>In Exercise, tap a circle to record a session or the + on a card to record together. Tap the name to edit, pause or copy the plan.</p>':''}
      <p>Move a chore to Not this cycle to defer it. Only cycles with recorded changes count towards deferrals.</p>
      ${s.exercise?.enabled?'<p>Weekly Exercise counts stay the same in short or long cycles. Tap a plan name and choose Adjust target for this cycle only. Daily and weekday plans follow the actual dates.</p>':''}
      ${s.health?.enabled?'<p>Health starts fresh at midnight in your household time zone. Hidden plans are still visible in History and backups.</p>':''}
      <small>Home Rhythm · Version ${esc($('meta[name="application-version"]').content)}</small>
    </section></div></div>`
}
function editMember(m,reactivate=false){
  const id=m?m.id:'',colour=m?m.colour:s.members.length%8
  const last=m&&m.active&&M.active(s).length===1
  modal(reactivate?'Reactivate member':m?'Edit person':'Add person',`<form id="person" data-id="${id}" data-reactivate="${reactivate}">
    ${field('name','Name',m?m.name:'','required maxlength="40"')}
    ${m&&M.reservedName(m.name)?'<small>This is a household member. The built-in Other column is separate. Choose a different name to save changes.</small>':''}
    ${select('colour','Colour',colours.map((c,i)=>[i,c]),colour,'class="tint c'+colour+'"')}
    <footer>${submit(reactivate?'Reactivate member':'Save person')}</footer>
    ${m&&m.active?`<div class="membership">${button('askRemove:'+id,'Remove from household','danger','',last?'disabled':'')}
      ${last?'<small>Keep at least one active household member. Add or reactivate someone first.</small>':''}</div>`:''}
    </form>`)
}
function confirmRemoval(m){
  if(!m||!m.active||M.active(s).length===1)return toast('Keep at least one active household member.')
  modal('Remove '+m.name+' from the household?',`<p>Current cards will move to Unallocated and default assignments will be cleared. All ticks and history will stay saved.</p>
    <p>You can reactivate ${esc(m.name)} under Inactive members.</p>
    ${M.reservedName(m.name)?'<p>The built-in Other column will be unchanged.</p>':''}
    <footer>${button('close','Cancel','outline')}${button('removeMember:'+m.id,'Remove from household','confirmRemoval')}</footer>`)
}
function savePerson(f,d){
  const reactivate=f.dataset.reactivate==='true'
  return commit(()=>M.saveMember(s,f.dataset.id,d.name,+d.colour,reactivate),
    reactivate?'Member reactivated':'Person saved',{undo:true,activity:false})
}
function savePrefs(d){
  try{M.clock(d.zone.trim())}catch{return toast('Choose a valid time zone such as Australia/Melbourne.')}
  if(!d.name.trim())return toast('Enter a household name.')
  const starts=[d.period0,d.period1,d.period2]
  if(d.health&&!validStarts(starts)){
    $('#healthHours').open=true
    return toast('Choose increasing start times for morning, lunch and evening.')
  }
  const next=M.clock(d.zone.trim()).slice(0,10)
  if(next<s.week.start)return toast('This time zone is still in the previous cycle. Try again after the cycle starts there.')
  return commit(()=>{
    s.name=d.name.trim();s.zone=d.zone.trim();s.showTime=!!d.showTime
    M.roll(s)
    M.setOther(s,!!d.showOther)
    for(const t of M.trackers())if(!!s[t.key]?.enabled!==!!d[t.key])t.enable(s,!!d[t.key])
    if(d.health&&(s.health.starts||starts.some((t,i)=>t!==defaultStarts[i])))s.health.starts=starts
    if(!s[historyKeys[historyTab]]?.enabled)historyTab=0
  },'Settings saved',{all:next>=s.week.reset,activity:false})
}
async function backup(override=null,label='Home-Rhythm'){
  busy=true
  try{
    const {state,stale}=override?{state:override}:await DB.backupSnapshot()
    const link=document.createElement('a')
    link.download=label+'-'+M.today(state)+'.json'
    link.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}))
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    if(stale)toast('Backup includes newer changes from another tab. Reload to see them.',button('reload','Reload'))
    if(!stale)return state
  }catch{
    toast('Could not create a backup. Check device storage and try again.')
  }finally{busy=false}
}
function backupSummary(data){
  const weeks=[data.week,...data.archives]
  const count=rows=>weeks.reduce((n,w)=>n+rows(w).reduce((sum,r)=>sum+r.events.length,0),0)
  const info={
    'Household':data.name,
    'Open cycle':range(data.week),
    'Members':data.members.length,
    'Library chores':data.chores.length,
    'Archived cycles':data.archives.length,
    'Chore completions':count(w=>w.rows)
  }
  for(const t of M.trackers()){
    if(data[t.key])info[t.key==='health'?'Health records':'Exercise sessions']=count(w=>t.rows(w))
  }
  return info
}
function restorePreview(data){
  const here=s.demo||s.setup?null:backupSummary(s)
  const file=backupSummary(data)
  const rows=Object.keys({...file,...here})
  const warnings=[]
  if(here){
    if(s.name!==data.name)warnings.push('The household names differ.')
    if(data.week.start<s.week.start)warnings.push('The backup opens on an earlier cycle.')
    if(rows.some(k=>typeof here[k]==='number'&&here[k]>(file[k]??0)))warnings.push('Some totals are lower in the backup.')
  }
  return `<table class="backupCompare"><thead><tr><td></td>${here?'<th scope="col">This device</th>':''}<th scope="col">Backup</th></tr></thead>
    <tbody>${rows.map(k=>`<tr><th scope="row">${k}</th>${here?`<td>${esc(here[k]??0)}</td>`:''}<td>${esc(file[k]??0)}</td></tr>`).join('')}</tbody></table>
    ${warnings.length?`<p class="otherWarning"><strong>${warnings.join(' ')}</strong></p>`:''}
    <p>Restoring replaces all Home Rhythm data on this device. You cannot undo this.</p>
    ${here?button('backup',icon('save')+'Save current backup','text'):''}
    <footer>${button('close','Cancel','outline')}${button('confirmRestore','Replace and restore','primary')}</footer>`
}
let imported
$('#restore').onchange=e=>{
  const file=e.target.files[0]
  if(!file)return
  const reader=new FileReader()
  reader.onload=()=>{
    try{
      const data=DB.validate(JSON.parse(reader.result))
      const preview=restorePreview(data)
      M.roll(data)
      imported=data
      modal('Restore backup?',preview)
    }catch{imported=null;toast('Cannot restore that backup. Check the file and the device date.')}
  }
  reader.onerror=()=>toast('Could not read this file.')
  reader.readAsText(file);e.target.value=''
}
function home(){
  resetRoutines()
  visibleOffset=null
  page='board';query=category=period=who='';filter='all';historyMode='events';distributionPeriod='current';window.scrollTo(0,0)
}
function requestStorage(){
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})
}
async function act(b){
  if(busy)return
  const [a,id,extra]=b.dataset.act.split(':')
  if(a.startsWith('cloud-'))return cloud.handle(a.slice(6),id)
  if(cloud.active()&&['restore','confirmRestore','start'].includes(a))return
  if(a==='reload'){location.reload();return}
  if(a==='xTab'){
    historyTab=Number(id)
    notice.hidden=true
    return render()
  }
  if(a.startsWith('x'))return selectedRoutine()?.act(a,id,extra,b)
  const c=get(id),r=current(id)
  switch(a){
    case 'planOpen':return planner.open()
    case 'planBack':return planner.back()
    case 'planPrint':return planner.print()
    case 'focus':
      if(id===focused()||id&&!M.person(s,id)?.active)return
      return changeView(()=>{if(id)s.focusMember=id;else delete s.focusMember},'person')
    case 'period':{
      const member=focused()
      if(!member||page!=='health'||!periods.some(([key])=>key===id))return
      return changeView(()=>{(s.health.views??={})[member]=id},'person')
    }
    case 'completed':return changeView(()=>{s.showCompleted=!s.showCompleted},'completed')
    case 'cycle':cycleDialog();break
    case 'startNow':confirmCycle();break
    case 'confirmCycle':return commit(()=>{M.startToday(s);home()},'New cycle started',{all:'merge',undo:true})
    case 'target':targetDialog(r);break
    case 'dates':{
      visibleOffset=Number(extra)
      const inDetail=!overlay.hidden
      render()
      if(inDetail)detail(c)
      break
    }
    case 'page':notice.hidden=true;page=id;render(true);break
    case 'start':return commit(()=>{s=M.initial();home()})
    case 'newPerson':$('#members').insertAdjacentHTML('beforeend',memberInputs({name:'',colour:$$('.member').length%8,id:M.uid()}));$('.member:last-child input').focus();break
    case 'dropPerson':if($$('.member').length>1)b.closest('.member').remove();else toast('Add at least one person.');break
    case 'back':return commit(()=>{s.setup=1;window.scrollTo(0,0)})
    case 'bulk':{
      const list=s.chores.filter(x=>x.category===c.category),all=list.every(x=>x.status==='active')
      return commit(()=>list.forEach(x=>x.status=all?'inactive':'active'))
    }
    case 'finish':requestStorage();return commit(()=>{s.week=M.cycle(M.today(s));s.setup=0;home()},'Your board is ready')
    case 'close':close();break
    case 'undo':{
      if(!undo)return
      const u=undo
      if(!M.contains(u.data.week,M.today(u.data))){
        undo=null;render();return toast('The previous cycle has ended. Choose a new reset date instead.')
      }
      return commit(()=>{
        const {focusMember,showCompleted,health}=s
        s=u.data
        if(s.health&&health?.views)s.health.views=health.views
        if(M.person(s,focusMember)?.active)s.focusMember=focusMember
        else delete s.focusMember
        if(showCompleted!==undefined)s.showCompleted=showCompleted
      },'Change undone',{all:!!u.all,activity:false,exact:true})
    }
    case 'log':return log(r,extra)
    case 'editEvent':{
      const x=eventBy(id)
      if(x)completion(x.r,x.event.when,x.event,x.w)
      break
    }
    case 'remove':{
      const x=eventBy(id)
      return commit(()=>M.remove(s,x.w,x.r,id),'Completion removed',{all:x.w!==s.week,undo:true,activity:x.w===s.week})
    }
    case 'move':chooser(r);break
    case 'place':if(r.owner===extra)close();else return place(id,extra);break
    case 'empty':{
      if(id==='pool')return editor()
      if(!s.week.rows.length)return editor(null,false,id)
      modal('Move to '+destination(id),button('addHere:'+id,icon('plus')+'Add chore here','primary')+s.week.rows.map(x=>button('place:'+x.id+':'+id,esc(x.name),'item')).join(''))
      break
    }
    case 'shift':{
      const rows=visiblePeers(r),i=rows.indexOf(r)
      return place(id,r.owner,(rows[i+(extra==='1'?2:-1)]||{}).id)
    }
    case 'detail':detail(c);break
    case 'addHere':editor(null,false,id);break
    case 'add':editor();break
    case 'moreMatches':return suggest($('#editor'),Number(id))
    case 'inspectMatch':return withDraft(()=>s.setup?editor(c):detail(c))
    case 'useMatch':return useMatch(c)
    case 'edit':editor(c);break
    case 'duplicate':editor(c,true);break
    case 'status':return commit(()=>c.status=extra,'Chore '+(extra==='active'?'activated':extra==='inactive'?'deactivated':'archived'),{undo:true})
    case 'bring':return commit(()=>{M.bring(s,c);home()},'Added to this cycle',{undo:true})
    case 'more':historyLimit+=60;render();break
    case 'person':editMember(M.person(s,id));break
    case 'askRemove':confirmRemoval(M.person(s,id));break
    case 'removeMember':return commit(()=>M.removeMember(s,id),'Member removed. History kept.',{activity:false,undo:true})
    case 'reactivate':{
      const m=M.person(s,id)
      if(M.reservedName(m.name))return editMember(m,true)
      return commit(()=>M.saveMember(s,id,m.name,m.colour,true),'Member reactivated',{activity:false,undo:true})
    }
    case 'order':return commit(()=>M.reorderMember(s,id,Number(extra)),'Order updated',{undo:true,activity:false})
    case 'backup':return backup()
    case 'restore':$('#restore').click();break
    case 'confirmRestore':requestStorage();return commit(()=>{M.roll(imported);s=imported;home()},'Backup restored',{all:true,activity:false,exact:true})
    case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;b.remove()}break
  }
}
document.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target,data={}
  if(f.id.startsWith('cloud-'))return cloud.handle(f.id.slice(6),'',f)
  new FormData(f).forEach((v,k)=>data[k]=v)
  if(f.id==='planForm')return planner.preview(f)
  if(f.id.startsWith('x'))return selectedRoutine()?.form(f,data)
  if(f.id==='cycle'&&data.resetDate===s.week.reset)return close()
  if(f.id==='cycle')return commit(()=>{M.setReset(s,data.resetDate);visibleOffset=null},'Next reset · '+dateLabel(data.resetDate),{undo:true})
  if(f.id==='target')return commit(()=>M.setTarget(s,f.dataset.id,+data.count),'Cycle target updated',{undo:true})
  if(f.id==='family')family(f,data)
  if(f.id==='editor')saveChore(f,data)
  if(f.id==='completion')saveCompletion(f,data)
  if(f.id==='prefs')savePrefs(data)
  if(f.id==='person')savePerson(f,data)
})
document.addEventListener('input',e=>{
  const field=e.target
  if(field.form?.id==='prefs')field.form.dataset.edited='true'
  if(field.name==='name'&&field.form?.searchChores)suggest(field.form)
  if(e.target.name==='resetDate')previewCycle(e.target.value)
  if(e.target.id==='query'){query=e.target.value;$('#results').innerHTML=results()}
})
document.addEventListener('change',e=>{
  const el=e.target,v=el.value
  if(el.form?.id.startsWith('x'))return selectedRoutine()?.change(el)
  if(el.name==='health'&&el.form.id==='prefs'){
    $('#healthHours').hidden=$('#healthHours fieldset').disabled=!el.checked
  }
  if(el.name==='showOther'&&el.form.id==='prefs'){
    const assigned=s.chores.some(c=>c.owner==='other')||s.week.rows.some(r=>r.owner==='other')
    $('.otherWarning',el.form).hidden=el.checked||!assigned
  }
  if(el.name==='kind')repeatFields()
  if(el.name==='by')$('#helper').hidden=v!=='other'
  if(el.name==='colour')el.className='tint c'+v
  if(el.dataset.pick)commit(()=>get(el.dataset.pick).status=el.checked?'active':'inactive')
  if(el.id==='filter'||el.id==='category'){
    if(el.id==='filter')filter=v;else category=v
    $('#results').innerHTML=results()
  }
  if(['period','who','historyMode'].includes(el.id)){
    if(el.id==='period'){if(historyMode==='distribution')distributionPeriod=v;else period=v}
    if(el.id==='who')who=v
    if(el.id==='historyMode')historyMode=v
    historyLimit=60;render()
  }
})
document.addEventListener('keydown',e=>{
  if(overlay.hidden)return
  if(e.key==='Escape')close()
  if(e.key==='Tab'){
    const controls=$$('button,input,select,textarea,summary',overlay).filter(el=>!el.disabled&&el.getClientRects().length)
    const end=controls[controls.length-1],start=controls[0]
    if(e.shiftKey&&(document.activeElement===start||!controls.includes(document.activeElement))){e.preventDefault();end.focus()}
    else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();start.focus()}
  }
})


// Only the grip captures touch. The remainder of every card scrolls normally.
let drag=null,suppressClick=0
function targetAt(d){
  // Pointer capture keeps events on the grip. Use the release coordinates,
  // including over empty space and behind transient undo notifications.
  const board=d.board,box=board.getBoundingClientRect()
  const inside=d.x>=box.left&&d.x<box.left+board.clientWidth&&d.y>=box.top&&d.y<box.top+board.clientHeight
  const lane=inside&&$$('.lane',board).find(el=>{
    const r=el.getBoundingClientRect()
    return d.x>=r.left&&d.x<r.right
  })
  document.querySelectorAll('.over,.before').forEach(n=>n.classList.remove('over','before'))
  if(!lane||routineViews[page]&&lane!==d.card.closest('.lane'))return null
  // Only target a visible group in this person's column. Tapping the grip
  // also offers empty groups, without keeping empty drop zones on screen.
  const sections=$$('.timeGroup',lane)
  const section=sections.find(el=>{
    const rect=el.getBoundingClientRect()
    return d.x>=rect.left&&d.x<=rect.right&&d.y>=rect.top&&d.y<=rect.bottom
  })
  if(sections.length&&!section)return null
  const container=section||lane
  container.classList.add('over')
  const grid=!!focused()
  const before=$$('.card',container).find(el=>{
    if(el===d.card)return false
    const rect=el.getBoundingClientRect()
    if(grid)return d.y<rect.top||d.y<rect.bottom&&d.x<rect.left+rect.width/2
    return rect.top+rect.height/2>d.y
  })
  if(before)before.classList.add('before')
  return {owner:lane.dataset.lane,time:section?.dataset.time,before:before&&before.dataset.id}
}
function autoScroll(){
  if(!drag||!drag.clone)return
  const board=drag.board,rect=board.getBoundingClientRect()
  const speed=(p,start,end)=>p<start+36?-10:p>end-36?10:0
  const x=speed(drag.x,rect.left,rect.right),y=speed(drag.y,rect.top,rect.bottom)
  if(x||y){board.scrollLeft+=x;board.scrollTop+=y;targetAt(drag)}
  requestAnimationFrame(autoScroll)
}
document.addEventListener('pointerdown',e=>{
  const grip=e.target.closest('.grip')
  if(!grip||!e.isPrimary||e.button!==0||busy||drag)return
  const card=grip.closest('.card'),rect=card.getBoundingClientRect()
  grip.setPointerCapture(e.pointerId)
  drag={card,rect,board:card.closest('.board'),pointer:e.pointerId,sx:e.clientX,sy:e.clientY}
})
document.addEventListener('pointermove',e=>{
  const d=drag
  if(!d||e.pointerId!==d.pointer)return
  d.x=e.clientX;d.y=e.clientY
  if(!d.clone){
    if(Math.abs(d.x-d.sx)+Math.abs(d.y-d.sy)<7)return
    notice.hidden=true
    d.clone=d.card.cloneNode(true);d.clone.classList.add('floating')
    d.clone.style.width=d.rect.width+'px'
    document.body.appendChild(d.clone);d.card.classList.add('dragging')
    requestAnimationFrame(autoScroll)
  }
  d.clone.style.transform=`translate(${d.rect.left+d.x-d.sx}px,${d.rect.top+d.y-d.sy}px) rotate(2deg)`
  targetAt(d)
})
function endDrag(e){
  const d=drag
  if(!d||e.pointerId!==d.pointer)return
  drag=null
  if(!d.clone)return
  d.x=e.clientX;d.y=e.clientY
  const target=e.type==='pointerup'&&targetAt(d)
  d.clone.remove();d.card.classList.remove('dragging')
  document.querySelectorAll('.over,.before').forEach(n=>n.classList.remove('over','before'))
  suppressClick=performance.now()+350
  if(target)(routineViews[page]?.move||place)(d.card.dataset.id,target.owner,target.before,target.time,d.card.closest('.timeGroup')?.dataset.time)
}
for(const kind of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(kind,endDrag)
// If the first tap hides a card, a second tap at the same spot must not
// record a different activity that just slid underneath the finger.
let lastCheck
document.addEventListener('click',e=>{
  const now=performance.now()
  if(now<suppressClick&&e.target.closest('.grip'))return
  const b=e.target.closest('[data-act]')
  const card=b?.closest('.card')
  if(card&&e.detail&&!s.showCompleted&&b.matches('.indicator,.healthTick')){
    const x=e.clientX,y=e.clientY,id=page==='health'?b.dataset.act:card.dataset.id
    if(lastCheck&&now-lastCheck.at<350&&lastCheck.id!==id&&
       Math.hypot(x-lastCheck.x,y-lastCheck.y)<24)return
    lastCheck={at:now,x,y,id}
  }else lastCheck=null
  if(b)act(b).catch(error)
  else if(e.target===overlay)close()
})
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
let healthTimer
function scheduleHealthRefresh(){
  clearTimeout(healthTimer)
  if(page!=='health'&&!(page==='history'&&historyKeys[historyTab]==='health'))return
  // Sample wall time again instead of adding hours across daylight saving changes.
  healthTimer=setTimeout(()=>{scheduleHealthRefresh();checkCycle()},60050-Date.now()%60000)
}
async function checkCycle(){
  if(!s||busy||drag||document.hidden)return
  try{
    const clock=M.clock(s.zone),today=clock.slice(0,10)
    if(M.contains(s.week,today)){
      const newDay=renderedDay!==today&&(page==='board'||!!routineViews[page]||page==='history'&&historyKeys[historyTab]==='health')
      const newPeriod=page==='health'&&focused()&&renderedPeriod!==periodAt(clock,s.health.starts).current
      if((newDay||newPeriod)&&!s.setup&&overlay.hidden){
        visibleOffset=null
        render(page==='health'&&(newDay||s.health.views?.[focused()]==='auto'))
      }
      return
    }
    visibleOffset=null
    busy=true
    if(M.roll(s)&&!s.demo)await DB.save(s,'merge')
    undo=null;close();render(true);toast('A new cycle has started.')
  }catch(e){fatal(e)}finally{busy=false}
}
// A registered worker can outlive its files. Check only while Settings is
// visible. Older workers may not reply, so never assume offline readiness.
function checkOffline(){
  const field=$('#cacheState')
  if(!field||!registration?.active)return
  if(registration.waiting){
    field.textContent='An update is ready. Close all Home Rhythm tabs and windows, then reopen the app.'
    return
  }
  const {port1,port2}=new MessageChannel()
  const timer=setTimeout(()=>port1.close(),5000)
  port1.onmessage=({data})=>{
    clearTimeout(timer);port1.close()
    if(!field.isConnected||registration.waiting)return
    if(data.version!==$('meta[name="application-version"]').content){
      field.textContent='The app version has changed. Close all Home Rhythm tabs and reopen the app.'
    }else{
      field.textContent=data.ready?'Offline files are ready.':'Offline files are incomplete. Stay online and save a backup. Keep your site data.'
    }
  }
  try{registration.active.postMessage('check-offline',[port2])}catch{port1.close();clearTimeout(timer)}
}
async function boot(){
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(reg=>{
      registration=reg
      const watch=()=>reg.installing?.addEventListener('statechange',checkOffline)
      reg.addEventListener('updatefound',watch)
      navigator.serviceWorker.addEventListener('controllerchange',checkOffline)
      watch();checkOffline()
    }).catch(()=>{})
  }
  try{
    await DB.open()
    s=await cloud.boot()||await DB.read()||M.example()
    if(!s.demo&&M.roll(s))await DB.save(s,'merge')
    render()
    document.addEventListener('visibilitychange',checkCycle)
    window.addEventListener('pageshow',checkCycle)
    setInterval(checkCycle,15000)
  }catch(e){fatal(e)}
}
boot()
