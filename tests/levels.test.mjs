// Level-Validierung für alle Level-Dateien.
// Prüft: Start/Ziel, Lösbarkeit (BFS, Türen als passierbar gewertet da Schlüssel
// im Level liegen), gültige Schalter-Ziele, Schlüssel/Farb-Türen-Paare.
// Aufruf: node tests/levels.test.mjs [--preview]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const levelsDir = join(dir, '..', 'levels');
const showPreview = process.argv.includes('--preview');
const FLOOR = new Set(['.', 'i', 'b', 'S', 'Z', 'x']); // x = zerstörbar (nach Sprengung passierbar)
let failures = 0;

const files = readdirSync(levelsDir).filter((f) => f.startsWith('level') && f.endsWith('.json')).sort();
for (const f of files) {
  const lv = JSON.parse(readFileSync(join(levelsDir, f), 'utf8'));
  const problems = [];

  // Start/Ziel
  let start = null, goal = null;
  for (let y = 0; y < lv.height; y++) {
    for (let x = 0; x < lv.width; x++) {
      if (lv.tiles[y][x] === 'S') start = [x, y];
      if (lv.tiles[y][x] === 'Z') goal = [x, y];
    }
  }
  if (!start) problems.push('kein Start (S)');
  if (!goal) problems.push('kein Ziel (Z)');

  // BFS über behbare Tiles. Zusätzlich passierbar: Felder, die durch
  // Spielmechanik überwindbar sind (Brücken, zerbrechliche Böden,
  // Plattformen, Magnet-Zuglässe) sowie zerstörbare Wände.
  if (start && goal) {
    const extra = new Set();
    const addRect = (x1, y1, x2, y2) => {
      for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) extra.add(x + ',' + y);
    };
    for (const o of lv.objects) {
      if (o.type === 'bridge' || o.type === 'fragile') addRect(o.x, o.y, o.x + (o.w || 1) - 1, o.y + (o.h || 1) - 1);
      else if (o.type === 'movingPlatform') {
        let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
        for (const [px, py] of o.path) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
        const hw = Math.ceil((o.w || 3) / 2), hh = Math.ceil((o.h || 2) / 2);
        addRect(x1 - hw, y1 - hh, x2 + hw, y2 + hh);
      } else if (o.protect) addRect(o.protect[0], o.protect[1], o.protect[2], o.protect[3]);
    }
    const seen = new Set([start.join(',')]);
    const q = [start];
    let found = false;
    while (q.length) {
      const [x, y] = q.shift();
      if (x === goal[0] && y === goal[1]) { found = true; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const k = nx + ',' + ny;
        if (seen.has(k) || nx < 0 || ny < 0 || nx >= lv.width || ny >= lv.height) continue;
        const c = lv.tiles[ny][nx];
        if (FLOOR.has(c) || c === 'x' || extra.has(k)) { seen.add(k); q.push([nx, ny]); }
      }
    }
    if (!found) problems.push('Ziel per Laufweg nicht erreichbar');
  }

  // Objekt-Referenzen
  const ids = new Set(lv.objects.map((o) => o.id));
  for (const o of lv.objects) {
    if (o.type === 'switch' || o.type === 'plate') {
      for (const t of (o.targets || [])) {
        if (!ids.has(t.id)) problems.push(`${o.id}: Ziel ${t.id} fehlt`);
      }
    }
  }
  // Schlüssel-Farben vs Türen
  const keyColors = new Set(lv.objects.filter((o) => o.type === 'key').map((o) => o.color));
  const doorColors = new Set(lv.objects.filter((o) => o.type === 'door' && !o.locked).map((o) => o.color));
  for (const c of keyColors) {
    if (!doorColors.has(c)) problems.push(`Schlüssel-Farbe ${c} ohne passende Tür`);
  }
  for (const c of doorColors) {
    if (!keyColors.has(c)) problems.push(`Tür-Farbe ${c} ohne Schlüssel`);
  }
  // locked Türen brauchen Plate/Kugel-Mechanik (hold-Plate mit targets)
  for (const o of lv.objects) {
    if (o.type === 'door' && o.locked) {
      const opener = lv.objects.find((p) => (p.type === 'plate' || p.type === 'switch') &&
        (p.targets || []).some((t) => t.id === o.id));
      if (!opener) problems.push(`locked Tür ${o.id} ohne Auslöser`);
    }
  }

  if (problems.length) {
    failures++;
    console.log(`✘ ${f}:`);
    for (const p of problems) console.log('   -', p);
  } else {
    console.log(`✔ ${f} ok`);
  }

  if (showPreview) {
    console.log(lv.tiles.map((r) => r.split('').map((c) => c).join('')).join('\n'));
    console.log('');
  }
}

console.log(failures ? `\n${failures} Level mit FEHLERN.` : '\nAlle Level valide.');
process.exitCode = failures ? 1 : 0;