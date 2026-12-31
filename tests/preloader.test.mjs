import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRELOAD_CACHE, PRELOAD_FILES } from '../js/PreloadManifest.js';
import { LEVEL_FILES } from '../js/Config.js';
import { LEVEL_TRACKS, trackUrl } from '../js/MusicTracks.js';

test('Splash-Preload enthält alle eingebauten Level und Musik-Tracks', () => {
  assert.ok(PRELOAD_CACHE.length > 0);
  assert.equal(new Set(PRELOAD_FILES).size, PRELOAD_FILES.length);
  for (const file of LEVEL_FILES) assert.ok(PRELOAD_FILES.includes(file), file);
  for (const track of LEVEL_TRACKS) assert.ok(PRELOAD_FILES.includes(trackUrl(track)), track);
  assert.ok(PRELOAD_FILES.includes('artwork/tracks/menu.mp3'));
});

test('Splash-Preload enthält den kompletten lokalen Auslieferungsbestand', () => {
  for (const file of [
    'index.html', 'manifest.webmanifest', 'css/style.css',
    'js/main.js', 'js/Preloader.js', 'js/PreloadManifest.js',
    'js/i18n.js', 'js/i18n.en.js', 'js/i18n.de.js',
    'assets/rollrift-cover.svg', 'artwork/RollRift-Splash-Logo.png',
    'artwork/whileCoffee-logo.png',
  ]) assert.ok(PRELOAD_FILES.includes(file), file);
  for (const file of PRELOAD_FILES) {
    assert.ok(!file.startsWith('/') && !file.includes('..'), `Unsicherer Pfad: ${file}`);
  }
});
