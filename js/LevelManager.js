// LevelManager – lädt externe JSON-Level und stellt die Welt-API bereit.
// Tile-Zeichen: '#' Wand, '.' Boden, 'i' Eis, 'b' Steg/Brücke, 'S' Start, 'Z' Ziel,
// jedes andere Zeichen (z.B. Leerzeichen) ist Abgrund/VOID.

const FLOOR_LIKE = new Set(['.', 'i', 'b', 'S', 'Z']);

export class LevelManager {
  constructor() {
    this.level = null;
    this.grid = [];
    this.width = 0;
    this.height = 0;
  }

  async loadLevel(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Level ${url} nicht gefunden (${res.status})`);
    const level = await res.json();
    this.setLevel(level);
    return level;
  }

  setLevel(level) {
    this.level = level;
    this.width = level.width;
    this.height = level.height;
    this.grid = level.tiles; // Array von Zeilenstrings

    // Start- und Zielposition aus Markern ermitteln
    this.spawn = { x: 0, y: 0 };
    this.goal = null;
    for (let y = 0; y < this.height; y++) {
      const row = this.grid[y];
      for (let x = 0; x < this.width; x++) {
        const c = row[x];
        if (c === 'S') this.spawn = { x: x + 0.5, y: y + 0.5 }; // in Tiles
        if (c === 'Z') this.goal = { x: x + 0.5, y: y + 0.5 };
      }
    }
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) return ' ';
    return this.grid[ty][tx];
  }

  isWall(tx, ty) { return this.tileAt(tx, ty) === '#'; }

  // Material an einer Weltposition (in Pixeln)
  materialAt(px, py, materials) {
    const c = this.tileAt(Math.floor(px / 64), Math.floor(py / 64));
    if (c === 'i') return materials.ice;
    return materials.floor; // floor, bridge, start, ziel verhalten sich normal
  }

  // Ist diese Weltposition begehbar (nicht Abgrund)?
  isFloorAt(px, py) {
    return FLOOR_LIKE.has(this.tileAt(Math.floor(px / 64), Math.floor(py / 64)));
  }

  isGoalAt(px, py) {
    return this.tileAt(Math.floor(px / 64), Math.floor(py / 64)) === 'Z';
  }

  get pixelWidth() { return this.width * 64; }
  get pixelHeight() { return this.height * 64; }
}