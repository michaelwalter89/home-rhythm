import {checked,diff,reconcile,replay,same,Conflict} from './cloud-records.mjs'
import * as M from './model.mjs'

export function decode(body){
  return JSON.parse(body,(key,v)=>{
    if(['__proto__','constructor','prototype'].includes(key))throw Error('Invalid property')
    return v
  })
}
export const snapshot=body=>checked(decode(body))
export const cacheKey=(project,uid,id)=>['cloud17',project,uid,id].join(':')
export const retryDelay=(error,attempt)=>Math.min(300000,(error?.code==='resource-exhausted'?60000:1500)*2**Math.min(8,attempt))
export const waiting=x=>!!(x?.dirty||x?.flight)

// Personal visual filters stay on the device after the initial import.
function withView(state,source){
  const out=M.copy(state)
  for(const k of ['focusMember','showCompleted']){
    if(source[k]!==undefined)out[k]=source[k]
    else delete out[k]
  }
  if(out.focusMember&&!M.person(out,out.focusMember)?.active)delete out.focusMember
  if(out.health){
    if(source.health?.views)out.health.views=M.copy(source.health.views)
    else delete out.health.views
  }
  return out
}
export async function download(home,previous=null,head=null){
  head??=await home.head()
  if(previous&&head.v<previous.v)throw Error('Remote revision moved backwards')
  let base=previous?.base||snapshot(await home.initial(head.n))
  let state=previous?withView(previous.state,base):base
  let v=previous?.v||0
  const hasWork=previous&&waiting(previous)
  while(v<head.v){
    const changes=await home.pull(v,head.v)
    if(!changes.length)throw Error('Missing revision')
    const batch=[]
    for(const change of changes){
      if(change.v!==v+1)throw Error('Non-contiguous revisions')
      // Clean devices can validate once per page. With pending edits we
      // need every intermediate state to detect conflicting changes.
      const records=decode(change.body)
      if(!Array.isArray(records))throw Error('Invalid change')
      if(!hasWork){
        for(const row of records)batch.push(row)
        v=change.v
        continue
      }
      const incoming=replay(base,records)
      // The server may have accepted our transaction just before a crash.
      // Replay that acknowledgement without undoing any subsequent local edit.
      if(previous?.flight?.id===change.id){
        if(previous.flight.body!==change.body)throw Error('Invalid acknowledgement')
      }else state=reconcile(base,state,incoming)
      base=incoming
      v=change.v
    }
    if(!hasWork)state=base=replay(base,batch)
  }
  if(previous)state=withView(state,previous.state)
  return {base,state,owner:head.owner,v,dirty:!!diff(base,withView(state,base)).length}
}

// Persist the proposed operation BEFORE the transaction, including its unique
// ID. A competing writer invalidates the revision. Re-read before any retry.
export async function exchange(home,cache,persist,head){
  let next=await download(home,cache,head)
  if(!M.contains(next.state.week,M.today(next.state))){
    next.state=M.copy(next.state)
    M.roll(next.state)
    next.dirty=true
  }
  if(next.dirty){
    const body=JSON.stringify(diff(next.base,withView(next.state,next.base)))
    if(body.length>190000)throw new Conflict('Large pending change. Export a backup before reviewing.')
    // A timeout with no change at the head may still be in transit. Retry
    // the same payload first. A subsequent edit will follow the acknowledgement.
    next.flight=cache.flight&&cache.v===next.v?cache.flight:{id:M.uid(),body}
  }else if(cache.flight&&cache.v===next.v){
    next.flight=cache.flight
  }
  if(!same(cache,next)&&!await persist(cache,next))return 'again'
  if(!next.flight)return 'current'
  await home.push(next.v,next.flight.id,next.flight.body)
  return 'again'
}
