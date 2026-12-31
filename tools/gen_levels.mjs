// Generator für alle Spiel-Level (Phase 2-10 Level-Design).
// Jedes Level wird aus handgestalteten Raumbeschreibungen erzeugt.
// protected: Felder (Brücken, zerbrechliche Böden, Lücken) bleiben VOID ohne
// Auto-Wand, damit Objekte sie zur Laufzeit füllen dürfen.
//
// Aufruf: node tools/gen_levels.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TILE = 64;

function makeGrid(W, H) {
  return Array.from({ length: H }, () => Array(W).fill(' '));
}
function carve(g, x1, y1, x2, y2, ch = '.') {
  for (let y = y1; y <= y2; y++)
    for (let x = x1; x <= x2; x++)
      if (g[y] && g[y][x] !== undefined) g[y][x] = ch;
}

// Automatische Wände um Bodenflächen. protected-Rechtecke bleiben frei.
function autoWalls(g, protectedRects = []) {
  const H = g.length, W = g[0].length;
  const out = g.map((r) => r.slice());
  const isFloor = (c) => '.ibSZ'.includes(c);
  const inProtected = (x, y) => protectedRects.some(([x1, y1, x2, y2]) =>
    x >= x1 && x <= x2 && y >= y1 && y <= y2);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (g[y][x] !== ' ') continue;
      if (inProtected(x, y)) continue;
      const neigh = [g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]].filter(Boolean);
      if (neigh.some(isFloor)) out[y][x] = '#';
    }
  }
  return out;
}
function mark(g, x, y, ch) { g[y][x] = ch; }

// Schutzbereiche aus Objekt-Regionen ableiten
function protectFrom(objects) {
  const rects = [];
  for (const o of objects) {
    if (o.type === 'bridge' || o.type === 'fragile') {
      rects.push([o.x, o.y, o.x + (o.w || 1) - 1, o.y + (o.h || 1) - 1]);
    } else if (o.type === 'movingPlatform') {
      let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
      for (const [px, py] of o.path) {
        x1 = Math.min(x1, px); y1 = Math.min(y1, py);
        x2 = Math.max(x2, px); y2 = Math.max(y2, py);
      }
      const hw = Math.ceil((o.w || 3) / 2), hh = Math.ceil((o.h || 2) / 2);
      rects.push([x1 - hw, y1 - hh, x2 + hw, y2 + hh]);
    } else if (o.protect) {
      rects.push(o.protect);
    }
  }
  return rects;
}

function buildLevel(id, name, theme, W, H, gridFn, objects, extra = {}) {
  const carved = makeGrid(W, H);
  gridFn(carved);
  const tiles = autoWalls(carved, protectFrom(objects || [])).map((r) => r.join(''));
  const lv = {
    id, name, theme, width: W, height: H, tileSize: TILE,
    difficulty: extra.difficulty || 'mittel',
    tiles, objects: objects || [],
  };
  // Optional: extra.music = track1…track6. Ohne Angabe wird zur Laufzeit zufällig gewählt.
  if (extra.music) lv.music = extra.music;
  // Optionaler Einstiegshinweis (Toast beim Levelstart) – z.B. Mechanik-Erklärung
  if (extra.intro) lv.intro = extra.intro;
  return lv;
}

// ---------------------------------------------------------------- LEVEL 1
function level1() {
  const W = 44, H = 32;
  const fn = (g) => {
    carve(g, 2, 2, 18, 12);          // Halle (Start)
    carve(g, 19, 2, 21, 3);          // Geheime Nische (optional, Belohnung)
    carve(g, 19, 5, 27, 7);          // Gerade West
    carve(g, 30, 5, 36, 7);          // Gerade Ost
    // Lücke x28-29 y5-7 bleibt frei (Brücke-Objekt)
    carve(g, 26, 9, 38, 14);         // Slalom
    carve(g, 30, 8, 32, 8);          // Verbindung Slalom
    carve(g, 5, 13, 7, 14);          // Verbindung Halle->Eis
    carve(g, 2, 15, 14, 22, 'i');    // Eisfeld
    carve(g, 15, 17, 27, 18, 'b');   // Steg
    carve(g, 28, 15, 42, 26);        // Kurvenraum
    carve(g, 32, 27, 40, 30);        // Zielraum
    carve(g, 32, 27, 40, 27, '#');   // Wandband: nur Zugang über door1
    carve(g, 35, 27, 36, 27, '.');   // Türzone freihalten
    carve(g, 29, 9, 29, 12, '#');    // Slalom-Stangen
    carve(g, 32, 11, 32, 14, '#');
    carve(g, 35, 9, 35, 12, '#');
    carve(g, 34, 19, 36, 21, '#');   // Block im Kurvenraum
    mark(g, 5, 5, 'S');
    mark(g, 35, 28, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 16, y: 6 },
    { id: 'cp2', type: 'checkpoint', x: 37, y: 10 },
    { id: 'sw1', type: 'switch', x: 17, y: 9, mode: 'once',
      targets: [{ id: 'br1', action: 'extend' }] },
    { id: 'br1', type: 'bridge', x: 28, y: 5, w: 2, h: 3 },
    { id: 'key1', type: 'key', x: 28, y: 14, color: 'red' },
    { id: 'door1', type: 'door', x: 35, y: 27, w: 2, h: 1, color: 'red' },
    { id: 'chip1', type: 'chip', x: 8, y: 4, value: 5 },
    { id: 'chip2', type: 'chip', x: 12, y: 9, value: 5 },
    { id: 'chip3', type: 'chip', x: 30, y: 12, value: 5 },
    { id: 'chip4', type: 'chip', x: 6, y: 18, value: 5 },
    { id: 'chip5', type: 'chip', x: 40, y: 24, value: 5 },
    { id: 'chip6', type: 'chip', x: 20, y: 2, value: 10 },
    { id: 'chip7', type: 'chip', x: 20, y: 3, value: 10 },
    { id: 'orb1', type: 'energyOrb', x: 13, y: 21, amount: 30 },
  ];
  return buildLevel('level1', 'Die Werkstatt', 'werkstatt', W, H, fn, objects,
    { difficulty: 'leicht' });
}

// ---------------------------------------------------------------- LEVEL 2
function level2() {
  const W = 44, H = 32;
  const fn = (g) => {
    carve(g, 2, 2, 12, 10);          // Startraum
    carve(g, 6, 11, 7, 11);          // Verbindung Start->Eis
    carve(g, 13, 5, 21, 5);          // Gang Start->Nord
    carve(g, 22, 2, 30, 10);         // Nord-Raum (Schlüssel)
    carve(g, 26, 11, 27, 14);        // Verbindung Nord->Ost (Tür deckt volle Breite)
    carve(g, 28, 14, 42, 26);        // Ost-Areal (nicht überlappend mit Nord-Raum!)
    carve(g, 2, 12, 20, 26, 'i');    // Große Eisfläche
    carve(g, 6, 16, 8, 17);          // Sicherheitsinsel
    carve(g, 14, 20, 16, 21);        // Sicherheitsinsel Süd
    carve(g, 21, 20, 23, 20);        // Geheime Nische
    mark(g, 6, 5, 'S');
    mark(g, 38, 24, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 3, y: 13 },
    { id: 'cp2', type: 'checkpoint', x: 30, y: 15 },
    { id: 'key1', type: 'key', x: 26, y: 4, color: 'blue' },
    { id: 'door1', type: 'door', x: 26, y: 11, w: 2, h: 1, color: 'blue' },
    { id: 'shop1', type: 'shop', x: 17, y: 24, w: 2, h: 2,
      items: [{ item: 'haftreifen', price: 15 }] },
    { id: 'spk1', type: 'spikes', x: 10, y: 14, w: 3, h: 2 },
    { id: 'spk2', type: 'spikes', x: 4, y: 22, w: 3, h: 2 },
    { id: 'acid1', type: 'acid', x: 30, y: 20, w: 4, h: 2 },
    { id: 'chip1', type: 'chip', x: 7, y: 16, value: 5 },
    { id: 'chip2', type: 'chip', x: 15, y: 20, value: 5 },
    { id: 'chip3', type: 'chip', x: 22, y: 20, value: 10 },
    { id: 'chip4', type: 'chip', x: 32, y: 16, value: 5 },
    { id: 'chip5', type: 'chip', x: 40, y: 16, value: 5 },
    { id: 'orb1', type: 'energyOrb', x: 18, y: 13, amount: 30 },
  ];
  return buildLevel('level2', 'Frostkammer', 'frost', W, H, fn, objects,
    { difficulty: 'leicht' });
}

// ---------------------------------------------------------------- LEVEL 3
function level3() {
  const W = 46, H = 30;
  const fn = (g) => {
    carve(g, 2, 2, 10, 8);           // Start
    carve(g, 11, 4, 24, 6);          // Fan-Korridor
    carve(g, 25, 4, 26, 6);          // Einbahn-Passage
    carve(g, 27, 4, 34, 6);          // Korridor Ost
    carve(g, 30, 7, 31, 7);          // Verbindung Korridor->Schacht
    carve(g, 28, 8, 34, 20);         // Senkrechter Schacht mit Seitwind
    carve(g, 27, 21, 40, 23);        // Querkorridor unten
    carve(g, 36, 8, 40, 12);         // Kammer mit Barriere
    carve(g, 35, 9, 35, 10);         // Durchgang Barriere
    carve(g, 38, 13, 38, 13);        // Verbindung Kammer1->Kammer2
    carve(g, 36, 14, 40, 20);        // Kammer 2
    carve(g, 40, 21, 44, 26);        // Zielraum
    carve(g, 15, 9, 17, 11);         // Kleine Kammer unten (Chips)
    carve(g, 16, 7, 16, 8);          // Verbindung Kammer
    mark(g, 5, 5, 'S');
    mark(g, 42, 24, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 28, y: 5 },
    { id: 'cp2', type: 'checkpoint', x: 30, y: 22 },
    { id: 'fan1', type: 'fan', x: 14, y: 3, dir: 'down', range: 3, strength: 1200 },
    { id: 'fan2', type: 'fan', x: 20, y: 7, dir: 'up', range: 3, strength: 1200 },
    { id: 'conv1', type: 'conveyor', x: 11, y: 6, w: 14, h: 1, dir: 'right', strength: 700 },
    { id: 'fan3', type: 'fan', x: 30, y: 3, dir: 'down', range: 2, strength: 900 },
    { id: 'fan4', type: 'fan', x: 28, y: 12, dir: 'right', range: 4, strength: 1000 },
    { id: 'fan5', type: 'fan', x: 34, y: 16, dir: 'left', range: 4, strength: 1000 },
    { id: 'oneway1', type: 'oneway', x: 25, y: 4, w: 2, h: 3, dir: 'right' },
    { id: 'bar1', type: 'barrier', x: 35, y: 9, w: 1, h: 2, period: 3, open: 1.4 },
    { id: 'spk1', type: 'spikes', x: 31, y: 9, w: 1, h: 3 },
    { id: 'chip1', type: 'chip', x: 15, y: 10, value: 5 },
    { id: 'chip2', type: 'chip', x: 16, y: 10, value: 5 },
    { id: 'chip3', type: 'chip', x: 29, y: 15, value: 5 },
    { id: 'chip4', type: 'chip', x: 33, y: 16, value: 5 },
    { id: 'chip5', type: 'chip', x: 38, y: 10, value: 10 },
    { id: 'orb1', type: 'energyOrb', x: 16, y: 9, amount: 30 },
  ];
  return buildLevel('level3', 'Windkanal', 'wind', W, H, fn, objects,
    { difficulty: 'mittel' });
}

// ---------------------------------------------------------------- LEVEL 4
function level4() {
  const W = 46, H = 32;
  const fn = (g) => {
    carve(g, 2, 2, 12, 10);          // Start
    carve(g, 13, 5, 20, 7);          // Gang
    carve(g, 21, 2, 30, 12);         // Magnet-Kammer 1
    // Lücke x31-32 y4-10 bleibt frei (Brücke br1, per Schalter sw0)
    carve(g, 33, 2, 44, 14);         // Kammer 2 (Polarität + Kugel)
    carve(g, 33, 15, 34, 18);        // Schacht Kammer2->unten (Tür)
    carve(g, 31, 16, 32, 16);        // Verbindung Schacht->unten
    carve(g, 20, 14, 25, 26);        // Untere Area West
    carve(g, 29, 14, 30, 26);        // Untere Area Ost
    // Lücke x26-28 y14-26 bleibt frei (Plattform + Brücke)
    carve(g, 24, 27, 30, 30);        // Ziel-Raum
    carve(g, 26, 27, 30, 27, '#');   // Wandband: nur Zugang über polLock
    carve(g, 36, 18, 38, 20, '#');   // Block Kammer 2
    mark(g, 5, 5, 'S');
    mark(g, 27, 29, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 22, y: 4 },
    { id: 'cp2', type: 'checkpoint', x: 22, y: 16 },
    // Obere Lücke: Schalter in Kammer 1 fährt Brücke über die Lücke aus
    { id: 'sw0', type: 'switch', x: 23, y: 10, mode: 'once',
      targets: [{ id: 'br1', action: 'extend' }] },
    { id: 'br1', type: 'bridge', x: 31, y: 4, w: 2, h: 7 },
    // Polaritäts-Felder (wirken nur auf die polarisierte Kugel, nicht auf
    // Metall-Kisten): neutral = ignorieren, '+' = wird angezogen, '−' = abgestoßen
    { id: 'mag1', type: 'magnet', x: 33, y: 7, mode: 'field', polarity: 'neg',
      strength: 2000, range: 5 },
    { id: 'mag2', type: 'magnet', x: 42, y: 12, mode: 'field', polarity: 'neg',
      strength: 2000, range: 7 },
    { id: 'ball1', type: 'ball', x: 36, y: 4, radius: 18 },
    { id: 'plate1', type: 'plate', x: 40, y: 10, w: 2, h: 2, mode: 'hold',
      targets: [{ id: 'door2', action: 'open' }] },
    { id: 'door2', type: 'door', x: 33, y: 15, w: 2, h: 1, color: 'red', locked: true },
    // Untere Lücke: Schalter sw1 liegt im ÖSTLICHEN Bereich (dorthin
    // gelangt man über die Tür), damit die Brücke überhaupt erreichbar ist
    { id: 'sw1', type: 'switch', x: 30, y: 20, mode: 'once',
      targets: [
        { id: 'br2', action: 'extend' },
        { id: 'mag3', action: 'deactivate' },
      ] },
    { id: 'br2', type: 'bridge', x: 26, y: 22, w: 3, h: 2 },
    { id: 'mag3', type: 'magnet', x: 29, y: 25, mode: 'push', strength: 2000, range: 5 },
    { id: 'mp1', type: 'movingPlatform', x: 26, y: 15, w: 3, h: 2,
      path: [[26, 15], [26, 21]], speed: 80 },
    { id: 'pol1', type: 'polLock', x: 24, y: 26, w: 2, h: 1, require: 'pos' },
    { id: 'crate1', type: 'crate', x: 34, y: 6, size: 40 },
    { id: 'chip1', type: 'chip', x: 8, y: 8, value: 5 },
    { id: 'chip2', type: 'chip', x: 26, y: 4, value: 5 },
    { id: 'chip3', type: 'chip', x: 42, y: 6, value: 5 },
    { id: 'chip4', type: 'chip', x: 21, y: 24, value: 5 },
    { id: 'orb1', type: 'energyOrb', x: 29, y: 20, amount: 30 },
  ];
  return buildLevel('level4', 'Magnetwerk', 'magnet', W, H, fn, objects, {
    difficulty: 'mittel',
    intro: 'Magnetwerk: Polarität wechseln (+/−). Ungleiche Pole ziehen an, gleiche stoßen ab.',
  });
}

// ---------------------------------------------------------------- LEVEL 5
function level5() {
  const W = 46, H = 32;
  const fn = (g) => {
    carve(g, 2, 2, 12, 12);          // Start
    carve(g, 13, 6, 15, 8);          // Zugang zerbrechliche Kette
    // x16-26 y6-8 bleibt frei (zerbrechliche Brücke als Objekt)
    carve(g, 27, 4, 36, 14);         // Insel Mitte
    // x37-38 y8-12 bleibt frei (versenkbare Brücke)
    carve(g, 39, 8, 44, 12);         // Ost-Flügel
    carve(g, 30, 15, 31, 15);        // Verbindung Insel->Süd
    carve(g, 27, 16, 36, 26);        // Süd-Areal
    carve(g, 20, 16, 24, 22);        // Geheimer Raum
    carve(g, 25, 18, 26, 20, 'x');   // zerbrechbare Wand zum Geheimnis
    carve(g, 33, 27, 34, 27, '.');   // Türzone Zielzugang
    carve(g, 30, 27, 40, 27, '#');   // Wandband: nur Zugang über door3
    carve(g, 33, 27, 34, 27, '.');   // Türzone freihalten
    carve(g, 30, 28, 40, 30);        // Ziel-Raum
    carve(g, 32, 20, 34, 22, '#');   // Block Süd
    mark(g, 5, 6, 'S');
    mark(g, 36, 29, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 28, y: 6 },
    { id: 'cp2', type: 'checkpoint', x: 29, y: 18 },
    { id: 'fr1', type: 'fragile', x: 16, y: 6, w: 11, h: 3, steps: 3 },
    { id: 'sw1', type: 'switch', x: 30, y: 8, mode: 'timed', duration: 5,
      targets: [{ id: 'br3', action: 'extend' }] },
    // Zweiter Schalter im Ost-Flügel: ohne ihn wäre man nach dem
    // Einfahren der Brücke dort festgefahren (Soft-Lock)
    { id: 'sw2', type: 'switch', x: 41, y: 9, mode: 'timed', duration: 5,
      targets: [{ id: 'br3', action: 'extend' }] },
    { id: 'br3', type: 'bridge', x: 37, y: 8, w: 2, h: 5 },
    { id: 'dest1', type: 'destructible', x: 25, y: 18, w: 2, h: 3 },
    { id: 'plate1', type: 'plate', x: 32, y: 24, w: 2, h: 2, mode: 'hold',
      targets: [{ id: 'door3', action: 'open' }] },
    { id: 'crate1', type: 'crate', x: 29, y: 24, size: 40 },
    { id: 'door3', type: 'door', x: 33, y: 27, w: 2, h: 1, color: 'green', locked: true },
    { id: 'shop1', type: 'shop', x: 8, y: 10, w: 2, h: 2,
      items: [{ item: 'sprengladung', price: 20 }, { item: 'brueckenmodul', price: 15 }] },
    { id: 'chip1', type: 'chip', x: 21, y: 18, value: 10 },
    { id: 'chip2', type: 'chip', x: 22, y: 20, value: 10 },
    { id: 'chip3', type: 'chip', x: 21, y: 21, value: 10 },
    { id: 'chip4', type: 'chip', x: 41, y: 10, value: 5 },
    // Zusätzlich Chips, damit die Sprengladung (20) im Shop affordable ist
    { id: 'chip5', type: 'chip', x: 33, y: 18, value: 10 },
    { id: 'chip6', type: 'chip', x: 35, y: 10, value: 10 },
    { id: 'orb1', type: 'energyOrb', x: 34, y: 12, amount: 30 },
  ];
  return buildLevel('level5', 'Der zerbrochene Garten', 'garten', W, H, fn, objects,
    { difficulty: 'mittel' });
}

// ---------------------------------------------------------------- LEVEL 6 (Bonus)
function level6() {
  const W = 44, H = 30;
  const fn = (g) => {
    carve(g, 2, 2, 10, 8);           // Start
    carve(g, 11, 4, 22, 6);          // Korridor mit Förderband
    carve(g, 23, 2, 32, 10);         // Kammer 1
    carve(g, 26, 11, 27, 11);        // Verbindung (Barriere)
    carve(g, 23, 12, 32, 24);        // Kammer 2 / Schacht
    carve(g, 33, 14, 42, 26);        // Ost-Areal
    carve(g, 33, 4, 42, 12);         // Nord-Ost
    carve(g, 26, 25, 32, 28);        // Ziel-Zugang
    carve(g, 27, 8, 29, 10, '#');    // Block Kammer 1
    carve(g, 36, 18, 38, 20, '#');   // Block Ost
    mark(g, 5, 5, 'S');
    mark(g, 29, 27, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 25, y: 4 },
    { id: 'conv1', type: 'conveyor', x: 11, y: 5, w: 12, h: 1, dir: 'right', strength: 800 },
    { id: 'bar1', type: 'barrier', x: 22, y: 4, w: 1, h: 3, period: 2.6, open: 1.2 },
    { id: 'bar2', type: 'barrier', x: 26, y: 11, w: 2, h: 1, period: 3.2, open: 1.4 },
    { id: 'fan1', type: 'fan', x: 24, y: 14, dir: 'right', range: 5, strength: 1100 },
    { id: 'mag1', type: 'magnet', x: 30, y: 18, mode: 'field', polarity: 'neg',
      strength: 2200, range: 6 },
    { id: 'spk1', type: 'spikes', x: 34, y: 16, w: 2, h: 2 },
    { id: 'conv2', type: 'conveyor', x: 33, y: 22, w: 6, h: 1, dir: 'down', strength: 700 },
    { id: 'chip1', type: 'chip', x: 16, y: 5, value: 5 },
    { id: 'chip2', type: 'chip', x: 25, y: 8, value: 5 },
    { id: 'chip3', type: 'chip', x: 30, y: 20, value: 10 },
    { id: 'chip4', type: 'chip', x: 38, y: 8, value: 5 },
    { id: 'orb1', type: 'energyOrb', x: 25, y: 22, amount: 30 },
  ];
  return buildLevel('level6', 'Energiekern', 'kern', W, H, fn, objects,
    { difficulty: 'schwer' });
}

// ---------------------------------------------------------------- LEVEL 7 (Bonus)
function level7() {
  const W = 44, H = 30;
  const fn = (g) => {
    carve(g, 2, 2, 10, 10);          // Start
    carve(g, 11, 5, 18, 7);          // Korridor
    carve(g, 19, 2, 28, 10);         // Kammer mit Transportrohr
    carve(g, 22, 6, 24, 8, '#');     // Block in der Kammer
    carve(g, 29, 4, 40, 8);          // Korridor Ost (Einbahn)
    carve(g, 34, 9, 35, 9);          // Verbindung->Kammer 3
    carve(g, 30, 10, 40, 20);        // Kammer 3
    carve(g, 29, 14, 29, 16);        // Verbindung Kammer3->Kammer 4
    carve(g, 20, 12, 28, 22);        // Kammer 4
    carve(g, 12, 14, 18, 24);        // Geheimer Raum (Teleporter)
    carve(g, 19, 16, 19, 17);        // Verbindung Kammer4->Geheim
    carve(g, 24, 23, 25, 23);        // Verbindung Kammer4->unten
    carve(g, 20, 24, 40, 27);        // Querkorridor unten
    carve(g, 34, 14, 36, 16, '#');   // Block Kammer 3
    mark(g, 5, 6, 'S');
    mark(g, 36, 26, 'Z');
  };
  const objects = [
    { id: 'cp1', type: 'checkpoint', x: 20, y: 4 },
    { id: 'cp2', type: 'checkpoint', x: 22, y: 14 },
    { id: 'tube1', type: 'tube', x: 19, y: 3, speed: 300,
      path: [[19.5, 3.5], [24, 3.5], [27, 6]] },
    { id: 'tp1', type: 'teleporter', x: 30, y: 6, net: 'a' },
    { id: 'tp2', type: 'teleporter', x: 15, y: 16, net: 'a' },
    { id: 'oneway1', type: 'oneway', x: 29, y: 4, w: 1, h: 3, dir: 'right' },
    { id: 'mag1', type: 'magnet', x: 24, y: 17, mode: 'push', strength: 1800, range: 4 },
    { id: 'spk1', type: 'spikes', x: 31, y: 12, w: 2, h: 2 },
    { id: 'chip1', type: 'chip', x: 24, y: 4, value: 5 },
    { id: 'chip2', type: 'chip', x: 14, y: 18, value: 10 },
    { id: 'chip3', type: 'chip', x: 16, y: 22, value: 10 },
    { id: 'chip4', type: 'chip', x: 35, y: 18, value: 5 },
    { id: 'orb1', type: 'energyOrb', x: 26, y: 20, amount: 30 },
  ];
  return buildLevel('level7', 'Die Schleusentreppe', 'werkstatt', W, H, fn, objects,
    { difficulty: 'schwer' });
}

// ---------------------------------------------------------------- Output
const dir = dirname(fileURLToPath(import.meta.url));
const levelsDir = join(dir, '..', 'levels');
mkdirSync(levelsDir, { recursive: true });

const all = [level1(), level2(), level3(), level4(), level5(), level6(), level7()];
for (const lv of all) {
  writeFileSync(join(levelsDir, lv.id + '.json'), JSON.stringify(lv, null, 2) + '\n');
  console.log(`erzeugt: levels/${lv.id}.json (${lv.width}x${lv.height}, ${lv.objects.length} Objekte)`);
}
