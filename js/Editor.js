// Editor – integrierter grafischer Leveleditor (Masterprompt §19).
// Nutzt dieselbe Engine: Rendern über game.renderer, Testspielen über
// game.testFromEditor. Eigene Level werden in localStorage gespeichert
// und als JSON exportiert/importiert.
//
// Bedienung:
//   Linke Maustaste: malen / Objekte platzieren und verschieben
//   Rechte Maustaste: radieren / Objekt unter Cursor löschen
//   Mittlere Maustaste: Kamera schieben · Mausrad: Zoom
//   Füllwerkzeug: Klick füllt zusammenhängende Fläche
//   Strg+Z / Strg+Y: Rückgängig / Wiederholen · G: Raster · Entf: Objekt löschen
//   T: Testspielen · Strg+S: Speichern · Esc: Zurück zum Menü

const TILE = 64;
const SAVE_LIST_KEY = 'om-editor-levels';

// properties: Schema für das Eigenschaften-Panel
const OBJECT_SCHEMA = {
  checkpoint: { label: 'Checkpoint', props: [] },
  switch: { label: 'Schalter', props: [
    { key: 'mode', label: 'Modus', type: 'select', options: ['once', 'timed', 'toggle'] },
    { key: 'duration', label: 'Dauer (s)', type: 'number', def: 5 },
    { key: 'targets', label: 'Ziele (id:aktion, …)', type: 'text', def: '',
      placeholder: 'tuer1:open, bruecke1:extend' } ] },
  plate: { label: 'Druckplatte', props: [
    { key: 'w', label: 'Breite (Kacheln)', type: 'number', def: 2 },
    { key: 'h', label: 'Höhe (Kacheln)', type: 'number', def: 2 },
    { key: 'mode', label: 'Modus', type: 'select', options: ['hold', 'toggle'] },
    { key: 'targets', label: 'Ziele (id:aktion, …)', type: 'text', def: '',
      placeholder: 'tuer1:open' } ] },
  door: { label: 'Tür', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 2 },
    { key: 'h', label: 'Höhe', type: 'number', def: 1 },
    { key: 'color', label: 'Farbe', type: 'select', options: ['red', 'blue', 'green'] },
    { key: 'locked', label: 'Nur per Schalter/Platte', type: 'checkbox', def: false } ] },
  polLock: { label: 'Polaritätsschloss', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 2 },
    { key: 'h', label: 'Höhe', type: 'number', def: 1 },
    { key: 'require', label: 'Polarität', type: 'select', options: ['pos', 'neg'] } ] },
  key: { label: 'Schlüssel', props: [
    { key: 'color', label: 'Farbe', type: 'select', options: ['red', 'blue', 'green'] } ] },
  chip: { label: 'Chip', props: [
    { key: 'value', label: 'Wert', type: 'number', def: 5 } ] },
  energyOrb: { label: 'Energie-Orb', props: [
    { key: 'amount', label: 'Menge', type: 'number', def: 30 } ] },
  shop: { label: 'Shop', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 2 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 },
    { key: 'items', label: 'Angebote (item:preis, …)', type: 'text', def: '',
      placeholder: 'haftreifen:15, sprengladung:20' } ] },
  spikes: { label: 'Stacheln', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 2 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 } ] },
  acid: { label: 'Säure', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 3 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 } ] },
  barrier: { label: 'Impulsbarriere', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 1 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 },
    { key: 'period', label: 'Periode (s)', type: 'number', def: 3 },
    { key: 'open', label: 'Offen (s)', type: 'number', def: 1.4 } ] },
  fan: { label: 'Ventilator', props: [
    { key: 'dir', label: 'Richtung', type: 'select', options: ['up', 'down', 'left', 'right'] },
    { key: 'range', label: 'Reichweite', type: 'number', def: 3 },
    { key: 'strength', label: 'Stärke', type: 'number', def: 1200 } ] },
  conveyor: { label: 'Förderband', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 4 },
    { key: 'h', label: 'Höhe', type: 'number', def: 1 },
    { key: 'dir', label: 'Richtung', type: 'select', options: ['right', 'left', 'up', 'down'] },
    { key: 'strength', label: 'Stärke', type: 'number', def: 700 },
    { key: 'reverse', label: 'Rückwärts', type: 'checkbox', def: false } ] },
  magnet: { label: 'Magnet', props: [
    { key: 'mode', label: 'Modus', type: 'select', options: ['pull', 'push', 'field'] },
    { key: 'polarity', label: 'Polarität', type: 'select', options: ['pos', 'neg'] },
    { key: 'strength', label: 'Stärke', type: 'number', def: 2200 },
    { key: 'range', label: 'Reichweite', type: 'number', def: 6 } ] },
  fragile: { label: 'Zerbrechlicher Boden', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 3 },
    { key: 'h', label: 'Höhe', type: 'number', def: 3 },
    { key: 'steps', label: 'Tritte bis Bruch', type: 'number', def: 1 } ] },
  bridge: { label: 'Ausfahrbrücke', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 3 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 } ] },
  movingPlatform: { label: 'Movende Plattform', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 3 },
    { key: 'h', label: 'Höhe', type: 'number', def: 2 },
    { key: 'speed', label: 'Geschwindigkeit', type: 'number', def: 80 },
    { key: 'x2', label: 'Zielpunkt X', type: 'number', def: 0 },
    { key: 'y2', label: 'Zielpunkt Y', type: 'number', def: 4 } ] },
  teleporter: { label: 'Teleporter', props: [
    { key: 'net', label: 'Netzwerk-Name', type: 'text', def: 'a' } ] },
  crate: { label: 'Kiste', props: [
    { key: 'size', label: 'Größe (px)', type: 'number', def: 40 } ] },
  ball: { label: 'Metallkugel', props: [
    { key: 'radius', label: 'Radius (px)', type: 'number', def: 18 } ] },
  oneway: { label: 'Einbahn', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 1 },
    { key: 'h', label: 'Höhe', type: 'number', def: 3 },
    { key: 'dir', label: 'Durchlass-Richtung', type: 'select', options: ['right', 'left', 'up', 'down'] } ] },
  bomb: { label: 'Sprengladung', props: [
    { key: 'radius', label: 'Wirkradius (px)', type: 'number', def: 120 } ] },
  destructible: { label: 'Zerstörbare Wand', props: [
    { key: 'w', label: 'Breite', type: 'number', def: 1 },
    { key: 'h', label: 'Höhe', type: 'number', def: 3 } ] },
};

const OBJ_COLORS = {
  checkpoint: '#7fe8a0', switch: '#ffd27f', plate: '#ffd27f', door: '#c85050',
  polLock: '#b07fe8', key: '#7fe87f', chip: '#ffd27f', energyOrb: '#7fe8a0',
  shop: '#ffd27f', spikes: '#e06060', acid: '#78dc50', barrier: '#ff7850',
  fan: '#8ad0ff', conveyor: '#e8b060', magnet: '#6fb8ff', fragile: '#c8b080',
  bridge: '#9fe8ff', movingPlatform: '#8a93a8', teleporter: '#9fe8ff',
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

export class Editor {
  constructor(game) {
    this.game = game;
    this.cam = { x: 400, y: 300, zoom: 0.8 };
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
    const b = (label, fn, title) => {
      const btn = el('button', null, this.bar, label);
      if (title) btn.title = title;
      btn.addEventListener('click', fn);
      return btn;
    };
    this.tileButtons = {};
    for (const [ch, name] of [[' ', 'Radieren'], ['#', 'Wand'], ['.', 'Boden'],
      ['i', 'Eis'], ['b', 'Steg'], ['x', 'Zerstörbar']]) {
      const btn = b(name, () => this.setTileTool(ch), `Kachel: ${name}`);
      this.tileButtons[ch] = btn;
    }
    el('span', 'sep', this.bar);
    this.startBtn = b('Start setzen', () => this.setSpecial('S'), 'Startpunkt (S) festlegen');
    this.goalBtn = b('Ziel setzen', () => this.setSpecial('Z'), 'Zielpunkt (Z) festlegen');
    el('span', 'sep', this.bar);
    this.objBtn = b('Objekt-Modus', () => this.setMode('object'),
      'Objekte platzieren (Shift+Klick auf Objekt wählt es, Ziehen verschiebt)');
    this.fillBtn = b('Füllen', () => { this.fillMode = !this.fillMode; this._syncToolbar(); },
      'Klick füllt zusammenhängende Fläche mit gewähltem Boden');
    el('span', 'sep', this.bar);
    b('Undo (Strg+Z)', () => this.undo(), 'Rückgängig');
    b('Redo (Strg+Y)', () => this.redo(), 'Wiederholen');
    b('Raster (G)', () => { this.showGrid = !this.showGrid; this._syncToolbar(); },
      'Raster ein/ausblenden');
    el('span', 'sep', this.bar);
    b('Neu', () => this.newLevel());
    b('Speichern (Strg+S)', () => this.saveLevel());
    b('Laden', () => this.loadSaved());
    b('Löschen', () => this.deleteSaved());
    el('span', 'sep', this.bar);
    b('Validieren', () => this.validate(true));
    b('Testspielen (T)', () => this.testPlay(), 'Level direkt mit der Engine spielen');
    b('JSON export', () => this.exportJson());
    b('JSON import', () => this.importPicker.click());
    el('span', 'sep', this.bar);
    b('Menü (Esc)', () => this.exitRequest(), 'Zurück zum Hauptmenü');

    // Eigenschaften-Panel
    this.panel = el('div', 'editorPanel hidden', document.body);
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
    el('h3', null, this.panel, 'Leveldaten');
    const addRow = (label, input) => {
      el('label', null, this.panel, label);
      this.panel.appendChild(input);
      return input;
    };
    this.nameInput = addRow('Name', el('input', null, this.panel));
    this.idInput = addRow('ID (für Bestzeiten)', el('input', null, this.panel));
    this.themeInput = addRow('Thema', this._select(['werkstatt', 'frost', 'wind', 'magnet', 'garten', 'kern']));
    this.diffInput = addRow('Schwierigkeit', this._select(['leicht', 'mittel', 'schwer']));
    const sizeRow = el('div', null, this.panel);
    sizeRow.style.display = 'flex'; sizeRow.style.gap = '8px';
    el('label', null, sizeRow, 'Breite');
    el('label', null, sizeRow, 'Höhe');
    this.wInput = el('input', null, sizeRow); this.wInput.type = 'number'; this.wInput.min = 10; this.wInput.max = 120;
    this.hInput = el('input', null, sizeRow); this.hInput.type = 'number'; this.hInput.min = 10; this.hInput.max = 120;
    el('label', null, this.panel, 'Objekt-Typ');
    this.objSelect = el('select', null, this.panel);
    for (const [type, def] of Object.entries(OBJECT_SCHEMA)) {
      const opt = el('option', null, this.objSelect, def.label);
      opt.value = type;
    }
    this.objSelect.addEventListener('change', () => {
      this.objType = this.objSelect.value;
      this.newObjProps = {};
      this.selected = null;
      this._renderProps();
      this._syncToolbar();
    });
    this.propRoot = el('div', null, this.panel);
    const info = el('p', null, this.panel,
      'Tipp: Schalter/Platten verbinden Ziele über „id:aktion“ (z.B. tuer1:open). ' +
      'Objekte im Objekt-Modus mit gedrückter Umschalttaste wählen und ziehen.');
    info.style.opacity = '.55';
    info.style.fontSize = '11px';
    this._renderProps();
  }

  _select(options) {
    const s = el('select', null, null);
    for (const o of options) { const opt = el('option', null, s, o); opt.value = o; }
    return s;
  }

  // Properties des ausgewählten Objekts oder der neuen-Objekt-Voreinstellungen
  _renderProps() {
    this.propRoot.innerHTML = '';
    const def = OBJECT_SCHEMA[this.objType];
    if (!def) return;
    const src = this.selected ? this.selected.spec : this.newObjProps;
    for (const p of def.props) {
      let input;
      if (p.type === 'select') {
        input = el('select', null, null);
        for (const o of p.options) { const opt = el('option', null, input, o); opt.value = o; }
        if (src[p.key] !== undefined) input.value = src[p.key];
      } else if (p.type === 'checkbox') {
        input = el('input', null, null);
        input.type = 'checkbox';
        input.checked = !!src[p.key];
      } else if (p.type === 'number') {
        input = el('input', null, null);
        input.type = 'number';
        if (src[p.key] !== undefined) input.value = src[p.key];
        else input.placeholder = String(p.def);
      } else {
        input = el('input', null, null);
        if (src[p.key] !== undefined) {
          input.value = typeof src[p.key] === 'string' ? src[p.key]
            : src[p.key].map((t) => t.id + ':' + t.action).join(', ');
        }
        if (p.placeholder) input.placeholder = p.placeholder;
      }
      const onEdit = () => {
        if (!this.selected) {
          this.newObjProps[p.key] = this._readProp(p, input);
          return;
        }
        this._snapshot();
        const v = this._readProp(p, input);
        if (v === null) delete this.selected.spec[p.key];
        else this.selected.spec[p.key] = v;
        this.dirty = true;
      };
      input.addEventListener('change', onEdit);
      el('label', null, this.propRoot, p.label);
      this.propRoot.appendChild(input);
    }
  }

  _readProp(p, input) {
    if (p.type === 'checkbox') return input.checked || null;
    if (p.type === 'number') {
      const v = parseFloat(input.value);
      if (Number.isNaN(v)) return p.def !== undefined ? p.def : null;
      return v;
    }
    if (p.key === 'targets') {
      const list = input.value.split(',').map((s) => s.trim()).filter(Boolean)
        .map((s) => {
          const [id, action] = s.split(':').map((x) => x.trim());
          return id && action ? { id, action } : null;
        }).filter(Boolean);
      return list.length ? list : null;
    }
    if (p.key === 'items') {
      const list = input.value.split(',').map((s) => s.trim()).filter(Boolean)
        .map((s) => {
          const [item, price] = s.split(':').map((x) => x.trim());
          return item && price && !Number.isNaN(parseFloat(price))
            ? { item, price: parseFloat(price) } : null;
        }).filter(Boolean);
      return list.length ? list : null;
    }
    return input.value.trim() || null;
  }

  _syncToolbar() {
    for (const [ch, btn] of Object.entries(this.tileButtons)) {
      btn.classList.toggle('active', this.mode === 'tile' && this.tileTool === ch && !this.fillMode);
    }
    this.objBtn.classList.toggle('active', this.mode === 'object');
    this.fillBtn.classList.toggle('active', this.fillMode);
  }

  // ---------------- Editor-Zustand ----------------
  enter() {
    if (!this.level) this.newLevel(true);
    this.bar.classList.remove('hidden');
    this.panel.classList.remove('hidden');
    this._syncToolbar();
    this._bindCanvas();
  }

  exitRequest() {
    if (this.dirty && !window.confirm('Ungespeicherte Änderungen am Level verwerfen?')) return;
    this.bar.classList.add('hidden');
    this.panel.classList.add('hidden');
    this.game.ui.showMainMenu();
  }

  newLevel(force) {
    if (!force && this.dirty && !window.confirm('Aktuelles Level verwerfen?')) return;
    this.level = {
      id: 'custom1', name: 'Eigenes Level', theme: 'werkstatt', difficulty: 'mittel',
      width: 40, height: 28, tileSize: TILE,
      tiles: Array.from({ length: 28 }, () => ' '.repeat(40)),
      objects: [],
    };
    this._placeSpecial('S', 3, 3);
    this._placeSpecial('Z', 36, 24);
    this.undoStack = []; this.redoStack = [];
    this.selected = null;
    this.dirty = false;
    this._syncPanelFromLevel();
    this.game.ui.toast('Neues Level (40×28) – Boden mit linker Maustaste malen');
  }

  _syncPanelFromLevel() {
    this.nameInput.value = this.level.name;
    this.idInput.value = this.level.id;
    this.themeInput.value = this.level.theme;
    this.diffInput.value = this.level.difficulty;
    this.wInput.value = this.level.width;
    this.hInput.value = this.level.height;
  }

  _bindPanelInputs() {
    const apply = () => {
      if (!this.level) return;
      this.level.name = this.nameInput.value.trim() || 'Eigenes Level';
      this.level.id = (this.idInput.value.trim() || 'custom').replace(/[^a-z0-9_-]/gi, '');
      this.level.theme = this.themeInput.value;
      this.level.difficulty = this.diffInput.value;
      this.dirty = true;
    };
    for (const input of [this.nameInput, this.idInput, this.themeInput, this.diffInput]) {
      input.addEventListener('change', apply);
    }
    const resize = () => {
      if (!this.level) return;
      const w = Math.min(Math.max(parseInt(this.wInput.value, 10) || 40, 10), 120);
      const h = Math.min(Math.max(parseInt(this.hInput.value, 10) || 28, 10), 120);
      if (w === this.level.width && h === this.level.height) return;
      this._snapshot();
      const old = this.level.tiles;
      this.level.tiles = Array.from({ length: h }, (_, y) =>
        (old[y] || '').padEnd(w, ' ').slice(0, w));
      this.level.width = w; this.level.height = h;
      this.dirty = true;
    };
    this.wInput.addEventListener('change', resize);
    this.hInput.addEventListener('change', resize);
  }

  // ---------------- Undo/Redo ----------------
  _snapshot() {
    this.undoStack.push(JSON.stringify({ tiles: this.level.tiles, objects: this.level.objects }));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack.length = 0;
    this.dirty = true;
  }
  undo() {
    if (!this.undoStack.length) return;
    const cur = JSON.stringify({ tiles: this.level.tiles, objects: this.level.objects });
    this.redoStack.push(cur);
    const snap = JSON.parse(this.undoStack.pop());
    this._applySnapshot(snap);
  }
  redo() {
    if (!this.redoStack.length) return;
    const cur = JSON.stringify({ tiles: this.level.tiles, objects: this.level.objects });
    this.undoStack.push(cur);
    const snap = JSON.parse(this.redoStack.pop());
    this._applySnapshot(snap);
  }
  _applySnapshot(snap) {
    this.level.tiles = snap.tiles;
    this.level.objects = snap.objects;
    this.selected = null;
    this.dirty = true;
    this._renderProps();
  }

  // ---------------- Kacheln ----------------
  setTileTool(ch) {
    this.tileTool = ch;
    this.mode = 'tile';
    this._syncToolbar();
  }
  setMode(mode) {
    this.mode = mode;
    if (mode === 'object') this.fillMode = false;
    this._syncToolbar();
  }
  setSpecial(ch, x, y) {
    if (x === undefined) { this._pendingSpecial = ch; this.game.ui.toast(`Klicke die ${ch === 'S' ? 'Start' : 'Ziel'}-Position`); }
    else this._placeSpecial(ch, x, y);
  }
  _placeSpecial(ch, x, y) {
    this._snapshot();
    // nur gleiche Marker entfernen (S und Z koexistieren)
    for (let ty = 0; ty < this.level.height; ty++) {
      let row = this.level.tiles[ty];
      let i;
      while ((i = row.indexOf(ch)) >= 0) {
        row = row.slice(0, i) + ' ' + row.slice(i + 1);
      }
      this.level.tiles[ty] = row;
    }
    this.level.tiles[y] = this.level.tiles[y].slice(0, x) + ch + this.level.tiles[y].slice(x + 1);
    this.dirty = true;
  }

  paintAt(tx, ty, erase) {
    if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return;
    if (this._pendingSpecial) {
      const s = this._pendingSpecial;
      this._pendingSpecial = null;
      this._placeSpecial(s, tx, ty);
      return;
    }
    const ch = erase ? ' ' : this.tileTool;
    if (this.level.tiles[ty][tx] === ch) return;
    this.level.tiles[ty] = this.level.tiles[ty].slice(0, tx) + ch + this.level.tiles[ty].slice(tx + 1);
    this.dirty = true;
  }

  floodFill(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return;
    const from = this.level.tiles[ty][tx];
    const to = this.fillMode ? this.tileTool : ' ';
    if (from === to) return;
    this._snapshot();
    const seen = new Set([tx + ',' + ty]);
    const q = [[tx, ty]];
    while (q.length) {
      const [x, y] = q.shift();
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
  objectAt(tx, ty) {
    for (const o of this.level.objects) {
      const w = o.spec.w || 1, h = o.spec.h || 1;
      if (tx >= o.spec.x && tx < o.spec.x + w && ty >= o.spec.y && ty < o.spec.y + h) return o;
    }
    return null;
  }

  placeObject(tx, ty) {
    const def = OBJECT_SCHEMA[this.objType];
    if (!def) return;
    // eindeutige ID generieren
    let n = 1;
    const prefix = this.objType.replace(/[^a-z]/g, '').slice(0, 4);
    while (this.level.objects.some((o) => o.id === prefix + n)) n++;
    const spec = { id: prefix + n, type: this.objType, x: tx, y: ty };
    for (const p of def.props) {
      const v = this.newObjProps[p.key];
      if (v !== undefined && v !== null) spec[p.key] = v;
      else if (p.def !== undefined) spec[p.key] = p.def;
    }
    if (this.objType === 'movingPlatform') {
      spec.path = [[tx, ty], [tx + (spec.x2 || 0), ty + (spec.y2 || 0)]];
      delete spec.x2; delete spec.y2;
    }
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
    return {
      id: this.level.id, name: this.level.name, theme: this.level.theme,
      difficulty: this.level.difficulty, width: this.level.width,
      height: this.level.height, tileSize: TILE,
      tiles: this.level.tiles.slice(), objects: this.level.objects.map((o) => JSON.parse(JSON.stringify(o))),
    };
  }

  _savedList() {
    try { return JSON.parse(localStorage.getItem(SAVE_LIST_KEY) || '{}'); }
    catch { return {}; }
  }

  saveLevel() {
    const data = this.serialize();
    const list = this._savedList();
    list[data.id] = data;
    try {
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(list));
      this.dirty = false;
      this.game.ui.toast(`Level „${data.name}“ gespeichert`);
    } catch (e) {
      this.game.ui.toast('Speichern fehlgeschlagen: ' + e.message);
    }
  }

  loadSaved() {
    const list = this._savedList();
    const names = Object.keys(list);
    if (!names.length) { this.game.ui.toast('Keine gespeicherten Level vorhanden'); return; }
    const name = window.prompt('Gespeicherte Level:\n' + names.join('\n') + '\n\nName zum Laden:', names[0]);
    if (!name || !list[name]) return;
    if (this.dirty && !window.confirm('Aktuelles (ungespeichertes) Level verwerfen?')) return;
    this._loadData(list[name]);
  }

  deleteSaved() {
    const list = this._savedList();
    const names = Object.keys(list);
    if (!names.length) { this.game.ui.toast('Keine gespeicherten Level vorhanden'); return; }
    const name = window.prompt('Welches Level löschen?\n' + names.join('\n'), names[0]);
    if (!name || !list[name]) return;
    if (!window.confirm(`Level „${name}“ wirklich löschen?`)) return;
    delete list[name];
    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(list));
    this.game.ui.toast('Level gelöscht');
  }

  exportJson() {
    const data = this.serialize();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = data.id + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    this.game.ui.toast('JSON exportiert');
  }

  importFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    file.text().then((text) => {
      let data;
      try { data = JSON.parse(text); }
      catch { this.game.ui.toast('Import fehlgeschlagen: ungültiges JSON'); return; }
      const errs = this._checkStructure(data);
      if (errs.length) { this.game.ui.toast('Import fehlgeschlagen: ' + errs[0]); return; }
      if (this.dirty && !window.confirm('Aktuelles (ungespeichertes) Level verwerfen?')) return;
      this._loadData(data);
      this.game.ui.toast(`Level „${data.name}“ importiert`);
    });
    input.value = '';
  }

  _checkStructure(data) {
    const errs = [];
    if (!data || typeof data !== 'object') return ['keine Objekt-Struktur'];
    if (!Array.isArray(data.tiles) || !data.tiles.length) errs.push('keine tiles');
    if (!Number.isInteger(data.width) || !Number.isInteger(data.height)) errs.push('width/height fehlen');
    if (data.tiles && (data.tiles.length !== data.height ||
        data.tiles.some((r) => typeof r !== 'string' || r.length !== data.width))) {
      errs.push('tile-Matrix passt nicht zu width/height');
    }
    if (!Array.isArray(data.objects)) errs.push('objects fehlt');
    else for (const o of data.objects) {
      if (!o.id || !o.type || !OBJECT_SCHEMA[o.type]) errs.push(`unbekanntes Objekt: ${o.type || o.id}`);
    }
    return errs;
  }

  _loadData(data) {
    this.level = {
      id: data.id, name: data.name, theme: data.theme || 'werkstatt',
      difficulty: data.difficulty || 'mittel', width: data.width, height: data.height,
      tileSize: TILE, tiles: data.tiles.slice(),
      objects: data.objects.map((o) => JSON.parse(JSON.stringify(o))),
    };
    this.undoStack = []; this.redoStack = [];
    this.selected = null;
    this.dirty = false;
    this._syncPanelFromLevel();
    this._renderProps();
    this.cam.x = this.level.width * TILE / 2;
    this.cam.y = this.level.height * TILE / 2;
  }

  // ---------------- Validieren / Testspielen ----------------
  validate(showOk) {
    const errs = this._checkStructure(this.level);
    const lv = this.level;
    let start = null, goal = null;
    for (let y = 0; y < lv.height; y++) {
      for (let x = 0; x < lv.width; x++) {
        if (lv.tiles[y][x] === 'S') start = [x, y];
        if (lv.tiles[y][x] === 'Z') goal = [x, y];
      }
    }
    if (!start) errs.push('kein Start (S) gesetzt');
    if (!goal) errs.push('kein Ziel (Z) gesetzt');
    if (start && goal) {
      // BFS: Felder + Mechanik-Felder (Brücken, zerbrechlich, Plattform, Schutz)
      const extra = new Set();
      const addRect = (x1, y1, x2, y2) => {
        for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) extra.add(x + ',' + y);
      };
      for (const o of lv.objects) {
        if (o.type === 'bridge' || o.type === 'fragile' || o.type === 'destructible') {
          addRect(o.x, o.y, o.x + (o.w || 1) - 1, o.y + (o.h || 1) - 1);
        } else if (o.type === 'movingPlatform' && Array.isArray(o.path)) {
          let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
          for (const [px, py] of o.path) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
          addRect(x1 - 1, y1 - 1, x2 + 1, y2 + 1);
        } else if (o.protect) addRect(o.protect[0], o.protect[1], o.protect[2], o.protect[3]);
      }
      const FLOOR = new Set(['.', 'i', 'b', 'S', 'Z', 'x']);
      const seen = new Set([start.join(',')]);
      const q = [start];
      let found = false;
      while (q.length) {
        const [x, y] = q.shift();
        if (x === goal[0] && y === goal[1]) { found = true; break; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (seen.has(k) || nx < 0 || ny < 0 || nx >= lv.width || ny >= lv.height) continue;
          const c = lv.tiles[ny][nx];
          if (FLOOR.has(c) || extra.has(k)) { seen.add(k); q.push([nx, ny]); }
        }
      }
      if (!found) errs.push('Ziel vom Start aus nicht erreichbar');
    }
    // Objekt-Referenzen
    const ids = new Set(lv.objects.map((o) => o.id));
    for (const o of lv.objects) {
      for (const t of (o.targets || [])) {
        if (!ids.has(t.id)) errs.push(`${o.id}: Ziel „${t.id}“ existiert nicht`);
      }
    }
    const keyColors = new Set(lv.objects.filter((o) => o.type === 'key').map((o) => o.color));
    const doorColors = new Set(lv.objects.filter((o) => o.type === 'door' && !o.locked).map((o) => o.color));
    for (const c of keyColors) if (!doorColors.has(c)) errs.push(`Schlüsselfarbe ${c} ohne Tür`);
    for (const c of doorColors) if (!keyColors.has(c)) errs.push(`Türfarbe ${c} ohne Schlüssel`);
    for (const o of lv.objects) {
      if (o.type === 'door' && o.locked) {
        const opener = lv.objects.find((p) => (p.type === 'plate' || p.type === 'switch') &&
          (p.targets || []).some((t) => t.id === o.id));
        if (!opener) errs.push(`verschlossene Tür ${o.id} ohne Auslöser`);
      }
    }
    if (errs.length) {
      this.game.ui.toast('Fehler: ' + errs[0] + (errs.length > 1 ? ` (+${errs.length - 1} weitere)` : ''));
      console.warn('Editor-Validierung:', errs);
      return false;
    }
    if (showOk) this.game.ui.toast('Level valide ✔');
    return true;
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
      const tag = document.activeElement && document.activeElement.tagName;
      const onControl = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'KeyZ') { e.preventDefault(); e.stopPropagation(); this.undo(); return; }
        if (e.code === 'KeyY' || (e.shiftKey && e.code === 'KeyZ')) { e.preventDefault(); e.stopPropagation(); this.redo(); return; }
        if (e.code === 'KeyS') { e.preventDefault(); e.stopPropagation(); this.saveLevel(); return; }
      }
      if (onControl) return;
      switch (e.code) {
        case 'KeyG': e.stopPropagation(); this.showGrid = !this.showGrid; this._syncToolbar(); break;
        case 'KeyT': e.stopPropagation(); this.testPlay(); break;
        case 'Delete': case 'Backspace': e.stopPropagation(); this.deleteSelected(); break;
      }
    }, true);

    // Escape läuft über die Game-Steuerung (onEscape -> exitRequest).
  }

  _bindCanvas() {
    if (this._canvasBound) return;
    this._canvasBound = true;
    const canvas = this.game.renderer.canvas;
    const tileAtEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) - window.innerWidth / 2;
      const py = (e.clientY - rect.top) - window.innerHeight / 2;
      const wx = px / this.cam.zoom + this.cam.x;
      const wy = py / this.cam.zoom + this.cam.y;
      return { tx: Math.floor(wx / TILE), ty: Math.floor(wy / TILE), wx, wy };
    };

    // Capture-Listener blockieren die Spiel-Eingabe, solange Editor aktiv.
    window.addEventListener('mousedown', (e) => {
      if (this.game.appState !== 'editor') return;
      if (!this.bar.contains(e.target) && !this.panel.contains(e.target)) {
        e.stopPropagation();
        e.preventDefault();
        const { tx, ty } = tileAtEvent(e);
        if (e.button === 1) { this._pan = { x: e.clientX, y: e.clientY }; return; }
        if (this.mode === 'object') {
          if (e.shiftKey) {
            const o = this.objectAt(tx, ty);
            if (o) {
              this.selected = o;
              this._dragObj = { obj: o, dx: o.spec.x - tx, dy: o.spec.y - ty };
              this._snapshot();
              this._renderProps();
            }
            return;
          }
          if (e.button === 0) {
            const hit = this.objectAt(tx, ty);
            if (hit) { this.selected = hit; this._renderProps(); }
            else this.placeObject(tx, ty);
          } else if (e.button === 2) {
            const hit = this.objectAt(tx, ty);
            if (hit) { this.selected = hit; this.deleteSelected(); }
          }
          return;
        }
        // Kachel-Modus
        if (this.fillMode && e.button === 0) { this.floodFill(tx, ty); return; }
        if (this._pendingSpecial) { this.paintAt(tx, ty, false); return; }
        if (e.button === 0 || e.button === 2) {
          this.strokeSnapshot = JSON.stringify({ tiles: this.level.tiles, objects: this.level.objects });
          this._painting = true;
          this._paintErase = e.button === 2;
          this.paintAt(tx, ty, this._paintErase);
        }
      }
    }, true);

    window.addEventListener('mousemove', (e) => {
      if (this.game.appState !== 'editor') return;
      if (this._pan) {
        this.cam.x -= (e.clientX - this._pan.x) / this.cam.zoom;
        this.cam.y -= (e.clientY - this._pan.y) / this.cam.zoom;
        this._pan = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this._dragObj) {
        const { tx, ty } = tileAtEvent(e);
        const nx = tx + this._dragObj.dx, ny = ty + this._dragObj.dy;
        this._dragObj.obj.spec.x = Math.min(Math.max(nx, 0), this.level.width - 1);
        this._dragObj.obj.spec.y = Math.min(Math.max(ny, 0), this.level.height - 1);
        this.dirty = true;
        return;
      }
      if (this._painting) {
        const { tx, ty } = tileAtEvent(e);
        this.paintAt(tx, ty, this._paintErase);
      }
    }, true);

    window.addEventListener('mouseup', (e) => {
      if (this.game.appState !== 'editor') return;
      if (e.button === 1) this._pan = null;
      if (this._dragObj) this._dragObj = null;
      if (this._painting) {
        this._painting = false;
        if (this.strokeSnapshot) {
          this.undoStack.push(this.strokeSnapshot);
          if (this.undoStack.length > 60) this.undoStack.shift();
          this.redoStack.length = 0;
          this.strokeSnapshot = null;
          this.dirty = true;
        }
      }
    }, true);

    canvas.addEventListener('wheel', (e) => {
      if (this.game.appState !== 'editor') return;
      e.preventDefault();
      e.stopPropagation();
      this.cam.zoom = Math.min(Math.max(this.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.25), 2.5);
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
    if (!lv) return;
    const W = window.innerWidth, H = window.innerHeight;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10141c';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    const halfW = W / (2 * cam.zoom), halfH = H / (2 * cam.zoom);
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
      const w = (o.w || 1) * TILE, h = (o.h || 1) * TILE;
      const px = o.x * TILE, py = o.y * TILE;
      const color = OBJ_COLORS[o.type] || '#aaa';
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
      const label = (OBJECT_SCHEMA[o.type] || { label: o.type }).label;
      if (w >= 40 && h >= 20) ctx.fillText(label.slice(0, Math.floor(w / 8)), px + w / 2, py + h / 2);
    }

    ctx.restore();
  }
}