// Bump on release. The active worker keeps a consistent shell until all tabs close.
const prefix='rhythm:'+self.registration.scope+':'
const version='17-pilot.1'
const cacheName=prefix+version
const assets=['./','index.html','style.css','app.mjs','cloud-ui.mjs','cloud-config.mjs','cloud-records.mjs','cloud-sync.mjs','cloud-sdk.mjs','print-plan.mjs','monthly.mjs','planner.css','distribution.mjs','chore-search.mjs','routines.mjs','exercise.mjs','health.mjs','daily-health-ui.mjs','exercise-ui.mjs','model.mjs','storage.mjs','library.mjs','icons.mjs',
  'manifest.webmanifest','icon-192.png','icon-512.png','mark.svg','DMSans_400Regular.woff',
  'DMSans_700Bold.woff','Fraunces_400Regular.woff']
self.addEventListener('install',e=>e.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))
))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})()))
// Checking the keys avoids downloading files or reading all the cached bodies.
self.addEventListener('message',e=>{
  const port=e.ports[0]
  if(e.data!=='check-offline'||!port)return
  e.waitUntil((async()=>{
    try{
      const cache=await caches.open(cacheName)
      const urls=new Set((await cache.keys()).map(request=>request.url))
      const ready=assets.every(path=>urls.has(new URL(path,self.registration.scope).href))
      port.postMessage({version,ready})
    }catch{port.postMessage({version,ready:false})}
  })())
})
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    return await cache.match(e.request,{ignoreSearch:true})||fetch(e.request)
  })())
})
