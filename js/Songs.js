// Songs – Chiptune-Daten für den ChipEngine-Sequencer (siehe js/ChipEngine.js).
// Pro Lied: BPM, Akkorde pro Takt (Auto-Arpeggio + Auto-Bass), handgeschriebene
// Melodie- und Drum-Muster. Token pro Takt (16 Sechzehntel), leerzeichen-getrennt:
//   Note "a4"/"c#5"/"eb4" | "." Pause | "-" Note halten | Drums: k s h o
// Die Level verweisen über das Feld "music" in ihrer JSON auf eine Song-ID.

export const SONGS = {

  // ---------------- Hauptmenü: ruhig, einladend ----------------
  menu: {
    bpm: 108,
    chords: ['C', 'Am', 'F', 'G'],
    arpShape: 'cycle3', bassStyle: 'half',
    lead: {
      A: 'e5 - - - d5 - - - c5 - - - g4 - - -',
      B: 'a4 - c5 - e5 - a5 - g5 - e5 - c5 - - -',
    },
    leadOrder: ['A', 'A', 'B', 'A', 'A', 'A', 'B', 'B'],
    drums: {
      soft: 'h . . . h . . . h . . . h . . o',
    },
    drumOrder: ['soft'],
  },

  // ---------------- Level 1 "Die Werkstatt": federnd, rockig ----------------
  l1: {
    bpm: 140,
    chords: ['C', 'G', 'Am', 'F'],
    arpShape: 'cycle4', bassStyle: 'drive',
    lead: {
      A: 'e5 - g5 e5 a5 - g5 - c6 - a5 g5 e5 - - -',
      B: 'd5 e5 f5 g5 a5 - - - g5 e5 d5 c5 - - - -',
      C: 'a4 - c5 e5 a5 - e5 c5 a4 - - - - - - -',
      D: 'f5 - e5 - d5 - c5 - d5 e5 f5 g5 a5 - - -',
    },
    leadOrder: ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D'],
    drums: {
      basic: 'k h s h k h s h k h s h k h s h',
      fill: 'k . s . k . s . s s s s s s s s',
    },
    drumOrder: ['basic', 'basic', 'basic', 'fill'],
  },

  // ---------------- Level 2 "Frostkammer": eisig, weit, minimalistisch ----
  l2: {
    bpm: 108,
    chords: ['Em', 'C', 'G', 'D'],
    arpShape: 'cycle3', bassStyle: 'half',
    lead: {
      A: 'b4 - - - e5 - - - d5 - - - b4 - - -',
      B: 'g4 - - - c5 - - - b4 - - - g4 - - -',
      C: 'e5 - d5 - b4 - - - g4 - a4 - b4 - - -',
      D: 'd5 - e5 - b4 - - - a4 - g4 - e4 - - -',
    },
    leadOrder: ['A', 'C', 'B', 'D'],
    drums: {
      soft: 'k . . . h . . . k . . . h . . o',
    },
    drumOrder: ['soft'],
  },

  // ---------------- Level 3 "Windkanal": fließend, dorisisch ----------------
  l3: {
    bpm: 132,
    chords: ['Gm', 'C', 'F', 'D'],
    arpShape: 'bounce', bassStyle: 'walk',
    lead: {
      A: 'd5 - g5 - a5 - g5 f5 d5 - c5 - d5 - - -',
      B: 'c5 - d5 - f5 - e5 - d5 - c5 - g4 - - -',
      C: 'bb4 - d5 - f5 - d5 - bb4 - a4 - g4 - - -',
      D: 'a5 - g5 - f5 - d5 - c5 - d5 - f5 - g5 -',
    },
    leadOrder: ['A', 'A', 'B', 'C', 'A', 'A', 'C', 'D'],
    drums: {
      groove: 'k . h . s . h . k . h . s . h h',
      fill: 'k . s . k . s s s s s s s s s s',
    },
    drumOrder: ['groove', 'groove', 'groove', 'fill'],
  },

  // ---------------- Level 4 "Magnetwerk": mystisch, phrygisch pulsierend ---
  l4: {
    bpm: 128,
    chords: ['Em', 'F', 'Em', 'B'],
    arpShape: 'pulse', bassStyle: 'drive',
    lead: {
      A: 'e5 - f5 e5 b4 - - - e5 - d5 c5 b4 - - -',
      B: 'c5 - b4 - a4 - b4 - c5 - d5 - e5 - - -',
      C: 'b4 - e5 - f5 e5 b4 - e5 - d5 - b4 - - -',
      D: 'b4 - f#5 - b5 - f#5 - e5 - d#5 - b4 - - -',
    },
    leadOrder: ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'C'],
    drums: {
      pulse: 'k . . h s . . h k . . h s . h .',
      fill: 's . s . s s s s s s s s s s s s',
    },
    drumOrder: ['pulse', 'pulse', 'pulse', 'fill'],
  },

  // ---------------- Level 5 "Zerbrochener Garten": verspielt, syncopiert ---
  l5: {
    bpm: 138,
    chords: ['C', 'Am', 'F', 'G'],
    arpShape: 'bounce', bassStyle: 'bounce',
    lead: {
      A: 'e5 g5 - c6 - a5 g5 e5 - f5 - g5 - e5 - -',
      B: 'a5 - g5 - f5 - e5 - d5 - c5 - d5 e5 - -',
      C: 'c5 e5 a5 - g5 e5 c5 - d5 f5 a5 - g5 - - -',
      D: 'g5 - d5 - g5 - a5 - b5 - g5 - d5 - - -',
    },
    leadOrder: ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D'],
    drums: {
      play: 'k h s h k h s h k h s h k k s s',
      fill: 'k . s . k . s . s s o o s s o o',
    },
    drumOrder: ['play', 'play', 'play', 'fill'],
  },

  // ---------------- Level 6 "Energiekern": hektisch, harmonisch Moll ------
  l6: {
    bpm: 152,
    chords: ['Am', 'Am', 'F', 'E'],
    arpShape: 'cycle4', bassStyle: 'drive',
    lead: {
      A: 'a4 - e5 - a5 - g#5 - a5 - e5 - c5 - b4 -',
      B: 'f5 - e5 - d5 - c5 - b4 - a4 - - - - -',
      C: 'a5 - g#5 - a5 - e5 - a4 - e5 - a5 - - -',
      D: 'b4 - g#5 - b5 - g#5 - e5 - b4 - g#4 - - -',
    },
    leadOrder: ['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D'],
    drums: {
      hard: 'k h s h k h s h k h s h k h s s',
      fill: 'k k s s k k s s s s s s s s s s',
    },
    drumOrder: ['hard', 'hard', 'hard', 'fill'],
  },

  // ---------------- Level 7 "Die Schleusentreppe": episch, Moll ------------
  l7: {
    bpm: 145,
    chords: ['Dm', 'Bb', 'F', 'C'],
    arpShape: 'cycle3', bassStyle: 'walk',
    lead: {
      A: 'd5 - f5 - a5 - d6 - c6 - a5 - f5 - - -',
      B: 'bb4 - d5 - f5 - d5 - c5 - d5 - - - - -',
      C: 'f5 - a5 - c6 - a5 - f5 - d5 - c5 - a4 -',
      D: 'c5 - e5 - g5 - a5 - g5 - e5 - c5 - d5 -',
    },
    leadOrder: ['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D'],
    drums: {
      march: 'k h s h k h s h k h s h k h s h',
      fill: 'k . . s k . . s s s s s s s s s',
    },
    drumOrder: ['march', 'march', 'march', 'fill'],
  },
};