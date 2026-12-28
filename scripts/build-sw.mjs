// Gera o service worker com a lista exata de arquivos do build: o app abre sem internet.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
const root = 'docs', h = createHash('sha256');
const walk = (d) => readdirSync(d).filter((f) => ![join(root, 'closet'), join(root, 'lifeos')].includes(join(d, f))).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(root).filter((f) => !/sw\.js$|\.nojekyll$/.test(f)).sort();
files.forEach((f) => h.update(f).update(readFileSync(f)));
const list = files.map((f) => './' + relative(root, f)).filter((f) => f !== './base.bin' && f !== './index.html');
writeFileSync(join(root, '.nojekyll'), '');
writeFileSync(join(root, 'sw.js'), `const V='vico-${h.digest('hex').slice(0, 12)}',F=${JSON.stringify(['./', ...list])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('vico-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\\/(closet|lifeos)\\//.test(u.pathname))return;
if(e.request.mode==='navigate'){e.respondWith(caches.match('./').then(r=>r||fetch(e.request)));return}
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
`);
console.log('sw.js:', list.length + 1, 'arquivos');
