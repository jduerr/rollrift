// tests/music.test.mjs – validiert die Chiptune-Lied-Daten:
// alle Notentoken parsebar, Muster genau 16 Tokens pro Takt,
// Akkorde/Arpeggio-Figuren/Bass-Stile/Drum-Muster existieren.
import { SONGS } from '../js/Songs.js';
import { noteToMidi, CHORDS, ChipEngine } from '../js/ChipEngine.js';

let passed = 0;
function ok(cond, msg) {
  if (!cond) { console.error('FEHLGESCHLAGEN:', msg); process.exit(1); }
  passed++;
}

const DRUMS = new Set(['k', 's', 'h', 'o', '.']);
const ARP_SHAPES = ['cycle3', 'cycle4', 'bounce', 'pulse', 'swell'];
const BASS_STYLES = ['drive', 'bounce', 'half', 'walk'];

for (const [id, song] of Object.entries(SONGS)) {
  ok(song.bpm >= 60 && song.bpm <= 220, `${id}: bpm plausibel`);
  ok(Array.isArray(song.chords) && song.chords.length > 0, `${id}: Akkorde vorhanden`);
  for (const c of song.chords) ok(CHORDS[c] !== undefined, `${id}: Akkord "${c}" existiert`);
  ok(ARP_SHAPES.includes(song.arpShape), `${id}: arpShape "${song.arpShape}" bekannt`);
  ok(BASS_STYLES.includes(song.bassStyle), `${id}: bassStyle "${song.bassStyle}" bekannt`);

  for (const [name, pat] of Object.entries(song.lead)) {
    const toks = pat.trim().split(/\s+/);
    ok(toks.length === 16, `${id}: Lead-Muster "${name}" hat 16 Tokens (hat ${toks.length})`);
    for (const t of toks) {
      ok(t === '.' || t === '-' || noteToMidi(t) !== null,
        `${id}: Lead-Token "${t}" in "${name}" gültig`);
    }
  }
  for (const key of song.leadOrder) {
    ok(song.lead[key] !== undefined, `${id}: leadOrder kennt Muster "${key}"`);
  }

  for (const [name, pat] of Object.entries(song.drums)) {
    const toks = pat.trim().split(/\s+/);
    ok(toks.length === 16, `${id}: Drum-Muster "${name}" hat 16 Tokens (hat ${toks.length})`);
    for (const t of toks) ok(DRUMS.has(t), `${id}: Drum-Token "${t}" in "${name}" gültig`);
  }
  for (const key of song.drumOrder) {
    ok(song.drums[key] !== undefined, `${id}: drumOrder kennt Muster "${key}"`);
  }
}

const engine = Object.assign(Object.create(ChipEngine.prototype), {
  song: SONGS.menu, _cache: new Map(), playing: true, ctx: { currentTime: 300 },
  nextTime: 1, step: 0,
});
for (let bar = 0; bar < 2000; bar++) engine._bar(bar);
ok(engine._cache.size <= 32, 'Taktcache bleibt auch nach langem Spielen begrenzt');
const scheduled = [];
engine._scheduleStep = (step, time) => scheduled.push({ step, time });
engine._tick();
ok(scheduled.length > 0 && scheduled.length <= 4, 'Scheduler plant nach einer langen Pause nur unmittelbar fällige Schritte');
ok(scheduled[0].step > 100 && scheduled.every(({ time }) => time >= engine.ctx.currentTime),
  'Scheduler überspringt vergangene Schritte, behält aber die Taktposition');
console.log(`${Object.keys(SONGS).length} Lieder validiert (${passed} Assertions).`);
