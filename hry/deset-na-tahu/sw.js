/* One complete, versioned offline bundle. Never touch other Bernio apps. */
const VERSION=24, PREFIX='bernio-deset-na-tahu-', CACHE=PREFIX+'v'+VERSION, BASE=new URL('./',self.location.href);
const versioned=p=>{const u=new URL(p,BASE);u.searchParams.set('v',VERSION);return u.href;};
const INDEX=versioned('index.html');
const FILES=['index.html','flags.js','cards.js','flags-extra.js','cards-extra.js','legacy-v5.js','legacy-v6.js','legacy-v7.js','legacy-v8.js','shapes.js','cards-shapes.js','cards-250.js','cards-yesno.js','cards-actors.js','cards-social.js','cards-variety.js','cards-challenge.js','cards-clean.js','cards-clarity.js','cards-grouped.js','cards-literature.js','engine.js','voice.js','game.js','style.css','pwa.js','manifest.webmanifest'].map(versioned).concat(['icon-192.png','icon-512.png'].map(p=>new URL(p,BASE).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{const existed=await caches.has(CACHE),cache=await caches.open(CACHE);try{await cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})));const index=await cache.match(INDEX);if(!index||!(await index.text()).includes('name="bernio-release" content="'+VERSION+'"'))throw Error('Incomplete release');}catch(error){if(!existed)await caches.delete(CACHE);throw error;}await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='BERNIO_VERSION')event.ports[0]?.postMessage({version:VERSION});});
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==BASE.origin||!u.pathname.startsWith(BASE.pathname))return;
 if(r.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(INDEX);if(Number(u.searchParams.get('v'))>VERSION){try{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4000);try{const fresh=await fetch(r,{cache:'reload',signal:ctrl.signal});if(fresh.ok)return fresh;}finally{clearTimeout(timer);}}catch{}}return cached||fetch(r);})());return;}
 if(FILES.includes(u.href)){event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(r))||fetch(r);})());}
});
