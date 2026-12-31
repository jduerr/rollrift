import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Editor } from '../js/Editor.js';
import { CONFIG, LEVEL_FILES } from '../js/Config.js';
import { levelErrors } from '../js/LevelSchema.js';

function createDraft() {
  const editor = Object.create(Editor.prototype);
  Object.assign(editor, {
    game: { cfg: CONFIG, ui: { toast() {} } },
    level: { width: 8, height: 2, tiles: ['S......Z', '........'], objects: [] },
    objType: 'door', newObjProps: {}, undoStack: [], redoStack: [],
    _renderProps() {}, _syncPanelFromLevel() {},
  });
  return editor;
}

test('Mehrere Türen bleiben einzeln auswählbar und behalten IDs bei Undo/Redo', () => {
  const ed = createDraft();
  ed.placeObject(1, 0);
  ed.placeObject(4, 0);
  ed.placeObject(7, 0);
  assert.equal(ed.level.objects.length, 2, 'Eine zu breite Tür passt nicht an den Rand');
  const [first, second] = ed.level.objects;
  assert.notEqual(first.id, second.id);
  assert.equal(ed.objectsAt(2.5, 0.5)[0], first);
  assert.equal(ed.objectsAt(4.5, 0.5)[0], second);
  ed.deleteSelected();
  ed.undo();
  assert.deepEqual(ed.level.objects, [first, second]);
  ed.redo();
  assert.deepEqual(ed.level.objects, [first]);
});

test('Undo/Redo übernimmt Levelmaße und Kachelmatrix zusammen', () => {
  const ed = createDraft();
  ed._snapshot();
  ed.level.width = 3;
  ed.level.tiles = ['S..', '...'];
  ed.undo();
  assert.equal(ed.level.width, 8);
  assert.equal(ed.level.tiles[0].length, 8);
  ed.redo();
  assert.equal(ed.level.width, 3);
  assert.equal(ed.level.tiles[0].length, 3);
});

test('Übersicht zentriert auch große Level in einer schmalen Arbeitsfläche', () => {
  const ed = createDraft();
  ed.level.width = 120;
  ed.level.height = 100;
  ed.viewport = { x: 0, y: 120, w: 360, h: 470 };
  ed.cam = { x: 100, y: 200, zoom: 2 };
  ed.fitView();
  assert.equal(ed.cam.x, 120 * 32);
  assert.equal(ed.cam.y, 100 * 32);
  assert.ok(ed.level.width * 64 * ed.cam.zoom <= ed.viewport.w - 24);
  assert.ok(ed.level.height * 64 * ed.cam.zoom <= ed.viewport.h - 24);
  assert.equal(ed.overview, true);
});

test('Importprüfung lehnt fehlerhafte Listen ab und akzeptiert alle Spiellevel', () => {
  const ed = createDraft();
  assert.ok(ed._checkStructure({ ...ed.level, tiles: {} }).length);
  assert.ok(ed._checkStructure({ ...ed.level, objects: [null] }).length);
  const door = { id: 'door1', type: 'door', x: 1, y: 1 };
  assert.ok(ed._checkStructure({ ...ed.level, objects: [door, door] }).length);
  assert.ok(ed._checkStructure({ ...ed.level, objects: [{ ...door, type: 'oneway', dir: 'sideways' }] }).length);
  for (const file of LEVEL_FILES) {
    ed.level = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
    assert.deepEqual(ed._checkStructure(ed.level), []);
    assert.deepEqual(levelErrors(ed.level, true), []);
    assert.equal(ed.validate(false), true, ed.level.name);
    assert.equal(ed.serialize().music, ed.level.music);
  }
});

test('Füllen auf 120×120 Feldern schützt Start und Ziel und bleibt rückgängig machbar', () => {
  const ed = createDraft();
  ed.level.width = ed.level.height = 120;
  ed.level.tiles = Array.from({ length: 120 }, () => '.'.repeat(120));
  ed.level.tiles[0] = 'S' + '.'.repeat(118) + 'Z';
  ed.fillMode = true;
  ed.tileTool = 'i';
  ed.floodFill(0, 1);
  assert.equal(ed.level.tiles[0], 'S' + 'i'.repeat(118) + 'Z');
  assert.equal(ed.level.tiles[119], 'i'.repeat(120));
  ed.undo();
  assert.equal(ed.level.tiles[119], '.'.repeat(120));
});
test('Pfadvorlagen beginnen beim Platzieren an der gewählten Kachel', () => {
  const ed = createDraft();
  ed.objType = 'tube';
  ed.newObjProps = { path: [[20, 10], [21, 10]] };
  ed.placeObject(1, 0);
  ed.placeObject(4, 1);
  assert.deepEqual(ed.level.objects.map((o) => o.path), [
    [[1.5, .5], [2.5, .5]], [[4.5, 1.5], [5.5, 1.5]],
  ]);
});

test('Undo zum gespeicherten Stand macht den Entwurf wieder unverändert', () => {
  const ed = createDraft();
  ed.cleanSnapshot = JSON.stringify(ed.level);
  ed.placeObject(2, 0);
  assert.equal(ed.dirty, true);
  ed.undo();
  assert.equal(ed.dirty, false);
  ed.redo();
  assert.equal(ed.dirty, true);
});
