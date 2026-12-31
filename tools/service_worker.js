// RELEASE wird beim Pages-Build aus den ausgelieferten Dateien erzeugt.
const scope = self.registration.scope;
const cachePrefix = 'rollrift:preload:';
const cacheName = RELEASE.cacheName;
const files = new Map(RELEASE.files.map(([path, integrity]) => [new URL(path, scope).href, integrity]));
const home = new URL('index.html', scope).href;
let hadActiveWorker = false;
let cleanup;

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

function readClientCache(client) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (value) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(typeof value === 'string' && value.startsWith(cachePrefix) ? value : null);
    };
    const timeout = setTimeout(() => finish(null), 1200);
    channel.port1.onmessage = ({ data }) => finish(data);
    try { client.postMessage({ type: 'ROLLRIFT_CACHE_STATUS' }, [channel.port2]); }
    catch { finish(null); }
  });
}

function windowClients() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(
    (clients) => clients.filter((client) => client.url.startsWith(scope)));
}

async function removeOldCaches() {
  const keys = (await caches.keys()).filter((key) => key.startsWith(cachePrefix) && key !== cacheName);
  if (!keys.length || self.registration.installing || self.registration.waiting) return;
  const liveCaches = await Promise.all((await windowClients()).map(readClientCache));
  // Ein alter oder gerade ladender Tab ohne Antwort kann noch seinen Cache benötigen.
  if (liveCaches.includes(null) || self.registration.installing || self.registration.waiting) return;
  await Promise.all(keys.filter((key) => !liveCaches.includes(key)).map((key) => caches.delete(key)));
}

self.addEventListener('install', (event) => {
  hadActiveWorker = Boolean(self.registration.active);
  event.waitUntil((async () => {
    // Der Splash-Preloader hat denselben Cache bereits füllen können. Nur eine
    // per SHA-256 geprüfte Response wird ohne erneuten Netzaufruf übernommen.
    const cache = await caches.open(cacheName);
    const entries = [...files];
    let next = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < entries.length) {
        const [url, integrity] = entries[next++];
        const cached = await cache.match(url);
        if (cached && await matchesIntegrity(cached, integrity)) continue;
        const source = new URL(url);
        source.searchParams.set('v', RELEASE.build);
        const response = await fetch(source, { cache: 'no-store', integrity });
        if (!response.ok) throw new Error(`Offline-Datei konnte nicht geladen werden: ${url}`);
        await cache.put(url, response);
      }
    }));
    // Ein Update bleibt zunächst wartend. Das Spiel lädt dadurch nie mitten im
    // Betrieb neue Module; Pwa.js aktiviert es im Menü oder nach Bestätigung.
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'ROLLRIFT_CLEAN_CACHES') {
    cleanup ??= removeOldCaches().finally(() => { cleanup = null; });
    event.waitUntil(cleanup);
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const clients = await windowClients();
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

async function cachedRange(response, range) {
  const blob = await response.blob();
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = match?.[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match?.[2]));
  const end = match?.[1] && match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
  if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start >= blob.size || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  }
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${blob.size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = event.request.mode === 'navigate' && url.href === scope ? home : url.href;
  if (!files.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const response = await cache.match(key);
    if (!response) return fetch(event.request);
    const range = event.request.headers.get('range');
    return range ? cachedRange(response, range) : response;
  })());
});
