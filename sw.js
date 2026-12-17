const CACHE='idea-scanner-bonds-56';
const CORE=['./','./index.html','./confirmation.html','./shares.html','./bonds.html','./futures.html','./scanner.html','./journal.html','./watchlist.html','./styles.css','./auth.css','./bonds.css','./js/bonds.js','./bond-ratings.json','./js/auth.js','./js/core.js','./js/market.js','./js/journal.js','./js/scanner.js','./js/detail.js','./js/bootstrap.js','./js/sidebar.js','./news.html','./news.css','./news.js','./news-feed.json','./ai-config.js','./manifest.json','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);
 if(u.origin==='https://iss.moex.com'){e.respondWith(fetch(e.request).catch(()=>new Response(JSON.stringify({error:'MOEX ISS недоступен офлайн'}),{status:503,headers:{'Content-Type':'application/json'}})));return;}
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&u.origin===self.location.origin){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))));
});