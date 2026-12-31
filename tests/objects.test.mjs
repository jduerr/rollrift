// Tests für das Objektsystem (Objects.js), GameState und Level-Integration.
// Ausführen mit: node tests/objects.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { CONFIG, LEVEL_FILES } from '../js/Config.js';
import { LevelManager } from '../js/LevelManager.js';
import { WorldObjects } from '../js/Objects.js';
import { GameState } from '../js/GameState.js';
import { Game } from '../js/Game.js';

const dir = dirname(fileURLToPath(import.meta.url));
const cfg = structuredClone(CONFIG);
let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✔ ${name}`); }
  catch (e) { console.error(`  ✘ ${name}\n    ${e.message}`); process.exitCode = 1; }
}

function loadLevel(file) {
  const data = JSON.parse(readFileSync(join(dir, '..', 'levels', file), 'utf8'));
  const world = new LevelManager(cfg);
  world.setLevel(data);
  return { world, data };
}

// Mock-Spiel für Objects.update()
function mockGame(world, state) {
  const events = [];
  return {
    events,
    state: state || { keys: new Set(['red']), polarity: 'neutral', effects: {} },
    audio: null,
    pickupKey: (c) => events.push(['key', c]),
    pickupChip: (v) => events.push(['chip', v]),
    pickupEnergy: (a) => events.push(['energy', a]),
    hazardHit: (amount) => events.push(['hazard', amount]),
    setCheckpoint: (o) => events.push(['checkpoint', o.id]),
    useKey: (c) => { events.push(['useKey', c]); },
    tryBreakDestructible: () => {},
  };
}

console.log('Objekt-Tests:');

await test('Level 1 lädt mit den Einführungsobjekten', () => {
  const { world } = loadLevel('level1.json');
  assert.ok(world.objects.objects.length > 0);
  const types = new Set(world.objects.objects.map((o) => o.type));
  for (const t of ['checkpoint', 'switch', 'bridge', 'door', 'key', 'chip']) {
    assert.ok(types.has(t), `Typ ${t} fehlt`);
  }
});

await test('Schalter extended Brücke und macht sie begehbar', () => {
  const { world } = loadLevel('level1.json');
  const br = world.objects.objects.find(o => o.type === 'bridge');
  assert.ok(br, 'Brücke existiert');
  assert.equal(br.dyn.extended, false);
  const game = mockGame(world);
  const player = { body: { x: 0, y: 0, radius: 19 }, state: 'rolling' };
  // Brücke nicht begehbar
  assert.equal(world.isFloorAt((br.spec.x + 0.5) * 64, (br.spec.y + 0.5) * 64), false);
  const sw = world.objects.objects.find(o => o.type === 'switch');
  sw.dyn.fired = true;
  world.objects.fireSwitch(sw, game);
  assert.equal(br.dyn.extended, true);
  // Ausfahr-Animation abwarten
  for (let i = 0; i < 60; i++) world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.ok(br.dyn.anim > 0.6, `anim=${br.dyn.anim}`);
  assert.equal(world.isFloorAt((br.spec.x + 0.5) * 64, (br.spec.y + 0.5) * 64), true);
  // zurücknehmen
  world.objects.receiveAction(br.id, 'retract');
  for (let i = 0; i < 60; i++) world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.equal(br.dyn.extended, false);
  assert.equal(world.isFloorAt((br.spec.x + 0.5) * 64, (br.spec.y + 0.5) * 64), false);
});

await test('Snapshot/Restore stellt Objektzustand wieder her', () => {
  const { world } = loadLevel('level1.json');
  const chip = world.objects.objects.find((o) => o.type === 'chip');
  const snap = world.objects.snapshot();
  chip.dyn.taken = true;
  const bridge = world.objects.objects.find(o => o.type === 'bridge');
  world.objects.receiveAction(bridge.id, 'extend');
  assert.equal(bridge.dyn.extended, true);
  // Restore
  world.objects.restore(snap);
  assert.equal(chip.dyn.taken, false, 'Chip-Zustand wiederhergestellt');
  assert.equal(bridge.dyn.extended, false, 'Brücke eingefahren');
  // Rects bleiben erhalten
  const spkLevel = loadLevel('level5.json');
  const spk = spkLevel.world.objects.objects.find((o) => o.type === 'spikes');
  const snap2 = spkLevel.world.objects.snapshot();
  spkLevel.world.objects.restore(snap2);
  assert.ok(spk.dyn.rect, 'Rect nach Restore vorhanden');
});

await test('Druckplatte hat Wirkbereich (Regression)', () => {
  const world = new LevelManager(cfg);
  world.setLevel({
    tileSize: 64, width: 5, height: 3,
    tiles: ['#####', '#...#', '#####'],
    objects: [{ id: 'plate1', type: 'plate', x: 1, y: 1, w: 2, h: 2, mode: 'hold', targets: [] }],
  });
  const plate = world.objects.objects.find((o) => o.type === 'plate');
  assert.ok(plate, 'Platte im Testfixture vorhanden');
  assert.ok(plate.dyn.rect, 'Platte hat rect');
  assert.ok(plate.dyn.rect.w > 0 && plate.dyn.rect.h > 0);
});

await test('Update-Schleife läuft ohne Fehler über alle Level-Objekte', () => {
  for (const file of LEVEL_FILES.map((path) => path.split('/').at(-1))) {
    const { world } = loadLevel(file);
    const game = mockGame(world);
    const player = {
      body: { x: world.spawn.x * 64, y: world.spawn.y * 64, radius: 19, vx: 0, vy: 0 },
      state: 'rolling', polarity: 'neutral',
    };
    for (let i = 0; i < 240; i++) {
      world.objects.update(1 / 120, { world, player, game, trade: false });
    }
  }
});

await test('Förderband beschleunigt in Bandrichtung', () => {
  const level = { tileSize: 64, objects: [
    { id: 'c1', type: 'conveyor', x: 0, y: 0, w: 4, h: 1, dir: 'right', strength: 900 },
  ] };
  const objs = new WorldObjects(level, cfg);
  const f = objs.getForces(2 * 64, 0.5 * 64, 'neutral', false);
  assert.ok(f.ax > 500, `ax=${f.ax}`);
  assert.equal(f.ay, 0);
  assert.equal(f.magnetStrength, 0);
  // außerhalb: keine Kraft
  const f2 = objs.getForces(10 * 64, 10 * 64, 'neutral', false);
  assert.equal(f2.ax, 0);
});

await test('Magnet zieht (pull) und stößt ab (push)', () => {
  const level = { tileSize: 64, objects: [
    { id: 'm1', type: 'magnet', x: 5, y: 5, mode: 'pull', polarity: 'neg', strength: 2200, range: 6 },
  ] };
  const objs = new WorldObjects(level, cfg);
  // Kugel rechts vom Magneten -> Kraft nach links (zum Magneten)
  const f = objs.getForces(8 * 64, 5.5 * 64, 'neutral', false);
  assert.ok(f.ax < 0, `pull ax=${f.ax}`);
  level.objects[0].mode = 'push';
  objs.objects = level.objects.map((s) => objs.create(s));
  const f2 = objs.getForces(8 * 64, 5.5 * 64, 'neutral', false);
  assert.ok(f2.ax > 0, `push ax=${f2.ax}`);
});

await test('Magnetfeld reagiert auf Polarität (gleich=abstoßend)', () => {
  const level = { tileSize: 64, objects: [
    { id: 'm1', type: 'magnet', x: 5, y: 5, mode: 'field', polarity: 'pos', strength: 2200, range: 6 },
  ] };
  const objs = new WorldObjects(level, cfg);
  const px = 8 * 64, py = 5.5 * 64;
  const same = objs.getForces(px, py, 'pos', false);   // gleich -> abstoßend (nach rechts)
  const opp = objs.getForces(px, py, 'neg', false);    // ungleich -> anziehend (nach links)
  const neutral = objs.getForces(px, py, 'neutral', false);
  assert.ok(same.ax > 0, `abstoßend ax=${same.ax}`);
  assert.ok(opp.ax < 0, `anziehend ax=${opp.ax}`);
  assert.equal(same.magnetStrength, same.ax);
  assert.equal(opp.magnetStrength, -opp.ax);
  assert.equal(neutral.ax, 0, 'neutral: keine Kraft');
  assert.equal(neutral.magnetStrength, 0);
  // Magnetstabilisator blockiert
  assert.deepEqual(objs.getForces(px, py, 'pos', true), { ax: 0, ay: 0, magnetStrength: 0 });
});

await test('Magnet-Kraft ist im Maßstab der Steuerung fühlbar (forceScale)', () => {
  const level = { tileSize: 64, objects: [
    { id: 'm1', type: 'magnet', x: 5, y: 5, mode: 'pull', polarity: 'neg', strength: 2000, range: 6 },
  ] };
  const objs = new WorldObjects(level, cfg);
  // Kugel 1,5 Tiles rechts vom Magneten: 2000/96 * forceScale(30) ≈ 625 px/s²
  const f = objs.getForces(7 * 64, 5.5 * 64, 'neutral', false);
  assert.ok(f.ax < -300, `anziehend und stark: ax=${f.ax}`);
  assert.ok(f.ax > -1600, `nicht überwältigend (Tastatur: 2600): ax=${f.ax}`);
});

await test('Polaritäts-Feld wirkt nicht auf Metall-Kisten, Pull schon', () => {
  const mkLevel = (mode) => ({
    tileSize: 64, width: 20, height: 20,
    tiles: Array.from({ length: 20 }, () => '.'.repeat(20)),
    objects: [
      { id: 'm1', type: 'magnet', x: 5, y: 5, mode, strength: 2200, range: 6 },
      { id: 'c1', type: 'crate', x: 8, y: 5, size: 40 },
    ],
  });
  const runCrate = (mode) => {
    const world = new LevelManager(cfg);
    world.setLevel(mkLevel(mode));
    const game = mockGame(world);
    const player = { body: { x: 2 * 64, y: 18 * 64, radius: 19, vx: 0, vy: 0 } };
    for (let i = 0; i < 120; i++) {
      world.objects.update(1 / 120, { world, player, game });
    }
    return world.objects.byId.get('c1').dyn.x;
  };
  const startX = 8.5 * 64;
  const xField = runCrate('field');
  const xPull = runCrate('pull');
  assert.ok(Math.abs(xField - startX) < 1,
    `field-Feld darf Kiste nicht bewegen (${xField} vs ${startX})`);
  assert.ok(xPull < startX - 20,
    `pull muss Kiste zum Magneten ziehen (${xPull} vs ${startX})`);
});

await test('Stacheln fügen Schaden zu, nur im Rollzustand', () => {
  const { world } = loadLevel('level5.json');
  const spk = world.objects.objects.find((o) => o.type === 'spikes');
  const game = mockGame(world);
  const cx = spk.dyn.rect.x + spk.dyn.rect.w / 2;
  const cy = spk.dyn.rect.y + spk.dyn.rect.h / 2;
  const player = { body: { x: cx, y: cy, radius: 19 }, state: 'rolling' };
  world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.ok(game.events.some((e) => e[0] === 'hazard'), 'Schaden erkannt');
  // im Fallen kein Schaden
  const game2 = mockGame(world);
  const player2 = { body: { x: cx, y: cy, radius: 19 }, state: 'falling' };
  world.objects.update(1 / 120, { world, player: player2, game: game2, trade: false });
  assert.ok(!game2.events.some((e) => e[0] === 'hazard'), 'im Fallen kein Schaden');
});

await test('Chip wird eingesammelt und meldet Wert', () => {
  const { world } = loadLevel('level1.json');
  const chip = world.objects.objects.find((o) => o.type === 'chip');
  const game = mockGame(world);
  const player = {
    body: { x: (chip.spec.x + 0.5) * 64, y: (chip.spec.y + 0.5) * 64, radius: 19 },
    state: 'rolling',
  };
  world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.equal(chip.dyn.taken, true);
  assert.ok(game.events.some((e) => e[0] === 'chip'), 'Chip-Ereignis');
});

await test('Checkpoint wird aktiviert', () => {
  const { world } = loadLevel('level1.json');
  const cp = world.objects.objects.find((o) => o.type === 'checkpoint');
  const game = mockGame(world);
  const player = {
    body: { x: (cp.spec.x + 0.5) * 64, y: (cp.spec.y + 0.5) * 64, radius: 19 },
    state: 'rolling',
  };
  world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.equal(cp.dyn.active, true);
  assert.ok(game.events.some((e) => e[0] === 'checkpoint'));
});

await test('Tür öffnet sich mit Schlüssel berührung', () => {
  const { world } = loadLevel('level1.json');
  const door = world.objects.objects.find((o) => o.type === 'door');
  assert.equal(door.dyn.locked, false);
  const game = mockGame(world, { keys: new Set([door.dyn.color]), polarity: 'neutral', effects: {} });
  game.soundAt = (...event) => game.events.push(event);
  const player = {
    body: { x: (door.spec.x + 0.5) * 64, y: (door.spec.y + 0.5) * 64, radius: 19 },
    state: 'rolling',
  };
  for (let i = 0; i < 10; i++) {
    world.objects.update(1 / 120, { world, player, game, trade: false });
  }
  assert.ok(door.dyn.target >= 1, `Tür-Target=${door.dyn.target}`);
  assert.ok(game.events.some((e) => e[0] === 'useKey'), 'Schlüssel verbraucht');
  assert.equal(game.events.filter(([name]) => name === 'door').length, 1, 'Tür klingt einmal beim Öffnen');
});

await test('Editor-Sprengladung öffnet die Wand, Checkpoint stellt das Original wieder her', () => {
  const world = new LevelManager(cfg);
  const data = {
    width: 5, height: 1, tiles: ['S.x.Z'],
    objects: [
      { id: 'bomb', type: 'bomb', x: 1, y: 0, fuse: .1, radius: 64 },
      { id: 'wall', type: 'destructible', x: 2, y: 0 },
    ],
  };
  world.setLevel(data);
  const snap = world.objects.snapshot();
  const player = { body: { x: 96, y: 32, radius: 19 }, state: 'rolling' };
  const game = Object.assign(Object.create(Game.prototype), {
    world, player, audio: { play() {} }, effects: { burst() {}, ring() {} },
  });
  for (let i = 0; i < 30; i++) world.objects.update(1 / 120, { game, player, world });
  assert.equal(world.objects.byId.get('bomb').dyn.spent, true);
  assert.equal(world.tileAt(2, 0), '.');
  assert.equal(data.tiles[0], 'S.x.Z');
  world.objects.restore(snap);
  assert.equal(world.tileAt(2, 0), 'x');
  assert.equal(world.objects.byId.get('wall').dyn.destroyed, false);
});

await test('Einbahn verhindert das Zurückrollen über viele Teilbewegungen', () => {
  const world = new LevelManager(cfg);
  world.setLevel({ width: 5, height: 1, tiles: ['S...Z'],
    objects: [{ id: 'gate', type: 'oneway', x: 2, y: 0, dir: 'right' }] });
  const game = mockGame(world);
  const player = { body: { x: 193, y: 32, radius: 19 }, state: 'rolling' };
  for (let i = 0; i < 100; i++) {
    const body = player.body;
    body.prevX = body.x;
    body.vx = -200;
    body.x -= 2;
    world.objects.update(1 / 120, { game, player, world });
  }
  assert.equal(player.body.x, 193);
});

await test('Zerbrechlicher Boden bricht nach Schritten', () => {
  const { world } = loadLevel('level13.json');
  const fr = world.objects.objects.find((o) => o.type === 'fragile');
  assert.ok(fr, 'fragile in level13');
  const game = mockGame(world);
  const player = {
    body: { x: (fr.spec.x + 0.5) * 64, y: (fr.spec.y + 0.5) * 64, radius: 19 },
    state: 'rolling',
  };
  const ctx = { world, player, game, trade: false };
  const insideX = (fr.spec.x + 0.5) * 64, insideY = (fr.spec.y + 0.5) * 64;
  const outsideX = (fr.spec.x - 1.5) * 64; // links ausserhalb der Platte
  // Pro Betreten zählt ein Schritt; nach maxSteps Betreten bricht die Platte.
  // Dazwischen muss die Kugel die Platte verlassen, sonst zählt nur 1 Schritt.
  const maxSteps = fr.dyn.maxSteps;
  for (let e = 0; e < maxSteps; e++) {
    player.body.x = outsideX; player.body.y = insideY;
    world.objects.update(1 / 120, ctx);   // verlassen
    player.body.x = insideX; player.body.y = insideY;
    world.objects.update(1 / 120, ctx);   // Betreten ->used++
    if (e < maxSteps - 1) {
      assert.equal(fr.dyn.broken, false, `zu früh gebrochen (Schritt ${e + 1})`);
    }
  }
  assert.equal(fr.dyn.broken, true, 'Platte gebrochen');
});

await test('Bewegte Plattform bewegt sich auf ihrem Pfad', () => {
  const level = { tileSize: 64, objects: [
    { id: 'p1', type: 'movingPlatform', x: 2, y: 2, w: 3, h: 2,
      path: [[2, 2], [2, 8]], speed: 80 },
  ] };
  const objs = new WorldObjects(level, cfg);
  const game = mockGame({ objects: objs });
  const player = { body: { x: 0, y: 0, radius: 19 }, state: 'rolling' };
  const p = objs.objects[0];
  const y0 = p.dyn.y;
  for (let i = 0; i < 240; i++) objs.update(1 / 120, { world: null, player, game, trade: false });
  assert.ok(Math.abs(p.dyn.y - y0) > 10, `Plattform bewegt sich: dy=${p.dyn.y - y0}`);
});

await test('GameState Serialisierung Rundgang', () => {
  const st = new GameState();
  st.reset('klassisch');
  st.chips = 42; st.score = 1337; st.addKey('blue'); st.addKey('blue');
  st.inventory.push({ item: 'haftreifen', count: 2 });
  st.cyclePolarity();
  st.tickPolarity(2);
  st.effects.schutzschild = 5;
  const ser = JSON.parse(JSON.stringify(st.serialize()));
  const st2 = GameState.deserialize(ser);
  assert.equal(st2.chips, 42);
  assert.equal(st2.score, 1337);
  st2.useKey('blue');
  assert.ok(st2.keys.has('blue'));
  st2.useKey('blue');
  assert.ok(!st2.keys.has('blue'));
  assert.ok(GameState.deserialize({ keys: ['red'] }).keys.has('red'));
  assert.equal(st2.inventory[0].item, 'haftreifen');
  assert.equal(st2.polarity, 'pos');
  assert.equal(st2.polarityRemaining, 5);
  const legacy = GameState.deserialize({ polarity: 'neg' });
  assert.equal(legacy.polarity, 'neg');
  assert.equal(legacy.polarityRemaining, 7);
  assert.equal(st2.effects.schutzschild, 5);
});

await test('Energie-Orb füllt Energie auf', () => {
  const st = new GameState();
  st.reset('klassisch');
  st.energy = 10;
  // pickupEnergy-Logik über mock
  const { world } = loadLevel('level5.json');
  const orb = world.objects.objects.find((o) => o.type === 'energyOrb');
  const game = mockGame(world);
  const player = {
    body: { x: (orb.spec.x + 0.5) * 64, y: (orb.spec.y + 0.5) * 64, radius: 19 },
    state: 'rolling',
  };
  world.objects.update(1 / 120, { world, player, game, trade: false });
  assert.ok(game.events.some((e) => e[0] === 'energy' && e[1] > 0), 'Energie-Ereignis');
});

console.log(`\n${passed} Objekt-Tests bestanden.`);
