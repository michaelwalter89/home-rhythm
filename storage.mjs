import {trackers,clock,validDay,plus,monday,columns,contains} from './model.mjs'

// A revision check and the data replacement share one serialised transaction.
// Closed weeks are kept separately to avoid rewriting years of history on a tap.
let db,revision=0
export function open(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('home-rhythm:'+new URL('.',location.href).pathname,1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('home')
      req.result.createObjectStore('weeks',{keyPath:'start'})
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{db=req.result;resolve()}
  })
}
// Migrate by adding boundaries to the existing boards in place. In particular,
// do not rebuild the open board from the catalogue or recalculate past records.
function migrate(s){
  if(s.format!==1)throw Error('Unsupported household format. Please update Home Rhythm.')
  for(const w of [s.week,...s.archives]){
    if(!validDay(w.start)||monday(w.start)!==w.start)throw Error('Invalid weekly board date.')
    w.reset=plus(w.start,7)
  }
  s.format=2
  return s
}
export async function read(){
  const {state:s,rev}=await load()
  revision=rev
  if(s&&(s.format!==2||s.showOther===undefined)){
    const legacy=s.format!==2
    if(legacy)migrate(s)
    if(s.showOther===undefined)s.showOther=true
    // Same stores and version. The existing revision guard prevents an old tab
    // writing stale data. A failed transaction leaves every original row intact.
    await save(s,legacy?'merge':false)
  }
  return s
}
// Both stores must come from the same read transaction. An export must never
// advance this tab's edit revision, even if a newer board is now on disk.
export async function backupSnapshot(){
  if(replica)return replica.backup()
  const {state,rev}=await load()
  if(!state||state.setup||state.demo)throw Error('No saved household found. Check the browser and device.')
  return {state,stale:rev!==revision}
}
function load(){
  return new Promise((resolve,reject)=>{
    const t=db.transaction(['home','weeks'])
    const meta=t.objectStore('home').get('current'),history=t.objectStore('weeks').getAll()
    t.onabort=()=>reject(t.error)
    t.oncomplete=()=>{
      const data=meta.result
      resolve({rev:data?data.rev:0,state:data?{...data.home,archives:history.result.reverse()}:null})
    }
  })
}
export function save(s,all=false){
  if(replica)return replica.save(s)
  const {archives,...home}=s
  return new Promise((resolve,reject)=>{
    const t=db.transaction(['home','weeks'],'readwrite')
    const h=t.objectStore('home'),weeks=t.objectStore('weeks'),check=h.get('rev')
    let conflict=false
    t.onabort=()=>reject(conflict?Error('Another tab saved changes. Reload before continuing.'):t.error)
    t.oncomplete=()=>{revision++;resolve()}
    check.onsuccess=()=>{
      if((check.result||0)!==revision){conflict=true;t.abort();return}
      h.put(revision+1,'rev')
      h.put({rev:revision+1,home},'current')
      if(all){
        if(all!=='merge')weeks.clear()
        for(const w of archives)weeks.put(w)
      }
    }
  })
}
export function validate(s){
  function check(x){if(!x)throw Error('This is not a valid Home Rhythm backup. No data was changed.')}
  const str=x=>typeof x==='string'
  const day=validDay
  const validID=x=>str(x)&&/^[a-zA-Z0-9-]+$/.test(x)&&!(x in {})&&!['pool','other','later'].includes(x)
  function unique(list){
    check(Array.isArray(list)&&list.every(a=>validID(a.id))&&new Set(list.map(a=>a.id)).size===list.length)
  }
  check(s&&(s.format===1||s.format===2)&&!s.demo&&!s.setup&&str(s.name)&&s.name.trim()&&str(s.zone)&&Array.isArray(s.archives))
  if(s.format===1)migrate(s)
  if(s.showOther===undefined)s.showOther=true
  check(typeof s.showOther==='boolean')
  clock(s.zone)
  unique(s.members);unique(s.chores)
  check(s.members.some(p=>p.active))
  check(s.showCompleted===undefined||typeof s.showCompleted==='boolean')
  check(s.focusMember===undefined||str(s.focusMember))
  if(s.focusMember&&!s.members.some(p=>p.active&&p.id===s.focusMember))delete s.focusMember
  for(const p of s.members)check(str(p.name)&&p.name.trim()&&Number.isInteger(p.colour)&&p.colour>=0&&p.colour<8&&typeof p.active==='boolean')
  const owners=['pool','other','later',...s.members.map(p=>p.id)]
  const ids=new Set(s.chores.map(c=>c.id))
  function rule(c){
    check(ids.has(c.id)&&str(c.name)&&c.name.trim()&&str(c.category)&&['once','daily','weekly','interval'].includes(c.kind)
       &&['day','week','month'].includes(c.unit)&&Number.isInteger(c.n)&&c.n>0&&c.n<=999
       &&(c.minutes===null||Number.isInteger(c.minutes)&&c.minutes>=0))
  }
  for(const c of s.chores){
    rule(c)
    check(s.showOther||c.owner!=='other')
    check(day(c.due)&&day(c.created)&&owners.includes(c.owner)&&str(c.description)&&str(c.notes)&&['active','inactive','archived'].includes(c.status))
  }
  const seen=new Set()
  let boundary=null
  for(const w of [s.week,...s.archives]){
    check(day(w.start)&&day(w.reset)&&w.start>='1900-01-01'&&w.start<w.reset&&typeof w.activity==='boolean')
    check(boundary===null||w.reset===boundary)
    boundary=w.start
    unique(w.rows)
    for(const r of w.rows){
      rule(r)
      if(r.completedOwner!==undefined)check(owners.includes(r.completedOwner)&&!['pool','later'].includes(r.completedOwner))
      if(r.cycleTarget!==undefined)check(r.kind==='weekly'&&r.cycleTarget===r.n)
      check(owners.includes(r.owner)&&(!r.laterOn||day(r.laterOn)))
      if(r.deferred)check(day(r.deferred.date)&&['Unfinished','Deliberate'].includes(r.deferred.reason)&&Number.isInteger(r.deferred.outstanding))
      unique(r.events)
      const marked=new Set()
      for(const e of r.events){
        check(!seen.has(e.id)&&str(e.when)&&/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(e.when)&&day(e.when.slice(0,10))&&contains(w,e.when.slice(0,10)))
        check(owners.includes(e.by)&&!['pool','later'].includes(e.by)&&str(e.helper)&&str(e.who)&&str(e.ownerName)&&str(e.zone))
        rule(e.rule);check(e.rule.id===r.id)
        seen.add(e.id);marked.add(e.when.slice(0,10))
      }
      if(r.kind==='daily')check(marked.size===r.events.length)
      if(r.kind==='weekly'){
        check(r.events.every(e=>Number.isInteger(e.slot)&&e.slot>=0&&e.slot<Math.max(r.n,r.events.length)))
        check(new Set(r.events.map(e=>e.slot)).size===r.events.length)
      }
    }
  }
  for(const t of trackers())t.validate(s,check,unique)
  check(s.week.rows.every(r=>columns(s).includes(r.owner)))
  return s
}

// Cloud replicas use independent keys in the existing store. No change to
// the original current, rev or weeks records. A tab cannot overwrite a newer
// local queue, even if its network request started before the other tab saved.
let replica=null
export function useReplica(store){replica=store}
export function readReplica(key){
  return new Promise((resolve,reject)=>{
    const r=db.transaction('home').objectStore('home').get(key)
    r.onsuccess=()=>resolve(r.result)
    r.onerror=()=>reject(r.error)
  })
}
export function writeReplica(key,expected,value){
  if(!key.startsWith('cloud17:'))throw Error('Invalid cache key')
  return new Promise((resolve,reject)=>{
    const t=db.transaction('home','readwrite'),store=t.objectStore('home'),r=store.get(key)
    let conflict=false
    r.onsuccess=()=>{
      if(r.result?.stamp!==expected){conflict=true;t.abort();return}
      if(value===null)store.delete(key)
      else store.put(value,key)
    }
    t.onabort=()=>reject(conflict?Error('Another tab saved changes. Reload before continuing.'):t.error)
    t.oncomplete=()=>resolve()
  })
}
