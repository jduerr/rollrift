// Zentrale Musik-Tracks: Menü sowie die sechs wählbaren Level-Tracks.
export const LEVEL_TRACKS = Object.freeze([
  'track1', 'track2', 'track3', 'track4', 'track5', 'track6',
]);

// Akzepiert Track-IDs, Dateinamen, Zahlen und alte l1–l6-Bezeichnungen.
export function normalizeLevelTrack(value) {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return LEVEL_TRACKS[value - 1] || null;
  }
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase().replace(/\.mp3$/, '');
  if (LEVEL_TRACKS.includes(id)) return id;
  const legacy = /^l([1-6])$/.exec(id);
  return legacy ? `track${legacy[1]}` : null;
}

// Explizite Auswahl hat Vorrang; ohne gültige Angabe wird zufällig gewählt.
export function resolveLevelTrack(value, random = Math.random) {
  const explicit = normalizeLevelTrack(value);
  if (explicit) return explicit;
  const index = Math.max(0, Math.min(
    LEVEL_TRACKS.length - 1,
    Math.floor(random() * LEVEL_TRACKS.length),
  ));
  return LEVEL_TRACKS[index];
}

export function trackUrl(trackId) {
  return `artwork/tracks/${trackId}.mp3`;
}

// Beim fehlenden MP3-Fallback bleibt das bisherige Level-Lied erhalten.
export function levelFallbackSong(index) {
  const number = Number.isInteger(index) ? Math.min(7, Math.max(1, index + 1)) : 1;
  return `l${number}`;
}
