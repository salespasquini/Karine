// LifeOS: abre sem internet e mostra os avisos com o app fechado. Os dados de vocês nunca são guardados aqui.
const V = 'lifeos-' + 'VERSAO', F = ['ARQUIVOS'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(F.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('lifeos-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(caches.open(V).then((c) => c.match('./')).then((r) => r || fetch(e.request))); return; }
  e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* mostra o aviso genérico: o iPhone exige que todo push apareça */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'LifeOS', { body: m.corpo || '', icon: './icone-192.png', data: m.tabela && m.id ? m.tabela + ':' + m.id : null }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const aviso = e.notification.data;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => {
    const c = l.find((x) => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(self.registration.scope + (aviso ? '?aviso=' + aviso : ''));
    if (aviso) c.postMessage({ aviso });
    return c.focus();
  }));
});
