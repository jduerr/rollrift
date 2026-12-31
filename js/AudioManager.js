// AudioManager – prozedurale Soundeffekte, Chiptune- und MP3-Musik.
// Soundeffekte und Chiptunes werden synthetisiert; alternative Musik wird aus
// artwork/tracks geladen. Autoplay-Beschränkung: unlock() erst nach einer
// Nutzerinteraktion. Getrennte Lautstärkeregler für Musik/Effekte.

import { ChipEngine } from './ChipEngine.js';
import { SONGS } from './Songs.js';
import { resolveLevelTrack, trackUrl } from './MusicTracks.js';
import { preloadedUrl } from './Preloader.js';

export class AudioManager {
  constructor(cfg) {
    this.cfg = cfg;
    this.ctx = null;
    this.sfxVolume = 0.8;
    this.musicVolume = 0.5;
    this.musicMuted = false;
    this.enabled = true;
    this._roll = null;      // laufender Roll-Generator
    this._magnet = null;    // Brummen während der Magneteinwirkung
    this._chip = null;      // Chiptune-Sequencer (lazy, nach unlock)
    this._fileAudio = null; // aktiver MP3-Track (HTMLAudioElement)
    this._songId = null;    // aktuell gewählter Track
    this._fallbackSongId = null; // Chiptune-ID für den Fallback
    this._lastImpact = -Infinity;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this._connectGraph();
    } catch {
      this.enabled = false;
    }
  }

  _connectGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.master);
    this.sfxBus = ctx.createDynamicsCompressor();
    this.sfxBus.threshold.value = -12;
    this.sfxBus.knee.value = 12;
    this.sfxBus.ratio.value = 6;
    this.sfxBus.attack.value = .003;
    this.sfxBus.release.value = .1;
    this.sfxBus.connect(this.sfxGain);
    // Wiederverwendbare Stereopositionen statt eines Panners pro Einzelstimme.
    this.sfxPans = ctx.createStereoPanner ? Array.from({ length: 9 }, (_, i) => {
      const panner = ctx.createStereoPanner();
      panner.pan.value = (i - 4) * .22;
      panner.connect(this.sfxBus);
      return panner;
    }) : null;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume * 0.25;
    this.musicGain.connect(this.master);
    this._noiseBuffer = this._makeNoise(1.0);
  }

  setSfxVolume(v) { this.sfxVolume = v; if (this.sfxGain) this.sfxGain.gain.value = v; }
  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = this.musicMuted ? 0 : v * 0.25;
    if (this._fileAudio) this._fileAudio.volume = v;
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (this._fileAudio) this._fileAudio.muted = muted;
    if (this.musicGain) this.musicGain.gain.value = muted ? 0 : this.musicVolume * 0.25;
  }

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
    o.connect(g); g.connect(dest);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  _noiseHit(t0, dur, peak, filterFreq, q, dest, sweep) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(filterFreq, t0);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
    const g = this.ctx.createGain();
    this._env(g.gain, t0, 0.003, dur, peak);
    src.connect(f); f.connect(g); g.connect(dest);
    src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    const offset = Math.random() * Math.max(0, src.buffer.duration - dur - .05);
    src.start(t0, offset); src.stop(t0 + dur + 0.05);
  }

  // ---------- Effekte ----------
  play(name, param = 0, pan = 0, volume = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || this.sfxVolume === 0 || volume < .04) return;
    this._scheduleSound(name, this.ctx.currentTime + .004, param, pan, volume);
  }

  _scheduleSound(name, t, param = 0, pan = 0, volume = 1) {
    const channel = Math.round(Math.max(-1, Math.min(1, pan)) * 4) + 4;
    const dest = channel === 4 ? this.sfxBus : (this.sfxPans?.[channel] ?? this.sfxBus);
    const tone = (type, freq, delay, duration, gain, slide) =>
      this._osc(type, freq, t + delay, duration, gain * volume, dest, slide);
    const grit = (delay, duration, gain, freq, q = 1, sweep) =>
      this._noiseHit(t + delay, duration, gain * volume, freq, q, dest, sweep);
    switch (name) {
      case 'wall':
      case 'crate': {
        const p = Math.min(1, Math.max(0, param / 600));
        if (t - this._lastImpact < .055) return;
        this._lastImpact = t;
        const metal = name === 'wall';
        grit(0, .05 + p * .08, .11 + p * .28, metal ? 780 + 1500 * p : 400, 2.4);
        tone('sine', metal ? 125 : 105, 0, .09 + p * .025, .09 + p * .23, metal ? 62 : 54);
        if (metal) tone('triangle', 850 + p * 480, .004, .1, .035 + p * .095, 730);
        break;
      }
      case 'key':
        tone('sine', 880, 0, .12, .23);
        tone('sine', 1320, .07, .18, .24);
        grit(.015, .07, .08, 3800, 3);
        break;
      case 'chip':
        tone('triangle', 1080, 0, .07, .2, 1460);
        tone('sine', 2080, .025, .095, .14);
        break;
      case 'energy':
        tone('sine', 385, 0, .23, .23, 790);
        tone('triangle', 790, .055, .18, .09, 1540);
        break;
      case 'door':
        grit(0, .05, .29, 1000, 2);
        grit(.026, .28, .36, 380, 3, 1100);
        tone('triangle', 86, .03, .27, .16, 123);
        grit(.27, .08, .21, 240, 1.4);
        break;
      case 'switch':
        grit(0, .035, .24, 1260, 2.8);
        tone('square', 220, .014, .06, .105, 148);
        break;
      case 'bridge':
        grit(0, .23, .26, 260, 2, 840);
        tone('triangle', 72, .01, .22, .18, 120);
        grit(.23, .09, .3, 640, 2.2);
        break;
      case 'buy':
        tone('sine', 660, 0, .1, .25);
        tone('sine', 880, .08, .1, .25);
        tone('sine', 1100, .16, .16, .25);
        break;
      case 'teleport':
        tone('sine', 210, 0, .19, .23, 1280);
        grit(0, .23, .22, 380, 3, 2600);
        tone('triangle', 1620, .085, .12, .09, 480);
        break;
      case 'arrival':
        tone('sine', 910, 0, .22, .19, 215);
        tone('sine', 150, 0, .11, .13, 69);
        grit(.012, .12, .22, 1400, 3, 420);
        break;
      case 'damage':
        tone('sawtooth', 200, 0, .16, .24, 80);
        grit(0, .13, .22, 500);
        break;
      case 'explosion':
        grit(0, .39, .58, 220, .7, 70);
        grit(0, .18, .27, 1540, 2, 470);
        tone('sine', 108, 0, .43, .43, 35);
        break;
      case 'fall':
        tone('sine', 640, 0, .73, .25, 62);
        grit(0, .54, .23, 2300, 1.5, 160);
        tone('sine', 68, .25, .48, .17, 30);
        break;
      case 'crack':
        grit(0, .11, .25, 1500, 3, 700);
        break;
      case 'break':
        grit(0, .26, .36, 500);
        grit(.04, .27, .32, 1800, 2, 600);
        break;
      case 'levelclear': {
        const notes = [523, 659, 784, 1047];
        notes.forEach((f, i) => tone('sine', f, i * .12, .3, .25));
        break;
      }
      case 'gameover': {
        const notes = [400, 340, 260, 180];
        notes.forEach((f, i) => tone('triangle', f, i * .18, .35, .25));
        break;
      }
      case 'polarity': {
        const pitch = param === 1 ? 780 : param === -1 ? 340 : 520;
        tone('triangle', 525, 0, .13, .2, pitch);
        tone('sine', 970, .02, .12, .12, pitch * 1.48);
        grit(0, .08, .13, param > 0 ? 1750 : 780, 4);
        break;
      }
      case 'item':
        tone('triangle', 500, 0, .08, .22, 700);
        break;
      case 'rescue':
        tone('sine', 400, 0, .3, .3, 900);
        grit(0, .25, .15, 1200, 3, 2200);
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
    const friction = this.ctx.createBiquadFilter();
    friction.type = 'bandpass'; friction.frequency.value = 700; friction.Q.value = 2.2;
    const texture = this.ctx.createGain();
    texture.gain.value = 0;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(f); f.connect(g);
    src.connect(friction); friction.connect(texture); texture.connect(g);
    g.connect(this.sfxBus);
    src.onended = () => {
      src.disconnect(); f.disconnect(); friction.disconnect(); texture.disconnect(); g.disconnect();
    };
    src.start();
    this._roll = { src, f, g, friction, texture, nextUpdate: 0 };
  }

  updateRoll(speed, onIce, moving) {
    const roll = this._roll;
    if (!roll) return;
    const t = this.ctx.currentTime;
    if (t < roll.nextUpdate) return;
    roll.nextUpdate = t + .025;
    const target = moving ? Math.min(.25, Math.max(0, speed - 16) / 1600) : 0;
    roll.g.gain.setTargetAtTime(target, t, .055);
    roll.f.frequency.setTargetAtTime(onIce ? 265 : 250 + speed * .42, t, .09);
    roll.friction.frequency.setTargetAtTime(onIce ? 2100 + speed * .65 : 590 + speed * .35, t, .085);
    roll.texture.gain.setTargetAtTime(onIce ? .85 : .29, t, .09);
  }

  updateMagnet(strength) {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (!this._magnet) {
      if (strength <= 0 || this.sfxVolume === 0) return;
      const tone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.value = 120;
      gain.gain.value = 0;
      tone.connect(gain); gain.connect(this.sfxBus);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      tone.start();
      this._magnet = { tone, gain, nextUpdate: 0 };
    }

    const magnet = this._magnet;
    if (t < magnet.nextUpdate) return;
    magnet.nextUpdate = t + .025;
    const intensity = Math.min(1, Math.sqrt(strength / 950));
    magnet.gain.gain.setTargetAtTime(intensity * .16, t, .04);
    magnet.tone.frequency.setTargetAtTime(120 + intensity * 110, t, .055);
  }

  stopGameplaySounds() {
    if (this._roll) {
      try { this._roll.src.stop(); } catch { /* bereits gestoppt */ }
      this._roll = null;
    }
    if (this._magnet) {
      const { tone, gain } = this._magnet;
      const t = this.ctx.currentTime;
      gain.gain.setTargetAtTime(0, t, .02);
      tone.stop(t + .12);
      this._magnet = null;
    }
  }

  // ---------- Musik: MP3-Tracks mit Chiptune-Fallback ----------
  // menu.mp3 spielt im Menü; Level nutzen eine explizite oder zufällige Auswahl
  // aus track1.mp3 bis track6.mp3. artwork/ wird vom Build mit ausgeliefert.
  _stopFileAudio() {
    const audio = this._fileAudio;
    this._fileAudio = null;
    if (!audio) return;
    audio.onerror = null;
    audio.pause();
  }

  _playChiptune(songId) {
    const song = SONGS[songId];
    if (!song) return;
    if (!this._chip) this._chip = new ChipEngine(this.ctx, this.musicGain);
    this._chip.play(song);
  }

  _fallbackToChiptune(songId, audio) {
    // Ein Fehler des zuletzt ersetzten Tracks darf keinen neuen Song stoppen.
    if (this._fileAudio !== audio || this._songId !== songId) return;
    this._fileAudio = null;
    audio.onerror = null;
    audio.pause();
    this._playChiptune(this._fallbackSongId || songId);
  }

  _playFileAudio(audio, songId) {
    try {
      const promise = audio.play();
      if (promise?.catch) promise.catch((error) => {
        // Pause/Stop kann play() mit AbortError ablehnen; das ist kein Fehler.
        if (error.name === 'AbortError' && audio.paused) return;
        this._fallbackToChiptune(songId, audio);
      });
    } catch {
      this._fallbackToChiptune(songId, audio);
    }
  }

  _playFile(songId, url) {
    let audio;
    try {
      audio = new Audio(preloadedUrl(url));
    } catch {
      this._playChiptune(this._fallbackSongId || songId);
      return;
    }
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = this.musicVolume;
    audio.muted = this.musicMuted;
    this._fileAudio = audio;
    audio.onerror = () => this._fallbackToChiptune(songId, audio);
    this._playFileAudio(audio, songId);
  }

  // Spielbar erst nach unlock() (Autoplay-Regel); aufrufend: Game.
  // Menü: menu.mp3. Level: expliziter Track oder zufälliger Track aus track1–6.
  playMusic(songId, fallbackSongId = null) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const isMenu = songId === 'menu';
    const trackId = isMenu ? 'menu' : resolveLevelTrack(songId);
    const fallback = isMenu ? 'menu' : (fallbackSongId || (SONGS[songId] ? songId : 'l1'));
    if (!SONGS[fallback]) return;
    if (this._chip) this._chip.stop();
    this._stopFileAudio();
    this._songId = trackId;
    this._fallbackSongId = fallback;
    this._playFile(trackId, trackUrl(trackId));
  }

  stopMusic() {
    this._songId = null;
    this._fallbackSongId = null;
    this._stopFileAudio();
    if (this._chip) this._chip.stop();
  }

  // Spielt nur, wenn Audio schon freigeschaltet ist (kein Autoplay-Versuch)
  // und ein anderes Lied läuft – vermeidet Neustarts bei wiederholten Aufrufen.
  playMusicIfReady(songId) {
    // Ein laufender AudioContext sagt aus, dass die Nutzerinteraktion bereits
    // stattfand. Auch nach stopMusic() im Editor darf das Menü wieder starten.
    if (this.ctx?.state === 'running' && this._songId !== songId) this.playMusic(songId);
  }

  currentSong() { return this._songId; }

  // Pause/Resume erhalten bei MP3 die Position und beim Sequencer den Takt.
  pauseMusic() {
    if (this._fileAudio) this._fileAudio.pause();
    if (this._chip) this._chip.suspend();
  }

  resumeMusic() {
    if (this._fileAudio) this._playFileAudio(this._fileAudio, this._songId);
    else if (this._chip) this._chip.resume();
  }
}
