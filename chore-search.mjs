// Temporary index for one Add chore dialog. Never change stored names or IDs.
function words(name){
  const text=name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  const parts=text.split(' ').filter(Boolean)
  const terms=parts.filter(t=>!['the','a','an'].includes(t))
  const tokens=(terms.length?terms:parts).map(t=>{
    if(t.length>5&&t.endsWith('ing'))return t.slice(0,-3).replace(/([bgnprt])\1$/,'$1')
    if(t.length>3&&!t.endsWith('ss')&&t.endsWith('s'))return t.slice(0,-1)
    return t
  })
  return {text:text||name.trim(),tokens,compact:tokens.join('')}
}

// A single insertion, deletion, substitution or adjacent transposition.
// Keep short words and numbers distinct, especially room and floor numbers.
function near(a,b){
  if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false
  if(a.length>b.length)return near(b,a)
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(a.length<b.length)return a.slice(i)===b.slice(i+1)
  return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
}
function score(q,c){
  if(q.text===c.text)return {score:1000,duplicate:true}
  if(!q.compact||!c.compact)return
  if(q.compact===c.compact)return {score:950,duplicate:true}
  const remaining=c.tokens.slice()
  let points=0,partial=false,typos=0
  // Each term consumes one word. Match exact words before fragments.
  const pending=[]
  for(const term of q.tokens){
    const i=remaining.indexOf(term)
    if(i<0)pending.push(term)
    else{remaining.splice(i,1);points+=100}
  }
  for(const term of pending){
    let best=0,index=-1
    for(let i=0;i<remaining.length;i++){
      const word=remaining[i]
      const rank=near(term,word)?85:word.startsWith(term)?75:
        term.length>=2&&word.includes(term)?60:0
      if(rank>best){best=rank;index=i}
    }
    if(index<0){
      // A compound can be typed together or apart, e.g. bedsheets or dish washer.
      if(q.compact.length>=4&&c.compact.includes(q.compact))return {score:55,duplicate:false}
      return
    }
    if(best===85)typos++
    else partial=true
    points+=best
    remaining.splice(index,1)
  }
  // A shared keyword is useful while typing but too broad to interrupt a save.
  const duplicate=!partial&&remaining.length===0&&(typos<=1||typos===2&&Math.max(q.compact.length,c.compact.length)>=10)
  const rank=points/q.tokens.length+(c.text.startsWith(q.text)?8:0)-remaining.length*5
  return {score:rank+(duplicate?500:0),duplicate}
}
export function choreSearch(chores){
  const index=chores.map(chore=>({chore,name:words(chore.name)}))
  return value=>{
    if(!value.trim())return []
    const query=words(value),matches=[]
    for(const {chore,name} of index){
      const result=score(query,name)
      if(result)matches.push({chore,...result})
    }
    return matches.sort((a,b)=>b.score-a.score||Number(b.chore.status==='active')-Number(a.chore.status==='active'))
  }
}
