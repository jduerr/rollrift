// Generator für das Testparcours-Level (Phase 1).
// Erzeugt levels/testparcours.json aus einer lesbaren Raumbeschreibung.
// Das Level ist bewusst handgestaltet: große Halle, lange Gerade, Slalom,
// Eisfeld, schmaler Steg über den Abgrund, enge Kurvenraum, Zielraum.
//
// Aufruf: node tools/gen_level_testparcours.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 44, H = 32;
const grid = Array.from({ length: H }, () => Array(W).fill(' '));

function carveRect(x1, y1, x2, y2, ch = '.') {
  for (let y = y1; y <= y2; y++)
    for (let x = x1; x <= x2; x++)
      if (x >= 0 && y >= 0 && x < W && y < H) grid[y][x] = ch;
}

// --- Räume ---
carveRect(2, 2, 18, 12);        // A: große Halle (Start)
carveRect(19, 5, 36, 7);        // B: lange Gerade
carveRect(26, 9, 38, 14);       // C: Slalomraum
carveRect(30, 8, 32, 8);        // Verbindung B -> C
carveRect(5, 13, 7, 14);        // Verbindung A -> Eisfeld
carveRect(2, 15, 14, 24, 'i');  // D: Eisfeld
carveRect(15, 19, 27, 20, 'b'); // E: schmaler Steg über dem Abgrund
carveRect(28, 15, 42, 26);      // F: Kurvenraum
carveRect(32, 27, 40, 30);      // G: Zielraum

// Slalom-Hindernisse (wechselseitig, damit man durchwinden muss)
carveRect(29, 9, 29, 12, '#');
carveRect(32, 11, 32, 14, '#');
carveRect(35, 9, 35, 12, '#');

// Innerer Block im Kurvenraum: erzwungende enge Wende
carveRect(34, 19, 36, 21, '#');

// Start und Ziel
grid[5][5] = 'S';
grid[28][35] = 'Z';

// --- Automatische Wände: Void direkt neben Boden wird Wand ---
// Ausnahme: Void neben einem Steg-Tile bleibt offen (Absturzgefahr am Steg).
const out = grid.map((r) => r.slice());
const isFloor = (c) => '.ibSZ'.includes(c);
const isBridge = (c) => c === 'b';
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (grid[y][x] !== ' ') continue;
    const neigh = [
      grid[y - 1]?.[x], grid[y + 1]?.[x], grid[y]?.[x - 1], grid[y]?.[x + 1],
    ].filter(Boolean);
    if (neigh.some(isBridge)) continue; // Stegkanten bleiben frei
    if (neigh.some(isFloor)) out[y][x] = '#';
  }
}

const level = {
  id: 'testparcours',
  name: 'Testparcours – Die Werkstatt',
  width: W,
  height: H,
  tileSize: 64,
  theme: 'werkstatt',
  difficulty: 'leicht',
  tiles: out.map((r) => r.join('')),
};

const dir = dirname(fileURLToPath(import.meta.url));
const target = join(dir, '..', 'levels', 'testparcours.json');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, JSON.stringify(level, null, 2) + '\n');

// ASCII-Vorschau zur Kontrolle
console.log(out.map((r) => r.join('')).join('\n'));
console.log('\nGespeichert:', target);