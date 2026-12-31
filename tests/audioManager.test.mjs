import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioManager } from '../js/AudioManager.js';

function audioManager() {
  const audio = new AudioManager({});
  audio.unlock = () => {};
  audio.ctx = { state: 'running' };
  return audio;
}

test('Level-Musik behält den übergebenen Chiptune-Fallback', (t) => {
  const originalAudio = globalThis.Audio;
  globalThis.Audio = class {
    constructor(url) { this.url = url; this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  t.after(() => {
    if (originalAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = originalAudio;
  });

  const audio = audioManager();
  audio.playMusic(undefined, 'l7');
  assert.match(audio.currentSong(), /^track[1-6]$/);
  assert.equal(audio._fallbackSongId, 'l7');
});

test('Menü-Musik startet nach stopMusic auch ohne ChipEngine', (t) => {
  const originalAudio = globalThis.Audio;
  globalThis.Audio = class {
    constructor() { this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  t.after(() => {
    if (originalAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = originalAudio;
  });

  const audio = audioManager();
  audio.playMusic('menu');
  audio.stopMusic();
  assert.equal(audio.currentSong(), null);
  audio.playMusicIfReady('menu');
  assert.equal(audio.currentSong(), 'menu');
});
