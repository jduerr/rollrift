// Lösungspfade über die normale Game-Schleife: Die Fahrhilfe liefert ausschließlich
// relative Mausbewegungen. Türen, Kisten, Plattformen und Kugel bleiben Engine-Zustand.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CONFIG, LEVEL_FILES } from '../js/Config.js';
import { APP, Game } from '../js/Game.js';
import { GameState } from '../js/GameState.js';
import { LevelManager } from '../js/LevelManager.js';
import { Player, STATE } from '../js/Player.js';

const noop = () => {};
const tile = CONFIG.tileSize;
const center = (coordinate) => (coordinate + .5) * tile;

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
      getKeyboardAxis: () => ({ ax: 0, ay: 0 }),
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

  function go(x, y, { speed = 440, until = null } = {}) {
    const targetX = center(x), targetY = center(y);
    for (let i = 0; i < 1200; i++) {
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

  return { game, object, walk, go, waitFor, push, tick };
}

const routes = [
  // Werkstatt: Schalter, obere Brücke und Schlüssel vor der Zieltür.
  ({ object, walk }) => {
    walk([17, 9], [17, 6], [31, 6], [31, 10], [30, 10], [30, 13], [28, 13], [28, 14]);
    assert.equal(object('br1').extended, true);
    assert.equal(object('key1').taken, true);
    walk([28, 16], [33, 16], [33, 23], [35, 23], [35, 28]);
    assert.equal(object('door1').target, 1);
  },
  // Frostkammer: Eis-Abstecher, blauer Schlüssel und beide Chips im Ostflügel.
  ({ object, walk }) => {
    walk([6, 13], [3, 13], [6, 13], [6, 5], [26, 5], [26, 4], [26, 14], [32, 14],
      [32, 16], [40, 16], [40, 24], [38, 24]);
    assert.equal(object('door1').target, 1);
    assert.ok(object('chip4').taken && object('chip5').taken);
  },
  // Windkanal: Einbahn nach Osten und durch das Seitenportal der Barrierenkammer.
  ({ object, walk, waitFor }) => {
    walk([30, 5], [30, 8], [34, 8], [34, 9]);
    const barrier = object('bar1');
    waitFor(() => barrier.timer % barrier.period < barrier.open - .65, 'Barriere öffnet');
    walk([38, 9], [38, 15], [38, 22], [42, 22], [42, 24]);
  },
  // Magnetwerk: Kiste auf Halteplatte, zweite Brücke, Plus am Schloss.
  ({ game, object, push, walk }) => {
    walk([23, 10], [23, 7], [33, 7], [33, 6]);
    const crate = object('crate1');
    push(crate, 'x', 40);
    const x = crate.x / tile - .5;
    const y = crate.y / tile - .5;
    walk([x - 1.1, y - 1.3], [x, y - 1.3]);
    push(crate, 'y', 10.3);
    assert.equal(object('plate1').active, true);
    walk([38, 9], [35, 11], [33, 13], [33, 16], [30, 16], [30, 20], [30, 22], [24, 22], [24, 25]);
    assert.equal(object('plate1').active, true, 'Kiste hält die Platte aus der Ferne');
    assert.equal(object('mag3').active, false);
    assert.equal(object('pol1').target, 0, 'Neutral öffnet das Schloss nicht');
    game.cyclePolarity();
    walk([24, 28], [27, 28], [27, 29]);
    assert.equal(object('pol1').target, 1);
  },
  // Garten: zerbrechliche Brücke, Hin- und Rückweg über Zeitbrücke plus Kistenpuzzle.
  ({ object, push, walk, waitFor }) => {
    walk([14, 7], [28, 7], [30, 8], [30, 9], [41, 9], [42, 10]);
    waitFor(() => !object('sw1').fired, 'Westlicher Brückentimer läuft ab');
    assert.ok(object('sw2').fired && object('br3').extended, 'Osttimer hält die Brücke weiter offen');
    waitFor(() => object('br3').anim === 0, 'Zeitbrücke fährt im Ostflügel wieder ein');
    walk([41, 9], [36, 9], [31, 9], [31, 18], [29, 18], [28, 18], [28, 24]);
    push(object('crate1'), 'x', 32);
    assert.equal(object('plate1').active, true);
    walk([30, 26], [33, 26], [33, 29], [36, 29]);
    assert.equal(object('plate1').active, true);
  },
  // Energiekern: beide Impulsbarrieren im offenen Zeitfenster passieren.
  ({ object, walk, waitFor }) => {
    const gateIsOpen = (id) => {
      const { timer, period, open } = object(id);
      return timer % period < open - .65;
    };
    walk([21, 5]);
    waitFor(() => gateIsOpen('bar1'), 'Erste Barriere öffnet');
    walk([26, 5], [26, 10]);
    waitFor(() => gateIsOpen('bar2'), 'Zweite Barriere öffnet');
    walk([26, 19], [29, 19], [29, 27]);
  },
  // Schleusentreppe: Röhre und Teleporter tatsächlich benutzen und dann zum Ziel.
  ({ game, object, walk, go, waitFor }) => {
    walk([20, 6], [20, 3]);
    go(19, 3, { until: () => object('tube1').active });
    waitFor(() => !object('tube1').active, 'Röhre erreicht ihren Ausgang');
    assert.ok(Math.abs(game.player.body.x / tile - 27) < .1);
    go(30, 6, { until: () => object('tp2').cooldown > 0 });
    assert.ok(Math.abs(game.player.body.x / tile - 15.5) < .1);
    walk([20, 16], [22, 16], [22, 19], [24, 22], [24, 24], [36, 24], [36, 26]);
  },
];

for (const difficulty of Object.keys(CONFIG.difficulties)) {
  for (const [index, route] of routes.entries()) {
    test(`Level ${index + 1} ist auf ${difficulty} ohne Lebensverlust abschließbar`, async () => {
      const run = await start(index, difficulty);
      route(run);
      if (run.game.player.state === STATE.FINISHED && run.game.appState !== APP.LEVELDONE) run.tick();
      assert.equal(run.game.appState, APP.LEVELDONE);
      assert.equal(run.game.unlockedCount(), Math.min(index + 2, LEVEL_FILES.length));
    });
  }
}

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
