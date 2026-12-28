// Service worker do closet: guarda o app para abrir sem internet. Modelos e motor de IA entram só quando usados.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
const root = '../docs/closet', h = createHash('sha256'), walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(root).filter((f) => !/[\\/]sw\.js$/.test(f)).sort(); files.forEach((f) => h.update(relative(root, f)).update(readFileSync(f)));
const list = files.filter((f) => !/\.(wasm|onnx)$/.test(f) && !/index\.html$/.test(f)).map((f) => './' + relative(root, f));
writeFileSync(join(root, 'sw.js'), `const V='alinho-${h.digest('hex').slice(0, 12)}',F=${JSON.stringify(['./', ...list])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^alinho-[0-9a-f]{12}$/.test(x)&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(e.request.mode==='navigate'){e.respondWith(caches.open(V).then(c=>c.match('./')).then(r=>r||fetch(e.request)));return}
e.respondWith(caches.open(V).then(async c=>{const r=await c.match(e.request,{ignoreSearch:true});if(r)return r;const n=await fetch(e.request);if(n.ok&&u.pathname.endsWith('.wasm'))c.put(e.request,n.clone());return n}))});
`);
console.log('closet/sw.js:', list.length + 1, 'arquivos');
