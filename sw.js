const CACHE='chicha-shell-6',FILES=['./','./index.html','./style.css','./app.js','./taxonomy.js','./profiles.js','./catalog.js','./starter-data.js','./kitchen.js','./sync.js','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
FILES.push(...Array.from({length:16},(_,i)=>'./data/recipes-'+String(i).padStart(2,'0')+'.json'));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('chicha-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(e.request).then(r=>r||(e.request.mode==='navigate'?c.match('./index.html'):Response.error())))))});
