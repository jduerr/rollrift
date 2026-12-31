import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SaveManager } from '../js/SaveManager.js';

test('Beschädigter Spielstand startet mit sicheren Vorgaben und erhält gültige Bestzeiten', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  let stored = JSON.stringify({ version: 1, settings: null, bestTimes: { level1: 20 }, game: { levelIndex: 0 } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => stored,
    setItem: (_, value) => { stored = value; },
  } });
  const saves = new SaveManager();
  assert.deepEqual(saves.settings, {});
  assert.deepEqual(saves.bestTimes, { level1: 20 });
  assert.equal(saves.data.game, undefined);

  const previous = stored;
  assert.throws(() => saves.import({ version: 1, settings: null }));
  assert.throws(() => saves.import({ version: 1, game: { levelIndex: 0, state: { inventory: [{ item: 'unknown', count: 1 }] } } }));
  assert.equal(stored, previous);
  assert.deepEqual(saves.bestTimes, { level1: 20 });
  saves.import({ version: 1, settings: { maxSpeed: 2000 }, bestTimes: { level2: 10 } });
  assert.equal(saves.settings.maxSpeed, 2000);
  assert.deepEqual(new SaveManager().bestTimes, { level2: 10 });
});
