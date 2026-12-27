// Build only into a new directory, never publish or change the source tree.
import {build} from 'esbuild'
import {readFileSync,copyFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const [path,out='pilot-dist']=process.argv.slice(2)
const demo=path==='--emulator'
const config=demo?{projectId:'demo-rhythm',apiKey:'demo',appId:'1:123:web:demo',emulator:true}
  :JSON.parse(readFileSync(path,'utf8'))
if(!demo&&(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(config.projectId)||
   !/^1:\d+:web:[0-9a-f]+$/.test(config.appId)||!/^AIza[\w-]{35}$/.test(config.apiKey)||
   Object.keys(config).sort().join()!=='apiKey,appId,projectId'))throw Error('Provide only public projectId, apiKey and appId.')
mkdirSync(out)
const read=f=>readFileSync(f,'utf8')
const worker=read('sw.js')
const names=[...worker.split('const assets=[')[1].split(']')[0].matchAll(/'([^']+)'/g)].map(m=>m[1])
for(const file of [...names,'sw.js','.nojekyll','dm-sans-OFL.txt','fraunces-OFL.txt']){
  if(file!=='./')copyFileSync(file,join(out,file))
}
const endpoints=demo?'http://127.0.0.1:9099 http://127.0.0.1:8080':
  'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com'
writeFileSync(join(out,'index.html'),read('index.html').replace("default-src 'self';","default-src 'self'; connect-src 'self' "+endpoints+";"))
writeFileSync(join(out,'cloud-config.mjs'),'export default '+JSON.stringify(config)+'\n')
await build({entryPoints:['cloud/firebase.mjs'],outfile:join(out,'cloud-sdk.mjs'),bundle:true,platform:'browser',
  format:'esm',target:'chrome100',minify:true,legalComments:'inline'})
