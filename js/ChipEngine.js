// ChipEngine – 8-Bit-Chiptune-Sequencer im Stil eines Amiga-Trackers.
// Vier "Kanäle" wie auf der Konsole: zwei Puls-Wellen (Melodie + Arpeggio),
// Dreieck-Bass und Noise-Schlagzeug. Notes werden mit Lookahead-Scheduling
// Chips-Wellen mit Lookahead-Scheduling
// (setInterval + AudioContext-Zeitachse) framerateunabhängig exakt getaktet.
// Keine Samples, keine externen Dateien – nur Oscillatoren und Rauschen.

const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

// Notentoken wie "a4", "c#5", "eb4" -> MIDI-Nummer (c4 = 60)
export function noteToMidi(tok) {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(String(tok));
  if (!m) return null;
  return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (parseInt(m[3], 10) + 1);
}

export function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

// Akkorde als Halbton-Abstände ab C (für Auto-Arpeggio und -Bass)
export const CHORDS = {
  C: [0, 4, 7], Cm: [0, 3, 7],
  D: [2, 4, 9], Dm: [2, 5, 9],
  E: [4, 8, 11], Em: [4, 7, 11],
  F: [5, 9, 12], G: [7, 11, 14],
  A: [9, 12, 16], Am: [9, 12, 16],
  Gm: [7, 10, 14],
  B: [11, 14, 18], Bm: [11, 14, 17],
  Bb: [10, 14, 17],
};

// Arpeggio-Figuren über einen Takt (16 Sechzehntel): Tonindex 0-2 = Akkorde,
// 3 = Oktave drüber, null = Pause
const ARP_SHAPES = {
  cycle3: (i) => [0, 1, 2][i % 3],
  cycle4: (i) => [0, 1, 2, 3][i % 4],
  bounce: (i) => [0, 1, 2, 1, 2, 3, 2, 1][i % 8],
  pulse: (i) => (i % 2 ? null : [0, 1, 2, 1][(i / 2) % 4]),
  swell: (i) => (i % 4 === 3 ? null : [0, 1, 2, 3][Math.floor(i / 4) % 2 === 0 ? i % 4 : 3 - (i % 4)]),
};

// Bass-Stile über einen Takt: Wert = Halbtöne über dem Grundton, null = Pause
const BASS_STYLES = {
  drive: (i) => (i % 2 ? null : (i === 14 ? 12 : 0)),
  bounce: (i) => ({ 0: 0, 3: 0, 6: 12, 8: 0, 11: 0, 14: 12 })[i] ?? null,
  half: (i) => ({ 0: 0, 8: 0 })[i] ?? null,
  walk: (i) => ({ 0: 0, 4: 0, 8: 7, 12: 12 })[i] ?? null,
};

// Pulswelle mit Tastverhältnis duty (25 % = heller "Blechklang", 50 % = klassisch)
function makePulse(ctx, duty) {
  const n = 24;
  const imag = new Float32Array(n + 1);
  for (let k = 1; k <= n; k++) imag[k] = Math.sin(Math.PI * k * duty) / k;
  return ctx.createPeriodicWave(new Float32Array(n + 1), imag);
}

function makeNoise(ctx, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export class ChipEngine {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.bus = ctx.createGain();          // eigener Bus: erlaubt Suspend/Resume-Fades
    this.bus.connect(dest);
    this.wave50 = makePulse(ctx, 0.5);
    this.wave25 = makePulse(ctx, 0.25);
    this.noiseBuf = makeNoise(ctx, 0.5);
    this.vg = {};
    for (const [name, peak] of [['lead', 0.42], ['harm', 0.22], ['bass', 0.5], ['drum', 0.9]]) {
      const g = ctx.createGain();
      g.gain.value = peak;
      g.connect(this.bus);
      this.vg[name] = g;
    }
    this.timer = null;
    this.song = null;
    this._cache = new Map();
    this.step = 0;
    this.nextTime = 0;
    this.playing = false;
  }

  // Song kompilieren: pro Takt Arryl/Bass aus Akkorden ableiten, Lead/Drums
  // aus den handgeschriebenen Mustern. Ergebnis wird gecacht.
  _bar(barIdx) {
    let b = this._cache.get(barIdx);
    if (b) return b;
    const s = this.song;
    const leadTok = (s.lead[s.leadOrder[barIdx % s.leadOrder.length]] || '').trim().split(/\s+/);
    const drumTok = (s.drums[s.drumOrder[barIdx % s.drumOrder.length]] || '').trim().split(/\s+/);
    const chordName = s.chords[barIdx % s.chords.length];
    const chord = CHORDS[chordName] || CHORDS.C;
    const arpShape = ARP_SHAPES[s.arpShape] || ARP_SHAPES.cycle3;
    const bassStyle = BASS_STYLES[s.bassStyle] || BASS_STYLES.half;
    const harm = [], bass = [];
    for (let i = 0; i < 16; i++) {
      const t = arpShape(i);
      harm.push(t === null ? null : 60 + (t === 3 ? chord[0] + 12 : chord[t]));
      const bv = bassStyle(i);
      bass.push(bv === null ? null : 36 + chord[0] + bv);
    }
    b = { leadTok, drumTok, harm, bass, leadLen: leadTok.length };
    // Bei fortlaufender Wiedergabe werden alte Takte nicht erneut abgefragt.
    if (this._cache.size >= 32) this._cache.delete(this._cache.keys().next().value);
    this._cache.set(barIdx, b);
    return b;
  }

  play(song) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.playing = true;
    this.song = song;
    this._cache.clear();
    this.step = 0;
    // alten Song kurz ausblenden (Lookahead-Schwanz), dann neues Lied starten
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(this.bus.gain.value, t);
    this.bus.gain.linearRampToValueAtTime(0, t + 0.05);
    this.bus.gain.setValueAtTime(0, t + 0.05);
    this.bus.gain.linearRampToValueAtTime(1, t + 0.08);
    this.nextTime = t + 0.09;
    this.timer = setInterval(() => this._tick(), 25);
    this._tick();
  }

  stop(immediate = false) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.playing = false;
    if (immediate) return;
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(this.bus.gain.value, t);
    this.bus.gain.linearRampToValueAtTime(0, t + 0.12);
  }

  suspend() {
    if (!this.playing) return;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(this.bus.gain.value, t);
    this.bus.gain.linearRampToValueAtTime(0, t + 0.06);
  }

  resume() {
    if (!this.song || this.timer) return;
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(0, t);
    this.bus.gain.linearRampToValueAtTime(1, t + 0.1);
    this.nextTime = t + 0.1;
    this.playing = true;
    this.timer = setInterval(() => this._tick(), 25);
  }

  _tick() {
    if (!this.playing || !this.song) return;
    const stepDur = 60 / this.song.bpm / 4;   // ein Sechzehntel
    const now = this.ctx.currentTime;
    if (this.nextTime < now) {
      const missed = Math.floor((now - this.nextTime) / stepDur);
      this.nextTime += missed * stepDur;
      this.step += missed;
    }
    const ahead = now + 0.15;
    while (this.nextTime < ahead) {
      this._scheduleStep(this.step, Math.max(now, this.nextTime), stepDur);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  _scheduleStep(globalStep, t0, stepDur) {
    const bar = Math.floor(globalStep / 16);
    const row = globalStep % 16;
    const b = this._bar(bar);

    // Melodie (Puls 50 %) – "Verlängerungs-Tokens" '-' halten die Note
    const tok = b.leadTok[row];
    if (tok && tok !== '.') {
      const midi = noteToMidi(tok);
      if (midi !== null) {
        let dur = stepDur;
        for (let k = row + 1; k < b.leadLen && b.leadTok[k] === '-'; k++) dur += stepDur;
        this._pulse(this.wave50, midi, t0, Math.min(dur, stepDur * 4) * 0.92, this.vg.lead, 1);
      }
    }
    // Arpeggio (Puls 25 %)
    const h = b.harm[row];
    if (h !== null) this._pulse(this.wave25, h, t0, stepDur * 0.8, this.vg.harm, 1);
    // Bass (Dreieck)
    const bs = b.bass[row];
    if (bs !== null) this._tri(bs, t0, stepDur * 0.9, this.vg.bass);
    // Schlagzeug (Noise + Kick-Oszillator)
    const d = b.drumTok[row];
    if (d === 'k') this._kick(t0);
    else if (d === 's') this._snare(t0);
    else if (d === 'h') this._hat(t0, 0.035, 0.5);
    else if (d === 'o') this._hat(t0, 0.18, 0.55);
  }

  _pulse(wave, midi, t0, dur, dest, peak) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = midiToFreq(midi);
    const g = ctx.createGain();
    const a = 0.004, rel = Math.min(0.05, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.setValueAtTime(peak, t0 + Math.max(a, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  _tri(midi, t0, dur, dest) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiToFreq(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(1, t0 + 0.006);
    g.gain.setValueAtTime(1, t0 + Math.max(0.006, dur - 0.03));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  _kick(t0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t0);
    o.frequency.exponentialRampToValueAtTime(42, t0 + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    o.connect(g); g.connect(this.vg.drum);
    o.start(t0); o.stop(t0 + 0.15);
  }

  _snare(t0) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.65, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
    src.connect(f); f.connect(g); g.connect(this.vg.drum);
    src.start(t0, Math.random() * 0.3); src.stop(t0 + 0.15);
    const o = ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = 190;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.35, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
    o.connect(og); og.connect(this.vg.drum);
    o.start(t0); o.stop(t0 + 0.07);
  }

  _hat(t0, dur, peak) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.vg.drum);
    src.start(t0, Math.random() * 0.3); src.stop(t0 + dur + 0.02);
  }
}
