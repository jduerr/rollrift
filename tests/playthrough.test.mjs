// Lösungspfade über die normale Game-Schleife: Die Fahrhilfe liefert ausschließlich
// relative Mausbewegungen. Türen, Brücken, Barrieren und Kugel bleiben Engine-Zustand.
// Für jedes der 18 Levels wird die mitgenerierte Route auf allen drei Schwierigkeitsgraden
// tatsächlich abgefahren; ein reines BFS-Ergebnis allein gilt nicht als Lösbarkeitsnachweis.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CONFIG, LEVEL_FILES } from '../js/Config.js';
import { APP, Game } from '../js/Game.js';
import { GameState } from '../js/GameState.js';
import { LevelManager } from '../js/LevelManager.js';
import { Player, STATE } from '../js/Player.js';
import { buildCampaign } from '../tools/campaign.mjs';

const noop = () => {};
const tile = CONFIG.tileSize;
const center = (coordinate) => (coordinate + .5) * tile;
const campaign = buildCampaign();

async function start(index, difficulty, data) {
  const game = Object.create(Game.prototype);
  const cfg = structuredClone(CONFIG);
  let dx = 0, dy = 0;
  Object.assign(game, {
    cfg, state: new GameState(difficulty), levelIndex: index,
    world: new LevelManager(cfg), player: new Player(cfg),
    audio: {
      unlock: noop, startRoll: noop, stopGameplaySounds: noop, updateRoll: noop,
      updateMagnet: noop, playMusic: noop, play: noop,
    },
    effects: { reset: noop, burst: noop, ring: noop, portal: noop, clearTrail: noop, track: noop },
    ui: { hideAllOverlays: noop, updateHudLevel: noop, toast: noop, showLevelDone: noop, flashDamage: noop },
    saveManager: { data: { unlocked: index + 1 }, save: noop, setBestTime: () => true },
    camera: { snapTo: noop }, explored: new Set(), dev: { invuln: false },
    input: {
      consumeMouseDelta: () => ({ dx, dy }),
      getMovementAxis: () => ({ ax: 0, ay: 0 }),
      clear: noop,
    },
  });
  data ??= JSON.parse(readFileSync(new URL('../' + LEVEL_FILES[index], import.meta.url), 'utf8'));
  await game.loadLevelData(data);
  assert.equal(game.appState, APP.PREVIEW);
  game.finishLevelPreview();
  return drive(game, (x, y) => { dx = x; dy = y; });
}

function drive(game, setMouse) {
  const cfg = game.cfg;
  const body = game.player.body;
  const dt = cfg.physics.fixedDt;
  const object = (id) => {
    const found = game.world.objects.byId.get(id);
    assert.ok(found, `Objekt ${id} fehlt`);
    return found.dyn;
  };
  const location = () => `${(body.x / tile).toFixed(2)} | ${(body.y / tile).toFixed(2)}`;
  const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));

  function tick(vx, vy) {
    const delta = (target, actual) => target === undefined ? 0 :
      Math.round(clamp((target - actual) * .28 / cfg.physics.impulseScale, 14));
    setMouse(delta(vx, body.vx), delta(vy, body.vy));
    const energy = game.state.energy;
    game.fixedStep(dt);
    assert.notEqual(game.player.state, STATE.FALLING, `Absturz bei ${location()}`);
    assert.notEqual(game.player.state, STATE.RESPAWN, `Respawn bei ${location()}`);
    assert.equal(game.state.deaths, 0, 'Route kommt ohne Lebensverlust aus');
    assert.ok(game.state.energy >= energy, `Schaden bei ${location()}`);
  }

  function go(x, y, { speed = 300, until = null } = {}) {
    const targetX = center(x), targetY = center(y);
    for (let i = 0; i < 3000; i++) {
      if (process.env.DEBUG_ROUTE && i % 100 === 0) console.log('route', x, y, i, location(), body.speed);
      if (game.appState === APP.LEVELDONE || until?.()) return;
      const gapX = targetX - body.x, gapY = targetY - body.y;
      const distance = Math.hypot(gapX, gapY);
      if (!until && distance < 1.7 && body.speed < 20) return;
      const scale = Math.min(7, speed / Math.max(distance, 1));
      tick(gapX * scale, gapY * scale);
    }
    assert.fail(`Wegpunkt ${x} | ${y} nicht erreicht (Position ${location()})`);
  }

  function walk(...points) { for (const point of points) go(...point); }

  function waitFor(condition, label, seconds = 6) {
    for (let i = 0; i < Math.ceil(seconds / dt); i++) {
      if (condition()) return;
      tick();
    }
    assert.ok(condition(), `${label} (Position ${location()})`);
  }

  function push(crate, axis, destination) {
    const side = axis === 'x' ? 'y' : 'x';
    const target = center(destination);
    for (let i = 0; i < 1200; i++) {
      if (crate[axis] >= target) break;
      const lateral = clamp((crate[side] - body[side]) * 9, 75);
      if (axis === 'x') tick(155, lateral);
      else tick(lateral, 155);
    }
    assert.ok(crate[axis] >= target, `Kiste erreicht ${destination} auf Achse ${axis} nicht (${location()})`);
    for (let i = 0; i < 125; i++) tick(0, 0);
  }

  return { game, object, walk, go, waitFor, push, tick, location };
}

function applyPolarity(run, target) {
  let guard = 0;
  while (run.game.state.polarity !== target && guard++ < 3) run.game.cyclePolarity();
  assert.equal(run.game.state.polarity, target, `Polarität ${target} einstellbar`);
}

function runCampaignRoute(index, difficulty, collapsed = false) {
  const { level, route } = campaign[index];
  const data = collapsed ? { ...level, objects: level.objects.filter(o => o.type !== 'fragile') } : undefined;
  return start(index, difficulty, data).then((run) => {
    for (let pointIndex = 0; pointIndex < route.length; pointIndex++) {
      const point = route[pointIndex];
      if (point.polarity) applyPolarity(run, point.polarity);
      if (pointIndex > 0) {
        // Auf Eis wird langsamer gefahren; die übrigen Kurse mit normaler
        // Testgeschwindigkeit. Externe Kräfte bleiben engine-seitig.
        const speed = level.theme === 'frost' ? 220 : 300;
        const body = run.game.player.body;
        const until = point.portal ? () => run.object(point.portal).cooldown > 0 :
          point.passThrough ? () => Math.hypot(body.x - center(point.x), body.y - center(point.y)) < 10 : null;
        run.go(point.x, point.y, { speed, until });
      }
      for (const event of point.events || []) {
        if (event.type === 'waitBridge') {
          assert.equal(run.object(event.id).extended, true, `${event.id} wurde ausgelöst`);
          run.waitFor(() => run.object(event.id).anim > .7, `${event.id} ist ausgefahren`);
        } else if (event.type === 'waitBlast') {
          run.waitFor(() => run.object(event.id).destroyed, `${event.id} gesprengt`);
        } else if (event.type === 'waitDoor' || event.type === 'waitPolLock') {
          run.waitFor(() => run.object(event.id).open > .8, `${event.id} ist geöffnet`);
        } else if (event.type === 'waitBarrier') {
          run.waitFor(() => {
            const barrier = run.object(event.id);
            return barrier.timer % barrier.period < barrier.open - .9;
          }, `${event.id} öffnet`);
        } else {
          assert.fail(`Unbekannte Routeneaktion ${event.type}`);
        }
      }
      if (collapsed && point.detour) {
        for (const p of point.detour) run.go(p.x, p.y);
      }
    }
    if (run.game.player.state === STATE.FINISHED && run.game.appState !== APP.LEVELDONE) run.tick();
    assert.equal(run.game.appState, APP.LEVELDONE, `${level.id} wurde erreicht`);
    assert.equal(run.game.unlockedCount(), Math.min(index + 2, LEVEL_FILES.length));
  });
}

for (const difficulty of Object.keys(CONFIG.difficulties)) {
  for (let index = 0; index < campaign.length; index++) {
    const { level } = campaign[index];
    test(`Level ${index + 1} (${level.theme}) ist auf ${difficulty} ohne Lebensverlust abschließbar`, async () => {
      await runCampaignRoute(index, difficulty);
    });
  }
}

test('Alle Umwege bleiben nach Einsturz sämtlicher Stege befahrbar', async () => {
  for (const [index, { level }] of campaign.entries()) {
    if (level.objects.some(o => o.type === 'fragile')) await runCampaignRoute(index, 'experte', true);
  }
});

test('Ohne Gegensteuerung führen Querkräfte auf Gefahren oder über die Kante', async () => {
  for (const [index, { level }] of campaign.entries()) {
    const { game } = await start(index, 'klassisch');
    const { world, player, state } = game;
    for (const { type, spec, dyn, id } of world.objects.objects) {
      if (!['fan', 'conveyor', 'polLock'].includes(type)) continue;
      const [dx, dy] = type === 'fan' ? dyn.dir : [0, 0];
      player.spawnAt(center(spec.x + dx), center(spec.y + dy));
      state.energy = state.maxEnergy;
      state.polarity = type === 'polLock' ? dyn.require : 'neutral';
      if (type === 'polLock') dyn.open = 1;
      game.invulnTimer = 0;
      for (let frame = 0; frame < 120 && player.state === STATE.ROLLING &&
          state.energy === state.maxEnergy; frame++) game.fixedStep(CONFIG.physics.fixedDt);
      assert.ok(player.state === STATE.FALLING || state.energy < state.maxEnergy, `${level.id}: ${id}`);
    }
  }
});

test('Levelzeit startet mit der ersten Bewegung und läuft bei weiterem Stillstand', async () => {
  const { game, tick } = await start(0, 'klassisch');
  for (let i = 0; i < 240; i++) tick();
  assert.equal(game.levelTime, 0);

  const { x, y } = game.player.body;
  tick(100, 0);
  assert.ok(game.player.body.x > x);
  assert.equal(game.levelTime, game.cfg.physics.fixedDt);

  game.player.body.reset(x, y);
  tick();
  assert.equal(game.player.body.x, x);
  assert.equal(game.levelTime, 2 * game.cfg.physics.fixedDt);

  game.restartLevel();
  assert.equal(game.appState, APP.PREVIEW);
  assert.equal(game.levelTime, 0);
});

test('Polarität läuft nach sieben Spielsekunden ab und startet beim Polwechsel neu', async () => {
  const { game } = await start(0, 'klassisch');
  const dt = game.cfg.physics.fixedDt;
  const tick = (steps) => {
    for (let i = 0; i < steps; i++) game.fixedStep(dt);
  };
  game.cyclePolarity();
  assert.equal(game.state.polarity, 'pos');
  assert.equal(game.state.polarityRemaining, 7);
  tick(Math.round(6 / dt));
  assert.equal(game.state.polarity, 'pos');
  game.cyclePolarity();
  assert.equal(game.state.polarity, 'neg');
  assert.equal(game.state.polarityRemaining, 7);
  tick(Math.round(7 / dt) - 1);
  assert.equal(game.state.polarity, 'neg');
  tick(1);
  assert.equal(game.state.polarity, 'neutral');
  assert.equal(game.state.polarityRemaining, 0);
});

test('Polschlösser reagieren lokal, schließen wieder und klemmen die Kugel nicht ein', async () => {
  const { game } = await start(9, 'klassisch');
  const locks = game.world.objects.objects.filter(o => o.type === 'polLock');
  const { dyn, spec } = locks[0];
  const update = () => {
    const ctx = { game, world: game.world, player: game.player };
    for (let i = 0; i < 80; i++) game.world.objects.update(CONFIG.physics.fixedDt, ctx);
  };
  game.player.spawnAt(center(spec.x - 2), center(spec.y));
  game.state.polarity = dyn.require;
  update();
  assert.equal(dyn.open, 1);
  assert.ok(locks.slice(1).every(o => o.dyn.open === 0));
  game.player.spawnAt(center(spec.x), center(spec.y));
  game.state.polarity = 'neutral';
  update();
  assert.equal(dyn.open, 1);
  game.player.spawnAt(center(spec.x + 2), center(spec.y));
  update();
  assert.equal(dyn.open, 0);
});

test('Hinter jedem Polschloss wirkt der Gegenpol dem Querband entgegen', () => {
  for (const { level } of campaign) {
    const world = new LevelManager(CONFIG);
    world.setLevel(level);
    for (const lock of level.objects.filter(o => o.type === 'polLock')) {
      const belt = level.objects.find(o => o.type === 'conveyor' &&
        Math.hypot(o.x - lock.x, o.y - lock.y) === 3);
      assert.ok(belt, `${level.id}: ${lock.id} ohne Querband`);
      const force = polarity => {
        const { ax, ay } = world.objects.getForces(center(belt.x), center(belt.y), polarity, false);
        return Math.hypot(ax, ay);
      };
      const opposite = lock.require === 'pos' ? 'neg' : 'pos';
      assert.ok(force(lock.require) > force('neutral'));
      assert.ok(force(opposite) < force('neutral') * .25);
    }
  }
});

test('Neustart legt den eingesammelten Schlüssel wieder in den Raum', async () => {
  const run = await start(0, CONFIG.defaultDifficulty);
  const key = campaign[0].level.objects.find(o => o.type === 'key');
  run.go(key.x, key.y);
  assert.ok(run.game.state.keys.has(key.color));
  run.game.restartLevel();
  assert.equal(run.game.state.keys.size, 0);
  assert.equal(run.object(key.id).taken, false);
  assert.equal(run.game.player.body.x, run.game.world.spawn.x * tile);
});

test('Fortsetzen nutzt nur Checkpoints des aktuellen Raumplans', async () => {
  const { game } = await start(0, 'experte');
  const level = campaign[0].level;
  game.world.fetchLevel = async () => level;
  const cp = level.objects.find(o => o.type === 'checkpoint');
  game.setCheckpoint(game.world.objects.byId.get(cp.id));
  await game.resumeSave();
  assert.equal(game.player.body.x, center(cp.x));
  delete game.saveManager.data.game.layoutVersion;
  await game.resumeSave();
  assert.equal(game.player.body.x, game.world.spawn.x * tile);
  assert.equal(game.checkpoint, game.initialSnapshot);
  assert.equal(game.state.difficulty, 'experte');
});

test('Die zuletzt gewählte Leveldatei gewinnt auch bei verspäteter älterer Antwort', async () => {
  const { game } = await start(0, CONFIG.defaultDifficulty);
  const complete = new Map();
  game.world.fetchLevel = (file) => new Promise(resolve => complete.set(file, resolve));
  const first = game.startLevel(0);
  const second = game.startLevel(1);
  complete.get(LEVEL_FILES[1])(campaign[1].level);
  await second;
  complete.get(LEVEL_FILES[0])(campaign[0].level);
  await first;
  assert.equal(game.levelIndex, 1);
  assert.equal(game.world.level.id, campaign[1].level.id);

  const cancelled = game.startLevel(0);
  game.cancelLevelLoad();
  complete.get(LEVEL_FILES[0])(campaign[0].level);
  await cancelled;
  assert.equal(game.levelIndex, 1);
});

test('Checkpoint hält Brücken, Sprengladung und Inventar zusammen; Statistik läuft weiter', async () => {
  const { game } = await start(0, CONFIG.defaultDifficulty);
  const level = campaign[0].level;
  game.world.fetchLevel = async () => level;
  const checkpoint = game.world.objects.objects.find((o) => o.type === 'checkpoint');
  game.world.placeBridge(3, 3);
  game.world.objects.placeBomb(200, 200);
  game.state.addItem('brueckenmodul', 2);
  game.state.playTime = 20;
  game.setCheckpoint(checkpoint);

  game.state.removeItem('brueckenmodul', 2);
  game.state.playTime = 25;
  game.world.placeBridge(8, 8);
  game.world.objects.placeBomb(300, 300);
  game.respawn();
  assert.deepEqual([...game.world.placedTiles], ['3,3']);
  assert.deepEqual(game.world.objects.snapshotBombs().map((bomb) => bomb.x), [200]);
  assert.equal(game.state.itemCount('brueckenmodul'), 2);
  assert.equal(game.state.playTime, 25);

  game.saveManager.data.game = JSON.parse(JSON.stringify(game.saveManager.data.game));
  await game.resumeSave();
  assert.deepEqual([...game.world.placedTiles], ['3,3']);
  assert.deepEqual(game.world.objects.snapshotBombs().map((bomb) => bomb.x), [200]);
  assert.equal(game.state.itemCount('brueckenmodul'), 2);
  assert.equal(game.player.body.x, center(checkpoint.spec.x));
});

test('Turbo erhöht auch nach der Integration das Tempolimit und endet regulär', async () => {
  const { game } = await start(0, CONFIG.defaultDifficulty);
  const body = game.player.body;
  const dt = game.cfg.physics.fixedDt;
  game.input.consumeMouseDelta = () => ({ dx: 900, dy: 0 });
  game.state.activateEffect('turbomodul', 6);
  game.fixedStep(dt);
  assert.ok(body.speed > game.cfg.physics.maxSpeed);
  game.state.tickEffects(6);
  game.fixedStep(dt);
  assert.ok(body.speed <= game.cfg.physics.maxSpeed);
});

test('Brückenmodul wird weder auf einer Wand noch doppelt auf einer Kachel verbraucht', async () => {
  const { game } = await start(0, CONFIG.defaultDifficulty, {
    id: 'bridges', width: 5, height: 3, tiles: ['#####', '#S Z#', '#####'], objects: [],
  });
  game.state.addItem('brueckenmodul', 2);
  game.state.selected = 0;
  game.player.body.vy = -100;
  game.player.body.y -= 4;
  game.useSelectedItem();
  assert.equal(game.state.itemCount('brueckenmodul'), 2);
  game.player.body.vy = 0;
  game.player.body.vx = 100;
  game.player.body.x += 4;
  game.useSelectedItem();
  assert.equal(game.state.itemCount('brueckenmodul'), 1);
  assert.ok(game.world.placedTiles.has('2,1'));
  game.useSelectedItem();
  assert.equal(game.state.itemCount('brueckenmodul'), 1);
});

test('Transportröhre trägt die Kugel auch über einen Abgrund', async () => {
  const run = await start(0, CONFIG.defaultDifficulty, {
    id: 'tube-over-void', name: 'Röhrentest', width: 9, height: 3, tileSize: tile,
    tiles: ['#########', '#S.   .Z#', '#########'],
    objects: [{ id: 'tube', type: 'tube', x: 2, y: 1, speed: 300, path: [[2.5, 1.5], [6.5, 1.5]] }],
  });
  run.go(2, 1, { until: () => run.object('tube').active });
  run.waitFor(() => !run.object('tube').active, 'Röhre erreicht das andere Ufer');
  run.go(7, 1);
  assert.equal(run.game.appState, APP.LEVELDONE);
});
