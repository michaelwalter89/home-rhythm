// Bundled locally. No Firebase runtime is initialised by the local-only path.
import {initializeApp} from 'firebase/app'
import {initializeAuth,indexedDBLocalPersistence,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,onAuthStateChanged,connectAuthEmulator} from 'firebase/auth'
import {initializeFirestore,memoryLocalCache,doc,getDocFromServer,getDocsFromServer,
  collection,query,where,orderBy,limit,runTransaction,onSnapshot,serverTimestamp,
  setDoc,deleteDoc,writeBatch,connectFirestoreEmulator} from 'firebase/firestore'

export default async function connect(options){
  const {emulator,...config}=options
  const app=initializeApp(config,'rhythm-pilot')
  const auth=initializeAuth(app,{persistence:indexedDBLocalPersistence})
  const db=initializeFirestore(app,{localCache:memoryLocalCache()})
  if(emulator){
    if(location.hostname!=='127.0.0.1'||config.projectId!=='demo-rhythm')throw Error('Local tests only')
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
    connectFirestoreEmulator(db,'127.0.0.1',8080)
  }
  await auth.authStateReady()
  return {
    user:()=>auth.currentUser,
    change:cb=>onAuthStateChanged(auth,cb),
    login:(email,password)=>signInWithEmailAndPassword(auth,email,password),
    logout:()=>signOut(auth),
    reset:email=>sendPasswordResetEmail(auth,email),
    home:id=>house(db,id,auth.currentUser.uid)
  }
}

export function house(db,id,uid){
  const valid=s=>/^[A-Za-z0-9_-]{16,96}$/.test(s)
  if(!valid(id)||!valid(uid))throw Error('Invalid ID')
  const root=doc(db,'homes',id),parts=collection(root,'parts'),changes=collection(root,'changes')
  const access=collection(root,'access')
  const member=who=>{
    if(!valid(who))throw Error('Invalid account ID')
    return doc(access,who)
  }
  const data=async ref=>(await getDocFromServer(ref)).data()
  const head=async()=>{
    const h=await data(root)
    if(!h?.ready||h.format!==1)throw Error('Household unavailable')
    return h
  }
  const part=i=>doc(parts,String(i).padStart(3,'0'))
  async function initial(n){
    const docs=await getDocsFromServer(parts)
    if(docs.size!==n||docs.docs.some((d,i)=>d.id!==part(i).id))throw Error('Incomplete upload')
    return docs.docs.map(d=>d.data().body).join('')
  }
  // Only the owner can read staging. Check every part against the exact
  // portable backup before sealing. A retried upload cannot overwrite a part.
  async function create(body,resume=false){
    const chunks=body.match(/[\s\S]{1,90000}/gu)
    if(!chunks?.length||chunks.length>256)throw Error('Backup exceeds pilot size')
    if(!resume)await setDoc(root,{owner:uid,n:chunks.length,v:0,tip:'',ready:false,format:1})
    const h=await data(root)
    if(h.owner!==uid||h.n!==chunks.length)throw Error('Different upload')
    const existing=new Map((await getDocsFromServer(parts)).docs.map(d=>[d.id,d.data().body]))
    for(let offset=0;offset<chunks.length;offset+=10){
      const batch=writeBatch(db)
      for(let i=offset;i<Math.min(offset+10,chunks.length);i++){
        const ref=part(i)
        if(!existing.has(ref.id))batch.set(ref,{body:chunks[i]})
        else if(existing.get(ref.id)!==chunks[i])throw Error('Different backup')
      }
      await batch.commit()
    }
    if(await initial(h.n)!==body)throw Error('Verification failed')
    if(!h.ready)await runTransaction(db,async tx=>{
      const snap=await tx.get(root)
      if(!snap.data().ready)tx.update(root,{ready:true})
    })
    return head()
  }
  async function pull(after,through){
    const result=await getDocsFromServer(query(changes,where('v','>',after),where('v','<=',through),orderBy('v'),limit(100)))
    return result.docs.map(d=>({id:d.id,...d.data()}))
  }
  async function push(v,op,body){
    if(body.length>190000)throw Error('Change exceeds pilot size')
    return runTransaction(db,async tx=>{
      const h=(await tx.get(root)).data()
      if(h.v!==v)return false
      tx.set(doc(changes,op),{v:v+1,body,by:uid,at:serverTimestamp()})
      tx.update(root,{v:v+1,tip:op})
      return true
    }).catch(async error=>{
      // Some races are rejected by rules before the transaction retries.
      // Only retry after a fresh authorised read proves the head advanced.
      if(error.code==='permission-denied'&&(await head()).v>v)return false
      throw error
    })
  }
  return {id,uid,head,initial,create,pull,push,
    watch:(notify,fail)=>onSnapshot(root,{includeMetadataChanges:true},snap=>{
      if(!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites)notify(snap.data())
    },fail),
    invite:who=>setDoc(member(who),{at:serverTimestamp(),state:'invited'}),
    accept:()=>runTransaction(db,async tx=>{
      const ref=member(uid),a=(await tx.get(ref)).data()
      if(a?.state==='invited')tx.update(ref,{state:'active'})
    }),
    revoke:who=>deleteDoc(member(who)),
    list:async()=>(await getDocsFromServer(access)).docs.map(d=>({uid:d.id,state:d.data().state}))
  }
}
