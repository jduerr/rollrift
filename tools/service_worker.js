// RELEASE wird beim Pages-Build aus den ausgelieferten Dateien erzeugt.
const scope = self.registration.scope;
const cachePrefix = 'rollrift:';
const cacheName = RELEASE.cacheName;
const files = new Map(RELEASE.files.map(([path, integrity]) => [new URL(path, scope).href, integrity]));
const home = new URL('index.html', scope).href;
let hadActiveWorker = false;

self.addEventListener('install', (event) => {
  hadActiveWorker = Boolean(self.registration.active);
  event.waitUntil((async () => {
    // Der Splash-Preloader hat denselben Cache bereits füllen können. Vorhandene
    // Einträge werden nicht noch einmal aus dem Netz geladen.
    const cache = await caches.open(cacheName);
    const entries = await Promise.all([...files].map(async ([url, integrity]) => {
      const cached = await cache.match(url);
      if (cached) return [url, null];
      const source = new URL(url);
      source.searchParams.set('v', RELEASE.build);
      const response = await fetch(source, { cache: 'no-store', integrity });
      if (!response.ok) throw new Error(`Offline-Datei konnte nicht geladen werden: ${url}`);
      return [url, response];
    }));
    await Promise.all(entries.map(([url, response]) => response ? cache.put(url, response) : null));
    // Nach vollständig gecachtem Release darf die neue Version sofort aktiv werden.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
    if (hadActiveWorker) {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({ type: 'ROLLRIFT_UPDATED', version: RELEASE.version });
      }
    }
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = event.request.mode === 'navigate' && url.href === scope ? home : url.href;
  if (!files.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(key) || fetch(event.request);
  })());
});
