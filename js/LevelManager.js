// LevelManager – lädt externe JSON-Level und stellt die Welt-API bereit.
// Tile-Zeichen: '#' Wand, '.' Boden, 'i' Eis, 'b' Steg/Brücke, 'S' Start, 'Z' Ziel,
// 'x' beschädigte Wand (zerstörbar), jedes andere Zeichen ist Abgrund/VOID.
// dynamische Böden (Brücken, Plattformen, zerbrechliche Platten, Brückenmodule)
// werden über die Objekt-Abfrage mitberücksichtigt.

import { WorldObjects } from './Objects.js';
import { wallRectsAround } from './Collision.js';
import { fetchPreloaded } from './Preloader.js';
import { LEVEL_FILES, campaignId } from './Config.js';
import { levelErrors } from './LevelSchema.js';

const FLOOR_LIKE = new Set(['.', 'i', 'b', 'S', 'Z']);

export class LevelManager {
  constructor(cfg) {
    this.cfg = cfg;
    this.level = null;
    this.grid = [];
    this.width = 0;
    this.height = 0;
    this.objects = null;
    this.placedTiles = new Set(); // Brückenmodul: "tx,ty" -> temporärer Boden
  }

  async fetchLevel(url) {
    // Eingebaute Level kommen aus dem Splash-Cache; eigene Level werden wie
    // bisher direkt vom Server geladen.
    const res = await fetchPreloaded(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Level ${url} nicht gefunden (${res.status})`);
    const level = await res.json();
    const errors = levelErrors(level, true);
    if (errors.length) throw new Error(errors[0]);
    // Editor-Exporte dürfen dieselbe interne ID besitzen. Für die Kampagne
    // identifiziert die Datei das Level und damit auch seine Bestzeit.
    if (LEVEL_FILES.includes(url)) level.id = campaignId(url);
    return level;
  }

  async loadLevel(url) {
    const level = await this.fetchLevel(url);
    this.setLevel(level);
    return level;
  }

  setLevel(level) {
    this.level = level;
    this.width = level.width;
    this.height = level.height;
    this.grid = level.tiles;
    this.placedTiles.clear();

    // Start- und Zielposition: explizites Feld oder S/Z-Marker
    this.spawn = level.start ? { x: level.start.x + 0.5, y: level.start.y + 0.5 } : { x: 0, y: 0 };
    this.goal = level.goal ? { x: level.goal.x + 0.5, y: level.goal.y + 0.5 } : null;
    for (let y = 0; y < this.height; y++) {
      const row = this.grid[y];
      for (let x = 0; x < this.width; x++) {
        const c = row[x];
        if (c === 'S') this.spawn = { x: x + 0.5, y: y + 0.5 };
        if (c === 'Z') this.goal = { x: x + 0.5, y: y + 0.5 };
      }
    }

    this.objects = new WorldObjects(level, this.cfg);
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) return ' ';
    const tile = this.grid[ty][tx];
    if (tile !== 'x') return tile;
    // Aus dem Objektzustand ableiten, damit Vorlage und Checkpoints unverändert bleiben.
    const size = this.objects.tile;
    const x = tx * size, y = ty * size;
    let opened = false;
    for (const o of this.objects.destructibles) {
      const { rect, destroyed } = o.dyn;
      if (x + size <= rect.x || x >= rect.x + rect.w || y + size <= rect.y || y >= rect.y + rect.h) continue;
      if (!destroyed) return 'x';
      opened = true;
    }
    return opened ? '.' : tile;
  }

  isWall(tx, ty) { return this.tileAt(tx, ty) === '#'; }

  // Basis-Bodencheck (ohne dynamische Elemente)
  isBaseFloor(tx, ty) {
    return FLOOR_LIKE.has(this.tileAt(tx, ty)) || this.tileAt(tx, ty) === 'x';
  }

  // Dynamische Böden: Brücken, Plattformen, zerbrechliche Platten, Module
  isDynamicFloor(px, py) {
    const objs = this.objects;
    if (!objs) return false;
    for (const o of objs.floors) {
      const d = o.dyn;
      switch (o.type) {
        case 'bridge':
          if (d.extended && d.anim > 0.6 &&
              px >= d.rect.x && px <= d.rect.x + d.rect.w &&
              py >= d.rect.y && py <= d.rect.y + d.rect.h) return true;
          break;
        case 'movingPlatform': {
          if (px >= d.x - d.w / 2 && px <= d.x + d.w / 2 &&
              py >= d.y - d.h / 2 && py <= d.y + d.h / 2) return true;
          break;
        }
        case 'fragile':
          if (!d.broken &&
              px >= d.rect.x && px <= d.rect.x + d.rect.w &&
              py >= d.rect.y && py <= d.rect.y + d.rect.h) return true;
          break;
        default: break;
      }
    }
    return false;
  }

  // Material an einer Weltposition (in Pixeln)
  materialAt(px, py) {
    const tx = Math.floor(px / 64), ty = Math.floor(py / 64);
    const c = this.tileAt(tx, ty);
    if (c === 'i') return this.cfg.materials.ice;
    return this.cfg.materials.floor;
  }

  // Ist diese Weltposition begehbar (Boden oder dynamische Plattform)?
  // 'x' gilt als begehbarer Untergrund; Solidität kommt vom
  // destructible-Objekt (bis zur Zerstörung).
  isFloorAt(px, py) {
    const tx = Math.floor(px / 64), ty = Math.floor(py / 64);
    if (this.placedTiles.has(tx + ',' + ty)) return true;
    const c = this.tileAt(tx, ty);
    if (FLOOR_LIKE.has(c) || c === 'x') return true;
    return this.isDynamicFloor(px, py);
  }

  isGoalAt(px, py) {
    return this.goal !== null && Math.floor(px / 64) === Math.floor(this.goal.x) &&
      Math.floor(py / 64) === Math.floor(this.goal.y);
  }

  // Alle soliden Rechtecke (Wände + geschlossene Türen + zerstörbare Wände)
  solidRectsAround(x, y, radius) {
    return [...wallRectsAround(this, x, y, radius, 64),
            ...this.objects.solidRectsAround(x, y, radius)];
  }

  // Brückenmodul: geprüft, ob dort eine Platte errichtet werden darf
  canPlaceBridge(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) return false;
    if (this.isWall(tx, ty) || this.isFloorAt((tx + .5) * 64, (ty + .5) * 64)) return false;
    return [[tx - 1, ty], [tx + 1, ty], [tx, ty - 1], [tx, ty + 1]]
      .some(([x, y]) => x >= 0 && y >= 0 && x < this.width && y < this.height &&
        this.isFloorAt((x + .5) * 64, (y + .5) * 64));
  }

  placeBridge(tx, ty) { this.placedTiles.add(tx + ',' + ty); }

  get pixelWidth() { return this.width * 64; }
  get pixelHeight() { return this.height * 64; }
}
