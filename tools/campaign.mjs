export const THEME_ORDER = ['werkstatt', 'frost', 'wind', 'magnet', 'garten', 'kern'];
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

// Raumkoordinaten xy, jeweils vom Start bis zum Ziel. Beispiel r21:10:
// vom aktuellen Raum erst nach 10 zum roten Schlüssel, zurück und durch
// die rote Tür nach 21. Mehrere Nebenräume bilden einen Erkundungsweg.
// r/b/g = Schlüssel, + = Schalterbrücke, @ = Portal, p/n = Polschloss,
// f = brüchiger Steg mit Umweg, t = zeitgesteuerte Energiebarriere.
const plans = [
  '00 r10 +11',
  '01 +11:00 r21 +20',
  '10 r11:20 +01 b02:00 +03',

  '11 b01:10 +02 r12 +22:13 +21',
  '02 +01:12 r11 +10:21 b20 +30 g31',
  '11 r10:01 +20 b21:30 @03 +13 g12:23 +22',

  '30 +20 b21:10 +11 +12:01,00 r22 @03 g13 +23',
  '00 r01:10 +11 +21:12 b20 +30 @33 +32:23 g31 +41',
  '21 +11:20 b10:01 +00 @33 g23:43 +22 +12:32 r13 +03 +02',

  '03 p13 +12:23 r02 p01 +11:00 @40 b30:41,42 +31 p21 g20 +10',
  '20 n21 r31:11 +32:30 p22 b12 +02:13 @40 n41 +42:51 g43 p33 +23',
  '10 p00 +01 r11:02 n12 +22:13,03 @44 b34:43 p24 +23:14 n33 g32 +42 p41',

  '03 f02 b12 +13:22 p23 f33 @50 +40:51,52,53 r30 n31 +21:41 f11 g10 p00 +01',
  '21 n20 r30:10,11 f40 +41:50 @04 b03:05 +02 p12 f13 +23:14 g33:24 n43 +42 f32 p31',
  '00 +10:01,02 f20 b21:30 n22 +12:32 @54 f44 g43:34 p42 +52:41 n51 @03 +13:04 r23 f24 +14',

  '13 t12 r02:22,21 +01 p11 f10 @40 b41:50,51 t31 +32:30 n42 f43 @05 g15:04 +25:14 t35 p34 +44',
  '50 n40 t41 +51:31,30 f52 r42:53 @00 p01 +11:02,03 t21 b20:22 f10 @55 +45:54 n44 g34:43 t33 +23:32 p13',
  '22 t21 r11:20,30 f01 +02:00,10 p12 @55 +45:54,53 n44 b34 t33 f43 +42 @05 p15 g14:25,24 t13 +03:23 @50 f51',
];
export const CAMPAIGN_SIZE = plans.length;

const spacing = 12;
const point = (code) => ({ x: +code[0] * spacing + 6, y: +code[1] * spacing + 6 });
const shift = ({ x, y }, dx, dy) => ({ x: x + dx, y: y + dy });
const colors = { r: 'red', b: 'blue', g: 'green' };

function makeLevel(plan, index) {
  const order = index + 1, themeIndex = Math.floor(index / 3);
  const theme = THEME_ORDER[themeIndex];
  const [start, ...steps] = plan.split(' ');
  const rooms = plan.match(/\d\d/g);
  if (new Set(rooms).size !== rooms.length) throw Error(`Level ${order}: Raum doppelt`);
  const width = Math.max(...rooms.map(c => point(c).x)) + 7;
  const height = Math.max(...rooms.map(c => point(c).y)) + 7;
  const grid = Array.from({ length: height }, () => Array(width).fill(' '));
  const objects = [], route = [];
  const put = (p, tile = '.') => { grid[p.y][p.x] = tile; };
  const visit = (p, event) => route.push({ ...p, events: event ? [event] : [] });
  const add = (type, p, props = {}) => {
    const obj = { id: `${type}${objects.length + 1}`, type, ...p, ...props };
    objects.push(obj);
    return obj;
  };

  // Unterschiedlich breite Hallen, Achtecke, Kreuze und Räume mit Eckpfeilern.
  for (const [i, code] of rooms.entries()) {
    const center = point(code);
    const shape = (order + i * 3 + +code) % 7;
    for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) {
      const a = Math.abs(x), b = Math.abs(y);
      if (shape === 0 && a + b > 5 || shape === 1 && Math.min(a, b) > 1 ||
          shape === 2 && b > 2 || shape === 3 && a > 2 ||
          shape === 4 && a + b > 6 || shape === 5 && a === 3 && b === 3) continue;
      put(shift(center, x, y));
    }
    if (i > 0) add('chip', shift(center, -1, -1), { value: 5 });
  }

  function corridor(a, b, half = 1) {
    if (Math.abs(b.x - a.x) + Math.abs(b.y - a.y) !== spacing || a.x !== b.x && a.y !== b.y)
      throw Error(`Level ${order}: ungültiger Gang ${JSON.stringify([a, b])}`);
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    const at = (d, side = 0) => shift(a, d * dx - side * dy, d * dy + side * dx);
    for (let d = 3; d <= 9; d++) {
      const radius = Math.abs(d - 6) <= 1 ? half : 1;
      for (let s = -radius; s <= radius; s++) put(at(d, s));
    }
    return at;
  }

  let here = point(start);
  visit(here);
  for (const [i, token] of steps.entries()) {
    const kind = token[0], next = point(token.slice(1, 3));
    const branch = token.slice(4).match(/\d\d/g)?.map(point) ?? [];
    if (kind === '@') {
      const net = `P${i}`;
      const entry = add('teleporter', here, { net });
      // Landefeld abseits der Wege zu Schalter und Ausgang: beim Zurückrollen
      // durch die Raummitte darf der Rücktransport nicht erneut auslösen.
      const onward = steps[i + 1].match(/\d\d/g).map(point);
      const landing = [[2, 0], [-2, 0], [0, 2], [0, -2]]
        .map(([dx, dy]) => shift(next, dx, dy))
        .find(p => onward.every(q => (q.x - next.x) * (p.x - next.x) +
          (q.y - next.y) * (p.y - next.y) <= 0));
      add('teleporter', landing, { net });
      route.at(-1).portal = entry.id;
      visit(next);
      here = next;
      continue;
    }
    const half = order >= 9 && i % 4 === 2 ? 0 : 1;
    const at = corridor(here, next, half);
    const gate = { ...at(6), w: 1, h: 1 };
    if (here.x === next.x) { gate.x -= half; gate.w += half * 2; }
    else { gate.y -= half; gate.h += half * 2; }
    let prev = here;
    const returnPath = [];
    for (const room of branch) {
      const sidePath = corridor(prev, room);
      // Ab Frost führen Suchwege um Schächte. Im späteren Verlauf ist
      // jeweils ein Ufer verbaut; der Rückweg bleibt immer offen.
      if (order >= 6 && (branch.length > 1 || i % 2 === 0 || order >= 11)) {
        const bank = (i + order) % 2 ? 1 : -1;
        for (let d = 3; d <= 9; d++) for (let s = -3; s <= 3; s++) {
          const middle = d >= 5 && d <= 7;
          if (middle && Math.abs(s) <= 1) put(sidePath(d, s), '~');
          else if (middle && s * bank < 0 && order >= 11) put(sidePath(d, s), '#');
          else put(sidePath(d, s), middle && order >= 14 ? 'i' : '.');
        }
        returnPath.push(sidePath(3), sidePath(3, 2 * bank), sidePath(9, 2 * bank), sidePath(9));
      }
      returnPath.push(room);
      prev = room;
    }
    for (const p of returnPath) visit(p);
    if (colors[kind] || kind === '+') {
      // Ohne Nebenflügel liegt der Auslöser in einer Nische der Eingangshalle.
      const pickup = branch.at(-1) ?? at(1, i % 2 ? -2 : 2);
      if (!branch.length) visit(pickup);
      if (colors[kind]) {
        add('key', pickup, { color: colors[kind] });
        add('door', gate, { color: colors[kind] });
      } else {
        const bridge = add('bridge', gate);
        add('switch', pickup, { mode: 'once', targets: [{ id: bridge.id, action: 'extend' }] });
        route.at(-1).events.push({ type: 'waitBridge', id: bridge.id });
      }
      for (const p of returnPath.slice(0, -1).reverse()) visit(p);
      visit(here);
    } else if (kind === 'f') {
      add('fragile', gate, { steps: 3 });
      // Fester Bogen um den Steg, auch nach einem Einsturz in beide Richtungen offen.
      for (let d = 4; d <= 8; d++) {
        const edge = d === 4 || d === 8;
        for (let s = edge ? 0 : 3; s <= 4; s++) put(at(d, s));
      }
      route.at(-1).detour = [at(4), at(4, 3), at(8, 3), at(8)];
    } else if (kind === 'p' || kind === 'n') {
      const require = kind === 'p' ? 'pos' : 'neg';
      const lock = add('polLock', gate, { require });
      visit({ ...at(4), polarity: require }, { type: 'waitPolLock', id: lock.id });
    } else if (kind === 't') {
      const barrier = add('barrier', gate, { period: 4, open: 2.8 - (order - 16) * .3 });
      visit(at(4), { type: 'waitBarrier', id: barrier.id });
    } else throw Error(`Level ${order}: ${token}`);

    if (kind === '+' || kind === 'f') {
      for (let s = -half; s <= half; s++) put(at(6, s), '~');
    }
    if (order >= 3 && i % 3 === 1 && kind !== 'f') {
      // Loch mit durchgehender Fahrspur; später fehlt zusätzlich ein Stück Rand.
      const side = i % 4 === 3 ? -1 : 1;
      put(at(8, side), '~');
      if (order >= 6) put(at(7, side), '~');
    }
    if (order >= 4 && (theme === 'frost' ? i % 3 < order - 3 : i % 4 === 1)) {
      for (let d = 7; d <= 10; d++) for (let s = -1; s <= 1; s++) {
        const p = at(d, s);
        if (grid[p.y][p.x] === '.') put(p, 'i');
      }
    }
    if (order >= 5 && i % 3 === 2) add(i % 2 ? 'spikes' : 'acid', at(8, -1));
    if (order >= 7 && i % 4 === 0) {
      const dir = next.x === here.x ? next.y > here.y ? 'down' : 'up' : next.x > here.x ? 'right' : 'left';
      add('conveyor', at(7), { dir, strength: 240 + order * 10 });
    }
    if (order >= 8 && i % 4 === 3) {
      const dir = next.x === here.x ? next.y > here.y ? 'right' : 'left' : next.x > here.x ? 'up' : 'down';
      add('fan', at(8, 1), { dir, range: 2, strength: 320 + order * 16 });
    }
    if (order >= 10 && i % 4 === 2) {
      add('magnet', at(9, 1), { mode: 'field', polarity: i % 8 === 2 ? 'pos' : 'neg', strength: 550, range: 3 });
    }
    if ((order <= 3 ? i === 0 : i % 3 === 2) && i < steps.length - 1) add('checkpoint', at(10));
    if (i % 5 === 3) add('energyOrb', at(10, -1), { amount: 30 });
    visit(next);
    here = next;
  }
  put(point(start), 'S');
  put(here, 'Z');
  // Erst nach dem Zeichnen die Außenwände schließen. ~ bleibt echter Abgrund.
  const tiles = grid.map((row, y) => row.map((tile, x) => {
    if (tile === '~') return ' ';
    if (tile !== ' ') return tile;
    return [grid[y - 1]?.[x], grid[y + 1]?.[x], row[x - 1], row[x + 1]]
      .some(t => t && '.iSZ'.includes(t)) ? '#' : ' ';
  }).join(''));
  const level = {
    id: `level${order}`, name: LEVEL_NAMES[index][0], theme, width, height, tileSize: 64,
    difficulty: order <= 6 ? 'leicht' : order <= 12 ? 'mittel' : 'schwer',
    campaign: { order, layoutVersion: 2, theme: themeIndex + 1, variant: index % 3 + 1,
      rooms: rooms.length, gates: steps.length, difficultyScore: steps.length * 10 + rooms.length },
    tiles, objects,
  };
  return { level, route };
}

export function buildCampaign() {
  return plans.map(makeLevel);
}
