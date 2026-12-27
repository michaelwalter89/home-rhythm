// The existing format-2 backup remains the portable representation. Keys here
// never contain array positions. A move changes order, never record identity.
import * as M from './model.mjs'
import {validate} from './storage.mjs'

export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export class Conflict extends Error {}
const conflict=()=>{throw new Conflict('Two devices changed related records. Both versions are retained.')}
export function checked(s){
  if(s?.format!==2)throw Error('Unsupported sync format')
  validate(s)
  // Treat even authorised peers as untrusted inputs.
  for(const w of [s.week,...s.archives]){
    for(const r of w.rows){
      if(r.cycleTarget!==undefined&&!Number.isInteger(r.cycleTarget))throw Error('Invalid target')
      for(const e of r.events)if(e.slot!=null&&!Number.isInteger(e.slot))throw Error('Invalid slot')
    }
  }
  return s
}
const modules=['exercise','health']
function pack(s){
  const out=new Map()
  function list(key,rows,children){
    out.set('order:'+key,rows.map(r=>r.id))
    for(const row of rows){
      const id=key+':'+row.id
      if(children){
        const {events,...rest}=row
        out.set(id,rest)
        list('event:'+id,events)
      }else out.set(id,row)
    }
  }
  const {members,chores,week,archives,exercise,health,...meta}=s
  out.set('home',meta)
  list('members',members)
  list('chores',chores)
  for(const k of modules)if(s[k]){
    const {activities,plans,...prefs}=s[k]
    out.set(k,prefs)
    list(k+':activities',activities)
    list(k+':plans',plans)
  }
  out.set('cycles',[week,...archives].map(w=>w.start))
  for(const w of [week,...archives]){
    const {rows,exercise,health,...info}=w
    out.set('cycle:'+w.start,info)
    for(const k of ['rows',...modules])if(w[k])list(k+':'+w.start,w[k],true)
  }
  return out
}
function unpack(map){
  const get=k=>{
    if(!map.has(k))throw Error('Incomplete record set')
    return map.get(k)
  }
  function list(key,children=false){
    return get('order:'+key).map(id=>{
      const name=key+':'+id,row=get(name)
      if(row.id!==id)throw Error('Incorrect identity')
      return children?{...row,events:list('event:'+name)}:row
    })
  }
  const [week,...archives]=get('cycles').map(start=>{
    const w={...get('cycle:'+start)}
    for(const k of ['rows',...modules])if(map.has('order:'+k+':'+start))w[k]=list(k+':'+start,true)
    return w
  })
  const s={...get('home'),members:list('members'),chores:list('chores'),week,archives}
  for(const k of modules)if(map.has(k))s[k]={...get(k),activities:list(k+':activities'),plans:list(k+':plans')}
  const round=pack(checked(s))
  if(round.size!==map.size||[...round].some(([k,v])=>!same(v,map.get(k))))throw Error('Inconsistent record set')
  return s
}
export function diff(base,next){
  const old=pack(base),changes=[]
  for(const [k,v] of pack(next)){
    if(!same(v,old.get(k)))changes.push([k,v])
    old.delete(k)
  }
  for(const key of old.keys())changes.push([key,null])
  return changes
}
export function replay(base,changes){
  const map=pack(base)
  for(const [k,v] of changes){
    if(typeof k!=='string')throw Error('Invalid record key')
    if(v===null)map.delete(k)
    else map.set(k,v)
  }
  return unpack(map)
}
function order(base,left,right){
  // Preserve a single reorder plus independent additions and removals.
  const a=new Set(left),b=new Set(right),old=new Set(base)
  const shared=id=>old.has(id)&&a.has(id)&&b.has(id)
  const l=left.filter(shared),r=right.filter(shared),initial=base.filter(shared)
  if(!same(l,r)&&!same(l,initial)&&!same(r,initial))conflict()
  const [first,second]=same(l,initial)?[right,left]:[left,right]
  return [...new Set([...first,...second])].filter(id=>!old.has(id)||shared(id))
}
function collision(key,base,l,r){
  if(!key.startsWith('order:event:'))return
  const prefix=key.slice(6)+':',previous=new Set(base.get(key)||[])
  const added=m=>(m.get(key)||[]).filter(id=>!previous.has(id)).map(id=>m.get(prefix+id))
  for(const a of added(l))for(const b of added(r)){
    if(a.id===b.id)continue
    const day=a.when.slice(0,10)===b.when.slice(0,10)
    if(key.startsWith('order:event:health:')){
      if(day&&a.healthSlot===b.healthSlot)conflict()
    }else if(key.startsWith('order:event:exercise:')){
      // Two genuinely separate sessions are also possible. Never guess.
      if(day)conflict()
    }else if(a.rule.kind==='weekly'?a.slot===b.slot:a.rule.kind==='once'||day)conflict()
  }
}
function choose(old,a,b){
  if(same(a,b)||same(old,b))return a
  if(same(old,a))return b
  conflict()
}
export function reconcile(base,local,remote){
  if(!diff(base,local).length)return remote
  if(!diff(base,remote).length)return local
  const [o,a,b]=[base,local,remote].map(M.copy)
  const start=[a.week.start,b.week.start].sort().at(-1)
  for(const s of [o,a,b]){
    if(s.week.start<start)M.roll(s,start)
    if(s.week.start!==start)conflict() // manual split or competing reset
  }
  if(a.zone!==b.zone||a.week.reset!==b.week.reset)conflict()
  const [old,l,r]=[o,a,b].map(pack),merged=new Map()
  for(const key of new Set([...old.keys(),...l.keys(),...r.keys()])){
    const orig=old.get(key),x=l.get(key),y=r.get(key)
    let value
    collision(key,old,l,r)
    if(key.startsWith('order:')&&x&&y)value=order(orig||[],x,y)
    else if(key==='home'&&orig&&x&&y){
      value={}
      for(const k of new Set([...Object.keys(orig),...Object.keys(x),...Object.keys(y)])){
        const v=choose(orig[k],x[k],y[k])
        if(v!==undefined)Object.defineProperty(value,k,{value:v,enumerable:true,writable:true,configurable:true})
      }
    }else value=choose(orig,x,y)
    if(value!==undefined)merged.set(key,value)
  }
  try{
    const s=unpack(merged)
    // A late completion belongs to the archived date. Repair that cycle only.
    for(const w of s.archives){
      const prior=base.archives.find(x=>x.start===w.start)
      if(!prior||!same(prior.rows,w.rows))M.finishWeek(w)
    }
    M.sync(s)
    return checked(s)
  }catch{conflict()}
}
