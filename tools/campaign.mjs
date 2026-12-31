// Deterministische Kampagnen-Definition für die 18 ausgelieferten Levels.
//
// Die Levels sind bewusst aus einer gemeinsamen, lesbaren Kursgeometrie
// erzeugt: Jede Themengruppe hat eine zusätzliche Kurvenreihe. Innerhalb einer
// Gruppe kommt pro Level ein weiteres Pflicht-Gate hinzu. Dadurch steigt die
// Schwierigkeit nicht nur im Metadaten-Feld, sondern auch im tatsächlichen
// Layout und in der Lösungsroute.
//
// Diese Datei wird sowohl vom Generator als auch vom Physik-Test verwendet.
// Die Route sind Test-Metadaten und werden nicht in die Laufzeit-Level-JSON
// geschrieben.

export const THEME_ORDER = ['werkstatt', 'frost', 'wind', 'magnet', 'garten', 'kern'];
export const CAMPAIGN_SIZE = 18;

const WIDTH = 44;
const HEIGHT = 32;
const TILE = 64;
const ROW_START = 4;
const ROW_STEP = 4;
const CORRIDOR_HALF = 1;
const LEFT = 4;
const RIGHT = 39;
const GATE_X = [12, 22, 32];

export const LEVEL_NAMES = [
  ['Werkstatt I – Erste Runde', 'Workshop I – First Lap'],
  ['Werkstatt II – Schalterkette', 'Workshop II – Switch Chain'],
  ['Werkstatt III – Doppeltor', 'Workshop III – Double Gate'],
  ['Frost I – Glatte Runde', 'Frost I – Smooth Lap'],
  ['Frost II – Eis und Säure', 'Frost II – Ice and Acid'],
  ['Frost III – Weißes Labyrinth', 'Frost III – White Labyrinth'],
  ['Wind I – Förderband', 'Wind I – Conveyor Belt'],
  ['Wind II – Gegenwind', 'Wind II – Crosswind'],
  ['Wind III – Sturmkampagne', 'Wind III – Storm Campaign'],
  ['Magnet I – Polarität', 'Magnet I – Polarity'],
  ['Magnet II – Polarisierte Schleusen', 'Magnet II – Polarized Locks'],
  ['Magnet III – Magnetisches Labyrinth', 'Magnet III – Magnetic Labyrinth'],
  ['Garten I – Zerbrechlicher Steg', 'Garden I – Fragile Walkway'],
  ['Garten II – Wurzelwerk', 'Garden II – Rootwork'],
  ['Garten III – Gebrochener Pfad', 'Garden III – Broken Path'],
  ['Kern I – Energiebarrieren', 'Core I – Energy Barriers'],
  ['Kern II – Impulsroute', 'Core II – Impulse Route'],
  ['Kern III – Letzte Schleuse', 'Core III – Final Lock'],
];

function makeGrid(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(' '));
}

function carve(grid, x1, y1, x2, y2, ch = '.') {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      if (grid[y] && grid[y][x] !== undefined) grid[y][x] = ch;
    }
  }
}

function clear(grid, x1, y1, x2, y2) {
  carve(grid, x1, y1, x2, y2, ' ');
}

function mark(grid, x, y, ch) {
  grid[y][x] = ch;
}

function rowY(row) {
  return ROW_START + row * ROW_STEP;
}

function rowDirection(row) {
  return row % 2 === 0 ? 1 : -1;
}

function rowStart(row) {
  return rowDirection(row) === 1 ? LEFT : RIGHT;
}

function rowEnd(row) {
  return rowDirection(row) === 1 ? RIGHT : LEFT;
}

function isFloorChar(ch) {
  return '.ibSZ'.includes(ch);
}

// Wie im bisherigen Generator: Wände nur dort, wo sie an begehbaren Boden
// grenzen. Dynamische Böden bleiben mit protectFrom ausdrücklich frei.
function autoWalls(grid, protectedRects = []) {
  const height = grid.length;
  const width = grid[0].length;
  const out = grid.map((row) => row.slice());
  const inProtected = (x, y) => protectedRects.some(([x1, y1, x2, y2]) =>
    x >= x1 && x <= x2 && y >= y1 && y <= y2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (grid[y][x] !== ' ' || inProtected(x, y)) continue;
      const neighbours = [
        grid[y - 1]?.[x], grid[y + 1]?.[x], grid[y]?.[x - 1], grid[y]?.[x + 1],
      ].filter(Boolean);
      if (neighbours.some(isFloorChar)) out[y][x] = '#';
    }
  }
  return out;
}

function protectFrom(objects) {
  const rects = [];
  for (const object of objects) {
    if (object.type === 'bridge' || object.type === 'fragile') {
      rects.push([
        object.x, object.y,
        object.x + (object.w || 1) - 1,
        object.y + (object.h || 1) - 1,
      ]);
    } else if (object.protect) {
      rects.push(object.protect);
    }
  }
  return rects;
}

function gateType(theme, index) {
  const cycles = {
    werkstatt: ['bridge', 'door'],
    frost: ['door', 'bridge'],
    wind: ['barrier', 'bridge'],
    magnet: ['polLock', 'bridge'],
    garten: ['fragile', 'door'],
    kern: ['barrier', 'bridge'],
  };
  const cycle = cycles[theme];
  return cycle[index % cycle.length];
}

function addSpecial(special, row, x, event = null) {
  if (!special[row].has(x)) special[row].set(x, { x, y: rowY(row), events: [] });
  const point = special[row].get(x);
  if (event) point.events.push(event);
}

function mergeRoutePoint(route, point) {
  const previous = route.at(-1);
  if (previous && previous.x === point.x && previous.y === point.y) {
    previous.events.push(...(point.events || []));
    if (point.polarity) previous.polarity = point.polarity;
    return;
  }
  route.push({ ...point, events: [...(point.events || [])] });
}

// Die Route enthält nur sichere Kacheln bzw. bewusst dynamische Gate-Kacheln.
// Reguläre Zwischenpunkte werden nicht willkürlich gesetzt, damit kein
// Testwegpunkt versehentlich in einem Abgrund oder in einer geschlossenen Tür
// liegt.
function makeRoute(rows, special, polarity, goalX) {
  const route = [];
  for (let row = 0; row < rows; row++) {
    if (row > 0) {
      const x = rowEnd(row - 1);
      const fromY = rowY(row - 1);
      const toY = rowY(row);
      const step = Math.sign(toY - fromY);
      for (let y = fromY + step * 2; y !== toY; y += step * 2) {
        mergeRoutePoint(route, { x, y, events: [] });
      }
    }
    const start = rowStart(row);
    const end = row === rows - 1 ? goalX : rowEnd(row);
    const direction = rowDirection(row);
    const xs = [start, ...special[row].keys(), end]
      .sort((a, b) => (a - start) * direction - (b - start) * direction);
    const unique = [...new Set(xs)];
    for (const x of unique) {
      const point = special[row].get(x) || { x, y: rowY(row), events: [] };
      if (row === 0 && x === start && polarity) point.polarity = polarity;
      mergeRoutePoint(route, point);
    }
    // Der Endpunkt ist auch bei einem Gate am Rand sicher; das Ziel wird erst
    // in der letzten Reihe gesetzt.
    if (!route.some((point) => point.x === end && point.y === rowY(row))) {
      mergeRoutePoint(route, { x: end, y: rowY(row), events: [] });
    }
  }
  return route;
}

function addEnvironmentalObjects(grid, objects, theme, rows, variant, order) {
  // Chips und Checkpoints liegen auf der Mittelspur und sind keine
  // Pflicht-Hindernisse. Sie machen die längeren Kurse auch erforschbar.
  for (let row = 0; row < rows; row++) {
    const y = rowY(row);
    const direction = rowDirection(row);
    const chipX = direction === 1 ? 6 : 37;
    objects.push({ id: `chip${row + 1}`, type: 'chip', x: chipX, y, value: 5 });
    if (row % 2 === 0 || row === rows - 1) {
      objects.push({
        id: `cp${row + 1}`, type: 'checkpoint',
        x: rowStart(row), y,
      });
    }
  }
  objects.push({ id: 'orb1', type: 'energyOrb', x: LEFT, y: ROW_START, amount: 30 });

  // Gefahren stehen absichtlich auf einer Randspur. Die Mittelspur bleibt ein
  // sicherer Weg; wer zu weit auslenkt, gerät in die Gefahrenzone.
  const hazardCount = Math.min(rows, 1 + variant);
  for (let index = 0; index < hazardCount; index++) {
    const row = index % rows;
    const y = rowY(row) + (index % 2 === 0 ? -1 : 1);
    const direction = rowDirection(row);
    const x = direction === 1 ? 7 + index * 2 : 36 - index * 2;
    if (grid[y]?.[x] !== '.' && grid[y]?.[x] !== 'i') continue;
    objects.push({
      id: `haz${index + 1}`,
      type: theme === 'frost' && index % 2 === 1 ? 'acid' : 'spikes',
      x, y, w: 1, h: 1,
    });
  }

  if (theme === 'frost') {
    // Variant 0 hat einen Eisabschnitt, Variant 2 fast den kompletten Kurs.
    const iceRows = variant === 0 ? [0] : variant === 1
      ? Array.from({ length: rows }, (_, row) => row).filter((row) => row % 2 === 0)
      : Array.from({ length: rows }, (_, row) => row);
    for (const row of iceRows) {
      const y = rowY(row);
      for (let x = LEFT - 1; x <= RIGHT + 1; x++) {
        if (grid[y]?.[x] === '.') grid[y][x] = 'i';
      }
    }
  }

  if (theme === 'wind' || theme === 'kern') {
    for (let row = 0; row < rows; row++) {
      const direction = rowDirection(row);
      const y = rowY(row);
      const x = direction === 1 ? 15 : 25;
      objects.push({
        id: `conv${row + 1}`, type: 'conveyor', x, y, w: 4, h: 1,
        dir: direction === 1 ? 'right' : 'left',
        strength: 170 + variant * 45 + (theme === 'kern' ? 40 : 0),
      });
      if (variant > 0 || theme === 'kern') {
        objects.push({
          id: `fan${row + 1}`, type: 'fan',
          x: direction === 1 ? 17 : 27,
          y: y + (row % 2 === 0 ? -1 : 1),
          dir: direction === 1 ? 'right' : 'left', range: 3,
          strength: 220 + variant * 35,
        });
      }
    }
  }

  if (theme === 'magnet') {
    // Ein feldartiger Magnet außerhalb der sicheren Mittelspur macht das
    // Thema sichtbar; die Polschlösser sind die eigentlichen Pflicht-Gates.
    objects.push({
      id: 'mag1', type: 'magnet', x: 2, y: 2, mode: 'field',
      polarity: variant === 1 ? 'neg' : 'pos', strength: 500, range: 2,
    });
  }

  if (theme === 'garten') {
    // Optionale zerstörbare Randblöcke; die Mittelspur bleibt ohne Sprengladung
    // begehbar. Die zerbrechlichen Gates sind separat und bereits lösbar.
    for (let row = 0; row < Math.min(rows, 1 + variant); row++) {
      const x = rowDirection(row) === 1 ? 8 : 35;
      const y = rowY(row) + (row % 2 === 0 ? -1 : 1);
      if (grid[y]?.[x] === '.' || grid[y]?.[x] === 'i') {
        objects.push({ id: `dest${row + 1}`, type: 'destructible', x, y, w: 1, h: 1 });
      }
    }
  }

  // Ein paar zusätzliche Chips in späteren Kursen verstärken den
  // Erkundungsaufwand, ohne den gesicherten Lösungsweg zu verändern.
  if (order >= 10) {
    objects.push({ id: 'chipBonus', type: 'chip', x: RIGHT, y: rowY(rows - 1), value: 10 });
  }
}

function makeLevel(index) {
  const order = index + 1;
  const themeIndex = Math.floor(index / 3);
  const variant = index % 3;
  const theme = THEME_ORDER[themeIndex];
  const rows = 2 + themeIndex;
  const gateCount = order + 1;
  const grid = makeGrid(WIDTH, HEIGHT);

  // Serpentinen-Kurs: horizontale 3-Kachel-Korridore und alternierende
  // vertikale Verbindungen. Die Zahl der Reihen wächst mit jeder Themengruppe.
  for (let row = 0; row < rows; row++) {
    const y = rowY(row);
    carve(grid, LEFT - 1, y - CORRIDOR_HALF, RIGHT + 1, y + CORRIDOR_HALF);
    if (row < rows - 1) {
      const x = rowEnd(row);
      carve(grid, x - CORRIDOR_HALF, y, x + CORRIDOR_HALF, rowY(row + 1));
    }
  }

  // Slots in tatsächlicher Fahrtrichtung anordnen. Dadurch liegt jeder
  // Schalter vor seinem Gate, auch auf den nach links führenden Reihen.
  const slots = [];
  for (let row = 0; row < rows; row++) {
    const direction = rowDirection(row);
    const xs = direction === 1 ? GATE_X : [...GATE_X].reverse();
    for (const x of xs) slots.push({ row, x, direction });
  }
  const selected = slots.slice(0, gateCount);
  const objects = [];
  const special = Array.from({ length: rows }, () => new Map());
  const polarity = theme === 'magnet' ? (variant === 1 ? 'neg' : 'pos') : null;

  for (let gateIndex = 0; gateIndex < selected.length; gateIndex++) {
    const { row, x, direction } = selected[gateIndex];
    const y = rowY(row);
    const number = gateIndex + 1;
    const type = gateType(theme, gateIndex);
    const region = { x, y: y - CORRIDOR_HALF, w: 1, h: CORRIDOR_HALF * 2 + 1 };
    let gate;

    if (type === 'bridge' || type === 'fragile') {
      // Der Abgrund wird erst nach dem Carven angelegt; protectFrom hält die
      // autoWalls davon fern, damit das dynamische Objekt den Boden ersetzen kann.
      clear(grid, x, y - CORRIDOR_HALF, x, y + CORRIDOR_HALF);
      if (type === 'bridge') {
        gate = { id: `br${number}`, type, ...region };
      } else {
        gate = { id: `fr${number}`, type, ...region, steps: 6 };
      }
    } else if (type === 'door') {
      gate = { id: `door${number}`, type, ...region, color: 'red', locked: true };
    } else if (type === 'polLock') {
      gate = { id: `pol${number}`, type, ...region, require: polarity || 'pos' };
    } else if (type === 'barrier') {
      gate = { id: `bar${number}`, type, ...region, period: 4, open: 2.4 };
    } else {
      throw new Error(`Unbekannter Gate-Typ: ${type}`);
    }
    objects.push(gate);

    if (type === 'bridge' || type === 'door') {
      const switchX = x - direction * 2;
      const switchObject = {
        id: `sw${number}`, type: 'switch', x: switchX, y, mode: 'once',
        targets: [{ id: gate.id, action: type === 'bridge' ? 'extend' : 'open' }],
      };
      objects.push(switchObject);
      addSpecial(special, row, switchX, {
        type: type === 'bridge' ? 'waitBridge' : 'waitDoor', id: gate.id,
      });
    } else if (type === 'barrier' || type === 'polLock') {
      // Einen Kachelabstand vor dem Gate anhalten und dort das Zeitfenster
      // bzw. die Polarität prüfen. So bleibt der Testweg nie in einer geschlossenen
      // Tür oder in einer aktiven Barriere hängen.
      addSpecial(special, row, x - direction, {
        type: type === 'barrier' ? 'waitBarrier' : 'waitPolLock', id: gate.id,
      });
    }
    addSpecial(special, row, x);
  }

  addEnvironmentalObjects(grid, objects, theme, rows, variant, order);

  const startX = rowStart(0);
  // Ziele nicht direkt am Wandrand platzieren: Auf Eis würde die Kugel sonst
  // schon bei der Zielkachel abprallen, statt kontrolliert anzukommen.
  const goalX = rowEnd(rows - 1) - rowDirection(rows - 1) * 2;
  const goalY = rowY(rows - 1);
  mark(grid, startX, rowY(0), 'S');
  mark(grid, goalX, goalY, 'Z');

  const tiles = autoWalls(grid, protectFrom(objects)).map((row) => row.join(''));
  const difficulty = order <= 6 ? 'leicht' : order <= 12 ? 'mittel' : 'schwer';
  const level = {
    id: `level${order}`,
    name: LEVEL_NAMES[index][0],
    theme,
    width: WIDTH,
    height: HEIGHT,
    tileSize: TILE,
    difficulty,
    campaign: {
      order,
      theme: themeIndex + 1,
      variant: variant + 1,
      rows,
      gates: gateCount,
      // Gates dominieren den Score; die Kursreihen machen den Wechsel zwischen
      // den Themengruppen zusätzlich sichtbar. Der Score steigt daher strikt.
      difficultyScore: gateCount * 10 + rows,
    },
    tiles,
    objects,
  };
  return { level, route: makeRoute(rows, special, polarity, goalX) };
}

export function buildCampaign() {
  return Array.from({ length: CAMPAIGN_SIZE }, (_, index) => makeLevel(index));
}
