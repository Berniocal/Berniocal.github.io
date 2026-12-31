const KEY='bernio-secret-hitler-v5';
const files=['./','index.html','secret-hitler-tisk-A4.pdf','secret-hitler-tisk-A4-v2.pdf','secret-hitler-tisk-A4-v3.pdf','style.css','app.mjs','style-v4.css','app-v4.mjs','app-v5.mjs','engine.mjs','net-v22.mjs','lan-v22.mjs','transport.mjs','compact.mjs','qr.mjs','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','../piskvorky/vendor/peerjs-1.5.5.min.js','../piskvorky/vendor/jsqr.js','../piskvorky/vendor/fflate.mjs','../piskvorky/vendor/qrcode.mjs'];
const base=self.registration.scope,paths=new Set(files.map(x=>new URL(x,base).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(KEY).then(c=>c.addAll(files.map(x=>new Request(new URL(x,base),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==KEY&&k.startsWith('bernio-secret-hitler-v')).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);u.search='';u.hash='';
 if(e.request.method!=='GET'||!paths.has(u.href))return;
 if(e.request.mode==='navigate'&&!u.pathname.endsWith('.pdf')){e.respondWith((async()=>{try{const r=await fetch(e.request,{cache:'no-store',signal:AbortSignal.timeout(3000)});if(r.ok)return r}catch{}return (await (await caches.open(KEY)).match(new URL('index.html',base).href))||Response.error()})());return;}
 e.respondWith(caches.open(KEY).then(c=>c.match(u.href)).then(r=>r||fetch(e.request)));
});
