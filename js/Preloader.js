// Lädt den kompletten Spielbestand vor dem Start in den Cache Storage.
// Media-Dateien erhalten zusätzlich Blob-URLs, damit Level, Musik und Grafiken
// auch ohne aktiven Service Worker nicht erst während des Spiels nachladen.
import { PRELOAD_CACHE, PRELOAD_FILES } from './PreloadManifest.js';

const MEDIA_PATTERN = /\.(?:mp3|ogg|wav|png|jpe?g|gif|webp|avif|svg)$/i;
const objectUrls = new Map();
let preloadPromise;

function normalizePath(path) {
  return String(path).replace(/^\.\//, '').split(/[?#]/, 1)[0];
}

function absoluteUrl(path) {
  return new URL(path, document.baseURI).href;
}

async function openCache() {
  if (!('caches' in window)) throw new Error('Cache Storage wird von diesem Browser nicht unterstützt.');
  return caches.open(PRELOAD_CACHE);
}

// Gibt für bereits preloadete Medien eine Blob-URL zurück. Für alle anderen
// Dateien bleibt die ursprüngliche URL unverändert.
export function preloadedUrl(path) {
  return objectUrls.get(normalizePath(path)) || path;
}

// Level und Level-Vorschauen lesen weiterhin über fetch(), erhalten aber die
// bereits gecachte Response statt einer erneuten Netzwerk-anfrage.
export async function fetchPreloaded(path, options = {}) {
  const url = absoluteUrl(path);
  const cache = await openCache();
  const cached = await cache.match(url, { ignoreSearch: true });
  return cached || fetch(url, options);
}

// Ersetzt nach dem Preload auch statische <img>-Quellen und das CSS-Cover durch
// die lokalen Blob-URLs. So ist der erste Spielstart unabhängig vom HTTP-Cache.
export function applyPreloadedAssets(root = document) {
  for (const image of root.querySelectorAll('img[src]')) {
    const source = image.getAttribute('src');
    const url = preloadedUrl(source);
    if (url !== source) image.src = url;
  }
  const cover = preloadedUrl('assets/rollrift-cover.svg');
  document.documentElement.style.setProperty('--cover-image', `url("${cover}")`);
}

function reportProgress(onProgress, loaded, total) {
  onProgress?.({ loaded, total, percent: total ? Math.round((loaded / total) * 100) : 100 });
}

async function loadAll(onProgress) {
  const cache = await openCache();
  const total = PRELOAD_FILES.length;
  const expectedUrls = new Set(PRELOAD_FILES.map(absoluteUrl));
  reportProgress(onProgress, 0, total);

  // Sequenziell laden hält Speicher- und Netzwerk-Spitzen klein und macht den
  // Fortschritt deutlich nachvollziehbar. Online wird frisch geladen; offline
  // darf eine bereits vollständig gecachte Response den Start nicht blockieren.
  for (let index = 0; index < PRELOAD_FILES.length; index += 1) {
    const path = PRELOAD_FILES[index];
    const url = absoluteUrl(path);
    let response = await cache.match(url, { ignoreSearch: true });
    if (navigator.onLine !== false || !response) {
      let fresh;
      try {
        fresh = await fetch(url, { cache: 'no-store' });
      } catch (error) {
        // Nur ein Netzwerkfehler darf einen vorhandenen Cache-Eintrag verwenden.
        if (!response) throw error;
      }
      if (fresh) {
        // HTTP-Fehler sind echte Ladefehler und müssen den Start blockieren.
        if (!fresh.ok) {
          throw new Error(`Datei konnte nicht geladen werden: ${path} (${fresh.status})`);
        }
        response = fresh;
      }
    }
    if (!response.ok) {
      throw new Error(`Datei konnte nicht geladen werden: ${path} (${response.status})`);
    }
    const cachedResponse = response.clone();
    const blob = await response.blob();
    if (MEDIA_PATTERN.test(path)) objectUrls.set(normalizePath(path), URL.createObjectURL(blob));
    await cache.put(url, cachedResponse);
    reportProgress(onProgress, index + 1, total);
  }

  // Beim lokalen Entwicklungs-Cache können veraltete Einträge bleiben.
  // Nach einem erfolgreichen vollständigen Lauf werden sie entfernt.
  for (const request of await cache.keys()) {
    if (!expectedUrls.has(request.url)) await cache.delete(request);
  }
  return { loaded: total, total };
}

export function preloadGame(onProgress) {
  if (!preloadPromise) {
    preloadPromise = loadAll(onProgress).catch((error) => {
      preloadPromise = null;
      throw error;
    });
  }
  return preloadPromise;
}
