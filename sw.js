// Cache one complete app shell together. API requests are never cached.
const CACHE='chicha-shell-23';
const FILES=['./','./index.html','./style.css','./app.js','./recipes-persian.js','./recipes-persian-table.js','./recipes-bakery.js','./community-recipes.json','./recipes-home.js','./recipes-collection.js','./recipes-extra.js','./intelligence.js','./taxonomy.js','./profiles.js','./recipe-intake.js','./device.js','./catalog.js','./starter-data.js','./kitchen.js','./meal-studio.js','./meal-studio.css','./sync.js','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
FILES.push('./art/kitchen-table.svg','./art/bowl.svg','./art/soup.svg','./art/bake.svg','./art/plate.svg');
FILES.push('./data/catalog-manifest.json',...Array.from({length:4},(_,i)=>'./data/world-'+String(i).padStart(2,'0')+'.json'));
FILES.push(...Array.from({length:16},(_,i)=>'./data/catalog-index-'+String(i).padStart(2,'0')+'.json'));
FILES.push(...Array.from({length:16},(_,i)=>'./data/recipes-'+String(i).padStart(2,'0')+'.json'));
self.addEventListener('install',e=>e.waitUntil(
 caches.open(CACHE).then(c=>c.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('chicha-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
 let url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 // Approved public contributions may change without a new app release.
 if(url.pathname.endsWith('/community-recipes.json')){
  e.respondWith(caches.open(CACHE).then(async c=>{
   try{let r=await fetch(e.request,{cache:'no-store'});if(r.ok)await c.put('./community-recipes.json',r.clone());return r}
   catch(e){return (await c.match('./community-recipes.json'))||Response.error()}
  }));return;
 }
 e.respondWith(caches.open(CACHE).then(async cache=>{
  if(e.request.mode==='navigate')return (await cache.match('./index.html'))||fetch(e.request);
  let cached=await cache.match(e.request);if(cached)return cached;
  let response=await fetch(e.request);
  // Historical shelves are optional and cached only after the user opens them.
  if(response.ok&&/\/data\/heritage-\d+\.json$/.test(url.pathname)){
   try{await cache.put(e.request,response.clone())}catch{}
  }
  return response;
 }));
});
