/* Cache only this game. Never touch other Bernio apps' offline data. */
const CACHE='bernio-deset-na-tahu-v3', PREFIX='bernio-deset-na-tahu-', BASE=new URL('./',self.location.href);
const FILES=['./','index.html','flags.js','cards.js','engine.js','game.js','style.css','pwa.js','manifest.webmanifest','icon-192.png','icon-512.png'].map(p=>new URL(p,BASE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==BASE.origin||!u.pathname.startsWith(BASE.pathname))return;
 if(r.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(new URL('index.html',BASE).href);return cached||fetch(r);})());return;}
 if(FILES.includes(u.href)){event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(r);return cached||fetch(r);})());}
});
