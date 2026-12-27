import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing'
import {readFileSync} from 'node:fs'
import {doc,setDoc,deleteDoc,getDoc,getDocs,collection,updateDoc,Timestamp} from 'firebase/firestore'
import {house} from '../cloud/firebase.mjs'
import {uid} from '../model.mjs'
import assert from 'node:assert/strict'

const env=await initializeTestEnvironment({projectId:'demo-rhythm',firestore:{
  host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')}})
const [a,b,c,x,h,k]=Array.from({length:6},uid)
const login=id=>env.authenticatedContext(id,{firebase:{sign_in_provider:'password'}}).firestore()
const A=login(a),B=login(b),C=login(c),X=login(x),none=env.unauthenticatedContext().firestore()
const home=(db,id=h)=>doc(db,'homes',id)
const acl=(db,id)=>doc(home(db),'access',id)
const part=db=>doc(home(db),'parts','000')
const owner=house(A,h,a),guest=house(B,h,b)
try{
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore()
    for(const id of [a,b,c])await setDoc(doc(db,'pilots',id),{enabled:true})
  })
  await assertFails(setDoc(doc(X,'pilots',x),{enabled:true}))
  await assertFails(house(X,uid(),x).create('x'))
  await assertSucceeds(owner.create('synthetic'))
  await assertSucceeds(house(C,k,c).create('independent'))
  for(const client of [none,B,C,X]){
    await assertFails(getDoc(home(client)))
    await assertFails(getDoc(part(client)))
    await assertFails(getDocs(collection(home(client),'changes')))
    await assertFails(setDoc(acl(client,b),{state:'active'}))
    await assertFails(updateDoc(home(client),{owner:c}))
  }
  await assertFails(getDoc(home(A,k)))
  await assertFails(getDocs(collection(A,'homes')))
  await assertFails(deleteDoc(home(A)))
  await assertFails(updateDoc(home(A),{v:1,tip:uid()}))
  await assertFails(setDoc(part(A),{body:'replace'}))
  await assertFails(owner.invite(a))
  await assertSucceeds(owner.invite(b))
  await assertFails(getDoc(part(B)))
  await assertFails(updateDoc(acl(C,b),{state:'active'}))
  await assertFails(updateDoc(acl(B,b),{state:'active',admin:true}))
  await env.withSecurityRulesDisabled(ctx=>updateDoc(acl(ctx.firestore(),b),{at:Timestamp.fromMillis(1)}))
  await assertFails(guest.accept())
  await owner.invite(b)
  await assertSucceeds(guest.accept())
  assert.equal(await guest.initial(1),'synthetic')
  await assertFails(guest.invite(c))
  await assertFails(guest.list())
  await assertFails(deleteDoc(acl(B,b)))
  await assertFails(updateDoc(home(B),{owner:b}))
  await assertFails(setDoc(doc(home(B),'changes',uid()),{v:1,body:'[]'}))
  const op=uid()
  await assertSucceeds(guest.push(0,op,'[]'))
  assert.equal(await owner.push(0,uid(),'[]'),false)
  await assertFails(deleteDoc(doc(home(A),'changes',op)))
  await assertFails(updateDoc(doc(home(B),'changes',op),{body:'edit'}))
  await assertFails(house(B,h,a).push(1,uid(),'[]'))
  await assertFails(house(C,h,c).push(1,uid(),'[]'))
  await owner.revoke(b)
  await assertFails(guest.head())
  await assertFails(guest.push(1,uid(),'[]'))
  await assertFails(guest.pull(0,1))
  console.log('PASS pilot gate, two homes, invitation binding, expiry, owner controls, immutable records, revision and revocation')
}finally{await env.cleanup()}
