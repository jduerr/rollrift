import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEVEL_TRACKS, levelFallbackSong, normalizeLevelTrack, resolveLevelTrack, trackUrl,
} from '../js/MusicTracks.js';

test('Sechs Level-Tracks und ihre URLs sind eindeutig definiert', () => {
  assert.deepEqual(LEVEL_TRACKS, ['track1', 'track2', 'track3', 'track4', 'track5', 'track6']);
  for (const track of LEVEL_TRACKS) {
    assert.equal(normalizeLevelTrack(track), track);
    assert.equal(normalizeLevelTrack(`${track}.mp3`), track);
    assert.equal(trackUrl(track), `artwork/tracks/${track}.mp3`);
  }
  assert.equal(normalizeLevelTrack(3), 'track3');
  assert.equal(normalizeLevelTrack('l4'), 'track4');
  assert.equal(normalizeLevelTrack('l7'), null);
});

test('Ohne gültige Song-Angabe wird zufällig einer der sechs Tracks gewählt', () => {
  assert.equal(resolveLevelTrack(undefined, () => 0), 'track1');
  assert.equal(resolveLevelTrack(null, () => 0.999999), 'track6');
  assert.equal(resolveLevelTrack('', () => 0.5), 'track4');
  assert.equal(resolveLevelTrack('ungueltig', () => 0.25), 'track2');
  assert.equal(resolveLevelTrack('track5', () => 0), 'track5');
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
