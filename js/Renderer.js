// Renderer – Canvas 2D mit 2,5D-Optik bei echter 2D-Physik.
// Zeichnet nur den sichtbaren Bereich (+ Rand), prozedurale Materialstrukturen,
// animierte Objekte, Partikel und eine hochwertige Kugeldarstellung.
import { THEMES } from './Config.js';
// Alias, damit die lokale Zeit-Variable `t` in renderObjects nicht kollidiert.
import { t as tr } from './i18n.js';

// ---------------- Abgrund-Parallax ----------------
// Drei Ebenen aus prozeduralen, nahtlos kachelbaren Schleier-Texturen, die
// UNTER den Abgründen liegen: gezeichnet werden sie nach dem Void-Fill, aber
// VOR den undurchsichtigen Tiles – sichtbar sind sie deshalb nur in den
// Löchern. Je Ebene langsamer Kamerabewegung (Parallax-Faktor) + langsame
// eigene Drift (sinkender Staub) → künstliche Tiefe ohne jedes 3D.
const ABYSS_LAYERS = [
  { factor: 0.06, drift: 1.5, haze: 8,  rocks: 0,  dots: 0,  specks: 0 },
  { factor: 0.18, drift: 4.0, haze: 0,  rocks: 10, dots: 30, specks: 0 },
  { factor: 0.42, drift: 8.0, haze: 0,  rocks: 0,  dots: 55, specks: 6 },
];
const ABYSS_PATTERN_SIZE = 768;
const SURFACES = { '.': '.', S: '.', Z: '.', '#': '#', x: 'x', i: 'i', b: 'b' };

function hexToRgb(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex).trim());
  if (!m) return [10, 12, 18];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Farbe um liftAmt additive Levels aufhellen (Void ist fast schwarz)
function rgbaLift(rgb, liftAmt, alpha) {
  const r = Math.min(255, rgb[0] + liftAmt);
  const g = Math.min(255, rgb[1] + liftAmt);
  const b = Math.min(255, rgb[2] + liftAmt);
  return `rgba(${r},${g},${b},${alpha})`;
}

function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function objectVisible(object, left, top, right, bottom, tile) {
  const { type, spec, dyn } = object;
  let x = spec.x * tile, y = spec.y * tile;
  let w = (spec.w ?? 1) * tile, h = (spec.h ?? 1) * tile;
  if (type === 'crate' || type === 'ball' || type === 'bomb' || type === 'movingPlatform') {
    w = type === 'movingPlatform' ? dyn.w : (dyn.radius ?? 20) * 2;
    h = type === 'movingPlatform' ? dyn.h : w;
    x = dyn.x - w / 2;
    y = dyn.y - h / 2;
  } else if (type === 'magnet') {
    x += tile / 2 - dyn.range;
    y += tile / 2 - dyn.range;
    w = h = 2 * dyn.range;
  } else if (type === 'fan') {
    const r = dyn.rect, farX = Math.max(x + w, r.x + r.w), farY = Math.max(y + h, r.y + r.h);
    x = Math.min(x, r.x); y = Math.min(y, r.y);
    w = farX - x; h = farY - y;
  } else if (type === 'tube' && dyn.path.length) {
    // Bei langen Röhren kann ein sichtbarer Abschnitt weit von beiden Enden liegen.
    return dyn.path.some(([px, py], i) => {
      const [prevX, prevY] = dyn.path[Math.max(0, i - 1)];
      return Math.max(px, prevX) >= left && Math.min(px, prevX) <= right &&
        Math.max(py, prevY) >= top && Math.min(py, prevY) <= bottom;
    });
  } else if (dyn.rect) {
    ({ x, y, w, h } = dyn.rect);
  }
  return x + w >= left && x <= right && y + h >= top && y <= bottom;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.abyssCache = new Map(); // Theme+Ebene -> { pattern, size, factor, drift }
    this.surfaceCache = new Map();
    this.lampCache = new Map();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * this.dpr);
    this.canvas.height = Math.floor(window.innerHeight * this.dpr);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.ambientTheme = null;
    this.vignette = null;
    this.invalidateFrame();
  }

  invalidateFrame() { this.staticFrame = null; }

  static hash(tx, ty) {
    let h = (tx * 374761393 + ty * 668265263) | 0;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  render(game, alpha, cam = game.camera) {
    const { ctx, dpr } = this;
    const world = game.world;
    const tile = 64;
    const z = cam.zoom;
    const state = game.appState;
    const still = state !== 'playing' && (state !== 'leveldone' || !game.effects.particles.length);
    const prev = this.staticFrame;
    if (still && prev?.state === state && prev.objects === world.objects &&
        prev.x === cam.x && prev.y === cam.y && prev.zoom === z) return;
    const theme = THEMES[(world.level && world.level.theme) || 'werkstatt'] || THEMES.werkstatt;
    this.theme = theme;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = theme.void;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    if (this.ambientTheme !== theme) {
      const { viewW: w, viewH: h } = this;
      this.ambient = ctx.createRadialGradient(w * .63, h * .37, 0, w * .63, h * .37, Math.max(w, h) * .75);
      this.ambient.addColorStop(0, rgbaLift(hexToRgb(theme.accent), 0, .16));
      this.ambient.addColorStop(1, 'transparent');
      this.ambientTheme = theme;
    }
    ctx.fillStyle = this.ambient;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    // Abgrund-Parallax: liegt über dem Void-Fill, unter den undurchsichtigen
    // Tiles – scheint deshalb nur durch die Löcher.
    this.renderAbyss(ctx, cam, theme, game.time);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(z, z);
    ctx.translate(-cam.x, -cam.y);
    const b = game.player.body;
    const rx = b.prevX + (b.x - b.prevX) * alpha;
    const ry = b.prevY + (b.y - b.prevY) * alpha;
    const falling = game.player.state === 'falling';
    // Unter die Deckkante geratene Kugel wird vom Boden verdeckt.
    if (falling) this.drawBall(ctx, game.player, rx, ry);

    const halfW = this.viewW / (2 * z), halfH = this.viewH / (2 * z);
    const x0 = Math.max(0, Math.floor((cam.x - halfW) / tile) - 1);
    const x1 = Math.min(world.width - 1, Math.ceil((cam.x + halfW) / tile) + 1);
    const y0 = Math.max(0, Math.floor((cam.y - halfH) / tile) - 1);
    const y1 = Math.min(world.height - 1, Math.ceil((cam.y + halfH) / tile) + 1);

    // Für die Gesamtansicht genügt eine einmal gezeichnete, kleinere Welt-Ebene.
    if (state === 'preview' && z <= .42) {
      if (this.overviewLayer?.objects !== world.objects) {
        const layer = document.createElement('canvas');
        const scale = Math.min(.42, 1536 / Math.max(world.pixelWidth, world.pixelHeight));
        layer.width = Math.ceil(world.pixelWidth * scale);
        layer.height = Math.ceil(world.pixelHeight * scale);
        const layerCtx = layer.getContext('2d');
        layerCtx.scale(scale, scale);
        this.drawTiles(layerCtx, world, theme, 0, 0, world.width - 1, world.height - 1, tile);
        this.overviewLayer = { objects: world.objects, layer };
      }
      ctx.drawImage(this.overviewLayer.layer, 0, 0, world.pixelWidth, world.pixelHeight);
    } else {
      this.overviewLayer = null;
      this.drawTiles(ctx, world, theme, x0, y0, x1, y1, tile);
    }

    // Brückenmodul-Platten
    for (const key of world.placedTiles) {
      const [tx, ty] = key.split(',').map(Number);
      if (tx < x0 || tx > x1 || ty < y0 || ty > y1) continue;
      ctx.fillStyle = 'rgba(120,200,255,.35)';
      ctx.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
      ctx.strokeStyle = '#9fe8ff';
      ctx.strokeRect(tx * tile + 2.5, ty * tile + 2.5, tile - 5, tile - 5);
    }

    game.effects.renderTrail(ctx);
    if (world.objects) this.renderObjects(ctx, game, x0, y0, x1, y1, tile);
    if (world.spawn) this.drawBeacon(ctx, world.spawn.x * tile, world.spawn.y * tile, false, 0, theme);
    if (world.goal) this.drawBeacon(ctx, world.goal.x * tile, world.goal.y * tile, true, game.time, theme);
    if (!falling) this.drawBall(ctx, game.player, rx, ry);
    game.effects.render(ctx);
    ctx.restore();

    if (!this.vignette) {
      const { viewW: w, viewH: h } = this;
      this.vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .44, w / 2, h / 2, Math.max(w, h) * .76);
      this.vignette.addColorStop(0, 'transparent');
      this.vignette.addColorStop(1, '#03061175');
    }
    ctx.fillStyle = this.vignette;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    this.staticFrame = still ? { state, objects: world.objects, x: cam.x, y: cam.y, zoom: z } : null;
  }

  drawTiles(ctx, world, theme, x0, y0, x1, y1, tile) {
    const edges = new Path2D();
    const lamps = [];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = world.tileAt(tx, ty);
        const material = SURFACES[c];
        if (!material) continue;
        const px = tx * tile, py = ty * tile;
        let variant = Math.min(3, Math.floor(Renderer.hash(tx, ty) * 4));
        // Zusammenhängende Materialfelder lockern größere Räume auf.
        if (material === '.' && Renderer.hash(Math.floor(tx / 4), Math.floor(ty / 3)) > .52) variant += 4;
        ctx.drawImage(this.surface(theme, material, variant), px, py, tile, tile);
        if (c === '#') {
          if ((tx + ty * 3) % 5 === 2 && world.isBaseFloor(tx, ty + 1)) lamps.push([px, py]);
        } else {
          if (!SURFACES[world.tileAt(tx, ty - 1)]) { edges.moveTo(px, py + 1); edges.lineTo(px + tile, py + 1); }
          if (!SURFACES[world.tileAt(tx, ty + 1)]) { edges.moveTo(px, py + tile - 1); edges.lineTo(px + tile, py + tile - 1); }
          if (!SURFACES[world.tileAt(tx - 1, ty)]) { edges.moveTo(px + 1, py); edges.lineTo(px + 1, py + tile); }
          if (!SURFACES[world.tileAt(tx + 1, ty)]) { edges.moveTo(px + tile - 1, py); edges.lineTo(px + tile - 1, py + tile); }
        }
      }
    }
    if (lamps.length) {
      const lamp = this.deckLamp(theme);
      for (const [px, py] of lamps) ctx.drawImage(lamp, px - 80, py + 30);
    }
    const edgeColor = hexToRgb(theme.glow);
    ctx.lineWidth = 7; ctx.strokeStyle = rgbaLift(edgeColor, 0, .16); ctx.stroke(edges);
    ctx.lineWidth = 1.5; ctx.strokeStyle = rgbaLift(edgeColor, 26, .9); ctx.stroke(edges);

  }

  // ---------------- Abgrund-Parallax ----------------

  // Erzeugt (und cached) eine nahtlos kachelbare Schleier-Textur pro Theme
  // und Ebene. Deterministisch über Theme-Label-Seed → stabile Optik.
  abyssLayer(theme, idx) {
    const cacheKey = theme.label + '#' + idx;
    let layer = this.abyssCache.get(cacheKey);
    if (layer) return layer;
    const spec = ABYSS_LAYERS[idx];
    const S = ABYSS_PATTERN_SIZE;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const c = cv.getContext('2d');
    const voidRgb = hexToRgb(theme.void);
    let seed = 7;
    for (const ch of theme.label) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
    const rnd = seededRng(seed + idx * 7919);

    // Nahtloses Kacheln: jede Form auch an den 8 Nachbarschafts-Positionen
    // zeichnen, damit Ränder sich überlappend fortsetzen.
    const wrapDraw = (x, y, r, fn) => {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const px = x + dx * S, py = y + dy * S;
          if (px + r < 0 || px - r > S || py + r < 0 || py - r > S) continue;
          fn(px, py);
        }
      }
    };

    // Ferne Schleier: große, weiche radiale Farbverläufe
    for (let i = 0; i < spec.haze; i++) {
      const x = rnd() * S, y = rnd() * S;
      const r = 120 + rnd() * 140;
      const a = 0.40 + rnd() * 0.35;
      wrapDraw(x, y, r, (px, py) => {
        const g = c.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, rgbaLift(voidRgb, 24, a));
        g.addColorStop(1, rgbaLift(voidRgb, 24, 0));
        c.fillStyle = g;
        c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
      });
    }
    // Mittlere Gesteins-Silhouetten: gedrehte Ellipsen-Paare
    for (let i = 0; i < spec.rocks; i++) {
      const x = rnd() * S, y = rnd() * S;
      const rw = 26 + rnd() * 46, rh = rw * (0.5 + rnd() * 0.5);
      const rot = rnd() * Math.PI;
      const a = 0.35 + rnd() * 0.30;
      wrapDraw(x, y, rw + 10, (px, py) => {
        c.save();
        c.translate(px, py);
        c.rotate(rot);
        c.fillStyle = rgbaLift(voidRgb, 26, a);
        c.beginPath(); c.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = rgbaLift(voidRgb, 36, a * 0.7);
        c.beginPath(); c.ellipse(rw * 0.25, -rh * 0.3, rw * 0.55, rh * 0.5, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      });
    }
    // Staub-Punkte (vorderste Ebene: klein & zahlreich)
    for (let i = 0; i < spec.dots; i++) {
      const x = rnd() * S, y = rnd() * S;
      const r = 1.1 + rnd() * 2.2;
      const a = 0.30 + rnd() * 0.45;
      const lift = 30 + Math.floor(rnd() * 20);
      wrapDraw(x, y, r + 1, (px, py) => {
        c.fillStyle = rgbaLift(voidRgb, lift, a);
        c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
      });
    }
    // Glow-Sprenkel in Theme-Farbe (dezent – „Seele" des Abgrunds)
    const glowRgb = hexToRgb(theme.glow || theme.accent || '#88aaff');
    for (let i = 0; i < spec.specks; i++) {
      const x = rnd() * S, y = rnd() * S;
      const r = 2.5 + rnd() * 3;
      wrapDraw(x, y, r + 10, (px, py) => {
        const g = c.createRadialGradient(px, py, 0, px, py, r + 9);
        g.addColorStop(0, `rgba(${glowRgb[0]},${glowRgb[1]},${glowRgb[2]},0.38)`);
        g.addColorStop(1, `rgba(${glowRgb[0]},${glowRgb[1]},${glowRgb[2]},0)`);
        c.fillStyle = g;
        c.beginPath(); c.arc(px, py, r + 9, 0, Math.PI * 2); c.fill();
      });
    }

    layer = {
      pattern: this.ctx.createPattern(cv, 'repeat'),
      size: S, factor: spec.factor, drift: spec.drift,
    };
    this.abyssCache.set(cacheKey, layer);
    return layer;
  }

  // Zeichnet alle Ebenen in Bildschirm-Space: Parallax über
  // Kameraversatz × Faktor, plus langsame eigene Drift (Staub sinkt).
  renderAbyss(ctx, cam, theme, time) {
    const z = cam.zoom;
    const halfW = this.viewW / (2 * z), halfH = this.viewH / (2 * z);
    for (let i = 0; i < ABYSS_LAYERS.length; i++) {
      const L = this.abyssLayer(theme, i);
      if (!L.pattern) continue;
      const ox = -cam.x * L.factor + Math.sin(time * 0.05 + i * 2.4) * (6 + i * 5);
      const oy = -cam.y * L.factor + ((time * L.drift) % L.size);
      ctx.save();
      ctx.translate(this.viewW / 2, this.viewH / 2);
      ctx.scale(z, z);
      ctx.translate(ox, oy);
      ctx.fillStyle = L.pattern;
      ctx.fillRect(-halfW - ox - 1, -halfH - oy - 1, halfW * 2 + 2, halfH * 2 + 2);
      ctx.restore();
    }
  }

  // ---------------- Tiles ----------------
  // Materialien werden einmal pro Thema/Variante gezeichnet, pro Frame nur geblittet.
  surface(theme, material, variant) {
    const key = `${theme.label}:${material}:${variant}`;
    if (this.surfaceCache.has(key)) return this.surfaceCache.get(key);
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 128;
    const c = sheet.getContext('2d');
    c.scale(2, 2);
    const wall = material === '#', ice = material === 'i', bridge = material === 'b', damaged = material === 'x';
    const base = wall ? theme.wallTop : ice ? theme.ice : bridge ? '#455b73' : damaged ? '#80613e' : theme.floor;
    const edge = wall ? theme.wall : ice ? theme.iceEdge : bridge ? '#243b52' : damaged ? '#443323' : theme.floorEdge;
    const isInlay = variant >= 4;
    const top = rgbaLift(hexToRgb(base), isInlay ? 8 + variant : 19 + variant * 3, 1);
    c.fillStyle = edge;
    c.fillRect(0, 0, 64, 64);
    const g = c.createLinearGradient(4, 3, 54, wall ? 49 : 62);
    g.addColorStop(0, top);
    g.addColorStop(.52, isInlay ? edge : base);
    g.addColorStop(1, edge);
    c.fillStyle = g;
    c.beginPath(); c.roundRect(1, 1, 62, wall ? 53 : 62, wall ? 5 : 3); c.fill();
    c.strokeStyle = wall ? theme.wallHi : isInlay ? '#effbff1d' : '#effbff33';
    c.beginPath(); c.roundRect(2.5, 2.5, 59, wall ? 49 : 59, 3); c.stroke();

    if (wall) {
      c.fillStyle = '#070c16aa'; c.fillRect(1, 54, 62, 9);
      c.fillStyle = '#e7f2ff24'; c.fillRect(3, 53, 58, 1);
      c.fillStyle = '#050a1580'; c.fillRect(10, 11, 44, 8);
      c.fillStyle = '#cedeef24';
      for (let x = 12; x < 53; x += 3) c.fillRect(x, 12, 1, 5);
      c.fillStyle = variant === 3 ? theme.glow : '#9eb6cd66';
      c.fillRect(9, 44, variant === 3 ? 17 : 6, 2);
      c.fillStyle = '#050b1650'; c.fillRect(42, 42, 13, 5);
    } else {
      // Aufgedruckte Leiterbahnen und Lichtkanten; die Mitte bleibt ruhig.
      c.strokeStyle = ice ? '#f5ffffa0' : rgbaLift(hexToRgb(theme.glow), 0, bridge ? .5 : .25);
      c.lineWidth = 1;
      c.beginPath();
      if (isInlay) {
        c.moveTo(2, 32); c.lineTo(62, 32);
        c.moveTo(2, 36); c.lineTo(14 + (variant - 4) * 3, 36);
      } else {
        c.moveTo(6, 22); c.lineTo(6, 12); c.lineTo(12, 6); c.lineTo(29 + variant * 3, 6);
        c.moveTo(58, 42); c.lineTo(58, 52); c.lineTo(52, 58); c.lineTo(35 - variant * 3, 58);
      }
      c.stroke();
      c.fillStyle = '#f1f8ff12';
      for (let y = 16; y <= 48; y += 8) for (let x = 16; x <= 48; x += 8) c.fillRect(x, y, 1, 1);
      c.fillStyle = '#09122196'; c.fillRect(8, 52, 3, 3); c.fillRect(53, 9, 3, 3);
      c.fillStyle = '#f1f8ff4b'; c.fillRect(8, 52, 2, 1); c.fillRect(53, 9, 2, 1);
      if (variant === 3 && !ice && !damaged && !bridge) {
        c.fillStyle = rgbaLift(hexToRgb(theme.glow), 0, .35);
        c.font = '6px monospace';
        c.fillText('OM / 64', 13, 54);
      }
    }

    if (ice || damaged) {
      c.lineWidth = ice ? 1 : 2;
      c.strokeStyle = ice ? '#e5fbffb0' : '#33221bcc';
      c.beginPath();
      c.moveTo(15, 5); c.lineTo(34 + variant, 27); c.lineTo(19, 53);
      c.moveTo(34 + variant, 27); c.lineTo(48, 31); c.lineTo(56, 23);
      c.stroke();
    } else if (bridge) {
      c.fillStyle = '#0a14284d';
      c.fillRect(14, 17, 36, 30);
      c.fillStyle = '#98cfee43';
      for (let y = 19; y < 46; y += 5) c.fillRect(16, y, 32, 1);
    }
    this.surfaceCache.set(key, sheet);
    return sheet;
  }

  deckLamp(theme) {
    if (this.lampCache.has(theme.label)) return this.lampCache.get(theme.label);
    const sheet = document.createElement('canvas');
    sheet.width = 224;
    sheet.height = 192;
    const c = sheet.getContext('2d');
    const rgb = hexToRgb(theme.glow);
    c.save();
    c.translate(112, 25);
    c.scale(1, 1.35);
    const glow = c.createRadialGradient(0, 3, 2, 0, 9, 100);
    glow.addColorStop(0, rgbaLift(rgb, 0, .38));
    glow.addColorStop(.44, rgbaLift(rgb, 0, .16));
    glow.addColorStop(1, 'transparent');
    c.fillStyle = glow;
    c.fillRect(-112, -25, 224, 150);
    c.restore();
    const falloff = c.createLinearGradient(0, 0, 0, 192);
    falloff.addColorStop(0, 'transparent');
    falloff.addColorStop(.21, '#fff');
    falloff.addColorStop(.82, '#fff');
    falloff.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = falloff;
    c.fillRect(0, 0, 224, 192);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0c1826';
    c.fillRect(92, 15, 40, 10);
    c.fillStyle = rgbaLift(rgb, 52, .94);
    c.fillRect(95, 17, 34, 3);
    c.fillStyle = rgbaLift(rgb, 0, .6);
    c.fillRect(96, 21, 32, 1);
    this.lampCache.set(theme.label, sheet);
    return sheet;
  }

  drawBeacon(ctx, x, y, goal, time, theme) {
    const color = goal ? '#a4ffca' : theme.glow;
    const phase = this.reducedMotion.matches ? 0 : time * 1.3;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#08182ee6';
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = goal ? .95 : .56;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const arc = i * Math.PI / 2 + phase;
      ctx.beginPath(); ctx.arc(0, 0, 21, arc + .10, arc + 1.19); ctx.stroke();
    }
    ctx.globalAlpha = .3;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(goal ? tr('canvas.goal') : tr('canvas.start'), 0, 1);
    ctx.restore();
  }

  // ---------------- Objekte ----------------
  renderObjects(ctx, game, x0, y0, x1, y1, tile) {
    const t = game.time;
    const left = (x0 - 1) * tile, top = (y0 - 1) * tile;
    const right = (x1 + 2) * tile, bottom = (y1 + 2) * tile;
    for (const o of game.world.objects.objects) {
      if (!objectVisible(o, left, top, right, bottom, tile)) continue;
      const s = o.spec, d = o.dyn;
      const cx = (s.x + 0.5) * tile, cy = (s.y + 0.5) * tile;

      switch (o.type) {
        case 'key': {
          if (d.taken) break;
          const bob = Math.sin(d.bob * 2) * 4;
          const color = d.color === 'red' ? '#ff6f6f' : d.color === 'blue' ? '#6fb8ff' : '#7fe87f';
          ctx.save();
          ctx.translate(cx, cy + bob);
          ctx.fillStyle = color;
          ctx.shadowColor = color; ctx.shadowBlur = 12;
          // Symbol: Raute mit Schlüsselloch
          ctx.beginPath();
          ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0b0e14';
          ctx.beginPath(); ctx.arc(0, -2, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(-1.2, -2, 2.4, 6);
          ctx.restore();
          break;
        }
        case 'chip': {
          if (d.taken) break;
          const bob = Math.sin(d.bob * 2.5) * 3;
          ctx.save();
          ctx.translate(cx, cy + bob);
          ctx.fillStyle = '#ffd27f';
          ctx.shadowColor = '#ffd27f'; ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 3 * i + t;
            const r = 8;
            i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        }
        case 'energyOrb': {
          if (d.taken) break;
          const bob = Math.sin(d.bob * 2) * 4;
          ctx.save();
          ctx.translate(cx, cy + bob);
          ctx.fillStyle = '#7fe8a0';
          ctx.shadowColor = '#7fe8a0'; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0b0e14';
          ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('+', 0, 1);
          ctx.restore();
          break;
        }
        case 'door': case 'polLock': {
          const w = (s.w ?? 1) * tile, h = (s.h ?? 1) * tile;
          const x = s.x * tile, y = s.y * tile;
          const closed = w * (1 - d.open);
          const color = o.type === 'polLock'
            ? (d.require === 'pos' ? '#ff8f6f' : '#6fb8ff')
            : (d.color === 'red' ? '#ff868d' : d.color === 'blue' ? '#7cbaff' : '#7debb1');
          ctx.save();
          ctx.strokeStyle = '#111a2b';
          ctx.lineWidth = 5; ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
          ctx.strokeStyle = rgbaLift(hexToRgb(color), 0, closed > 2 ? .56 : .33);
          ctx.lineWidth = 1; ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
          if (closed > 2) {
            const left = x + w - closed;
            const glass = ctx.createLinearGradient(left, y, x + w, y + h);
            glass.addColorStop(0, rgbaLift(hexToRgb(color), 0, .83));
            glass.addColorStop(.32, '#152841e8');
            glass.addColorStop(1, '#101725f5');
            ctx.fillStyle = glass;
            ctx.fillRect(left, y, closed, h);
            ctx.fillStyle = color;
            ctx.fillRect(left + 1, y + 2, 1, Math.max(0, h - 4));
            if (closed > 18 && h > 16) {
              const label = o.type === 'polLock' ? (d.require === 'pos' ? '+' : '−')
                : (d.color === 'red' ? '▲' : d.color === 'blue' ? '●' : '■');
              ctx.fillStyle = '#101827';
              const midX = left + closed / 2, midY = y + h / 2;
              ctx.beginPath(); ctx.arc(midX, midY, 8, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = color;
              ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(label, midX, midY);
            }
          }
          ctx.restore();
          break;
        }
        case 'switch': {
          const w = (s.w ?? 1) * tile, h = (s.h ?? 1) * tile;
          ctx.save();
          ctx.fillStyle = d.fired ? '#3a5a3a' : '#3a4152';
          ctx.fillRect(s.x * tile + 6, s.y * tile + 6, w - 12, h - 12);
          ctx.strokeStyle = d.fired ? '#7fe8a0' : '#8a93a8';
          ctx.lineWidth = 2;
          ctx.strokeRect(s.x * tile + 6.5, s.y * tile + 6.5, w - 13, h - 13);
          ctx.fillStyle = d.fired ? '#7fe8a0' : '#ffd27f';
          ctx.beginPath();
          ctx.arc(s.x * tile + w / 2, s.y * tile + h / 2, 6 + (d.fired ? 2 : 0), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'plate': {
          ctx.save();
          const { x, y, w, h } = d.rect;
          const inset = Math.min(7, w / 6, h / 6);
          const plate = ctx.createLinearGradient(x, y, x + w, y + h);
          plate.addColorStop(0, d.active ? '#406d65' : '#4a586e');
          plate.addColorStop(1, '#141d2e');
          ctx.fillStyle = plate;
          ctx.strokeStyle = d.active ? '#9affc2' : '#adc4de';
          ctx.beginPath(); ctx.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, inset);
          ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 15px monospace';
          ctx.fillStyle = d.active ? '#a4ffca' : '#d6e5f7';
          if (w >= 24 && h >= 24) ctx.fillText(d.active ? '◆' : '◇', x + w / 2, y + h / 2);
          ctx.restore();
          break;
        }
        case 'checkpoint': {
          ctx.save();
          ctx.strokeStyle = d.active ? '#7fe8a0' : '#6a7386';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, cy + 16); ctx.lineTo(cx, cy - 16); ctx.stroke();
          ctx.fillStyle = d.active ? '#7fe8a0' : '#6a7386';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 14, cy - 10); ctx.lineTo(cx, cy - 4);
          ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        }
        case 'spikes': {
          ctx.save();
          ctx.fillStyle = 'rgba(200,60,60,.25)';
          ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
          ctx.fillStyle = '#c8c8d2';
          const n = Math.floor(d.rect.w / 16);
          for (let i = 0; i < n; i++) {
            const sx = d.rect.x + 8 + i * 16;
            ctx.beginPath();
            ctx.moveTo(sx - 6, d.rect.y + d.rect.h - 6);
            ctx.lineTo(sx, d.rect.y + 8);
            ctx.lineTo(sx + 6, d.rect.y + d.rect.h - 6);
            ctx.closePath(); ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'acid': {
          ctx.save();
          ctx.fillStyle = 'rgba(120,220,80,.3)';
          ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
          // brodelnde Oberfläche
          ctx.fillStyle = 'rgba(180,255,120,.5)';
          for (let i = 0; i < 5; i++) {
            const bx = d.rect.x + ((i * 37 + t * 30) % d.rect.w);
            const by = d.rect.y + d.rect.h - 6 - Math.abs(Math.sin(t * 2 + i)) * 6;
            ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'barrier': {
          ctx.save();
          if (d.active) {
            ctx.strokeStyle = `rgba(255,120,80,${0.6 + 0.3 * Math.sin(d.phase)})`;
            ctx.lineWidth = 4;
            ctx.strokeRect(d.rect.x + 4, d.rect.y + 4, d.rect.w - 8, d.rect.h - 8);
            ctx.fillStyle = 'rgba(255,120,80,.15)';
            ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
          } else {
            ctx.strokeStyle = 'rgba(120,200,255,.3)';
            ctx.setLineDash([6, 6]);
            ctx.strokeRect(d.rect.x + 4, d.rect.y + 4, d.rect.w - 8, d.rect.h - 8);
          }
          ctx.restore();
          break;
        }
        case 'fan': {
          ctx.save();
          // Gehäuse
          ctx.fillStyle = '#2a3140';
          ctx.fillRect(s.x * tile + 4, s.y * tile + 4, tile - 8, tile - 8);
          // rotierende Flügel
          ctx.translate(cx, cy);
          ctx.rotate(t * 8 + d.phase);
          ctx.fillStyle = '#8a93a8';
          for (let i = 0; i < 3; i++) {
            ctx.rotate(Math.PI * 2 / 3);
            ctx.beginPath();
            ctx.ellipse(0, -12, 5, 12, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          // Windstreifen im Wirkungsbereich
          ctx.save();
          ctx.globalAlpha = 0.18;
          ctx.strokeStyle = '#cfe8ff';
          const r = d.rect;
          for (let i = 0; i < 4; i++) {
            const off = ((t * 120 + i * 40) % (d.range));
            const wx = d.dir[0] ? r.x + (d.dir[0] > 0 ? off : r.w - off) : r.x + 12 + i * 13;
            const wy = d.dir[1] ? r.y + (d.dir[1] > 0 ? off : r.h - off) : r.y + 12 + i * 13;
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + d.dir[0] * 24, wy + d.dir[1] * 24);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'conveyor': {
          ctx.save();
          ctx.fillStyle = '#2a2f3a';
          ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
          // laufende Streifen zeigen die Förderrichtung
          const dir = d.reverse ? -1 : 1;
          const off = (t * 60 * dir) % 24;
          ctx.strokeStyle = 'rgba(255,210,127,.5)';
          ctx.lineWidth = 3;
          if (d.dir[0]) {
            for (let x = d.rect.x + off; x < d.rect.x + d.rect.w; x += 24) {
              ctx.beginPath(); ctx.moveTo(x, d.rect.y + 8); ctx.lineTo(x + 10 * dir, d.rect.y + d.rect.h / 2); ctx.lineTo(x, d.rect.y + d.rect.h - 8); ctx.stroke();
            }
          } else {
            for (let y = d.rect.y + off; y < d.rect.y + d.rect.h; y += 24) {
              ctx.beginPath(); ctx.moveTo(d.rect.x + 8, y); ctx.lineTo(d.rect.x + d.rect.w / 2, y + 10 * dir); ctx.lineTo(d.rect.x + d.rect.w - 8, y); ctx.stroke();
            }
          }
          ctx.restore();
          break;
        }
        case 'magnet': {
          if (!d.active) break;
          ctx.save();
          // Wirkungsbereich: hauchdünne Füllung + gestrichelte Grenze
          ctx.fillStyle = d.polarity === 'pos' ? 'rgba(255,140,110,.05)' : 'rgba(110,180,255,.05)';
          ctx.beginPath(); ctx.arc(cx, cy, d.range, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = d.polarity === 'pos' ? 'rgba(255,140,110,.25)' : 'rgba(110,180,255,.25)';
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 9]);
          ctx.beginPath(); ctx.arc(cx, cy, d.range, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          // Pulsierende Feldringe
          const pulse = (t * 0.8 + d.phase) % 1;
          ctx.strokeStyle = d.polarity === 'pos' ? 'rgba(255,140,110,.4)' : 'rgba(110,180,255,.4)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const r = ((pulse + i / 3) % 1) * d.range;
            ctx.globalAlpha = 1 - r / d.range;
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // Kraft-Pfeile: zeigen, was das Feld MIT DER AKTUELLEN Polarität
          // der Kugel macht (bei 'field' polaritätsabhängig).
          // Grün = zieht an (Pfeile nach innen), Rot =stößt ab (nach außen).
          let flow = 0; // +1 anziehen, -1 abstoßen
          if (d.mode === 'pull') flow = 1;
          else if (d.mode === 'push') flow = -1;
          else if (d.mode === 'field') {
            const pol = game.state ? game.state.polarity : 'neutral';
            if (pol !== 'neutral') flow = pol === d.polarity ? -1 : 1;
          }
          if (flow !== 0) {
            const col = flow > 0 ? 'rgba(140,255,170,.6)' : 'rgba(255,150,120,.6)';
            ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
            const arrows = 6;
            for (let i = 0; i < arrows; i++) {
              const a = (i / arrows) * Math.PI * 2 + t * 0.12;
              // Radius wandert mit der Zeit: beim Anziehen nach innen,
              // beim Abstoßen nach außen
              const ph = (t * 0.45 + d.phase * 0.16 + i / arrows) % 1;
              const r = flow > 0 ? d.range * (1 - ph) : d.range * ph;
              if (r < 24 || r > d.range) continue;
              const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
              const dir = flow > 0 ? a + Math.PI : a; // Spitze in Krfterichtung
              ctx.beginPath();
              ctx.moveTo(px + Math.cos(dir + 2.6) * 7, py + Math.sin(dir + 2.6) * 7);
              ctx.lineTo(px, py);
              ctx.lineTo(px + Math.cos(dir - 2.6) * 7, py + Math.sin(dir - 2.6) * 7);
              ctx.stroke();
            }
          } else if (d.mode === 'field') {
            // neutral: keine Richtung – kleine Erinnerung an die Umschalt-Taste
            ctx.fillStyle = 'rgba(200,220,255,.55)';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Q: + / −', cx, cy + d.range * 0.55);
          }
          // Magnetskörper
          ctx.fillStyle = '#3a4152';
          ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = d.polarity === 'pos' ? '#ff8f6f' : '#6fb8ff';
          ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(d.polarity === 'pos' ? '+' : '−', cx, cy + 1);
          ctx.restore();
          break;
        }
        case 'fragile': {
          if (d.broken) {
            // Trümmer andeuten
            ctx.save();
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = '#6a5f4a';
            for (let i = 0; i < 4; i++) {
              ctx.fillRect(d.rect.x + 8 + i * 14, d.rect.y + d.rect.h - 10, 8, 6);
            }
            ctx.restore();
            break;
          }
          ctx.save();
          const unsafe = d.used + 1 >= d.maxSteps;
          const { x, y, w, h } = d.rect;
          ctx.fillStyle = '#30272a';
          ctx.fillRect(x, y, w, h);
          for (let py = y; py < y + h; py += tile) {
            for (let px = x; px < x + w; px += tile) {
              ctx.fillStyle = unsafe ? '#963e34' : '#927356';
              ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
              ctx.fillStyle = unsafe ? '#ff8b67' : '#e5c595';
              ctx.fillRect(px + 4, py + 4, tile - 8, 2);
              ctx.strokeStyle = '#211b22';
              ctx.lineWidth = unsafe ? 5 : 2;
              ctx.beginPath();
              ctx.moveTo(px + 18, py);
              ctx.lineTo(px + 36, py + 24);
              ctx.lineTo(px + 25, py + 41);
              ctx.lineTo(px + 33, py + tile);
              ctx.moveTo(px + 36, py + 24);
              ctx.lineTo(px + tile, py + 17);
              if (d.used) {
                ctx.moveTo(px + 25, py + 41);
                ctx.lineTo(px + 13, py + 35);
                ctx.lineTo(px, py + 45);
              }
              ctx.stroke();
            }
          }
          ctx.strokeStyle = unsafe ? '#ffb197' : '#ffde9a';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
          if (unsafe) {
            ctx.fillStyle = '#291d23';
            ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 13, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffdbab';
            ctx.font = 'bold 20px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', x + w / 2, y + h / 2);
          }
          ctx.restore();
          break;
        }
        case 'bridge': {
          const a = d.anim;
          ctx.save();
          if (a > 0.05) {
            ctx.globalAlpha = a;
            ctx.fillStyle = '#5a6478';
            ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
            ctx.strokeStyle = '#9fe8ff';
            ctx.strokeRect(d.rect.x + 1, d.rect.y + 1, d.rect.w - 2, d.rect.h - 2);
          } else {
            // eingefahren: nur Führungen
            ctx.strokeStyle = 'rgba(120,140,170,.4)';
            ctx.setLineDash([6, 6]);
            ctx.strokeRect(d.rect.x + 2, d.rect.y + 2, d.rect.w - 4, d.rect.h - 4);
          }
          ctx.restore();
          break;
        }
        case 'movingPlatform': {
          ctx.save();
          const px = d.x - d.w / 2, py = d.y - d.h / 2;
          const depth = Math.min(10, d.h * .24);
          const bevel = Math.min(7, d.w / 5, d.h / 5);
          const surface = ctx.createLinearGradient(px, py, px, py + d.h);
          surface.addColorStop(0, '#69819b');
          surface.addColorStop(.16, '#3c526d');
          surface.addColorStop(1, '#1a2c46');
          ctx.fillStyle = '#040b16';
          ctx.beginPath(); ctx.roundRect(px, py + depth, d.w, d.h, bevel); ctx.fill();
          ctx.fillStyle = surface;
          ctx.strokeStyle = '#92c5ef';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.roundRect(px, py, d.w, d.h, bevel); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#a5dcff';
          ctx.fillRect(px + d.w * .12, py + d.h - 1, d.w * .2, 2);
          ctx.fillRect(px + d.w * .68, py + d.h - 1, d.w * .2, 2);
          ctx.restore();
          break;
        }
        case 'teleporter': {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * 2 + d.phase);
          ctx.strokeStyle = '#9fe8ff';
          ctx.lineWidth = 3;
          for (let i = 0; i < 3; i++) {
            ctx.rotate(Math.PI * 2 / 3);
            ctx.beginPath();
            ctx.arc(0, 0, 14, 0, Math.PI * 1.2);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(159,232,255,.25)';
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          break;
        }
        case 'tube': {
          if (d.path.length < 2) break;
          ctx.save();
          ctx.strokeStyle = 'rgba(159,232,255,.5)';
          ctx.lineWidth = 26;
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(d.path[0][0], d.path[0][1]);
          for (let i = 1; i < d.path.length; i++) ctx.lineTo(d.path[i][0], d.path[i][1]);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(159,232,255,.9)';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Ein-/Ausgänge
          for (const [ex, ey] of [d.path[0], d.path[d.path.length - 1]]) {
            ctx.fillStyle = '#2a3140';
            ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#9fe8ff';
            ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'crate': case 'ball': {
          ctx.save();
          if (d.kind === 'ball') {
            const g = ctx.createRadialGradient(d.x - 6, d.y - 8, 4, d.x, d.y, d.radius);
            g.addColorStop(0, '#d8e0ea'); g.addColorStop(0.6, '#8a97a8'); g.addColorStop(1, '#4a5564');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2); ctx.fill();
          } else {
            const r = d.radius;
            ctx.translate(d.x, d.y);
            ctx.fillStyle = '#03081177';
            ctx.fillRect(-r + 3, -r + 5, r * 2, r * 2);
            const alloy = ctx.createLinearGradient(-r, -r, r, r);
            alloy.addColorStop(0, '#c19e68');
            alloy.addColorStop(.4, '#715737');
            alloy.addColorStop(1, '#30231d');
            ctx.fillStyle = alloy;
            ctx.strokeStyle = '#e9bc7c';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.roundRect(-r, -r, r * 2, r * 2, Math.min(5, r / 2));
            ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#1d2131cc';
            ctx.beginPath();
            ctx.moveTo(-r * .7, -r * .7); ctx.lineTo(r * .7, r * .7);
            ctx.moveTo(r * .7, -r * .7); ctx.lineTo(-r * .7, r * .7);
            ctx.stroke();
            ctx.fillStyle = '#1b2232';
            ctx.fillRect(-r * .42, -r * .21, r * .84, r * .42);
            ctx.fillStyle = '#ffd595';
            ctx.fillRect(-r * .3, -r * .06, r * .6, r * .12);
          }
          ctx.restore();
          break;
        }
        case 'shop': {
          ctx.save();
          const glow = 0.5 + 0.3 * Math.sin(t * 3);
          ctx.fillStyle = `rgba(255,210,127,${0.15 + d.dwell * 0.3})`;
          ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
          ctx.strokeStyle = `rgba(255,210,127,${glow})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(d.rect.x + 2, d.rect.y + 2, d.rect.w - 4, d.rect.h - 4);
          // Angebots-Symbol
          const offer = d.items[d.bought % d.items.length];
          if (offer) {
            const def = game.cfg.items[offer.item] || { symbol: '?' };
            ctx.fillStyle = '#ffd27f';
            ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(def.symbol, d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2 - 6);
            ctx.font = '11px sans-serif';
            ctx.fillText(`${offer.price}⬡`, d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2 + 12);
          }
          ctx.restore();
          break;
        }
        case 'oneway': {
          ctx.save();
          ctx.strokeStyle = 'rgba(160,220,160,.6)';
          ctx.lineWidth = 2;
          const [dx, dy] = d.dir;
          for (let i = 0; i < 3; i++) {
            const ax = d.rect.x + d.rect.w / 2 + dx * (i * 14 - 14);
            const ay = d.rect.y + d.rect.h / 2 + dy * (i * 14 - 14);
            ctx.beginPath();
            ctx.moveTo(ax - dy * 8 - dx * 6, ay - dx * 8 - dy * 6);
            ctx.lineTo(ax + dx * 6, ay + dy * 6);
            ctx.lineTo(ax + dy * 8 - dx * 6, ay + dx * 8 - dy * 6);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'bomb': {
          if (!d.active && (!d.placed || d.spent)) break;
          ctx.save();
          const blink = d.active && Math.sin(t * (d.fuse < 1 ? 20 : 8)) > 0;
          ctx.fillStyle = blink ? '#ff6f4f' : '#4a3a2a';
          ctx.beginPath(); ctx.arc(d.x, d.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffd27f';
          ctx.strokeRect(d.x - 12, d.y - 12, 24, 24);
          if (d.placed) {
            ctx.lineWidth = 3;
            const progress = d.active ? d.fuse / (s.fuse ?? 2) : 1;
            ctx.beginPath();
            ctx.arc(d.x, d.y, 24, -Math.PI / 2, Math.PI * (2 * progress - .5));
            ctx.stroke();
            ctx.fillStyle = '#ffd27f';
            ctx.font = 'bold 18px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⁕', d.x, d.y);
          }
          ctx.restore();
          break;
        }
      }
    }
  }

  // ---------------- Kugel ----------------
  drawBall(ctx, player, x, y) {
    const b = player.body;
    const r = b.radius;

    let scale = 1;
    if (player.state === 'falling') {
      const t = Math.min(player.fallTimer / player.cfg.fall.duration, 1);
      scale = 1 - t * 0.85;
      if (!this.reducedMotion.matches) y += t * t * 64;
    }
    if (scale <= 0.02) return;
    const rr = r * scale;

    // Schatten
    ctx.save();
    ctx.globalAlpha = player.state === 'falling' ? Math.max(0, 0.35 - player.fallTimer * 0.4) : 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, rr * 0.95, rr * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glaskern mit Chromkante und reflektiertem Sektorlicht.
    const positive = player.polarityView === 'pos';
    const negative = player.polarityView === 'neg';
    const poleColor = positive ? '#ff8f6f' : negative ? '#6fb8ff' : null;
    const g = ctx.createRadialGradient(x - rr * .37, y - rr * .46, 0, x, y, rr);
    g.addColorStop(0, '#fbffff');
    g.addColorStop(.24, positive ? '#ffe0c4' : '#c2f4ff');
    g.addColorStop(.54, poleColor || '#699fc6');
    g.addColorStop(.78, positive ? '#86352e' : negative ? '#244eab' : '#263d71');
    g.addColorStop(.94, '#121c38');
    g.addColorStop(1, '#648aab');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = poleColor || this.theme.glow;
    ctx.globalAlpha = .68;
    ctx.lineWidth = rr * .16;
    ctx.beginPath();
    ctx.arc(x - rr * .08, y - rr * .05, rr * .82, .25, 1.65);
    ctx.stroke();
    ctx.strokeStyle = '#e6fbff';
    ctx.globalAlpha = .34;
    ctx.lineWidth = rr * .06;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * .97, rr * .29, -.55, .28, Math.PI * .83);
    ctx.stroke();
    ctx.restore();

    // Rollbewegung: Markierungspunkte rotieren entlang der Fahrachse
    if (b.speed > 5 && player.state === 'rolling') {
      const a = b.rollAngle;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#0c203b';
      for (const off of [0, Math.PI]) {
        const ang = a + off;
        const mx = x + Math.cos(ang) * b.rollDirX * rr * 0.55 + Math.sin(ang) * -b.rollDirY * rr * 0.35;
        const my = y + Math.cos(ang) * b.rollDirY * rr * 0.55 + Math.sin(ang) * b.rollDirX * rr * 0.35;
        ctx.beginPath();
        ctx.arc(mx, my, rr * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Glanzpunkt + Lichtreflex
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x - rr * .35, y - rr * .43, rr * .24, rr * .11, -.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(x + rr * 0.3, y + rr * 0.35, rr * 0.35, rr * 0.2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Schutzschild
    if (player.shieldView) {
      ctx.save();
      ctx.strokeStyle = 'rgba(127,232,160,.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = poleColor || '#e1f3ff70';
    ctx.lineWidth = poleColor ? rr * .17 : 1;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();

    // Festes Vorzeichen auf der Kugel, auch bei kleinem Zoom und ohne Farbe erkennbar.
    if (poleColor) {
      ctx.save();
      const arm = rr * .32;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x + arm, y);
      if (positive) {
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
      }
      ctx.strokeStyle = '#101429';
      ctx.lineWidth = rr * .32;
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = rr * .17;
      ctx.stroke();
      ctx.restore();
    }
  }
}
