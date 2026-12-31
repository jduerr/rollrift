// RELEASE wird beim Pages-Build aus den ausgelieferten Dateien erzeugt.
const scope = self.registration.scope;
const cachePrefix = 'rollrift:';
const cacheName = RELEASE.cacheName;
const files = new Map(RELEASE.files.map(([path, integrity]) => [new URL(path, scope).href, integrity]));
const home = new URL('index.html', scope).href;
let hadActiveWorker = false;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function matchesIntegrity(response, integrity) {
  if (!response || !integrity?.startsWith('sha256-')) return false;
  try {
    const content = await response.clone().arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', content);
    return toBase64(digest) === integrity.slice('sha256-'.length);
  } catch {
    return false;
  }
}

async function removeOldCaches() {
  const keys = await caches.keys();
  await Promise.all(keys
    .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
    .map((key) => caches.delete(key)));
}

self.addEventListener('install', (event) => {
  hadActiveWorker = Boolean(self.registration.active);
  event.waitUntil((async () => {
    // Der Splash-Preloader hat denselben Cache bereits füllen können. Nur eine
    // per SHA-256 geprüfte Response wird ohne erneuten Netzaufruf übernommen.
    const cache = await caches.open(cacheName);
    const entries = await Promise.all([...files].map(async ([url, integrity]) => {
      const cached = await cache.match(url);
      if (cached && await matchesIntegrity(cached, integrity)) return [url, null];
      const source = new URL(url);
      source.searchParams.set('v', RELEASE.build);
      const response = await fetch(source, { cache: 'no-store', integrity });
      if (!response.ok) throw new Error(`Offline-Datei konnte nicht geladen werden: ${url}`);
      return [url, response];
    }));
    await Promise.all(entries.map(([url, response]) => response ? cache.put(url, response) : null));
    // Ein Update bleibt zunächst wartend. Das Spiel lädt dadurch nie mitten im
    // Betrieb neue Module; Pwa.js aktiviert es im Menü oder nach Bestätigung.
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!hadActiveWorker) {
      // Beim allerersten Installationslauf darf die aktuelle Seite sofort
      // kontrolliert werden. Bei Updates bleibt der alte Controller bestehen.
      await self.clients.claim();
    } else {
      for (const client of clients) {
        client.postMessage({ type: 'ROLLRIFT_UPDATED', version: RELEASE.version });
      }
    }
    // Alte Caches bleiben bei offenen Clients erhalten. So kann ein laufendes
    // Spiel nicht auf neue Dateien umschalten; ohne Clients ist Aufräumen sicher.
    if (!clients.length) await removeOldCaches();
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
