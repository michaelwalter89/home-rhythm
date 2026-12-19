import {target,active} from './model.mjs'

// Derived from the open board and immutable completion snapshots. No extra
// counters to migrate or reconcile after a correction, move or restore.
function breakdown(s,current){
  const people=new Map()
  const total={count:0,minutes:0,missing:0}
  function add(id,rule,n){
    if(n<=0)return
    if(!people.has(id))people.set(id,{id,count:0,minutes:0,missing:0,items:new Map()})
    const person=people.get(id)
    const key=JSON.stringify([rule.id,rule.name,rule.minutes])
    if(!person.items.has(key))person.items.set(key,{name:rule.name,count:0,minutes:0,missing:0})
    for(const bucket of [total,person,person.items.get(key)]){
      bucket.count+=n
      if(rule.minutes>0)bucket.minutes+=n*rule.minutes
      else bucket.missing+=n
    }
  }
  function result(){
    // Keep household order, with former members and external helpers where
    // they contributed. A historical cycle may predate today's members.
    const currentIds=new Set(current?active(s).map(m=>m.id):[])
    const ids=new Set([...currentIds,...s.members.map(m=>m.id),'other','pool'])
    const rows=[]
    for(const id of ids){
      const p=people.get(id)
      if(p)rows.push({...p,items:[...p.items.values()]})
      else if(currentIds.has(id))rows.push({id,count:0,minutes:0,missing:0,items:[]})
    }
    return {...total,rows}
  }
  return {add,result}
}

export function distribution(s,period='current'){
  const current=period==='current'
  const completed=breakdown(s,current)
  const weeks=current?[s.week]:[s.week,...s.archives].filter(w=>!period||w.start===period)
  for(const w of weeks)for(const r of w.rows)for(const e of r.events){
    completed.add(e.by,e.rule,1)
  }
  if(!current)return {completed:completed.result()}

  const remaining=breakdown(s,true)
  let setAside=0
  for(const r of s.week.rows){
    if(r.retired||r.outside)continue
    // Interval cards show the next occurrence, not hypothetical future ones.
    const n=r.again?1:Math.max(0,target(r,s.week)-r.events.length)
    if(r.owner==='later')setAside+=n
    else remaining.add(r.owner,r,n)
  }
  return {completed:completed.result(),remaining:remaining.result(),setAside}
}
