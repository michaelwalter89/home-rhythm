import config from './cloud-config.mjs'
import * as DB from './storage.mjs'
import * as M from './model.mjs'
import {Conflict,same} from './cloud-records.mjs'
import {cacheKey,exchange,download,snapshot,waiting,retryDelay} from './cloud-sync.mjs'

export function cloudUI({button,field,esc,modal,close,toast,state,apply,available,backup}){
  const project=config?.projectId
  const prefix='home-rhythm:'+new URL('.',location.href).pathname+':'+project
  const link=prefix+':board',session=prefix+':auth'
  const account=()=>client?.user()?.uid
  const localName=()=>prefix+':'+account()
  const candidate=()=>localName()+':upload'
  const key=id=>cacheKey(project,account(),id)
  let client,home,cache,stamp,unwatch,retry,attempt=0,running=false,again=false
  let status='Local only',blocked=false,leaving=false,working=false,verified='',draft=''
  const active=()=>!!home
  const valid=id=>/^[A-Za-z0-9_-]{16,96}$/.test(id)
  const btn=(action,name)=>button('cloud-'+action,name,'outline')
  const submit=name=>`<button type="submit" class="primary">${name}</button>`
  const actions=body=>`<div class="actions">${body}</div>`
  const warning='The full household includes Health, hidden routines, amounts, notes and history. All authorised accounts and project administrators can read it. Use only trusted devices.'
  const retained='Disconnecting stops updates on this device and reopens its original local board. The cloud household and this account’s offline copy, including waiting edits, stay saved. Reopen the same household to resume.'
  function indicate(text){
    status=text
    for(const el of document.querySelectorAll('[data-cloud-status]'))el.textContent=text
    const review=document.querySelector('[data-cloud-review]')
    if(review)review.hidden=!blocked
  }
  function panel(){
    if(!config)return '<section class="panel"><h2>Cloud synchronisation</h2><p>Local only. The private pilot is not configured.</p></section>'
    const user=account()
    return `<section class="panel cloud"><h2>Cloud synchronisation</h2>
      <p role="status" data-cloud-status>${esc(status)}</p>
      ${!user?btn('connect','Connect account'): `
        <p>${esc(client.user().email)}<small>Your account ID</small><code>${esc(user)}</code></p>
        ${home?`<p>Household ID <code>${esc(home.id)}</code></p>
          ${actions(btn('now','Sync now')+(cache.owner===user?btn('manage','Manage access'):'')+btn('disconnect','Disconnect')+btn('forget','Remove offline copy'))}
          <div data-cloud-review ${blocked?'':'hidden'}>${btn('review','Review local changes')}</div>`:
          state().demo?'<p>Join a household, or set up a local home first to create one.</p>':
            actions(btn('upload','Create cloud household')+(localStorage.getItem(candidate())?btn('resume','Resume upload'):''))}
        ${actions(btn('join',home?'Switch household':'Open or join household')+btn('logout','Sign out'))}
        <small>Save a JSON backup below to export this board. Offline copies are stored on this device.</small>
      `}</section>`
  }
  function badge(){
    return home?`<small class="syncBadge" role="status" data-cloud-status>${esc(status)}</small>`:''
  }
  async function initialise(){
    if(!client){
      const {default:connect}=await import('./cloud-sdk.mjs')
      if(!connect)throw Error('Missing pilot build')
      client=await connect(config)
      const original=account()
      client.change(user=>{
        if(!leaving&&original&&original!==user?.uid)leave()
      })
    }
  }
  function stop(){
    leaving=true
    clearTimeout(retry)
    unwatch?.()
    document.getElementById('app').hidden=true
    document.getElementById('overlay').hidden=true
  }
  function leave(){
    stop()
    localStorage.removeItem(link)
    location.reload()
  }
  const pending=()=>waiting(cache)?'Changes waiting to sync':'Offline'
  function schedule(delay=100){
    if(!home||blocked||leaving)return
    clearTimeout(retry)
    retry=setTimeout(()=>run(),delay)
  }
  function fail(e){
    if(leaving)return
    if(e.code==='permission-denied'||e.code==='unauthenticated'){
      localStorage.setItem(localName()+':denied','1')
      return leave()
    }
    if(e instanceof Conflict){
      blocked=true
      indicate('Needs attention · two versions saved')
      return
    }
    if(/Another tab/.test(e.message)){
      blocked=true
      indicate('Another tab saved changes. Reload before continuing.')
      return
    }
    indicate(navigator.onLine?(e.code==='resource-exhausted'?'Cloud limit reached · retrying later':'Sync needs attention · retrying') :pending())
    schedule(retryDelay(e,attempt++))
  }
  async function store(old,next){
    if(leaving||old!==cache||!available())return false
    // apply() takes the same short save lock used by the board. No network
    // calls under it. A form or drag blocks remote installation until safe.
    return apply(async()=>{
      await write(next)
      return same(old.state,next.state)?null:M.copy(next.state)
    })
  }
  async function write(next){
    const token=M.uid()
    await DB.writeReplica(key(home.id),stamp,{stamp:token,data:next})
    stamp=token
    cache=next
  }
  async function run(head){
    if(!home||blocked||leaving)return
    if(!navigator.onLine){indicate(pending());return}
    if(running){again=true;return}
    if(!available()){schedule(1200);return}
    running=true
    try{
      indicate('Synchronising')
      if(!unwatch)unwatch=home.watch(h=>{
        if(h?.v>cache.v)run(h)
      },e=>{unwatch=null;fail(e)})
      const result=await exchange(home,cache,store,head)
      attempt=0
      if(result==='again')schedule(150)
      else indicate(waiting(cache)?pending():'Up to date')
    }catch(e){fail(e)}
    finally{
      running=false
      if(again){again=false;schedule()}
    }
  }
  const replica={
    async save(s){
      if(leaving)throw Error('Reconnect before editing.')
      await write({...cache,state:M.copy(s),dirty:true})
      if(!blocked){indicate(pending());schedule(250)}
    },
    async backup(){
      const entry=await DB.readReplica(key(home.id))
      return {state:entry.data.state,stale:entry.stamp!==stamp}
    }
  }
  async function boot(){
    if(!config)return
    addEventListener('storage',e=>{
      if(!leaving&&(e.key===link||e.key===session)){stop();location.reload()}
    })
    if(!localStorage.getItem(session))return
    await initialise()
    if(!account()){localStorage.removeItem(link);localStorage.removeItem(session);return}
    status=localStorage.getItem(localName()+':denied')?'Access unavailable · offline copy retained':'Signed in · local only'
    const id=localStorage.getItem(link)
    if(!id||!valid(id))return
    const entry=await DB.readReplica(key(id))
    if(!entry)return
    home=client.home(id)
    cache=entry.data;stamp=entry.stamp
    DB.useReplica(replica)
    status=navigator.onLine?'Synchronising':pending()
    addEventListener('online',()=>schedule())
    addEventListener('offline',()=>indicate(pending()))
    addEventListener('pageshow',()=>schedule())
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()})
    schedule()
    return M.copy(cache.state)
  }
  async function activate(h){
    const previous=await DB.readReplica(key(h.id))
    const head=await h.head()
    if(!previous){
      const data=await download(h,null,head)
      await DB.writeReplica(key(h.id),undefined,{stamp:M.uid(),data})
    }
    localStorage.removeItem(localName()+':denied')
    localStorage.setItem(link,h.id)
    location.reload()
  }
  async function manage(){
    const accounts=await home.list()
    modal('Manage household access',`<p>Share this household ID privately with the person you invite.</p><code>${esc(home.id)}</code>
      <p>Confirm their account ID directly. Each invitation lasts 48 hours and grants access to the entire household.</p>
      <form id="cloud-invite">${field('uid','Their account ID','','required autocomplete="off"')}${submit('Invite account')}</form>
      ${accounts.map(a=>`<p><code>${esc(a.uid)}</code> · ${esc(a.state)} ${btn('remove:'+a.uid,'Remove access')}</p>`).join('')}`)
  }
  const login=()=>modal('Connect account',`<p>Private pilot. Use the email set up by your administrator. Your sign-in stays on this device. Connecting does not upload your board.</p>
    <form id="cloud-login">${field('email','Email','','required type="email" autocomplete="username"')}
    ${field('password','Password','','required type="password" autocomplete="current-password"')}
    ${submit('Sign in')}${btn('reset','Set or reset password')}</form>`)
  function confirm(title,text,action,label){
    modal(title,`<p>${esc(text)}</p><footer>${button('close','Cancel','outline')}${btn(action,label)}</footer>`)
  }
  async function act(action,id,form){
    if(action==='connect')return login()
    if(action==='login'||action==='reset'){
      const f=document.getElementById('cloud-login')
      if(!f.elements.email.reportValidity())return
      await initialise()
      const email=f.elements.email.value.trim()
      if(action==='reset'){
        await client.reset(email)
        return toast('Check your email if you have a pilot account.')
      }
      await client.login(email,f.elements.password.value)
      f.reset()
      localStorage.removeItem(link)
      localStorage.setItem(session,'1')
      location.reload()
      return
    }
    if(!account())return
    if(action==='now'){if(!blocked)await run();return}
    if(action==='manage'&&cache.owner===account())return manage()
    if(action==='invite'){
      await home.invite(form.elements.uid.value.trim())
      return manage()
    }
    if(action==='remove')return confirm('Remove access?',id+' will lose server access. Existing offline copies and exports cannot be remotely erased.','revoke:'+id,'Remove access')
    if(action==='revoke'){await home.revoke(id);return manage()}
    if(action==='join')return modal('Open or join household',`<p>Enter the ID shared by the owner. This accepts a pending invitation for your account. The board will be stored offline here. No local board will be uploaded. Previous waiting changes for that household will resume.</p>
      <form id="cloud-open">${field('houseCode','Household ID','','required autocomplete="off"')}${submit('Open household')}</form>`)
    if(action==='open'){
      const h=client.home(form.elements.houseCode.value.trim())
      await h.accept()
      return activate(h)
    }
    if(action==='disconnect'||action==='logout')return confirm(action==='logout'?'Sign out?':'Disconnect this device?',retained+
      (waiting(cache)?' There are edits waiting to sync.':'')+(action==='logout'?' Signing out also ends the Firebase session.':''),action==='logout'?'end':'leave',action==='logout'?'Sign out':'Disconnect')
    if(action==='forget'&&home){
      if(waiting(cache)||blocked)return toast('Sync or review waiting edits before removing this copy.')
      return confirm('Remove this offline copy?', 'Save a backup first. This disconnects and removes only the current account’s copy of this cloud household from this browser. Your cloud records, original local board, exports and sign-in remain.', 'exportBeforeErase','Save backup')
    }
    if(action==='exportBeforeErase'&&home&&!waiting(cache)&&!blocked){
      if(!await backup())return
      draft=stamp
      return confirm('Backup saved?', 'Check the downloaded file before continuing. You will need to be online to open this household again.', 'erase','Remove offline copy')
    }
    if(action==='erase'&&home&&draft===stamp&&!waiting(cache)&&!blocked){
      await DB.writeReplica(key(home.id),stamp,null)
      return leave()
    }
    if(action==='leave')return leave()
    if(action==='end'){
      unwatch?.()
      leaving=true
      try{await client.logout()}catch(e){leaving=false;schedule();throw e}
      localStorage.removeItem(session)
      leave()
      return
    }
    if(action==='upload'||action==='resume'){
      if(home||state().demo)return
      draft=action==='resume'?localStorage.getItem(candidate()):M.uid()
      verified=''
      return modal('Create cloud household',`<p>${esc(warning)}</p>
        <p>Save a complete backup of <strong>${esc(state().name)}</strong> first. The original local board stays separate. Use Open or join on other devices.</p>
        ${btn('prepare','Save backup first')}`)
    }
    if(action==='prepare'&&!home&&draft){
      const saved=await backup()
      if(!saved)return
      verified=JSON.stringify(saved)
      snapshot(verified)
      return confirm('Upload this household?',warning+' Confirm you saved the backup and have everyone’s permission to transfer these records to Firebase.','publish','I agree, upload household')
    }
    if(action==='publish'&&!home&&verified&&draft){
      const {state:latest,stale}=await DB.backupSnapshot()
      if(stale||JSON.stringify(latest)!==verified)throw Error('Changed')
      const h=client.home(draft),resume=draft===localStorage.getItem(candidate())
      localStorage.setItem(candidate(),draft)
      await h.create(verified,resume)
      verified=''
      await activate(h)
      localStorage.removeItem(candidate())
      return
    }
    if(action==='review'){
      return modal('Review changes',`<p>Your device and the cloud have different edits. Save both copies, compare them and re-enter any missing changes after opening the cloud version. Your current board stays here until you confirm.</p>
        ${btn('copies','Save local backup')}`)
    }
    if(action==='copies'){
      if(!await backup())return
      draft=stamp
      return confirm('Keep local backup','Next save the cloud version. Keep both files private.','remoteCopy','Save cloud backup')
    }
    if(action==='remoteCopy'&&draft===stamp){
      const remote=await download(home)
      if(!await backup(remote.state,'Cloud'))return
      return confirm('Use cloud version?','Only continue if both backups are saved. This replaces the waiting edits on this device with the cloud board. Re-enter any local changes you need.','resolve','Use cloud version')
    }
    if(action==='resolve'&&draft===stamp){
      const fresh=await download(home)
      await write(fresh)
      location.reload()
    }
  }
  async function handle(...args){
    if(working)return
    working=true
    try{await act(...args)}catch(e){
      toast(e.code==='permission-denied'?'Access denied. Check your account and invitation.':
        e.code?.startsWith('auth/')?'Check your pilot account details and connection.':
        'Cloud action incomplete. Check connectivity, IDs and backup, then retry.')
    }finally{working=false}
  }
  return {panel,badge,boot,active,handle}
}
