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
    audio: { unlock: noop, startRoll: noop, stopRoll: noop, updateRoll: noop, playMusic: noop, play: noop },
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
    game.fixedStep(dt);
    game.levelTime += dt;
    assert.notEqual(game.player.state, STATE.FALLING, `Absturz bei ${location()}`);
    assert.notEqual(game.player.state, STATE.RESPAWN, `Respawn bei ${location()}`);
    assert.equal(game.state.deaths, 0, 'Route kommt ohne Lebensverlust aus');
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
        const until = point.portal ? () => run.object(point.portal).cooldown > 0 : null;
        run.go(point.x, point.y, { speed, until });
      }
      for (const event of point.events || []) {
        if (event.type === 'waitBridge') {
          assert.equal(run.object(event.id).extended, true, `${event.id} wurde ausgelöst`);
          run.waitFor(() => run.object(event.id).anim > .7, `${event.id} ist ausgefahren`);
        } else if (event.type === 'waitDoor' || event.type === 'waitPolLock') {
          run.waitFor(() => run.object(event.id).open > .8, `${event.id} ist geöffnet`);
        } else if (event.type === 'waitBarrier') {
          run.waitFor(() => {
            const barrier = run.object(event.id);
            return barrier.timer % barrier.period < barrier.open - .35;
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
  game.world.loadLevel = async () => game.world.setLevel(level);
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
