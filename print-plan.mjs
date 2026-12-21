import * as M from './model.mjs'
import {backupSnapshot} from './storage.mjs'
import {monthPlan,modules,enabled,printable,spanLabel,stamp} from './monthly.mjs'

const chunks=(items,size)=>Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size))
const box=mark=>mark?`<i class="planBox ${mark}"></i>`:''
const cells=(title,items)=>`<div class="planGrid"><div>${title}</div>${items.map(v=>'<div>'+v+'</div>').join('')}</div>`
const tickBlock=(entry,offset)=>{
  if(!entry)return ''
  const {goal,count}=entry
  if(goal===null)return count?count+' recorded':'Free choice'
  if(offset>=goal)return ''
  const n=Math.min(10,goal-offset)
  return `<div class="cycleBoxes">${Array.from({length:n},(_,i)=>box(offset+i<count?'done':'due')).join('')}</div>`+
    (offset+n===goal&&count>goal?'+'+(count-goal)+' extra':'')
}

// Each block carries its own heading so a page break can repeat the dates,
// member and module. Keep long notes and unusually large targets divisible.
function blocks(section,plan,portrait,esc){
  const result=[]
  const title=esc(section.name)+' · '+modules[section.key]
  const rowTitle=(r,extra='')=>`<b>${esc(r.name)}</b><span>${esc(r.detail+extra)}</span>`
  for(const {label,rows} of section.groups){
    const heading=title+(label?' / '+label:'')
    for(const dates of chunks(plan.dates,portrait?16:31)){
      const body=[]
      for(const r of rows){
        if(r.type!=='day'||!dates.some(d=>r.marks.has(d)))continue
        body.push(cells(rowTitle(r),dates.map(d=>box(r.marks.get(d)))))
      }
      if(body.length)result.push({header:cells(heading,dates.map(d=>
        '<span>'+M.weekday(d).slice(0,2)+'</span>'+Number(d.slice(8))+(d===plan.next&&section.key==='chores'?'*':''))),body})
    }
    for(const periods of chunks(plan.cycles,portrait?3:5)){
      const body=[]
      for(const r of rows){
        if(r.type!=='cycle')continue
        const entries=periods.map(w=>r.marks.get(w.start))
        if(!entries.some(Boolean))continue
        const max=Math.max(1,...entries.map(v=>v?.goal||0))
        for(let offset=0;offset<max;offset+=10){
          body.push(cells(rowTitle(r,offset?' · continued':''),entries.map(v=>tickBlock(v,offset))))
        }
      }
      if(body.length)result.push({header:cells(heading+'<span>Full cycles</span>',
        periods.map(w=>spanLabel(w)+(w.projected?' *':''))),body})
    }
  }
  const body=[]
  for(const note of section.notes){
    const text=note.text.replace(/\s+/g,' ').trim()
    for(const chars of chunks(Array.from(text),300)){
      body.push(`<div class="planNote"><b>${esc(note.name)}</b> · ${esc(chars.join(''))}</div>`)
    }
  }
  if(body.length)result.push({header:'<div class="noteHead">'+title+' / Notes</div>',body})
  return result
}

function paginate(root,plan,opts,esc){
  const portrait=opts.orientation==='portrait'
  let body,block
  function next(){
    const sheet=document.createElement('div')
    sheet.className='paper '+opts.orientation
    const future=plan.reset>plan.next
    const legend=['Handwritten checks stay on paper.',
      opts.modules.includes('chores')?'Dashed boxes are estimates. Interval dates depend on completion.':'',
      future?'* From '+stamp(plan.next)+', cycles are projected.':'',
      future&&opts.modules.includes('chores')?'Future chores use defaults only.':''].filter(Boolean).join(' ')
    sheet.innerHTML=`<div class="paperTitle"><strong>${esc(plan.label)}</strong>
      <div>${opts.progress?'Recorded progress':'Monthly plan'}<span>Current cycle ${plan.current} · Reset ${stamp(plan.next)} ${plan.next.slice(0,4)}</span></div></div>
      <div class="paperBody"></div><div class="paperFoot"><span>${legend}</span><b></b></div>`
    root.append(sheet)
    body=sheet.querySelector('.paperBody')
  }
  function start(header){
    block=document.createElement('div')
    block.className='planBlock'
    block.innerHTML='<div class="planHead">'+header+'</div>'
    body.append(block)
  }
  for(const section of plan.sections){
    if(opts.separate)body=null
    for(const {header,body:rows} of blocks(section,plan,portrait,esc)){
      if(!body)next()
      start(header)
      for(const html of rows){
        block.insertAdjacentHTML('beforeend',html)
        if(body.scrollHeight<=body.clientHeight)continue
        const line=block.lastElementChild
        line.remove()
        if(block.childElementCount===1)block.remove()
        if(!body.childElementCount)throw Error('A row is too tall to print. Try a shorter name or another orientation.')
        next()
        start(header)
        block.append(line)
        if(body.scrollHeight>body.clientHeight)throw Error('A row is too tall for this page. Try a shorter name.')
      }
    }
  }
  const numbers=root.querySelectorAll('.paperFoot b')
  numbers.forEach((n,i)=>n.textContent=(i+1)+' / '+numbers.length)
}

export function printPlanner({state,modal,button,select,esc,submit,toast}){
  const check=(name,id,label,on=false)=>`<label class="inline"><input type="checkbox" name="${name}" value="${esc(id)}" ${on?'checked':''}>${esc(label)}</label>`
  let observer
  function open(){
    const s=state(),members=M.active(s),today=M.today(s)
    const choices=Object.entries(modules).filter(([k])=>enabled(s,k)).map(([k,v])=>check('modules',k,v,k==='chores'))
    const health=s.health?.enabled?members.map(m=>{
      const plans=s.health.plans.filter(p=>p.member===m.id&&printable(p))
      return plans.length?`<div data-member="${m.id}"><b>${esc(m.name)}</b>${plans.map(p=>check('routines',p.id,p.name,true)).join('')}</div>`:''
    }).join(''):''
    modal('Print plan',`<form id="planForm">
      <label>Month and year<input type="month" name="month" min="1900-01" max="9998-12" value="${today.slice(0,7)}" required></label>
      <fieldset><legend>People</legend><div class="planChoices">${members.map(m=>check('members',m.id,M.reservedName(m.name)?m.name+' (member)':m.name,true)).join('')}</div></fieldset>
      <fieldset><legend>Include</legend><div class="planChoices">${choices.join('')}</div>
        <div class="planChoices" id="choreChoices">${check('pool','yes','Unallocated')}${s.showOther?check('other','yes','Other'):''}</div>
      </fieldset>
      <fieldset id="routineChoices" hidden><legend>Health routines</legend>
        <small>Untick anything personal. Hidden and paused plans are always excluded.</small>${health}</fieldset>
      <div class="two">${select('mode','Plan',[['blank','Blank'],['progress','Current progress']],'blank')}
        ${select('orientation','A4 orientation',[['landscape','Landscape'],['portrait','Portrait']],'landscape')}</div>
      ${select('pages','Layout',[['combined','Combined document'],['separate','New page for each person and module']],'combined')}
      <div class="planChoices">${check('minutes','yes','Estimated minutes',s.showTime)}${check('notes','yes','Plan notes')}</div>
      <small>Preview on this device. Handwritten checks do not sync with the app.</small>
      <div class="planMessage" role="status"></div>
      <footer>${button('close','Cancel','quiet')}${submit('Preview plan')}</footer></form>
      <div id="planPreview" hidden>
        <div class="printActions">${button('planBack','Edit choices','outline')}${button('planPrint','Print / Save PDF','primary')}</div>
        <small>Check A4 and the orientation in the print window. Choose a printer or Save as PDF. Keep personal copies private.</small>
        <div class="pageWindow"><div class="planScale"><div class="papers"></div></div></div>
      </div>`)
    const f=document.querySelector('#planForm')
    f.onchange=()=>{
      const d=new FormData(f),keys=d.getAll('modules')
      f.querySelector('#choreChoices').hidden=!keys.includes('chores')
      f.querySelector('#routineChoices').hidden=!keys.includes('health')
      for(const row of f.querySelectorAll('[data-member]'))row.hidden=!d.getAll('members').includes(row.dataset.member)
      f.querySelector('.planMessage').textContent=''
    }
  }
  function back(){
    const f=document.querySelector('#planForm')
    const dialog=f.closest('section')
    observer?.disconnect()
    dialog.classList.remove('previewing')
    dialog.querySelector('#planPreview').hidden=true
    dialog.querySelector('.papers').replaceChildren()
    dialog.querySelector('h2').textContent='Print plan'
    f.hidden=false
    dialog.scrollTop=0
    dialog.focus()
  }
  async function preview(f){
    const d=new FormData(f),opts={
      month:d.get('month'),members:d.getAll('members'),modules:d.getAll('modules'),
      routines:d.getAll('routines'),other:d.has('other'),pool:d.has('pool'),
      notes:d.has('notes'),minutes:d.has('minutes'),progress:d.get('mode')==='progress',
      orientation:d.get('orientation')==='portrait'?'portrait':'landscape',separate:d.get('pages')==='separate'
    }
    const warn=msg=>{f.querySelector('.planMessage').textContent=msg}
    if(!opts.modules.length)return warn('Choose at least one section.')
    if(!opts.members.length&&!(opts.modules.includes('chores')&&(opts.pool||opts.other)))return warn('Choose someone to include.')
    const dialog=f.closest('section'),pane=dialog.querySelector('#planPreview')
    try{
      f.querySelector('[type=submit]').disabled=true
      await document.fonts.ready
      if(!f.isConnected)return
      // Avoid printing stale plans or items since hidden in a different tab.
      const saved=state().demo?{state:state()}:await backupSnapshot()
      if(!f.isConnected)return
      if(saved.stale)return warn('This household has changed in another tab. Reload before making a plan.')
      const plan=monthPlan(saved.state,opts)
      if(!plan.sections.length)return warn('Nothing scheduled for this selection. Try another month or person.')
      f.hidden=true
      dialog.classList.add('previewing')
      dialog.querySelector('h2').textContent='Print preview'
      pane.hidden=false
      const root=pane.querySelector('.papers')
      pane.querySelector('.pageWindow').scrollTop=0
      root.style.transform='none'
      paginate(root,plan,opts,esc)
      // Zoom reflows text and can change line breaks on narrow screens.
      // Scale only the preview, leaving the actual paper dimensions intact.
      const frame=root.parentElement,windowBox=frame.parentElement
      const fit=()=>{
        if(!root.isConnected||pane.hidden){observer?.disconnect();return}
        const scale=Math.min(1,(windowBox.clientWidth-10)/root.offsetWidth)
        frame.style.width=Math.ceil(root.offsetWidth*scale)+'px'
        frame.style.height=Math.ceil(root.offsetHeight*scale)+'px'
        root.style.transform='scale('+scale+')'
      }
      fit()
      if(window.ResizeObserver){
        observer?.disconnect()
        observer=new ResizeObserver(fit)
        observer.observe(windowBox)
      }
      dialog.scrollTop=0
      dialog.focus()
    }catch(e){
      if(f.isConnected){back();warn(e.message)}
    }finally{f.querySelector('[type=submit]').disabled=false}
  }
  function print(){
    if(!document.querySelector('.previewing .paper'))return
    if(typeof window.print!=='function')return toast('Open Home Rhythm in Chrome to print.')
    window.print()
  }
  return {open,back,preview,print}
}
