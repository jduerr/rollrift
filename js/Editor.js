// Editor – integrierter grafischer Leveleditor (Masterprompt §19).
// Testspielen über game.testFromEditor. Eigene Level werden in localStorage gespeichert
// und als JSON exportiert/importiert.
//
// Bedienung:
//   Linke Maustaste: malen / Objekte platzieren und verschieben
//   Rechte Maustaste: radieren / Objekt unter Cursor löschen
//   Hand / Leertaste + linke Maustaste / mittlere Maustaste: Ansicht verschieben
//   Mausrad: Zoom · Ansicht einpassen: ganzes Level zeigen
//   Füllwerkzeug: Klick füllt zusammenhängende Fläche
//   Strg+Z / Strg+Y: Rückgängig / Wiederholen · G: Raster · Entf: Objekt löschen
//   T: Testspielen · Strg+S: Speichern · Esc: Zurück zum Menü

import { LEVEL_TRACKS, normalizeLevelTrack } from './MusicTracks.js';
import { THEMES } from './Config.js';
import { t } from './i18n.js';

const TILE = 64;
const SAVE_LIST_KEY = 'om-editor-levels';
const TARGET_TYPES = {
  open: ['door', 'polLock'], close: ['door', 'polLock'], toggle: ['door', 'polLock'],
  extend: ['bridge'], retract: ['bridge'], activate: ['magnet'], deactivate: ['magnet'],
  reverse: ['conveyor'],
};

// properties: Schema für das Eigenschaften-Panel. labelKey/placeholderKey
// zeigen in die i18n-Tabellen; rohe placeholder-Werte sind Datumsbeispiele
// (z.B. Artikel-IDs) und bleiben sprachneutral.
const OBJECT_SCHEMA = {
  checkpoint: { labelKey: 'editor.obj.checkpoint', props: [] },
  switch: { labelKey: 'editor.obj.switch', props: [
    { key: 'mode', labelKey: 'editor.prop.mode', type: 'select', options: ['once', 'timed', 'auto'] },
    { key: 'duration', labelKey: 'editor.prop.duration', type: 'number', def: 5 },
    { key: 'period', labelKey: 'editor.prop.interval', type: 'number', def: 4 },
    { key: 'targets', labelKey: 'editor.prop.targets', type: 'text',
      placeholderKey: 'editor.prop.targetsPlaceholder' } ] },
  plate: { labelKey: 'editor.obj.plate', props: [
    { key: 'w', labelKey: 'editor.prop.widthTiles', type: 'number', def: 2 },
    { key: 'h', labelKey: 'editor.prop.heightTiles', type: 'number', def: 2 },
    { key: 'mode', labelKey: 'editor.prop.mode', type: 'select', options: ['hold', 'toggle'] },
    { key: 'targets', labelKey: 'editor.prop.targets', type: 'text',
      placeholderKey: 'editor.prop.targetsPlaceholder' } ] },
  door: { labelKey: 'editor.obj.door', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 2 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 1 },
    { key: 'color', labelKey: 'editor.prop.color', type: 'select', options: ['red', 'blue', 'green'] },
    { key: 'locked', labelKey: 'editor.prop.switchOnly', type: 'checkbox', def: false } ] },
  polLock: { labelKey: 'editor.obj.polLock', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 2 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 1 },
    { key: 'require', labelKey: 'editor.prop.polarity', type: 'select', options: ['pos', 'neg'] } ] },
  key: { labelKey: 'editor.obj.key', props: [
    { key: 'color', labelKey: 'editor.prop.color', type: 'select', options: ['red', 'blue', 'green'] } ] },
  chip: { labelKey: 'editor.obj.chip', props: [
    { key: 'value', labelKey: 'editor.prop.value', type: 'number', def: 5 } ] },
  energyOrb: { labelKey: 'editor.obj.energyOrb', props: [
    { key: 'amount', labelKey: 'editor.prop.amount', type: 'number', def: 30 } ] },
  shop: { labelKey: 'editor.obj.shop', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 2 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 },
    { key: 'items', labelKey: 'editor.prop.offers', type: 'text',
      placeholder: 'haftreifen:15, sprengladung:20' } ] },
  spikes: { labelKey: 'editor.obj.spikes', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 2 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 } ] },
  acid: { labelKey: 'editor.obj.acid', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 3 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 } ] },
  barrier: { labelKey: 'editor.obj.barrier', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 1 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 },
    { key: 'period', labelKey: 'editor.prop.period', type: 'number', def: 3 },
    { key: 'open', labelKey: 'editor.prop.open', type: 'number', def: 1.4, allowZero: true } ] },
  fan: { labelKey: 'editor.obj.fan', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 1 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 1 },
    { key: 'dir', labelKey: 'editor.prop.direction', type: 'select', options: ['up', 'down', 'left', 'right'] },
    { key: 'range', labelKey: 'editor.prop.range', type: 'number', def: 3 },
    { key: 'strength', labelKey: 'editor.prop.strength', type: 'number', def: 1200 } ] },
  conveyor: { labelKey: 'editor.obj.conveyor', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 4 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 1 },
    { key: 'dir', labelKey: 'editor.prop.direction', type: 'select', options: ['right', 'left', 'up', 'down'] },
    { key: 'strength', labelKey: 'editor.prop.strength', type: 'number', def: 700 },
    { key: 'reverse', labelKey: 'editor.prop.reverse', type: 'checkbox', def: false } ] },
  magnet: { labelKey: 'editor.obj.magnet', props: [
    { key: 'mode', labelKey: 'editor.prop.mode', type: 'select', options: ['pull', 'push', 'field'] },
    { key: 'polarity', labelKey: 'editor.prop.polarity', type: 'select', options: ['pos', 'neg'] },
    { key: 'strength', labelKey: 'editor.prop.strength', type: 'number', def: 2200 },
    { key: 'range', labelKey: 'editor.prop.range', type: 'number', def: 6 } ] },
  fragile: { labelKey: 'editor.obj.fragile', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 3 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 3 },
    { key: 'steps', labelKey: 'editor.prop.stepsToBreak', type: 'number', def: 3 } ] },
  bridge: { labelKey: 'editor.obj.bridge', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 3 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 },
    { key: 'extended', labelKey: 'editor.prop.extendedInitially', type: 'checkbox', def: false } ] },
  movingPlatform: { labelKey: 'editor.obj.movingPlatform', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 3 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 2 },
    { key: 'speed', labelKey: 'editor.prop.speed', type: 'number', def: 80 },
    { key: 'path', labelKey: 'editor.prop.path', type: 'text' } ] },
  tube: { labelKey: 'editor.obj.tube', props: [
    { key: 'speed', labelKey: 'editor.prop.speed', type: 'number', def: 260 },
    { key: 'path', labelKey: 'editor.prop.path', type: 'text' } ] },
  teleporter: { labelKey: 'editor.obj.teleporter', props: [
    { key: 'net', labelKey: 'editor.prop.network', type: 'text', def: 'a' } ] },
  crate: { labelKey: 'editor.obj.crate', props: [
    { key: 'size', labelKey: 'editor.prop.size', type: 'number', def: 40 },
    { key: 'mass', labelKey: 'editor.prop.mass', type: 'number', def: 2.2 } ] },
  ball: { labelKey: 'editor.obj.ball', props: [
    { key: 'radius', labelKey: 'editor.prop.radius', type: 'number', def: 18 },
    { key: 'mass', labelKey: 'editor.prop.mass', type: 'number', def: 2.2 } ] },
  oneway: { labelKey: 'editor.obj.oneway', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 1 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 3 },
    { key: 'dir', labelKey: 'editor.prop.passageDir', type: 'select', options: ['right', 'left', 'up', 'down'] } ] },
  bomb: { labelKey: 'editor.obj.bomb', props: [
    { key: 'fuse', labelKey: 'editor.prop.countdown', type: 'number', def: 2 },
    { key: 'radius', labelKey: 'editor.prop.effectRadius', type: 'number', def: 120 } ] },
  destructible: { labelKey: 'editor.obj.destructible', props: [
    { key: 'w', labelKey: 'editor.prop.width', type: 'number', def: 1 },
    { key: 'h', labelKey: 'editor.prop.height', type: 'number', def: 3 } ] },
};

const OBJ_COLORS = {
  checkpoint: '#7fe8a0', switch: '#ffd27f', plate: '#ffd27f', door: '#c85050',
  polLock: '#b07fe8', key: '#7fe87f', chip: '#ffd27f', energyOrb: '#7fe8a0',
  shop: '#ffd27f', spikes: '#e06060', acid: '#78dc50', barrier: '#ff7850',
  fan: '#8ad0ff', conveyor: '#e8b060', magnet: '#6fb8ff', fragile: '#c8b080',
  bridge: '#9fe8ff', movingPlatform: '#8a93a8', teleporter: '#9fe8ff', tube: '#9fe8ff',
  crate: '#a08050', ball: '#c0ccd8', oneway: '#a0dca0', bomb: '#ff6f4f',
  destructible: '#b09060',
};

const TILE_COLORS = {
  '.': '#8b95a8', '#': '#39404e', i: '#bfe4f8', b: '#5a6478',
  x: '#6a5f4a', S: '#7fe8a0', Z: '#6fb8ff',
};

function el(tag, cls, parent, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

function objectRect(o) {
  const platform = o.type === 'movingPlatform';
  const w = o.w ?? (platform ? 3 : 1);
  const h = o.h ?? (platform ? 2 : 1);
  const [x, y] = o.path?.[0] ?? [o.x, o.y];
  if (platform) return { x: x - w / 2, y: y - h / 2, w, h };
  if (o.type === 'tube') return { x: Math.floor(x), y: Math.floor(y), w, h };
  return { x: o.x, y: o.y, w, h };
}

export class Editor {
  constructor(game) {
    this.game = game;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.overview = true;
    this.viewport = null;
    this.panMode = false;
    this.spaceDown = false;
    this.tileTool = '.';          // aktuell gewähltes Boden-Tile
    this.mode = 'tile';           // 'tile' | 'object'
    this.fillMode = false;        // Flächen-Füllwerkzeug
    this.showGrid = true;
    this.objType = 'checkpoint';  // aktuell gewähltes Objekt
    this.newObjProps = {};        // Props für neu platzierbare Objekte
    this.selected = null;         // ausgewähltes Objekt (Referenz)
    this.dirty = false;
    this.undoStack = [];
    this.redoStack = [];
    this.strokeSnapshot = null;
    this._bind();
    this._buildDom();
    this._bindPanelInputs();
  }

  // ---------------- DOM ----------------
  _buildDom() {
    this.bar = el('div', 'editorBar hidden', document.body);
    const b = (labelKey, fn, titleKey) => {
      const btn = el('button', null, this.bar, t(labelKey));
      btn.dataset.i18n = labelKey;
      if (titleKey) { btn.title = t(titleKey); btn.dataset.i18nTitle = titleKey; }
      btn.addEventListener('click', fn);
      return btn;
    };
    this.tileButtons = {};
    const TILE_TOOLS = [[' ', 'editor.tile.erase'], ['#', 'editor.tile.wall'], ['.', 'editor.tile.floor'],
      ['i', 'editor.tile.ice'], ['b', 'editor.tile.bridge'], ['x', 'editor.tile.destructible']];
    for (const [ch, labelKey] of TILE_TOOLS) {
      const title = ch === 'x' ? 'editor.tileTitle.destructible' : null;
      const btn = el('button', null, this.bar, t(labelKey));
      btn.dataset.i18n = labelKey;
      if (title) { btn.title = t(title); btn.dataset.i18nTitle = title; }
      else { btn.title = t('editor.tileTitle', { name: t(labelKey) }); }
      btn.addEventListener('click', () => this.setTileTool(ch));
      this.tileButtons[ch] = btn;
    }
    el('span', 'sep', this.bar);
    this.startBtn = b('editor.setStart', () => this.setSpecial('S'), 'editor.setStartTitle');
    this.goalBtn = b('editor.setGoal', () => this.setSpecial('Z'), 'editor.setGoalTitle');
    el('span', 'sep', this.bar);
    this.objBtn = b('editor.objectMode', () => this.setMode('object'), 'editor.objectModeTitle');
    this.fillBtn = b('editor.fill', () => {
      const active = this.mode === 'tile' && this.fillMode;
      this.setMode('tile');
      this.fillMode = !active;
      this._syncToolbar();
    }, 'editor.fillTitle');
    el('span', 'sep', this.bar);
    b('editor.undo', () => this.undo(), 'editor.undoTitle');
    b('editor.redo', () => this.redo(), 'editor.redoTitle');
    b('editor.grid', () => { this.showGrid = !this.showGrid; this._syncToolbar(); }, 'editor.gridTitle');
    this.panBtn = b('editor.hand', () => {
      this.panMode = !this.panMode;
      this._syncToolbar();
    }, 'editor.handTitle');
    b('editor.fit', () => this.fitView(), 'editor.fitTitle');
    el('span', 'sep', this.bar);
    b('editor.new', () => this.newLevel());
    b('editor.save', () => this.saveLevel());
    b('editor.load', () => this.loadSaved());
    b('editor.delete', () => this.deleteSaved());
    el('span', 'sep', this.bar);
    b('editor.validate', () => this.validate(true));
    b('editor.test', () => this.testPlay(), 'editor.testTitle');
    b('editor.exportJson', () => this.exportJson());
    b('editor.importJson', () => this.importPicker.click());
    el('span', 'sep', this.bar);
    b('editor.menu', () => this.exitRequest(), 'editor.menuTitle');

    // Eigenschaften-Panel
    this.panel = el('div', 'editorPanel hidden', document.body);
    const observer = new ResizeObserver(() => this._updateViewport());
    observer.observe(this.bar);
    observer.observe(this.panel);
    observer.observe(this.game.renderer.canvas);
    this.fileInput = el('input', null, document.body);
    this.fileInput.type = 'file';
    this.fileInput.accept = '.json,application/json';
    this.fileInput.style.display = 'none';
    this.fileInput.addEventListener('change', () => this.importFile(this.fileInput));
    this.importPicker = this.fileInput;
    this._buildPanel();
    this._syncToolbar();
  }

  _buildPanel() {
    this.panel.innerHTML = '';
    el('h3', null, this.panel, t('editor.panelTitle')).dataset.i18n = 'editor.panelTitle';
    const addRow = (labelKey, input) => {
      el('label', null, this.panel, t(labelKey)).dataset.i18n = labelKey;
      this.panel.appendChild(input);
      return input;
    };
    this.nameInput = addRow('editor.name', el('input', null, this.panel));
    this.idInput = addRow('editor.levelId', el('input', null, this.panel));
    this.themeInput = addRow('editor.theme', this._select(
      ['werkstatt', 'frost', 'wind', 'magnet', 'garten', 'kern']
        .map((id) => [id, t(THEMES[id].nameKey)])));
    this.diffInput = addRow('editor.difficulty', this._select(
      ['leicht', 'mittel', 'schwer'].map((id) => [id, t(`editor.difficulty.${id}`)])));
    this.musicInput = addRow('editor.music', this._select([
      ['', t('editor.music.random')], ...LEVEL_TRACKS.map((track, i) => [track, `Track ${i + 1}`]),
    ]));
    const sizeRow = el('div', null, this.panel);
    sizeRow.style.display = 'flex'; sizeRow.style.gap = '8px';
    el('label', null, sizeRow, t('editor.width')).dataset.i18n = 'editor.width';
    el('label', null, sizeRow, t('editor.height')).dataset.i18n = 'editor.height';
    this.wInput = el('input', null, sizeRow); this.wInput.type = 'number'; this.wInput.min = 1; this.wInput.max = 120;
    this.hInput = el('input', null, sizeRow); this.hInput.type = 'number'; this.hInput.min = 1; this.hInput.max = 120;
    el('label', null, this.panel, t('editor.objectType')).dataset.i18n = 'editor.objectType';
    this.objSelect = el('select', null, this.panel);
    for (const [type, def] of Object.entries(OBJECT_SCHEMA)) {
      const opt = el('option', null, this.objSelect, t(def.labelKey));
      opt.value = type;
    }
    this.objSelect.addEventListener('change', () => {
      this.objType = this.objSelect.value;
      this.newObjProps = {};
      this.selected = null;
      this._renderProps();
      this.setMode('object');
    });
    this.propRoot = el('div', null, this.panel);
    const info = el('p', null, this.panel, t('editor.panelInfo'));
    info.dataset.i18n = 'editor.panelInfo';
    info.style.opacity = '.55';
    info.style.fontSize = '11px';
    this._renderProps();
  }

  _select(options) {
    const s = el('select', null, null);
    for (const o of options) {
      const [value, label] = Array.isArray(o) ? o : [o, o];
      const opt = el('option', null, s, label);
      opt.value = value;
    }
    return s;
  }

  // Properties des ausgewählten Objekts oder der neuen-Objekt-Voreinstellungen
  _renderProps() {
    this.propRoot.innerHTML = '';
    const selected = this.selected;
    const def = OBJECT_SCHEMA[selected?.type ?? this.objType];
    if (!def) return;
    const defLabel = t(def.labelKey);
    el('h3', null, this.propRoot, selected
      ? t('editor.selectedHeader', { label: defLabel, id: selected.id })
      : t('editor.newObjects', { label: defLabel }));
    const src = selected ?? this.newObjProps;
    for (const p of def.props) {
      const pLabel = t(p.labelKey);
      let input;
      if (p.type === 'select') {
        input = el('select', null, null);
        for (const o of p.options) { const opt = el('option', null, input, o); opt.value = o; }
        if (src[p.key] !== undefined) {
          if (!p.options.includes(src[p.key])) {
            const option = el('option', null, input, String(src[p.key]));
            option.value = src[p.key];
          }
          input.value = src[p.key];
        }
      } else if (p.type === 'checkbox') {
        input = el('input', null, null);
        input.type = 'checkbox';
        input.checked = !!src[p.key];
      } else if (p.type === 'number') {
        input = el('input', null, null);
        input.type = 'number';
        input.step = 'any';
        if (src[p.key] !== undefined) input.value = src[p.key];
        else input.placeholder = String(p.def);
      } else {
        input = el('input', null, null);
        input.type = 'text';
        if (src[p.key] !== undefined) {
          const value = src[p.key];
          if (Array.isArray(value) && ['targets', 'items', 'path'].includes(p.key)) {
            input.value = value.map((entry) => {
              if (p.key === 'targets') return `${entry.id}:${entry.action}`;
              if (p.key === 'items') return `${entry.item}:${entry.price}`;
              return entry.join(':');
            }).join(', ');
          } else input.value = String(value);
        }
        if (p.placeholder) input.placeholder = p.placeholder;
        if (p.placeholderKey) input.placeholder = t(p.placeholderKey);
      }
      const onEdit = () => {
        const v = this._readProp(p, input);
        if (v === undefined) {
          this.game.ui.toast(t('editor.invalidInput', { label: pLabel }));
          this._renderProps();
          return;
        }
        if (!selected) {
          this.newObjProps[p.key] = v;
          return;
        }
        const updated = { ...selected, [p.key]: v };
        if (v === null) delete updated[p.key];
        if (JSON.stringify(updated) === JSON.stringify(selected)) return;
        if (this.fits(selected) && !this.fits(updated)) {
          this.game.ui.toast(t('editor.outOfBounds'));
          this._renderProps();
          return;
        }
        this._snapshot();
        if (v === null) delete selected[p.key];
        else selected[p.key] = v;
      };
      input.addEventListener('change', onEdit);
      const label = el('label', null, this.propRoot, pLabel);
      if (p.key === 'path' && !selected) label.title = t('editor.prop.pathTitle');
      input.id = `editor-prop-${p.key}`;
      label.htmlFor = input.id;
      this.propRoot.appendChild(input);
    }
  }

  _readProp(p, input) {
    if (p.type === 'checkbox') return input.checked;
    if (p.type === 'number') {
      if (!input.value && !input.validity.badInput) return p.def ?? null;
      const v = Number(input.value);
      return this._validNumber(p, v) ? v : undefined;
    }
    if (['targets', 'items', 'path'].includes(p.key)) {
      if (!input.value.trim()) return null;
      const list = [];
      for (const entry of input.value.split(',')) {
        const pair = entry.split(':').map((part) => part.trim());
        if (pair.length !== 2 || pair.some((part) => !part)) return undefined;
        const [a, b] = pair;
        if (p.key === 'targets') list.push({ id: a, action: b });
        else if (p.key === 'items' && Number.isFinite(Number(b)) && Number(b) >= 0) list.push({ item: a, price: Number(b) });
        else if (p.key === 'path' && pair.every((part) => Number.isFinite(Number(part)))) list.push(pair.map(Number));
        else return undefined;
      }
      return p.key === 'path' && list.length < 2 ? undefined : list;
    }
    return input.value.trim() || null;
  }

  _validNumber(prop, value) {
    const allowZero = prop.allowZero || ['value', 'strength', 'amount'].includes(prop.key);
    return Number.isFinite(value) && (allowZero ? value >= 0 : value > 0);
  }

  _syncToolbar() {
    for (const [ch, btn] of Object.entries(this.tileButtons)) {
      btn.classList.toggle('active', !this._pendingSpecial && !this.panMode && this.mode === 'tile' && this.tileTool === ch && !this.fillMode);
    }
    this.startBtn.classList.toggle('active', this._pendingSpecial === 'S');
    this.goalBtn.classList.toggle('active', this._pendingSpecial === 'Z');
    this.objBtn.classList.toggle('active', !this._pendingSpecial && !this.panMode && this.mode === 'object');
    this.fillBtn.classList.toggle('active', !this._pendingSpecial && !this.panMode && this.fillMode);
    this.panBtn.classList.toggle('active', this.panMode);
    this.panBtn.setAttribute('aria-pressed', String(this.panMode));
    this._syncCursor();
  }

  _syncCursor() {
    const canvas = this.game.renderer.canvas;
    canvas.classList.toggle('editorGrab', this.game.appState === 'editor' && (this.panMode || this.spaceDown));
    canvas.classList.toggle('editorGrabbing', !!this._pan);
  }

  _updateViewport() {
    if (this.bar.classList.contains('hidden')) return;
    const canvas = this.game.renderer.canvas.getBoundingClientRect();
    const top = this.bar.getBoundingClientRect().bottom + 8;
    this.panel.style.top = `${top}px`;
    this.panel.style.maxHeight = `calc(100dvh - ${top + 8}px)`;
    const right = this.panel.getBoundingClientRect().left - 8;
    this.viewport = {
      x: 0, y: top - canvas.top,
      w: Math.max(1, right - canvas.left),
      h: Math.max(1, canvas.bottom - top),
    };
    if (this.overview) this.fitView();
  }

  fitView() {
    if (!this.level || !this.viewport) return;
    const { w, h } = this.viewport;
    const width = this.level.width * TILE, height = this.level.height * TILE;
    this.cam.x = width / 2;
    this.cam.y = height / 2;
    this.cam.zoom = Math.min(1, Math.max(1, w - 24) / width, Math.max(1, h - 24) / height);
    this.overview = true;
  }

  // ---------------- Editor-Zustand ----------------
  enter() {
    if (!this.level) this.newLevel(true);
    this.bar.classList.remove('hidden');
    this.panel.classList.remove('hidden');
    this._updateViewport();
    this._syncToolbar();
    this._bindCanvas();
  }

  exitRequest() {
    this.hide();
    this.game.ui.showMainMenu();
  }

  hide() {
    this._finishGesture();
    this.importRequest = null;
    this.spaceDown = false;
    this.game.renderer.canvas.classList.remove('editorGrab', 'editorGrabbing');
    this._pendingSpecial = null;
    this.bar.classList.add('hidden');
    this.panel.classList.add('hidden');
  }

  newLevel(force) {
    if (!force && this.dirty && !window.confirm(t('editor.discardUnsaved'))) return;
    this.level = {
      id: 'custom1', name: t('editor.defaultLevelName'), theme: 'werkstatt', difficulty: 'mittel',
      width: 40, height: 28, tileSize: TILE,
      tiles: Array.from({ length: 28 }, () => ' '.repeat(40)),
      objects: [],
    };
    this.level.tiles[3] = '   S' + ' '.repeat(36);
    this.level.tiles[24] = ' '.repeat(36) + 'Z   ';
    this._loadData(this.level);
    this.fillMode = false;
    this.setTileTool('.');
    this.game.ui.toast(t('editor.newLevelToast'));
  }

  _syncPanelFromLevel() {
    this.nameInput.value = this.level.name;
    this.idInput.value = this.level.id;
    this.themeInput.value = this.level.theme;
    this.diffInput.value = this.level.difficulty;
    this.musicInput.value = normalizeLevelTrack(this.level.music) || '';
    this.wInput.value = this.level.width;
    this.hInput.value = this.level.height;
  }

  _bindPanelInputs() {
    const apply = () => {
      if (!this.level) return;
      const metadata = {
        name: this.nameInput.value.trim() || t('editor.defaultLevelName'),
        id: this.idInput.value.trim().replace(/[^a-z0-9_-]/gi, '') || 'custom',
        theme: this.themeInput.value,
        difficulty: this.diffInput.value,
      };
      const music = this.musicInput.value || null;
      const musicChanged = music !== (normalizeLevelTrack(this.level.music) || null);
      if (Object.entries(metadata).some(([key, value]) => value !== this.level[key]) || musicChanged) {
        this._snapshot();
        Object.assign(this.level, metadata);
        if (music) this.level.music = music;
        else delete this.level.music;
      }
      this._syncPanelFromLevel();
    };
    for (const input of [this.nameInput, this.idInput, this.themeInput, this.diffInput, this.musicInput]) {
      input.addEventListener('change', apply);
    }
    const resize = () => {
      if (!this.level) return;
      const dimension = (input, current) => input.value
        ? Math.min(Math.max(Math.trunc(Number(input.value)), 1), 120) : current;
      const w = dimension(this.wInput, this.level.width);
      const h = dimension(this.hInput, this.level.height);
      if (w !== this.level.width || h !== this.level.height) {
        this._snapshot();
        const old = this.level.tiles;
        this.level.tiles = Array.from({ length: h }, (_, y) =>
          (old[y] || '').padEnd(w, ' ').slice(0, w));
        this.level.width = w; this.level.height = h;
      }
      this._syncPanelFromLevel();
      if (this.overview) this.fitView();
    };
    this.wInput.addEventListener('change', resize);
    this.hInput.addEventListener('change', resize);
  }

  // ---------------- Undo/Redo ----------------
  _snapshot() {
    this._remember(JSON.stringify(this.level));
  }
  _remember(snapshot) {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack.length = 0;
    this.dirty = true;
  }
  undo() {
    this._finishGesture();
    if (!this.undoStack.length) return;
    const cur = JSON.stringify(this.level);
    this.redoStack.push(cur);
    const snap = JSON.parse(this.undoStack.pop());
    this._applySnapshot(snap);
  }
  redo() {
    this._finishGesture();
    if (!this.redoStack.length) return;
    const cur = JSON.stringify(this.level);
    this.undoStack.push(cur);
    const snap = JSON.parse(this.redoStack.pop());
    this._applySnapshot(snap);
  }
  _applySnapshot(snap) {
    const id = this.selected?.id;
    this.level = snap;
    this.selected = snap.objects.find((o) => o.id === id) ?? null;
    this.dirty = JSON.stringify(snap) !== this.cleanSnapshot;
    this._syncPanelFromLevel();
    this._renderProps();
    if (this.overview) this.fitView();
  }

  // ---------------- Kacheln ----------------
  setTileTool(ch) {
    this.tileTool = ch;
    this.setMode('tile');
  }
  setMode(mode) {
    this.mode = mode;
    this.panMode = false;
    this._pendingSpecial = null;
    if (mode === 'object') this.fillMode = false;
    this._syncToolbar();
  }
  setSpecial(ch, x, y) {
    if (x === undefined) {
      this.panMode = false;
      this._pendingSpecial = ch;
      this._syncToolbar();
      this.game.ui.toast(t('editor.clickPosition', { what: t(ch === 'S' ? 'editor.start' : 'editor.goal') }));
    }
    else this._placeSpecial(ch, x, y);
  }
  _placeSpecial(ch, x, y) {
    const old = this.level.tiles[y]?.[x];
    if (!old) return false;
    if (old === ch) return true;
    if (old === 'S' || old === 'Z') {
      this.game.ui.toast(t('editor.startGoalConflict'));
      return false;
    }
    this._snapshot();
    // nur gleiche Marker entfernen (S und Z koexistieren)
    for (let ty = 0; ty < this.level.height; ty++) {
      let row = this.level.tiles[ty];
      let i;
      while ((i = row.indexOf(ch)) >= 0) {
        row = row.slice(0, i) + '.' + row.slice(i + 1);
      }
      this.level.tiles[ty] = row;
    }
    this.level.tiles[y] = this.level.tiles[y].slice(0, x) + ch + this.level.tiles[y].slice(x + 1);
    return true;
  }

  paintAt(tx, ty, erase) {
    if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return;
    const ch = erase ? ' ' : this.tileTool;
    if ([ch, 'S', 'Z'].includes(this.level.tiles[ty][tx])) return;
    this.level.tiles[ty] = this.level.tiles[ty].slice(0, tx) + ch + this.level.tiles[ty].slice(tx + 1);
  }

  floodFill(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return;
    const from = this.level.tiles[ty][tx];
    const to = this.fillMode ? this.tileTool : ' ';
    if ([to, 'S', 'Z'].includes(from)) return;
    this._snapshot();
    const seen = new Set([tx + ',' + ty]);
    const q = [[tx, ty]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      this.level.tiles[y] = this.level.tiles[y].slice(0, x) + to + this.level.tiles[y].slice(x + 1);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (seen.has(k) || nx < 0 || ny < 0 || nx >= this.level.width || ny >= this.level.height) continue;
        if (this.level.tiles[ny][nx] === from) { seen.add(k); q.push([nx, ny]); }
      }
    }
    this.dirty = true;
  }

  // ---------------- Objekte ----------------
  objectsAt(x, y) {
    return this.level.objects.filter((o) => {
      const rect = objectRect(o);
      return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
    }).reverse();
  }

  fits(o) {
    const { width, height } = this.level;
    const rect = objectRect(o);
    if (o.x < 0 || o.y < 0 || o.x >= width || o.y >= height ||
        rect.x < 0 || rect.y < 0 || rect.x + rect.w > width || rect.y + rect.h > height) return false;
    return !o.path || o.path.every(([x, y]) => {
      if (o.type === 'movingPlatform') {
        return x - rect.w / 2 >= 0 && y - rect.h / 2 >= 0 &&
          x + rect.w / 2 <= width && y + rect.h / 2 <= height;
      }
      return x >= 0 && y >= 0 && x < width && y < height;
    });
  }

  placeObject(tx, ty) {
    const def = OBJECT_SCHEMA[this.objType];
    if (!def) return;
    // eindeutige ID generieren
    let n = 1;
    const prefix = this.objType;
    const usedIds = new Set(this.level.objects.flatMap((o) => [o.id, ...(o.targets ?? []).map((t) => t.id)]));
    while (usedIds.has(prefix + n)) n++;
    const spec = { id: prefix + n, type: this.objType, x: tx, y: ty };
    for (const p of def.props) {
      const v = this.newObjProps[p.key];
      if (v !== undefined && v !== null) spec[p.key] = structuredClone(v);
      else if (p.def !== undefined) spec[p.key] = p.def;
      else if (p.type === 'select') spec[p.key] = p.options[0];
    }
    if (spec.path) {
      const [x0, y0] = spec.path[0];
      spec.path = spec.path.map(([x, y]) => [tx + .5 + x - x0, ty + .5 + y - y0]);
    } else if (this.objType === 'movingPlatform') {
      const y = ty + .5;
      const endY = y + 2 + spec.h / 2 <= this.level.height ? y + 2 : Math.max(spec.h / 2, y - 2);
      spec.path = [[tx + .5, y], [tx + .5, endY]];
    } else if (this.objType === 'tube') {
      const endX = tx + 1 < this.level.width ? tx + 1 : tx - 1;
      spec.path = [[tx + 0.5, ty + 0.5], [endX + 0.5, ty + 0.5]];
    }
    if (!this.fits(spec)) { this.game.ui.toast(t('editor.objectDoesntFit')); return; }
    this._snapshot();
    this.level.objects.push(spec);
    this.selected = this.level.objects[this.level.objects.length - 1];
    this.dirty = true;
    this._renderProps();
  }

  deleteSelected() {
    if (!this.selected) return;
    this._snapshot();
    const i = this.level.objects.indexOf(this.selected);
    if (i >= 0) this.level.objects.splice(i, 1);
    this.selected = null;
    this.dirty = true;
    this._renderProps();
  }

  // ---------------- Speichern / Laden / Export / Import ----------------
  serialize() {
    return structuredClone(this.level);
  }

  _savedList() {
    const data = JSON.parse(localStorage.getItem(SAVE_LIST_KEY) || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(t('editor.invalidList'));
    return Object.assign(Object.create(null), data);
  }

  saveLevel() {
    const data = this.serialize();
    try {
      const list = this._savedList();
      if (Object.hasOwn(list, data.id) && this.savedId !== data.id &&
          !window.confirm(t('editor.overwriteConfirm', { id: data.id }))) return;
      list[data.id] = data;
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(list));
      this.savedId = data.id;
      this.cleanSnapshot = JSON.stringify(data);
      this.dirty = false;
      this.game.ui.toast(t('editor.levelSaved', { name: data.name }));
    } catch (e) {
      this.game.ui.toast(t('editor.saveFailed', { message: e.message }));
    }
  }

  loadSaved() {
    let list;
    try { list = this._savedList(); }
    catch (e) { this.game.ui.toast(t('editor.loadFailed', { message: e.message })); return; }
    const names = Object.keys(list);
    if (!names.length) { this.game.ui.toast(t('editor.noSavedLevels')); return; }
    const name = window.prompt(t('editor.loadPrompt', { names: names.join('\n') }), names[0]);
    if (!name || !Object.hasOwn(list, name)) return;
    const [error] = this._checkStructure(list[name]);
    if (error) { this.game.ui.toast(t('editor.loadFailed', { message: error })); return; }
    if (this.dirty && !window.confirm(t('editor.discardCurrent'))) return;
    this._loadData(list[name]);
    this.savedId = name;
  }

  deleteSaved() {
    let list;
    try { list = this._savedList(); }
    catch (e) { this.game.ui.toast(t('editor.deleteFailed', { message: e.message })); return; }
    const names = Object.keys(list);
    if (!names.length) { this.game.ui.toast(t('editor.noSavedLevels')); return; }
    const name = window.prompt(t('editor.deletePrompt', { names: names.join('\n') }), names[0]);
    if (!name || !Object.hasOwn(list, name)) return;
    if (!window.confirm(t('editor.deleteConfirm', { name }))) return;
    delete list[name];
    try {
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(list));
      if (name === this.savedId) {
        this.savedId = null;
        this.cleanSnapshot = null;
        this.dirty = true;
      }
      this.game.ui.toast(t('editor.levelDeleted'));
    } catch (e) { this.game.ui.toast(t('editor.deleteFailed', { message: e.message })); }
  }

  exportJson() {
    const data = this.serialize();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = data.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.game.ui.toast(t('editor.jsonExported'));
  }

  async importFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    input.value = '';
    const currentLevel = this.level;
    const request = this.importRequest = {};
    try {
      const data = JSON.parse(await file.text());
      if (request !== this.importRequest || currentLevel !== this.level || this.game.appState !== 'editor') return;
      const errs = this._checkStructure(data);
      if (errs.length) { this.game.ui.toast(t('editor.importFailed', { message: errs[0] })); return; }
      if (this.dirty && !window.confirm(t('editor.discardCurrent'))) return;
      this._loadData(data);
      this.cleanSnapshot = null;
      this.dirty = true;
      this.game.ui.toast(t('editor.levelImported', { name: data.name }));
    } catch (e) {
      this.game.ui.toast(t('editor.importFailed', {
        message: e instanceof SyntaxError ? t('editor.invalidJson') : e.message,
      }));
    }
  }

  _checkStructure(data) {
    const errs = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) return [t('editor.notAnObject')];
    const validSize = (n) => Number.isInteger(n) && n > 0 && n <= 120;
    if (!validSize(data.width) || !validSize(data.height)) errs.push(t('editor.sizeRange'));
    if (!Array.isArray(data.tiles) || data.tiles.length !== data.height ||
        data.tiles.some((r) => typeof r !== 'string' || r.length !== data.width)) {
      errs.push(t('editor.tileMismatch'));
    }
    if (data.tileSize !== undefined && data.tileSize !== TILE) errs.push(t('editor.tileSize'));
    const ids = new Set();
    if (!Array.isArray(data.objects)) errs.push(t('editor.objectsMissing'));
    else for (const o of data.objects) {
      if (!o || typeof o.id !== 'string' || !o.id.trim() ||
          typeof o.type !== 'string' || !Object.hasOwn(OBJECT_SCHEMA, o.type)) {
        errs.push(t('editor.invalidObject'));
        continue;
      }
      if (ids.has(o.id)) errs.push(t('editor.duplicateId', { id: o.id }));
      ids.add(o.id);
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) errs.push(t('editor.invalidPosition', { id: o.id }));
      for (const size of ['w', 'h']) {
        if (o[size] !== undefined && (!Number.isFinite(o[size]) || o[size] <= 0)) errs.push(t('editor.invalidSize', { id: o.id }));
      }
      if (o.path !== undefined && (!Array.isArray(o.path) || !o.path.length ||
          o.path.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)))) {
        errs.push(t('editor.invalidPath', { id: o.id }));
      }
      for (const p of OBJECT_SCHEMA[o.type].props) {
        const v = o[p.key];
        if (p.type === 'number' && !['w', 'h'].includes(p.key) && v !== undefined && !this._validNumber(p, v)) {
          errs.push(t('editor.invalidValue', { id: o.id, label: t(p.labelKey) }));
        }
      }
      if (o.targets !== undefined && o.targets !== '' && (!Array.isArray(o.targets) ||
          o.targets.some((tg) => typeof tg?.id !== 'string' || typeof tg.action !== 'string'))) errs.push(t('editor.invalidTargets', { id: o.id }));
      if (o.items !== undefined && o.items !== '' && (!Array.isArray(o.items) ||
          o.items.some((i) => typeof i?.item !== 'string' || !Number.isFinite(i.price) || i.price < 0))) errs.push(t('editor.invalidOffers', { id: o.id }));
      if (o.timed && (!Number.isFinite(o.timed.period) || o.timed.period <= 0 ||
          !Number.isFinite(o.timed.open) || o.timed.open < 0)) errs.push(t('editor.invalidDoorTimer', { id: o.id }));
    }
    return errs;
  }

  _loadData(data) {
    this.level = {
      id: 'custom', name: t('editor.defaultLevelName'), theme: 'werkstatt', difficulty: 'mittel',
      ...structuredClone(data), tileSize: TILE,
    };
    const music = normalizeLevelTrack(this.level.music);
    if (music) this.level.music = music;
    else delete this.level.music;
    // Abweichende Void-Zeichen sind laut Level-Engine ebenfalls leer.
    this.level.tiles = data.tiles.map((row) => row.replace(/[^.#ibxSZ ]/g, ' '));
    for (const o of this.level.objects) {
      // Ältere Editor-Versionen speicherten leere Listen als leeren Text.
      if (o.targets === '') delete o.targets;
      if (o.items === '') delete o.items;
    }
    this.undoStack = []; this.redoStack = [];
    this.selected = null;
    this.savedId = null;
    this._pendingSpecial = null;
    this.cleanSnapshot = JSON.stringify(this.level);
    this.dirty = false;
    this._syncPanelFromLevel();
    this._renderProps();
    this._syncToolbar();
    this.fitView();
  }

  // ---------------- Validieren / Testspielen ----------------
  validate(showOk) {
    const errs = this._checkStructure(this.level);
    const lv = this.level;
    if (errs.length) return this._validationFailed(errs);
    const starts = [], goals = [];
    for (let y = 0; y < lv.height; y++) {
      for (let x = 0; x < lv.width; x++) {
        if (lv.tiles[y][x] === 'S') starts.push([x, y]);
        if (lv.tiles[y][x] === 'Z') goals.push([x, y]);
      }
    }
    if (starts.length !== 1) errs.push(t('editor.needStart'));
    if (goals.length !== 1) errs.push(t('editor.needGoal'));
    const byId = new Map(lv.objects.map((o) => [o.id, o]));
    const openers = new Set();
    for (const o of lv.objects) {
      if (!this.fits(o)) errs.push(t('editor.outOfBounds') + ` (${o.id})`);
      if (o.type === 'tube' && (o.path?.length ?? 0) < 2) errs.push(t('editor.tubePath', { id: o.id }));
      if (Array.isArray(o.items) && o.items.some(({ item }) => !Object.hasOwn(this.game.cfg.items, item))) {
        errs.push(t('editor.unknownShopItem', { id: o.id }));
      }
      for (const tg of (o.targets || [])) {
        const target = byId.get(tg.id);
        if (!target) errs.push(t('editor.targetMissing', { id: o.id, target: tg.id }));
        else if (!Object.hasOwn(TARGET_TYPES, tg.action) || !TARGET_TYPES[tg.action].includes(target.type)) {
          errs.push(t('editor.actionMismatch', { id: o.id, action: tg.action, target: tg.id }));
        } else if (['plate', 'switch'].includes(o.type) && ['open', 'toggle', 'extend'].includes(tg.action)) {
          openers.add(tg.id);
        }
      }
    }
    const warnings = [];
    const keyCounts = new Map();
    for (const o of lv.objects.filter((obj) => obj.type === 'key')) {
      const color = o.color || 'red';
      keyCounts.set(color, (keyCounts.get(color) ?? 0) + 1);
    }
    for (const o of lv.objects) {
      if (o.type === 'door' && !o.timed && !openers.has(o.id)) {
        const color = o.color || 'red';
        const count = keyCounts.get(color) ?? 0;
        if (o.locked || count <= 0) warnings.push(t('editor.warnDoorNoKey', { id: o.id, color: t(`color.${color}`, null, color) }));
        if (!o.locked) keyCounts.set(color, count - 1);
      }
      if (['door', 'polLock'].includes(o.type) && this.fits(o)) {
        const { x, y, w, h } = objectRect(o);
        const touchesWall = lv.tiles.slice(Math.floor(y), Math.ceil(y + h))
          .some((row) => row.slice(Math.floor(x), Math.ceil(x + w)).includes('#'));
        if (touchesWall) warnings.push(t('editor.warnWallTiles', { id: o.id }));
      }
      if (o.type === 'teleporter' && lv.objects.filter((other) =>
        other.type === 'teleporter' && other.net === o.net).length !== 2) warnings.push(t('editor.warnTeleporterPair', { id: o.id }));
    }
    if (errs.length) return this._validationFailed(errs);
    if (showOk) {
      if (!this.hasFloorRoute(starts[0], goals[0])) warnings.push(t('editor.warnNoFloorRoute'));
      if (warnings.length) {
        this.game.ui.toast(t('editor.validationWarning', {
          first: warnings[0],
          more: warnings.length > 1 ? t('editor.validationMore', { count: warnings.length - 1 }) : '',
        }));
        console.warn('Editor-Hinweise:', warnings);
      } else this.game.ui.toast(t('editor.validationOk'));
    }
    return true;
  }

  hasFloorRoute(start, goal) {
    const queue = [start];
    const seen = new Set([start.join(',')]);
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      if (x === goal[0] && y === goal[1]) return true;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const key = `${nx},${ny}`;
        const tile = this.level.tiles[ny]?.[nx];
        if (tile && '.ibSZx'.includes(tile) && !seen.has(key)) {
          seen.add(key);
          queue.push([nx, ny]);
        }
      }
    }
    return false;
  }

  _validationFailed(errors) {
    this.game.ui.toast(t('editor.validationError', {
      first: errors[0],
      more: errors.length > 1 ? t('editor.validationMore', { count: errors.length - 1 }) : '',
    }));
    console.warn('Editor-Validierung:', errors);
    return false;
  }

  testPlay() {
    if (!this.validate(false)) return;
    this.game.testFromEditor(this.serialize());
  }

  // ---------------- Eingabe ----------------
  _bind() {
    // Editor-Shortcuts: Capture-Phase auf window, damit die Spiel-Eingabe
    // (Bubble-Listener) sie nicht mehr sieht.
    window.addEventListener('keydown', (e) => {
      if (this.game.appState !== 'editor') return;
      e.stopPropagation();
      const tag = document.activeElement && document.activeElement.tagName;
      const onControl = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
      if (e.code === 'Space' && !onControl && tag !== 'BUTTON') {
        e.preventDefault();
        this.spaceDown = true;
        this._syncCursor();
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'KeyS') {
          e.preventDefault();
          document.activeElement?.blur();
          this.saveLevel();
          return;
        }
        if (!onControl && (e.code === 'KeyZ' || e.code === 'KeyY')) {
          e.preventDefault();
          if (e.code === 'KeyY' || e.shiftKey) this.redo();
          else this.undo();
          return;
        }
      }
      if (onControl) return;
      switch (e.code) {
        case 'Escape':
          if (this._pendingSpecial) {
            this._pendingSpecial = null;
            this._syncToolbar();
          }
          else this.exitRequest();
          break;
        case 'KeyG': this.showGrid = !this.showGrid; this._syncToolbar(); break;
        case 'KeyT': this.testPlay(); break;
        case 'Delete': case 'Backspace': e.preventDefault(); this.deleteSelected(); break;
      }
    }, true);
    window.addEventListener('keyup', (e) => {
      if (e.code !== 'Space' || !this.spaceDown) return;
      this.spaceDown = false;
      this._syncCursor();
    });
  }

  _finishGesture() {
    if (this.strokeSnapshot && this.strokeSnapshot !== JSON.stringify(this.level)) this._remember(this.strokeSnapshot);
    this.strokeSnapshot = null;
    this._dragObj = null;
    this._painting = null;
    this._pan = null;
    if (this.game?.renderer) this._syncCursor();
  }

  _bindCanvas() {
    if (this._canvasBound) return;
    this._canvasBound = true;
    const canvas = this.game.renderer.canvas;
    const tileAtEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const { x, y, w, h } = this.viewport;
      const px = e.clientX - rect.left - x;
      const py = e.clientY - rect.top - y;
      const wx = (px - w / 2) / this.cam.zoom + this.cam.x;
      const wy = (py - h / 2) / this.cam.zoom + this.cam.y;
      const inside = px >= 0 && py >= 0 && px < w && py < h;
      return { tx: Math.floor(wx / TILE), ty: Math.floor(wy / TILE), wx, wy, inside };
    };

    // Capture-Listener blockieren die Spiel-Eingabe, solange Editor aktiv.
    window.addEventListener('mousedown', (e) => {
      if (this.game.appState !== 'editor' || e.target !== canvas) return;
      e.stopPropagation();
      e.preventDefault();
      document.activeElement?.blur();
      this._finishGesture();
      const { tx, ty, wx, wy, inside } = tileAtEvent(e);
      if (!inside) return;
      if (e.button === 1 || (e.button === 0 && (this.panMode || this.spaceDown))) {
        this._pan = { x: e.clientX, y: e.clientY };
        this._syncCursor();
        return;
      }
      if (this.panMode || this.spaceDown) return;
      if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return;
      if (this._pendingSpecial) {
        if (e.button === 0 && this._placeSpecial(this._pendingSpecial, tx, ty)) {
          this._pendingSpecial = null;
          this._syncToolbar();
        }
        return;
      }
      if (this.mode === 'object') {
        const hits = this.objectsAt(wx / TILE, wy / TILE);
        const hit = e.shiftKey ? hits[(hits.indexOf(this.selected) + 1) % hits.length] : hits[0];
        if (e.button === 2 && hit) {
          this.selected = hit;
          this.deleteSelected();
        } else if (e.button === 0) {
          if (hit && !e.altKey) {
            this.selected = hit;
            this._dragObj = { obj: hit, tx, ty, original: structuredClone(hit) };
            this.strokeSnapshot = JSON.stringify(this.level);
            this._renderProps();
          } else if (!e.shiftKey) this.placeObject(tx, ty);
        }
        return;
      }
      if (this.fillMode && e.button === 0) { this.floodFill(tx, ty); return; }
      if (e.button === 0 || e.button === 2) {
        this.strokeSnapshot = JSON.stringify(this.level);
        this._painting = { tx, ty, erase: e.button === 2 };
        this.paintAt(tx, ty, this._painting.erase);
      }
    }, true);

    window.addEventListener('mousemove', (e) => {
      if (this.game.appState !== 'editor') return;
      if (this._pan) {
        if (e.clientX !== this._pan.x || e.clientY !== this._pan.y) this.overview = false;
        this.cam.x -= (e.clientX - this._pan.x) / this.cam.zoom;
        this.cam.y -= (e.clientY - this._pan.y) / this.cam.zoom;
        this._pan = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this._dragObj) {
        const { tx, ty } = tileAtEvent(e);
        const { obj, original, tx: startX, ty: startY } = this._dragObj;
        const dx = tx - startX, dy = ty - startY;
        const moved = { ...obj, x: original.x + dx, y: original.y + dy };
        if (original.path) moved.path = original.path.map(([x, y]) => [x + dx, y + dy]);
        if (this.fits(moved)) Object.assign(obj, moved);
        return;
      }
      if (this._painting) {
        const { tx, ty, inside } = tileAtEvent(e);
        if (!inside || e.target !== canvas || tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) {
          this._painting.tx = null;
          return;
        }
        const fromX = this._painting.tx ?? tx;
        const fromY = this._painting.tx === null ? ty : this._painting.ty;
        const steps = Math.max(1, Math.abs(tx - fromX), Math.abs(ty - fromY));
        for (let i = 1; i <= steps; i++) {
          this.paintAt(Math.round(fromX + (tx - fromX) * i / steps),
            Math.round(fromY + (ty - fromY) * i / steps), this._painting.erase);
        }
        Object.assign(this._painting, { tx, ty });
      }
    }, true);

    window.addEventListener('mouseup', () => {
      if (this.game.appState === 'editor') this._finishGesture();
    }, true);
    window.addEventListener('blur', () => {
      this.spaceDown = false;
      this._finishGesture();
    });

    canvas.addEventListener('wheel', (e) => {
      if (this.game.appState !== 'editor') return;
      e.preventDefault();
      e.stopPropagation();
      const before = tileAtEvent(e);
      if (!before.inside || !e.deltaY) return;
      const zoom = Math.min(Math.max(this.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), Math.min(0.02, this.cam.zoom)), 2.5);
      if (zoom === this.cam.zoom) return;
      this.overview = false;
      this.cam.zoom = zoom;
      const after = tileAtEvent(e);
      this.cam.x += before.wx - after.wx;
      this.cam.y += before.wy - after.wy;
    }, { capture: true, passive: false });

    canvas.addEventListener('contextmenu', (e) => {
      if (this.game.appState === 'editor') e.preventDefault();
    }, true);
  }

  // ---------------- Rendern ----------------
  render(time) {
    const { ctx, dpr } = this.game.renderer;
    const cam = this.cam;
    const lv = this.level;
    if (!lv || !this.viewport) return;
    const { width: W, height: H } = this.game.renderer.canvas.getBoundingClientRect();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10141c';
    ctx.fillRect(0, 0, W, H);

    const { x, y, w, h } = this.viewport;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    const halfW = w / (2 * cam.zoom), halfH = h / (2 * cam.zoom);
    const x0 = Math.max(0, Math.floor((cam.x - halfW) / TILE) - 1);
    const x1 = Math.min(lv.width - 1, Math.ceil((cam.x + halfW) / TILE) + 1);
    const y0 = Math.max(0, Math.floor((cam.y - halfH) / TILE) - 1);
    const y1 = Math.min(lv.height - 1, Math.ceil((cam.y + halfH) / TILE) + 1);

    // Levelgrenze
    ctx.strokeStyle = 'rgba(120,160,220,.4)';
    ctx.lineWidth = 2 / cam.zoom;
    ctx.strokeRect(-1, -1, lv.width * TILE + 2, lv.height * TILE + 2);

    // Kacheln
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = lv.tiles[ty][tx];
        if (c === ' ') continue;
        const px = tx * TILE, py = ty * TILE;
        if (c === '#') {
          ctx.fillStyle = '#39404e'; ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#2c323e'; ctx.fillRect(px, py + TILE - 8, TILE, 8);
        } else {
          ctx.fillStyle = TILE_COLORS[c] || '#8b95a8';
          ctx.fillRect(px, py, TILE, TILE);
          if (c === 'S' || c === 'Z') {
            ctx.fillStyle = 'rgba(255,255,255,.75)';
            ctx.font = 'bold 30px sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(c === 'S' ? 'S' : 'Z', px + TILE / 2, py + TILE / 2);
          }
        }
        ctx.strokeStyle = 'rgba(0,0,0,.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      }
    }

    // Raster
    if (this.showGrid) {
      ctx.strokeStyle = 'rgba(160,190,230,.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let tx = x0; tx <= x1 + 1; tx++) { ctx.moveTo(tx * TILE, y0 * TILE); ctx.lineTo(tx * TILE, (y1 + 1) * TILE); }
      for (let ty = y0; ty <= y1 + 1; ty++) { ctx.moveTo(x0 * TILE, ty * TILE); ctx.lineTo((x1 + 1) * TILE, ty * TILE); }
      ctx.stroke();
    }

    // Objekte
    for (const o of lv.objects) {
      const rect = objectRect(o);
      const w = rect.w * TILE, h = rect.h * TILE;
      const px = rect.x * TILE, py = rect.y * TILE;
      const color = ['door', 'key'].includes(o.type)
        ? ({ red: '#e87c7c', blue: '#83baff', green: '#7fe87f' })[o.color] || '#e87c7c'
        : OBJ_COLORS[o.type] || '#aaa';
      if (o.path?.length > 1) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 / cam.zoom;
        ctx.beginPath();
        ctx.moveTo(o.path[0][0] * TILE, o.path[0][1] * TILE);
        for (const [x, y] of o.path.slice(1)) ctx.lineTo(x * TILE, y * TILE);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(px + 4, py + 4, w - 8, h - 8);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = o === this.selected ? '#ffffff' : 'rgba(0,0,0,.5)';
      ctx.lineWidth = o === this.selected ? 3 : 1.5;
      ctx.strokeRect(px + 4, py + 4, w - 8, h - 8);
      ctx.fillStyle = '#0b0e14';
      ctx.font = `bold ${Math.min(13, h / 3)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (w >= 40 && h >= 20) ctx.fillText(o.id, px + w / 2, py + h / 2, w - 10);
    }

    ctx.restore();
  }
}
