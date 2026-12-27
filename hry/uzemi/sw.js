const KEY='bernio-uzemi-cache-v16';
const files=['./','index.html','style.css','app.mjs','style-v16.css','app-v16.mjs','engine.mjs','realtime.mjs','net.mjs','transport.mjs','map-art.mjs','replay.mjs','races.mjs','stats.mjs','order-planning.mjs','lan.mjs','compact.mjs','qr.mjs','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','../piskvorky/vendor/peerjs-1.5.5.min.js','../piskvorky/vendor/jsqr.js','../piskvorky/vendor/fflate.mjs','../piskvorky/vendor/qrcode.mjs'];
const base=self.registration.scope,paths=new Set(files.map(x=>new URL(x,base).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(KEY).then(c=>c.addAll(files.map(file=>new Request(new URL(file,base),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==KEY&&k.startsWith('bernio-uzemi-cache-')).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);u.search='';u.hash='';if(e.request.method!=='GET'||!paths.has(u.href))return;e.respondWith(caches.open(KEY).then(c=>c.match(u.href)).then(r=>r||fetch(e.request)))});
