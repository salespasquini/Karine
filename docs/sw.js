const V='vico-7dc043d324a3',F=["./","./assets/esm-DfmuYu9P.js","./assets/esm-NBP2GrZr.js","./assets/figtree-latin-ext-wght-normal-Bvw4GXKz.woff2","./assets/figtree-latin-wght-normal-BotCrtXF.woff2","./assets/index-CozntG-p.js","./assets/index-DY0kUgui.css","./assets/marcellus-latin-400-normal-D3-Blw1c.woff2","./assets/web-DxwjhrJs.js","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('vico-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(e.request.mode==='navigate'){e.respondWith(caches.match('./').then(r=>r||fetch(e.request)));return}
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
