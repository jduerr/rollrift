import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRELOAD_CACHE, PRELOAD_FILES } from '../js/PreloadManifest.js';
import { LEVEL_FILES } from '../js/Config.js';
import { LEVEL_TRACKS, trackUrl } from '../js/MusicTracks.js';
import { preloadGame } from '../js/Preloader.js';

test('Offline-Manifest enthält alle eingebauten Level und Musik-Tracks', () => {
  assert.ok(PRELOAD_CACHE.length > 0);
  assert.equal(new Set(PRELOAD_FILES).size, PRELOAD_FILES.length);
  for (const file of LEVEL_FILES) assert.ok(PRELOAD_FILES.includes(file), file);
  for (const track of LEVEL_TRACKS) assert.ok(PRELOAD_FILES.includes(trackUrl(track)), track);
  assert.ok(PRELOAD_FILES.includes('artwork/tracks/menu.mp3'));
});

test('Offline-Manifest enthält den kompletten lokalen Auslieferungsbestand', () => {
  for (const file of [
    'index.html', 'manifest.webmanifest', 'css/style.css',
    'js/main.js', 'js/Preloader.js', 'js/PreloadManifest.js',
    'js/i18n.js', 'js/i18n.en.js', 'js/i18n.de.js',
    'assets/rollrift-cover.svg', 'artwork/jds-rockrift-roller-logo.png',
    'artwork/whileCoffee-logo.png',
  ]) assert.ok(PRELOAD_FILES.includes(file), file);
  for (const file of PRELOAD_FILES) {
    assert.ok(!file.startsWith('/') && !file.includes('..'), `Unsicherer Pfad: ${file}`);
  }
});

test('Online-Splash startet ohne Cache Storage und wartet auf keine optionalen Medien', async (t) => {
  globalThis.document = { baseURI: 'https://rollrift.example/' };
  t.after(() => { delete globalThis.document; });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url);
    return new Response('{}');
  });
  await preloadGame();
  assert.deepEqual(requests, ['https://rollrift.example/levels/level1.json']);
});
