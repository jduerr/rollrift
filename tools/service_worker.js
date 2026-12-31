// RELEASE wird beim Pages-Build aus den ausgelieferten Dateien erzeugt.
const scope = self.registration.scope;
const cachePrefix = `rollrift:${scope}:`;
const cacheName = cachePrefix + RELEASE.version;
const files = new Map(RELEASE.files.map(([path, integrity]) => [new URL(path, scope).href, integrity]));
const home = new URL('index.html', scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Eine neue Version wird erst freigegeben, wenn alle Dateien zu ihr passen.
    const entries = await Promise.all([...files].map(async ([url, integrity]) => {
      const source = new URL(url);
      source.searchParams.set('v', RELEASE.version);
      const response = await fetch(source, { cache: 'no-store', integrity });
      if (!response.ok) throw new Error(`Offline-Datei konnte nicht geladen werden: ${url}`);
      return [url, response];
    }));
    const cache = await caches.open(cacheName);
    await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
    // Der Browser aktiviert diese Version, sobald kein Fenster mehr die alte nutzt.
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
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
