import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEVEL_TRACKS, levelFallbackSong, normalizeLevelTrack, resolveLevelTrack, trackUrl,
} from '../js/MusicTracks.js';

test('Elf Level-Tracks und ihre URLs sind eindeutig definiert', () => {
  assert.deepEqual(LEVEL_TRACKS, Array.from({ length: 11 }, (_, i) => `track${i + 1}`));
  for (const [i, track] of LEVEL_TRACKS.entries()) {
    assert.equal(normalizeLevelTrack(track), track);
    assert.equal(normalizeLevelTrack(`${track}.mp3`), track);
    assert.equal(normalizeLevelTrack(i + 1), track);
    assert.equal(trackUrl(track), `artwork/tracks/${track}.mp3`);
  }
  assert.equal(normalizeLevelTrack(12), null);
  assert.equal(normalizeLevelTrack('l4'), 'track4');
  assert.equal(normalizeLevelTrack('l7'), null);
});

test('Ohne gültige Song-Angabe wird zufällig einer der elf Tracks gewählt', () => {
  for (const [i, track] of LEVEL_TRACKS.entries()) {
    assert.equal(resolveLevelTrack(undefined, () => (i + 0.5) / LEVEL_TRACKS.length), track);
  }
  assert.equal(resolveLevelTrack(null, () => 0.999999), 'track11');
  assert.equal(resolveLevelTrack('', () => 0.5), 'track6');
  assert.equal(resolveLevelTrack('ungueltig', () => 0.25), 'track3');
  assert.equal(resolveLevelTrack('track11', () => 0), 'track11');
});

test('Auch 18 Level verwenden ausschließlich vorhandene Chiptune-Fallbacks', () => {
  assert.equal(levelFallbackSong(0), 'l1');
  assert.equal(levelFallbackSong(5), 'l6');
  assert.equal(levelFallbackSong(6), 'l7');
  assert.equal(levelFallbackSong(7), 'l1');
  assert.equal(levelFallbackSong(17), 'l4');
  assert.equal(levelFallbackSong(99), 'l2');
  assert.equal(levelFallbackSong(-1), 'l1');
  assert.equal(levelFallbackSong(undefined), 'l1');
});
