const KEY='bernio-uzemi-cache-v22-refresh1';
const files=['./','index.html','aktualizace.html','style.css','app.mjs','style-v16.css','app-v16.mjs','style-v17.css','app-v17.mjs','style-v18.css','app-v18.mjs','replay-map-v18.mjs','app-v19.mjs','replay-map-v19.mjs','app-v20.mjs','style-v20.css','net-v20.mjs','engine-v20.mjs','realtime-v20.mjs','app-v21.mjs','style-v21.css','style-v22.css','app-v22.mjs','app-v22-refresh.mjs','net-v22.mjs','lan-v22.mjs','host-handoff-v22.mjs','engine-v22.mjs','realtime-v22.mjs','replay-map-v22.mjs','engine-v21.mjs','order-planning-v21.mjs','stats-v21.mjs','race-powers-v21.mjs','engine.mjs','realtime.mjs','net.mjs','transport.mjs','map-art.mjs','replay.mjs','races.mjs','stats.mjs','order-planning.mjs','lan.mjs','compact.mjs','qr.mjs','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','../piskvorky/vendor/peerjs-1.5.5.min.js','../piskvorky/vendor/jsqr.js','../piskvorky/vendor/fflate.mjs','../piskvorky/vendor/qrcode.mjs'];
const base=self.registration.scope,paths=new Set(files.map(x=>new URL(x,base).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(KEY).then(c=>c.addAll(files.map(file=>new Request(new URL(file,base),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==KEY&&k.startsWith('bernio-uzemi-cache-')).map(k=>caches.delete(k))))])));
// Navigation must prefer the actual deployed HTML even on ordinary reload.
// Keep a bounded, fully precached offline fallback and never reload open games.
const navigationPaths=new Set(['./','index.html','aktualizace.html'].map(x=>new URL(x,base).href));
async function freshNavigation(request,url){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),3000);
 try{
  const response=await fetch(request,{cache:'no-store',signal:controller.signal});
  if(response.ok)return response;
 }catch{}finally{clearTimeout(timeout)}
 const cache=await caches.open(KEY);
 return (await cache.match(url))||(await cache.match(new URL('index.html',base).href))||Response.error();
}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);u.search='';u.hash='';
 if(e.request.method!=='GET'||!paths.has(u.href))return;
 if(e.request.mode==='navigate'&&navigationPaths.has(u.href)){e.respondWith(freshNavigation(e.request,u.href));return}
 e.respondWith(caches.open(KEY).then(c=>c.match(u.href)).then(r=>r||fetch(e.request)));
});
