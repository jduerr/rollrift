// Level-Validierung für alle Level-Dateien – mit ehrlichem Mechanik-Modell.
//
// Wichtig: Die alte Version behandelte "protect"-Rechtecke (Magnet-Schutzbereiche)
// als begehbar – dadurch galten Level mit echten Abgrund-Lücken als lösbar.
// Neu wird nur gezählt, was ein Spieler tatsächlich betreten kann:
//   - statische Boden-Kacheln ('.', 'i', 'b', 'S', 'Z')
//   - 'x'-Kacheln erst nach erreichbarer Sprengladung in Reichweite
//   - Brücken: nur wenn ausgefahren ODER ausfahrbar durch erreichbaren Schalter/Platte
//   - zerbrechliche Böden: nur wenn steps >= 2 (steps:1 bricht beim ersten Kontakt)
//   - movende Plattformen: nur wenn einsteigbar (irgendeine Pfad-Position
//     grenzt an erreichbaren Boden)
//   - Teleporter: Netze – ein erreichbares Mitglied macht alle erreichbar
//   - Transportröhren: gerichtete Verbindung vom Eingang zum Ausgang
//   - Türen: farbig nur mit erreichbarem gleichfarbigem Schlüssel;
//     locked nur mit erreichbarem Auslöser (Plate/Schalter mit Ziel)
//   - Polaritätsschlösser, Barrieren, Einbahn, Gefahren: passierbar
// Die Erreichbarkeit wird iterativ (Fixpunkt) berechnet, weil Mechaniken
// voneinander abhängen können (Schalter hinter Tür, etc.).
//
// Die physische Spielbarkeit (inkl. Timing und Kisten) prüft playthrough.test.mjs.
// Prüft außerdem: Start/Ziel, Schalter-Ziele, Schlüssel/Tür-Paare,
// Auslöser für locked Türen, sinnvolle Brücken/Plattformen.
// Aufruf: node tests/levels.test.mjs [--preview]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const levelsDir = join(dir, '..', 'levels');
const showPreview = process.argv.includes('--preview');
const FLOOR = new Set(['.', 'i', 'b', 'S', 'Z']);
let failures = 0;

// Rechteck einer Objekt-Region in Tile-Koordinaten [x1,y1,x2,y2] (inklusive)
function regionTiles(o) {
  const w = o.w || 1, h = o.h || 1;
  return [o.x, o.y, o.x + w - 1, o.y + h - 1];
}

// Plattform-Deckung an einem Pfadpunkt (Zentrum px,py in Tiles, Größe w×h)
function platformCover(px, py, w, h) {
  const tiles = [];
  // Wie im Spiel: Zentrum ± Hälfte, Kante-berührend zählt nicht ganz
  const x1 = Math.ceil(px - w / 2 - 1e-9), x2 = Math.floor(px + w / 2 - 1e-9);
  const y1 = Math.ceil(py - h / 2 - 1e-9), y2 = Math.floor(py + h / 2 - 1e-9);
  for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) tiles.push([x, y]);
  return tiles;
}

function analyzeLevel(lv) {
  const problems = [];
  const warnings = [];
  const W = lv.width, H = lv.height;
  const objs = lv.objects || [];
  if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1 ||
      !Array.isArray(lv.tiles) || lv.tiles.length !== H ||
      lv.tiles.some((row) => typeof row !== 'string' || row.length !== W || /[^ .#ibxSZ]/.test(row))) {
    return { problems: ['Kachelraster passt nicht zum Format oder zu den Levelmaßen'], warnings };
  }

  // Start/Ziel
  let start = null, goal = null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (lv.tiles[y][x] === 'S') {
        if (start) problems.push('mehr als ein Start (S)');
        start = [x, y];
      }
      if (lv.tiles[y][x] === 'Z') {
        if (goal) problems.push('mehr als ein Ziel (Z)');
        goal = [x, y];
      }
    }
  }
  if (!start) problems.push('kein Start (S)');
  if (!goal) problems.push('kein Ziel (Z)');
  if (!start || !goal) return { problems, warnings };

  const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isFloorTile = (x, y) => inBounds(x, y) && FLOOR.has(lv.tiles[y][x]);

  // Objekt-Index
  const byRect = new Map(); // "x,y" -> Objekte mit Region
  const addRegion = (o) => {
    const [x1, y1, x2, y2] = regionTiles(o);
    for (let y = y1; y <= y2; y++)
      for (let x = x1; x <= x2; x++) {
        const k = x + ',' + y;
        if (!byRect.has(k)) byRect.set(k, []);
        byRect.get(k).push(o);
      }
  };
  for (const o of objs) {
    if (['door', 'polLock', 'spikes', 'acid', 'barrier', 'bridge', 'fragile',
         'shop', 'destructible', 'oneway', 'plate', 'conveyor', 'fan'].includes(o.type)) {
      addRegion(o);
    }
  }

  // Zerbrechbare Objekte blockieren ihre 'x'-Kacheln
  const bombs = objs.filter(o => o.type === 'bomb');
  const walls = objs.filter(o => o.type === 'destructible');
  const destroyed = new Set();

  // Plattform-Pfade (Tile-Deckung pro Pfadpunkt + Union)
  const platforms = objs.filter((o) => o.type === 'movingPlatform').map((o) => {
    const path = (o.path || [[o.x, o.y]]).map(([px, py]) => [px, py]);
    const w = o.w || 3, h = o.h || 2;
    const covers = path.map(([px, py]) => platformCover(px, py, w, h));
    const union = new Set();
    for (const c of covers) for (const [x, y] of c) union.add(x + ',' + y);
    return { o, covers, union };
  });
  const platformAt = new Map(); // "x,y" -> Plattform
  for (const p of platforms) for (const k of p.union) platformAt.set(k, p);

  // Teleporter-Netze
  const nets = new Map(); // net -> [objekte]
  for (const o of objs.filter((o) => o.type === 'teleporter')) {
    if (!nets.has(o.net)) nets.set(o.net, []);
    nets.get(o.net).push(o);
  }

  const tubes = [];
  for (const o of objs.filter((o) => o.type === 'tube')) {
    if (!Array.isArray(o.path) || o.path.length < 2 ||
        o.path.some((point) => !Array.isArray(point) || point.length !== 2 ||
          !point.every(Number.isFinite) || !inBounds(...point))) {
      problems.push(`${o.id}: ungültiger Röhrenpfad`);
      continue;
    }
    const from = o.path[0].map(Math.floor), to = o.path.at(-1).map(Math.floor);
    if (!isFloorTile(...from) || !isFloorTile(...to)) problems.push(`${o.id}: Röhrenenden brauchen Boden`);
    tubes.push({ from, to });
  }

  // Hilfsfunktionen für die iterative Erreichbarkeit
  const keyObjs = objs.filter((o) => o.type === 'key');
  const openerOf = (doorId) => objs.find((p) =>
    (p.type === 'plate' || p.type === 'switch') &&
    (p.targets || []).some((t) => t.id === doorId));

  let seen = new Set([start.join(',')]);
  let changed = true, guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    const mark = (x, y) => {
      const k = x + ',' + y;
      if (inBounds(x, y) && !seen.has(k)) { seen.add(k); changed = true; }
    };

    // 1) BFS über aktuell behbare Zellen.
    // Wichtig: JEDE bereits gesehene Zelle wird neu inserted, damit später
    // geöffnete Türen/Brücken erreicht werden, auch wenn ihre Nachbarn schon
    // in seen stehen (sonst würde die Frontier nie erneut expandiert).
    const q = [];
    for (const k of seen) {
      const [x, y] = k.split(',').map(Number);
      q.push([x, y]);
    }
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (!inBounds(nx, ny) || seen.has(k)) continue;
        if (walkable(nx, ny)) { seen.add(k); changed = true; q.push([nx, ny]); }
      }
    }

    // 2) Mechaniken, die Erreichbarkeit erweitern können
    // Wie Game.explode: Abstand zur Wandmitte in Pixeln, inkl. 32 px Toleranz.
    for (const bomb of bombs) {
      if (!seen.has(`${bomb.x},${bomb.y}`)) continue;
      for (const wall of walls) {
        if (destroyed.has(wall)) continue;
        const dx = wall.x + (wall.w || 1) / 2 - bomb.x - .5;
        const dy = wall.y + (wall.h || 1) / 2 - bomb.y - .5;
        if (Math.hypot(dx, dy) * lv.tileSize <= (bomb.radius ?? 120) + 32) {
          destroyed.add(wall);
          changed = true;
        }
      }
    }
    // Teleporter-Netze
    for (const [, members] of nets) {
      if (members.some((m) => seen.has(m.x + ',' + m.y))) {
        for (const m of members) mark(m.x, m.y);
      }
    }
    for (const { from, to } of tubes) {
      if (seen.has(from.join(',')) && walkable(...to)) mark(...to);
    }
    // Plattformen: einsteigbar, wenn eine Pfad-Position an erreichbaren
    // Boden grenzt -> ganze Pfad-Union wird begehbar
    for (const p of platforms) {
      let boardable = false;
      for (const cover of p.covers) {
        for (const [cx, cy] of cover) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = (cx + dx) + ',' + (cy + dy);
            if (seen.has(k) && (isFloorTile(cx + dx, cy + dy) || platformAt.has(k))) { boardable = true; break; }
          }
          if (boardable) break;
        }
        if (boardable) break;
      }
      if (boardable) for (const k of p.union) {
        const [x, y] = k.split(',').map(Number);
        mark(x, y);
      }
    }
  }

  function walkable(x, y) {
    const k = x + ',' + y;
    if (!inBounds(x, y)) return false;
    const c = lv.tiles[y][x];
    if (FLOOR.has(c) || c === 'x') {
      // Türen/POL-Locks/zerbrechbare Deckung können Bodenkacheln blockieren
      const region = byRect.get(k) || [];
      for (const o of region) {
        if (o.type === 'door') {
          if (!doorOpen(o)) return false;
        } else if (o.type === 'destructible' && !destroyed.has(o)) {
          return false;
        }
      }
      return true;
    }
    // Dynamische Böden über Objekte
    const region = byRect.get(k) || [];
    for (const o of region) {
      if (o.type === 'bridge') {
        if (bridgeUsable(o)) return true;
      } else if (o.type === 'fragile') {
        if ((o.steps ?? 1) >= 2) return true; // steps:1 = sofortiger Bruch = Falle
      }
    }
    if (platformAt.has(k)) {
      // Plattform-Kacheln sind nur begehbar, wenn die Plattform insgesamt
      // einsteigbar ist – mark() setzt sie in seen, daher genügt der Check
      return seen.has(k);
    }
    return false;
  }

  function bridgeUsable(o) {
    if (o.extended) return true;
    const opener = openerOf(o.id);
    if (!opener) return false;
    return seen.has(opener.x + ',' + opener.y);
  }

  function doorOpen(o) {
    if (o.locked) {
      const opener = openerOf(o.id);
      return !!opener && seen.has(opener.x + ',' + opener.y);
    }
    if (o.color) {
      const key = keyObjs.find((k) => k.color === o.color);
      if (!key) return false; // Tür ohne Schlüssel -> bleibt zu (Problem unten)
      return seen.has(key.x + ',' + key.y);
    }
    return true;
  }

  if (!seen.has(goal.join(','))) {
    if (process.env.DEBUG_LEVEL) {
      console.log('DEBUG seen-Größe:', seen.size, 'Ziel:', goal.join(','));
      for (const o of objs.filter((item) => ['bridge', 'door', 'polLock'].includes(item.type))) {
        console.log('  ', o.id, o.type, 'Position:', o.x + ',' + o.y,
          'Auslöser:', JSON.stringify(openerOf(o.id)?.id));
      }
    }
    problems.push('Ziel nicht erreichbar (vereinfachtes Mechanik-Modell)');
  }

  // ---- Statische Prüfungen ----
  const ids = new Set(objs.map((o) => o.id));
  if (ids.size !== objs.length || objs.some((o) => !o.id)) problems.push('fehlende oder doppelte Objekt-ID');
  for (const o of objs) {
    if (!Number.isFinite(o.x) || !Number.isFinite(o.y) || !inBounds(o.x, o.y)) {
      problems.push(`${o.id}: Position liegt außerhalb des Levels`);
    }
    if (['key', 'chip', 'energyOrb'].includes(o.type) && !isFloorTile(Math.floor(o.x), Math.floor(o.y))) {
      problems.push(`${o.id}: Sammelobjekt steht auf keiner Bodenkachel`);
    }
    if (o.type === 'switch' || o.type === 'plate') {
      for (const t of (o.targets || [])) {
        if (!ids.has(t.id)) problems.push(`${o.id}: Ziel ${t.id} fehlt`);
      }
    }
    // Brücken brauchen Auslöser oder sind dauerhaft ausgefahren
    if (o.type === 'bridge' && !o.extended) {
      const opener = openerOf(o.id);
      if (!opener) warnings.push(`Brücke ${o.id} hat keinen Auslöser (nie nutzbar)`);
      else if (!['extend', 'toggle', 'reverse'].includes(
        (opener.targets || []).find((t) => t.id === o.id)?.action)) {
        warnings.push(`Brücke ${o.id}: Auslöser ${opener.id} fährt sie vielleicht nicht aus`);
      }
    }
    if (o.type === 'fragile' && (o.steps ?? 1) < 2) {
      problems.push(`zerbrechlicher Boden ${o.id}: steps < 2 = bricht beim ersten Kontakt (unmöglich)`);
    }
  }
  // Schlüssel-Farben vs Türen
  const keyColors = new Set(keyObjs.map((o) => o.color));
  const doorColors = new Set(objs.filter((o) => o.type === 'door' && !o.locked).map((o) => o.color));
  for (const c of keyColors) if (!doorColors.has(c)) problems.push(`Schlüssel-Farbe ${c} ohne passende Tür`);
  for (const c of doorColors) if (!keyColors.has(c)) problems.push(`Tür-Farbe ${c} ohne Schlüssel`);
  // locked Türen brauchen Auslöser
  for (const o of objs) {
    if (o.type === 'door' && o.locked && !openerOf(o.id)) {
      problems.push(`locked Tür ${o.id} ohne Auslöser`);
    }
  }
  return { problems, warnings };
}

const files = readdirSync(levelsDir).filter((f) => /^level[1-9]\d*\.json$/.test(f)).sort();
for (const f of files) {
  const lv = JSON.parse(readFileSync(join(levelsDir, f), 'utf8'));
  const { problems, warnings } = analyzeLevel(lv);
  if (lv.objects.some(o => o.type === 'fragile')) {
    const collapsed = { ...lv, objects: lv.objects.filter(o => o.type !== 'fragile') };
    for (const error of analyzeLevel(collapsed).problems) problems.push(`Nach Stegeinsturz: ${error}`);
  }
  if (problems.length) {
    failures++;
    console.log(`✘ ${f}:`);
    for (const p of problems) console.log('   -', p);
  } else {
    console.log(`✔ ${f} ok`);
  }
  for (const w of warnings) console.log(`   ⚠ ${w}`);
  if (showPreview) {
    console.log(lv.tiles.join('\n') + '\n');
  }
}

console.log(failures ? `\n${failures} Level mit FEHLERN.` : '\nAlle Level valide (Mechanik-Modell).');
process.exitCode = failures ? 1 : 0;
