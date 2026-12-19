// Keeps the page itself available without a connection. Records are stored by the page and sent when the network is back.
const CACHE = 'ttorong-v10', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.png', 'voice/phrases.json'];
const VOICE = 'ttorong-voice-v1';   // saved voice lines (voice/*.mp3) and lines made by the server; kept across versions
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VOICE && !k.startsWith('ttorong-tts')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;          // server calls are never cached
  if (u.pathname.includes('/voice/') && u.pathname.endsWith('.mp3')) {            // saved voice lines never change: cache first
    e.respondWith(caches.open(VOICE).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok && /audio/.test(n.headers.get('content-type') || '')) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

// A notice from the iPad (sent by the server function "notify"). Shown even when the page is closed.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '또롱이', {
    body: d.body || '', tag: d.tag || 'ttorong', renotify: true, icon: 'icon.png', badge: 'icon.png',
    requireInteraction: !!d.urgent, vibrate: d.urgent ? [300, 120, 300, 120, 600] : [200], timestamp: d.t || Date.now(),
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  // where the notice leads: the summary page, or the camera picture that came with an alert
  const tag = e.notification.tag || '';
  const go = tag.startsWith('ttorong-sum') ? 'sum' : (tag === 'ttorong-cry' || tag === 'ttorong-watch') ? 'photo' : tag === 'ttorong-remind' ? 'memo' : '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) { if (go) c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow(go ? './#go=' + go : './');
  }));
});
