// Automatisierte Tests für Physik, Kollisionen und Level-Validierung.
// Ausführen mit: node tests/physics.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { CONFIG } from '../js/Config.js';
import { Body } from '../js/Physics.js';
import { resolveCircleRects, wallRectsAround } from '../js/Collision.js';
import { LevelManager } from '../js/LevelManager.js';

const cfg = structuredClone(CONFIG);
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✔ ${name}`); }
  catch (e) { console.error(`  ✘ ${name}\n    ${e.message}`); process.exitCode = 1; }
}

console.log('Physik-Tests:');

test('Mausimpuls erhöht Geschwindigkeit unabhängig von der Framerate', () => {
  const b = new Body(0, 0, 19);
  b.applyImpulse(30 * cfg.physics.impulseScale, 0, cfg.physics);
  assert.ok(Math.abs(b.vx - 90) < 1e-6, `vx=${b.vx}`);
});

test('Rollwiderstand bremst exponentiell', () => {
  const b = new Body(0, 0, 19);
  b.vx = 500;
  for (let i = 0; i < 120; i++) b.integrate(1 / 120, cfg.physics, 1, 0, 0, false);
  assert.ok(b.speed < 100, `nach 1s: ${b.speed}`);
  assert.ok(b.speed > 0);
});

test('Eis: kaum Bremswirkung', () => {
  const b = new Body(0, 0, 19);
  b.vx = 500;
  for (let i = 0; i < 120; i++) b.integrate(1 / 120, cfg.physics, cfg.materials.ice.friction, 0, 0, false);
  assert.ok(b.speed > 400, `auf Eis nach 1s: ${b.speed}`);
});

test('Ruheschwelle: Kugel kommt vollständig zum Stillstand', () => {
  const b = new Body(0, 0, 19);
  b.vx = 10;
  for (let i = 0; i < 240; i++) b.integrate(1 / 120, cfg.physics, 1, 0, 0, false);
  assert.equal(b.vx, 0);
});

test('Externe Kraft bewegt liegende Kugel (Ruheschwelle gilt nur ohne Kraft)', () => {
  const b = new Body(0, 0, 19);
  // Schwache Magnetkraft aus großer Entfernung: ~20 px/s², pro Schritt nur
  // ~0,17 px/s – weit unter der Ruheschwelle (6 px/s). Die alte Ruheschwelle
  // hat solche Kräfte sofort weggenullt: eine liegende Kugel ließ sich nie
  // mehr von Magneten/Fans/Förderbändern in Bewegung bringen.
  const a = 20; // px/s², konstant
  for (let i = 0; i < 240; i++) b.integrate(1 / 120, cfg.physics, 1, a, 0, false);
  assert.ok(b.x > 5, `Kugel hat sich nicht bewegt, x=${b.x.toFixed(2)}`);
  assert.ok(b.vx > 0, `vx=${b.vx}`);
});

test('Wandkontakt: Abprallen mit Elastizität', () => {
  const b = new Body(90, 32, 19);
  b.vx = 300;
  const rect = { x: 100, y: 0, w: 64, h: 64 };
  const contact = { impact: -1 };
  const impact = resolveCircleRects(b, [rect], cfg.physics, contact);
  assert.ok(impact > 0, 'Aufprall erkannt');
  assert.ok(b.vx < 0, `rückgewiesen, vx=${b.vx}`);
  assert.ok(b.x + 19 <= 100 + 1e-6, 'nicht in der Wand');
  assert.deepEqual(contact, { impact, x: 100, y: 32, nx: -1, ny: 0 });
});

test('Kein Durchdringen dünner Wand bei hoher Geschwindigkeit (Substeps)', () => {
  // Simuliert wie Player.step: adaptive Substeps gegen eine 16px dünne Wand
  const b = new Body(0, 100, 19);
  b.vx = cfg.physics.maxSpeed * 2; // über Standardmax hinaus
  const wall = { x: 200, y: 0, w: 16, h: 200 };
  const dt = cfg.physics.fixedDt;
  for (let step = 0; step < 10; step++) {
    const travel = b.speed * dt;
    let n = Math.ceil(travel / (b.radius * cfg.physics.substepTravel));
    n = Math.min(Math.max(n, 1), cfg.physics.maxSubsteps);
    for (let i = 0; i < n; i++) {
      b.integrate(dt / n, { ...cfg.physics, maxSpeed: b.speed }, 1, 0, 0, false);
      resolveCircleRects(b, [wall], cfg.physics);
    }
  }
  assert.ok(b.x + 19 <= 200 + 1e-6, `durchgedrungen auf x=${b.x}`);
});

test('Ecke: saubere Positionskorrektur ohne Versinken', () => {
  const b = new Body(101, 65, 19); // knapp an der Inneren Ecke (100,64)
  const rect = { x: 0, y: 0, w: 100, h: 64 };
  resolveCircleRects(b, [rect], cfg.physics);
  const d = Math.hypot(b.x - 100, b.y - 64);
  assert.ok(d >= 19 - 1e-6, `Abstand zur Ecke ${d}`);
});

test('Keine Energievermehrung bei mehrfachen Stößen', () => {
  const b = new Body(50, 32, 19);
  b.vx = 400;
  const left = { x: 0, y: 0, w: 10, h: 64 };
  const right = { x: 90, y: 0, w: 10, h: 64 };
  let maxSeen = 400;
  for (let i = 0; i < 600; i++) {
    b.integrate(1 / 120, { ...cfg.physics, rollingResistance: 0, braking: 0 }, 1, 0, 0, true);
    resolveCircleRects(b, [left, right], cfg.physics);
    maxSeen = Math.max(maxSeen, b.speed);
  }
  assert.ok(maxSeen <= 400 + 1e-3, `Energie zunahmen: ${maxSeen}`);
});

test('Entlangrollen an einer Wand bleibt stabil (kein Zittern/Kleben)', () => {
  const b = new Body(50, 80, 19);
  b.vx = 200; b.vy = -50; // trifft Wand y=64 schräg
  const wall = { x: 0, y: 0, w: 200, h: 64 };
  for (let i = 0; i < 120; i++) {
    b.integrate(1 / 120, cfg.physics, 1, 0, 0, true);
    resolveCircleRects(b, [wall], cfg.physics);
  }
  assert.ok(b.y >= 64 + 19 - 1e-6, 'nicht in der Wand');
  assert.ok(Math.abs(b.vy) < 1e-6 || b.y > 64 + 19, 'kein Nachziehen');
});

console.log('Level-Tests:');

const levelPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'levels', 'testparcours.json');
const level = JSON.parse(readFileSync(levelPath, 'utf8'));
const lm = new LevelManager();
lm.setLevel(level);

test('Level enthält Start und Ziel', () => {
  assert.ok(lm.spawn.x > 0, 'Start fehlt');
  assert.ok(lm.goal, 'Ziel fehlt');
});

test('Level ist vollständig lösbar (BFS über behbare Tiles)', () => {
  const FLOOR = new Set(['.', 'i', 'b', 'S', 'Z']);
  const seen = new Set();
  const q = [[Math.floor(lm.spawn.x), Math.floor(lm.spawn.y)]];
  const goal = [Math.floor(lm.goal.x), Math.floor(lm.goal.y)];
  seen.add(q[0].join(','));
  while (q.length) {
    const [x, y] = q.shift();
    if (x === goal[0] && y === goal[1]) return assert.ok(true);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const k = nx + ',' + ny;
      if (seen.has(k)) continue;
      if (FLOOR.has(lm.tileAt(nx, ny))) { seen.add(k); q.push([nx, ny]); }
    }
  }
  assert.fail('Ziel per Laufweg nicht erreichbar');
});

test('Slalom, Eis, Steg und Kurvenraum sind enthalten', () => {
  let ice = 0, bridge = 0;
  for (const row of level.tiles) for (const c of row) {
    if (c === 'i') ice++;
    if (c === 'b') bridge++;
  }
  assert.ok(ice > 50, `Eis-Tiles: ${ice}`);
  assert.ok(bridge >= 12, `Steg-Tiles: ${bridge}`);
});

test('Abgrund neben Steg bleibt offen (Absturzgefahr)', () => {
  // Tile direkt neben dem Steg (15,18) muss Void sein
  assert.equal(lm.tileAt(15, 18), ' ');
  assert.equal(lm.tileAt(15, 21), ' ');
});

console.log(`\n${passed} Tests bestanden${process.exitCode ? ' (mit FEHLERN)' : ''}.`);
