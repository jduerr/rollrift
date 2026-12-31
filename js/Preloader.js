// Der Spielstart benötigt nur das erste Level. Vollständiges Offline-Preloading
// läuft unabhängig davon im Service Worker; weitere Inhalte werden bei Bedarf gelesen.
import { PRELOAD_CACHE } from './PreloadManifest.js';
import { t } from './i18n.js';

let preloadPromise;

export async function fetchPreloaded(path, options = {}) {
  const url = new URL(path, document.baseURI).href;
  const development = PRELOAD_CACHE.endsWith(':development');
  let cache, cached;
  try {
    cache = await globalThis.caches?.open(PRELOAD_CACHE);
    cached = await cache?.match(url);
  } catch {
    // Private Browser-Modi und volle Speicherkontingente erlauben weiterhin Online-Spiel.
  }
  if (cached?.ok && (!development || navigator.onLine === false)) return cached;

  try {
    const response = await fetch(url, options);
    if (response.ok && cache) {
      try { await cache.put(url, response.clone()); } catch { /* Netzwerkantwort bleibt verwendbar */ }
    }
    return response;
  } catch (error) {
    if (cached?.ok) return cached;
    throw error;
  }
}

export function preloadGame(onProgress) {
  if (!preloadPromise) {
    const path = 'levels/level1.json';
    onProgress?.({ loaded: 0, total: 1, percent: 0 });
    preloadPromise = fetchPreloaded(path, { cache: 'no-cache' }).then((response) => {
      if (!response.ok) throw new Error(t('error.fileLoad', { path, status: response.status }));
      onProgress?.({ loaded: 1, total: 1, percent: 100 });
    }).catch((error) => {
      preloadPromise = null;
      throw error;
    });
  }
  return preloadPromise;
}
