import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioManager } from '../js/AudioManager.js';
import { LEVEL_TRACKS } from '../js/MusicTracks.js';
import { UI } from '../js/UI.js';

function audioManager() {
  const audio = new AudioManager({});
  audio.unlock = () => {};
  audio.ctx = { state: 'running' };
  return audio;
}

test('Pausenmenü speichert beide Lautstärken und schaltet nur Musik stumm', t => {
  const inputs = [];
  const original = globalThis.document;
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  globalThis.document = {
    createElement(tag) {
      const node = Object.assign(new EventTarget(), { append() {}, setAttribute() {} });
      if (tag === 'input') inputs.push(node);
      return node;
    },
  };
  const audio = audioManager();
  audio.musicGain = { gain: {} };
  audio._fileAudio = { paused: true };
  const settings = {};
  const ui = Object.assign(Object.create(UI.prototype), {
    game: { audio, saveManager: { setSetting(k, v) { settings[k] = v; } } },
    showScreen: (_, build) => build({ append() {} }),
    hud: { classList: { add() {} } },
  });
  ui.showPause();
  const [music, sfx, mute] = inputs;
  mute.checked = true;
  mute.dispatchEvent(new Event('change'));
  music.valueAsNumber = .35;
  music.dispatchEvent(new Event('input'));
  sfx.valueAsNumber = .65;
  sfx.dispatchEvent(new Event('input'));
  assert.deepEqual(settings, { musicMuted: true, musicVolume: .35, sfxVolume: .65 });
  assert.equal(audio.sfxVolume, .65);
  assert.equal(audio.musicGain.gain.value, 0);
  assert.equal(audio._fileAudio.muted, true);
  mute.checked = false;
  mute.dispatchEvent(new Event('change'));
  assert.equal(audio._fileAudio.muted, false);
  assert.equal(audio._fileAudio.volume, .35);
  assert.equal(audio.musicGain.gain.value, .35 * .25);
  assert.equal(audio._fileAudio.paused, true);
});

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
  assert.ok(LEVEL_TRACKS.includes(audio.currentSong()));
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
