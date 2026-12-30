// AudioManager – prozedurale Soundeffekte und 8-Bit-Chiptune-Musik via Web Audio API.
// Keine Samples, keine externen Dateien. Autoplay-Beschränkung: unlock() erst
// nach einer Nutzerinteraktion. Getrennte Lautstärkeregler für Musik/Effekte.
// Die Musik selbst steckt in js/ChipEngine.js + js/Songs.js (Tracker-Stil).

import { ChipEngine } from './ChipEngine.js';
import { SONGS } from './Songs.js';

export class AudioManager {
  constructor(cfg) {
    this.cfg = cfg;
    this.ctx = null;
    this.sfxVolume = 0.8;
    this.musicVolume = 0.5;
    this.enabled = true;
    this._roll = null;      // laufender Roll-Generator
    this._chip = null;      // Chiptune-Sequencer (lazy, nach unlock)
    this._songId = null;    // aktuell gespieltes Lied
    this._lastImpact = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.25;
      this.musicGain.connect(this.master);
      this._noiseBuffer = this._makeNoise(1.0);
    } catch {
      this.enabled = false;
    }
  }

  setSfxVolume(v) { this.sfxVolume = v; if (this.sfxGain) this.sfxGain.gain.value = v; }
  setMusicVolume(v) { this.musicVolume = v; if (this.musicGain) this.musicGain.gain.value = v * 0.25; }

  _makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  //param ist ein AudioParam (z.B. gain.gain)
  _env(param, t0, a, d, peak = 1) {
    param.setValueAtTime(0.0001, t0);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0001), t0 + a);
    param.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  _osc(type, freq, t0, dur, peak, dest, slideTo) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    this._env(g.gain, t0, 0.005, dur, peak);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  _noiseHit(t0, dur, peak, filterFreq, q = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq; f.Q.value = q;
    const g = this.ctx.createGain();
    this._env(g.gain, t0, 0.003, dur, peak);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  // ---------- Effekte ----------
  play(name, param = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'wall': {
        const p = Math.min(1, param / 600);
        if (t - this._lastImpact < 0.05) return;
        this._lastImpact = t;
        this._noiseHit(t, 0.08 + p * 0.06, 0.25 + p * 0.5, 300 + p * 500, 2);
        this._osc('sine', 120 + p * 60, t, 0.08, 0.2 + p * 0.3);
        break;
      }
      case 'key':
        this._osc('sine', 880, t, 0.12, 0.3);
        this._osc('sine', 1320, t + 0.07, 0.18, 0.3);
        break;
      case 'chip':
        this._osc('triangle', 1560, t, 0.07, 0.22);
        this._osc('triangle', 2080, t + 0.05, 0.09, 0.18);
        break;
      case 'energy':
        this._osc('sine', 520, t, 0.25, 0.25, null, 780);
        break;
      case 'door':
        this._noiseHit(t, 0.4, 0.3, 180, 1);
        this._osc('sawtooth', 70, t, 0.35, 0.15, null, 50);
        break;
      case 'switch':
        this._osc('square', 300, t, 0.05, 0.2);
        this._osc('square', 200, t + 0.05, 0.07, 0.18);
        break;
      case 'buy':
        this._osc('sine', 660, t, 0.1, 0.25);
        this._osc('sine', 880, t + 0.08, 0.1, 0.25);
        this._osc('sine', 1100, t + 0.16, 0.16, 0.25);
        break;
      case 'teleport':
        this._osc('sine', 300, t, 0.25, 0.3, null, 1200);
        this._noiseHit(t, 0.2, 0.15, 2000, 4);
        break;
      case 'damage':
        this._osc('sawtooth', 200, t, 0.2, 0.35, null, 80);
        this._noiseHit(t, 0.15, 0.3, 500, 1);
        break;
      case 'explosion':
        this._noiseHit(t, 0.6, 0.7, 150, 0.7);
        this._osc('sine', 90, t, 0.5, 0.5, null, 40);
        break;
      case 'fall':
        this._osc('sine', 600, t, 0.8, 0.3, null, 90);
        break;
      case 'crack':
        this._noiseHit(t, 0.12, 0.25, 900, 3);
        break;
      case 'break':
        this._noiseHit(t, 0.35, 0.5, 600, 1);
        this._noiseHit(t + 0.05, 0.3, 0.35, 1500, 2);
        break;
      case 'levelclear': {
        const notes = [523, 659, 784, 1047];
        notes.forEach((f, i) => this._osc('sine', f, t + i * 0.12, 0.3, 0.25));
        break;
      }
      case 'gameover': {
        const notes = [400, 340, 260, 180];
        notes.forEach((f, i) => this._osc('triangle', f, t + i * 0.18, 0.35, 0.25));
        break;
      }
      case 'polarity':
        this._osc('sine', param === 1 ? 700 : param === -1 ? 400 : 550, t, 0.12, 0.2);
        break;
      case 'item':
        this._osc('triangle', 500, t, 0.08, 0.22, null, 700);
        break;
      case 'rescue':
        this._osc('sine', 400, t, 0.3, 0.3, null, 900);
        this._noiseHit(t, 0.25, 0.15, 1200, 3);
        break;
    }
  }

  // ---------- Rollgeräusch: abhängig von Geschwindigkeit und Material ----------
  startRoll() {
    if (!this.enabled || !this.ctx || this._roll) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 1.5;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start();
    this._roll = { src, f, g };
  }

  updateRoll(speed, onIce, moving) {
    if (!this._roll) return;
    const target = moving ? Math.min(0.35, speed / 1400) : 0;
    const t = this.ctx.currentTime;
    this._roll.g.gain.setTargetAtTime(target, t, 0.08);
    this._roll.f.frequency.setTargetAtTime(onIce ? 900 : 220 + speed * 0.5, t, 0.1);
  }

  stopRoll() {
    if (!this._roll) return;
    try { this._roll.src.stop(); } catch { /* bereits gestoppt */ }
    this._roll = null;
  }

  // ---------- Musik: 8-Bit-Chiptune pro Lied (siehe js/Songs.js) ----------
  // Spielbar erst nach unlock() (Autoplay-Regel); aufrufend: Game.
  playMusic(songId) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const song = SONGS[songId];
    if (!song) return;
    if (!this._chip) this._chip = new ChipEngine(this.ctx, this.musicGain);
    this._songId = songId;
    this._chip.play(song);
  }

  stopMusic() {
    this._songId = null;
    if (this._chip) this._chip.stop();
  }

  // Spielt nur, wenn Audio schon freigeschaltet ist (kein Autoplay-Versuch)
  // und ein anderes Lied läuft – vermeidet Neustarts bei wiederholten Aufrufen.
  playMusicIfReady(songId) {
    if (this._chip && this._songId !== songId) this.playMusic(songId);
  }

  currentSong() { return this._songId; }

  // Pause/Resume halten den Sequencer an der aktuellen Stelle
  pauseMusic() { if (this._chip) this._chip.suspend(); }
  resumeMusic() { if (this._chip) this._chip.resume(); }
}