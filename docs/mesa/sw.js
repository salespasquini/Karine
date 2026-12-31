const V='mesa-f9361b86dd91',F=["./","./assets/dm-sans-latin-wght-normal-Xz1IZZA0.woff2","./assets/index-BCwtnFtq.css","./assets/index-DgYGmPii.js","./assets/lora-latin-wght-italic-DBI-iqMr.woff2","./assets/lora-latin-wght-normal-BiLcIKcI.woff2","./icon-180.png","./icon-192.png","./icon-512.png","./livro.bin","./manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^mesa-[0-9a-f]{12}$/.test(x)&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(e.request.mode==='navigate'){e.respondWith(caches.open(V).then(c=>c.match('./')).then(r=>r||fetch(e.request)));return}
e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
