const prefix='pawledger/'+self.registration.scope
const name=prefix+'7feb5311139c'
const files=["index.html","portrait.webp","paw.svg","THIRD_PARTY_NOTICES.txt","assets/dm-sans-latin-ext-wght-normal-BOFOeGcA.woff2","assets/dm-sans-latin-wght-normal-Xz1IZZA0.woff2","assets/fraunces-latin-ext-wght-normal-BEz0SrGU.woff2","assets/fraunces-latin-wght-normal-rT_7SC_4.woff2","assets/fraunces-vietnamese-wght-normal-C9DpIQ5T.woff2","assets/index-Cu7he9dP.css","assets/index-DolNj3rM.js"]
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key.slice(prefix.length).length===12&&key!==name)await caches.delete(key)
 await clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 const path=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html'
 if(files.includes(path))e.respondWith(caches.open(name).then(async c=>(await c.match(path))||fetch(e.request)))
})
