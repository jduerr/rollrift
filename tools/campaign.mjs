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
// ! vor dem Tor = Sprengwand mit Ladung im Vorraum.
const plans = [
  '00 r10 +11',
  '01 +11:00 r21 +20',
  '10 r11:20 +01 b02:00 +03',

  '11 b01:10 +02 r12 +22:13 +21',
  '02 +01:12 r11 +10:21 b20 +30 g31',
  '11 r10:01 +20 b21:30 @03 +13 g12:23 +22',

  '30 +20 b21:10 +11 +12:01,00 r22 @03 g13 +23',
  '00 r01:10 +11 +21:12 b20 +30 @33 +32:23 g31 +41',
  '21 !+11:20 b10:01 +00 @33 g23:43 !+22 +12:32 r13 +03 +02',

  '03 p13 +12:23 r02 n01 +11:00 @40 b30:41,42 +31 p21 g20 !+10',
  '20 n21 r31:11 +32:30 p22 b12 !+02:13 @40 n41 +42:51 !g43 p33 +23',
  '10 p00 +01 !r11:02 n12 +22:13,03 @44 b34:43 p24 +23:14 n33 !g32 +42 p41',

  '03 f02 b12 !+13:22 p23 f33 @50 +40:51,52,53 !r30 n31 +21:41 f11 g10 p00 +01',
  '21 n20 r30:10,11 f40 +41:50 @04 !b03:05 +02 p12 f13 +23:14 !g33:24 n43 !+42 f32 p31',
  '00 !+10:01,02 f20 !b21:30 n22 +12:32 @54 f44 !g43:34 p42 +52:41 n51 @03 !+13:04 r23 f24 +14',

  '13 t12 r02:22,21 !+01 p11 f10 @40 !b41:50,51 t31 +32:30 n42 f43 @05 !g15:04 +25:14 t35 p34 !+44',
  '50 n40 t41 !+51:31,30 f52 r42:53 @00 p01 !+11:02,03 t21 b20:22 f10 @55 !+45:54 n44 g34:43 t33 +23:32 p13',
  '22 t21 !r11:20,30 f01 !+02:00,10 p12 @55 +45:54,53 n44 !b34 t33 f43 !+42 @05 p15 !g14:25,24 t13 !+03:23 @50 f51',
];
export const CAMPAIGN_SIZE = plans.length;

const spacing = 12;
const point = (code) => ({ x: +code[0] * spacing + 6, y: +code[1] * spacing + 6 });
const shift = ({ x, y }, dx, dy) => ({ x: x + dx, y: y + dy });
const colors = { r: 'red', b: 'blue', g: 'green' };

// Schlüssel ohne eigenen Suchweg liegen ab Frost in einem früheren Raum.
// Die Raumcodes verweisen auf die Pläne oben, auch über Portalgrenzen hinweg.
const keyRooms = {
  4: { r: '10' },
  5: { r: '12', b: '21', g: '11' },
  7: { r: '00', g: '11' },
  8: { b: '10', g: '23' },
  9: { r: '32' },
  10: { r: '23', g: '42' },
  11: { b: '30', g: '51' },
  12: { g: '14' },
  13: { b: '03', r: '53', g: '41' },
  15: { r: '04' },
  18: { b: '53' },
};

function direction(from, to) {
  if (from.x !== to.x) return to.x > from.x ? 'right' : 'left';
  return to.y > from.y ? 'down' : 'up';
}

function rectangle(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}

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

  function addPassage(at, kind, i, half, blast) {
    const side = (order + i) % 2 ? 1 : -1;
    const danger = (d, s, type) => {
      const p = at(d, s);
      if (type === 'pit') put(p, '~');
      else {
        put(p);
        add(type, p);
      }
    };
    const cross = direction(at(8), at(8, side));
    if (kind === 'p' || kind === 'n') {
      // Vor dem Tor wirken abwechselnd Anziehung und Abstoßung zur Kante.
      // Hinter dem Tor kann der Gegenpol das Querband ausgleichen.
      const polarity = kind === 'p' ? 'pos' : 'neg';
      const opposite = polarity === 'pos' ? 'neg' : 'pos';
      for (const d of [6, 9]) {
        const pull = d === 6 && i % 2 === 1;
        const pole = at(d, (pull ? 2 : -2) * side);
        put(pole);
        add('magnet', pole, {
          mode: 'field', polarity: pull ? opposite : polarity, strength: 2600 + (order - 10) * 130,
          range: d === 6 ? 2.7 : 2.2,
        });
      }
      for (let d = 5; d <= 9; d++) {
        danger(d, side, d === 6 || (d === 8 && order >= 12) ? 'pit' : 'spikes');
        danger(d, -side, d === 6 ? 'pit' : 'acid');
      }
      add('conveyor', at(9), { dir: cross, strength: 640 + (order - 10) * 30 });
      visit({ ...at(7), passThrough: true });
      visit({ ...at(11), polarity: opposite });
      return;
    }

    if (kind === 'f') {
      // Der lange Weg ist auch bei eingebrochenem Boden befahrbar.
      for (let d = 5; d <= 7; d++) danger(d, 4, d === 6 ? 'acid' : 'spikes');
      danger(5, -1, 'pit');
      danger(7, -1, 'pit');
      return;
    }

    if (blast) {
      // Sprengladung mit Annäherungszünder, immer auf der zugänglichen Seite.
      // Später liegen die Ladungen tiefer in der Nische (Radius in Pixeln).
      const wall = add('destructible', rectangle(at(5, -half), at(5, half)));
      for (let s = -half; s <= half; s++) put(at(5, s), 'x');
      const deep = order >= 12 && i % 2 === 0;
      const charge = at(3, deep ? -2 * side : -side);
      put(charge);
      add('bomb', charge, { fuse: 1.6, radius: deep ? 185 : 150 });
      if (deep) visit(at(3));
      visit(charge, { type: 'waitBlast', id: wall.id });
      visit(at(3));
    }
    if (order >= 9 && kind !== 't' && i % 3 === 1) {
      // Versetzte Durchfahrt: hinter dem Tor seitlich ausscheren und
      // am Ende der Insel vor dem nächsten Raum wieder einschwenken.
      for (let d = 7; d <= 9; d++) {
        put(at(d, side), order >= 15 ? 'i' : '.');
        danger(d, -side, 'spikes');
        danger(d, 2 * side, 'pit');
      }
      danger(8, 0, order >= 11 ? 'pit' : 'acid');
      visit(at(7));
      visit(at(7, side));
      visit(at(9, side));
      visit(at(9));
      return;
    }
    if (order < 9 && i % 4 !== 0 && !(order === 8 && i % 4 === 3)) {
      if (i % 3 === 1) danger(8, side, 'pit');
      if (i % 3 === 2) danger(8, -side, 'spikes');
      return;
    }
    // Querkräfte direkt neben der Gefahr, mit freier Anfahrt und Auslauf.
    const fan = order >= 8 && i % 2 === 1;
    const strength = 650 + (order - 7) * 70;
    for (const d of order >= 9 ? [7, 8] : [8]) {
      danger(d, side, order >= 10 && d === 8 && i % 3 === 0 ? 'pit' :
        d === 7 ? 'acid' : 'spikes');
      if (fan) {
        put(at(d, -side));
        add('fan', at(d, -side), { dir: cross, range: 2, strength: strength * 1.4 });
      } else {
        add('conveyor', at(d), { dir: cross, strength });
        if (order >= 9) danger(d, -side, 'spikes');
      }
    }
    if (order >= 12) danger(9, side, 'spikes');
  }

  const caches = [];
  let here = point(start);
  visit(here);
  for (const [i, step] of steps.entries()) {
    const blast = step.startsWith('!');
    const token = blast ? step.slice(1) : step;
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
    const magnetic = kind === 'p' || kind === 'n';
    const half = magnetic || (order >= 9 && i % 4 === 2) ? 0 : 1;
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
        if (order >= 9) {
          // Nur eine freie Spur zwischen Schacht und Stacheln.
          for (let d = 5; d <= 7; d++) {
            add(d === 6 ? 'acid' : 'spikes', sidePath(d, bank * 3));
            if (order < 11) add('spikes', sidePath(d, -bank * 3));
          }
          if (order >= 12) {
            // Abkürzung auf dem Hinweg. Der Rückweg um den Schacht bleibt erhalten.
            add('fragile', rectangle(sidePath(5), sidePath(7)), { steps: 2 });
          }
        }
        returnPath.push(sidePath(3), sidePath(3, 2 * bank), sidePath(9, 2 * bank), sidePath(9));
      }
      returnPath.push(room);
      prev = room;
    }
    for (const p of returnPath) visit(p);
    if (colors[kind] && order >= 4) {
      const source = branch.at(-1) ?? point(keyRooms[order][kind]);
      caches.push({ source, kind, door: add('door', gate, { color: colors[kind] }) });
      for (const p of returnPath.slice(0, -1).reverse()) visit(p);
      if (branch.length) visit(here);
    } else if (colors[kind] || kind === '+') {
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
    } else if (magnetic) {
      const require = kind === 'p' ? 'pos' : 'neg';
      const lock = add('polLock', gate, { require, sustained: true });
      visit({ ...at(4), polarity: require }, { type: 'waitPolLock', id: lock.id });
    } else if (kind === 't') {
      const barrier = add('barrier', gate, { period: 4, open: 2.8 - (order - 16) * .3 });
      visit(at(4), { type: 'waitBarrier', id: barrier.id });
    } else throw Error(`Level ${order}: ${token}`);

    if (kind === '+' || kind === 'f') {
      for (let s = -half; s <= half; s++) put(at(6, s), '~');
    }
    if (order >= 3 && order < 7 && i % 3 === 1) {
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
    if (order >= 5 && order < 7 && i % 3 === 2) add(i % 2 ? 'spikes' : 'acid', at(8, -1));
    if (order >= 7) addPassage(at, kind, i, half, blast);
    if ((order <= 3 ? i === 0 : i % 3 === 2) && i < steps.length - 1) add('checkpoint', at(10));
    if (i % 5 === 3) add('energyOrb', at(10, -1), { amount: 30 });
    visit(magnetic ? { ...next, polarity: 'neutral' } : next);
    here = next;
  }
  // Die Nischen erst nach allen Gängen anlegen. Die freie Seite des Raums
  // erhält einen abgewinkelten Zugang; dabei keine anderen Objekte verdecken.
  for (const { source, kind, door } of caches) {
    const index = route.findIndex(p => p.x === source.x && p.y === source.y && !p.portal);
    if (index < 0) throw Error(`${door.id}: Schlüsselraum fehlt`);
    const options = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const at = (d, s) => shift(source, dx * d - dy * s, dy * d + dx * s);
      const exit = at(5, 0);
      if (grid[exit.y][exit.x] !== ' ') continue;
      for (const side of [-1, 1]) {
        const path = [at(1, 0), at(2, 0), at(3, 0), at(3, side), at(3, side * 2)];
        if (path.some(p => objects.some(o => o.x === p.x && o.y === p.y))) continue;
        const end = path.at(-1);
        options.push({ path, distance: Math.hypot(end.x - door.x, end.y - door.y) });
      }
    }
    const best = options.sort((a, b) => b.distance - a.distance)[0];
    if (!best) throw Error(`Level ${order}: keine Nische für ${kind}`);
    for (const p of best.path) put(p);
    const bend = best.path[2], key = best.path.at(-1);
    add('key', key, { color: colors[kind] });
    const stop = route[index];
    route.splice(index + 1, 0, ...[bend, key, bend, source].map(p => ({ ...p, events: [] })));
    if (stop.detour) {
      route[index + 4].detour = stop.detour;
      delete stop.detour;
    }
  }
  put(point(start), 'S');
  put(here, 'Z');
  // Erst nach dem Zeichnen die Außenwände schließen. ~ bleibt echter Abgrund.
  const tiles = grid.map((row, y) => row.map((tile, x) => {
    if (tile === '~') return ' ';
    if (tile !== ' ') return tile;
    return [grid[y - 1]?.[x], grid[y + 1]?.[x], row[x - 1], row[x + 1]]
      .some(t => t && '.ixSZ'.includes(t)) ? '#' : ' ';
  }).join(''));
  const level = {
    id: `level${order}`, name: LEVEL_NAMES[index][0], theme, width, height, tileSize: 64,
    difficulty: order <= 6 ? 'leicht' : order <= 12 ? 'mittel' : 'schwer',
    campaign: { order, layoutVersion: order >= 4 ? 3 : 2, theme: themeIndex + 1, variant: index % 3 + 1,
      rooms: rooms.length, gates: steps.length, difficultyScore: steps.length * 10 + rooms.length },
    tiles, objects,
  };
  return { level, route };
}

export function buildCampaign() {
  return plans.map(makeLevel);
}
