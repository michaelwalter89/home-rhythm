// Bump on release. The active worker keeps a consistent shell until all tabs close.
const prefix='rhythm:'+self.registration.scope+':'
const cacheName=prefix+'10'
const assets=['./','index.html','style.css','app.mjs','distribution.mjs','chore-search.mjs','routines.mjs','exercise.mjs','health.mjs','exercise-ui.mjs','model.mjs','storage.mjs','library.mjs','icons.mjs',
  'manifest.webmanifest','icon-192.png','icon-512.png','mark.svg','DMSans_400Regular.woff',
  'DMSans_700Bold.woff','Fraunces_400Regular.woff']
self.addEventListener('install',e=>e.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))
))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    return await cache.match(e.request,{ignoreSearch:true})||fetch(e.request)
  })())
})
