// Renderer – Canvas 2D mit 2,5D-Optik bei echter 2D-Physik.
// Zeichnet nur den sichtbaren Bereich (+ Rand), prozedurale Materialstrukturen,
// animierte Objekte, Partikel und eine hochwertige Kugeldarstellung.
import { THEMES } from './Config.js';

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

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.abyssCache = new Map(); // Theme+Ebene -> { pattern, size, factor, drift }
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * this.dpr);
    this.canvas.height = Math.floor(window.innerHeight * this.dpr);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
  }

  static hash(tx, ty) {
    let h = (tx * 374761393 + ty * 668265263) | 0;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  render(game, alpha) {
    const { ctx, dpr } = this;
    const cam = game.camera;
    const world = game.world;
    const tile = 64;
    const z = cam.zoom;
    const theme = THEMES[(world.level && world.level.theme) || 'werkstatt'] || THEMES.werkstatt;
    this.theme = theme;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = theme.void;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    // Abgrund-Parallax: liegt über dem Void-Fill, unter den undurchsichtigen
    // Tiles – scheint deshalb nur durch die Löcher.
    this.renderAbyss(ctx, cam, theme, game.time);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(z, z);
    ctx.translate(-cam.x, -cam.y);

    const halfW = this.viewW / (2 * z), halfH = this.viewH / (2 * z);
    const x0 = Math.floor((cam.x - halfW) / tile) - 1;
    const x1 = Math.ceil((cam.x + halfW) / tile) + 1;
    const y0 = Math.floor((cam.y - halfH) / tile) - 1;
    const y1 = Math.ceil((cam.y + halfH) / tile) + 1;

    // --- Tiles ---
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = world.tileAt(tx, ty);
        const px = tx * tile, py = ty * tile;
        if (c === '#') this.drawWall(ctx, px, py, tile, tx, ty, theme);
        else if (c === 'x') this.drawDestructibleTile(ctx, px, py, tile, tx, ty, theme);
        else if (c === 'i') { this.drawFloor(ctx, px, py, tile, tx, ty, theme, theme.ice, theme.iceEdge); this.drawIceSheen(ctx, px, py, tile, tx, ty); }
        else if (c === 'b') this.drawFloor(ctx, px, py, tile, tx, ty, theme, '#5a6478', '#49536a');
        else if (c === '.' || c === 'S' || c === 'Z') this.drawFloor(ctx, px, py, tile, tx, ty, theme);
      }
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

    // --- Objekte ---
    if (world.objects) this.renderObjects(ctx, game, x0, y0, x1, y1, tile);

    // Zielmarker
    if (world.goal) {
      const gx = world.goal.x * tile, gy = world.goal.y * tile;
      const pulse = 0.75 + 0.25 * Math.sin(game.time * 4);
      ctx.save();
      ctx.strokeStyle = `rgba(120, 230, 160, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(gx, gy, 20 + 4 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(120, 230, 160, ${0.25 * pulse})`;
      ctx.beginPath(); ctx.arc(gx, gy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // --- Kugel ---
    const b = game.player.body;
    const rx = b.prevX + (b.x - b.prevX) * alpha;
    const ry = b.prevY + (b.y - b.prevY) * alpha;
    this.drawBall(ctx, game.player, rx, ry, game.time);

    // Partikel
    game.effects.render(ctx);

    ctx.restore();

    // dezente Vignette (Bildschirm-Layout)
    const vg = ctx.createRadialGradient(
      this.viewW / 2, this.viewH / 2, Math.min(this.viewW, this.viewH) * 0.45,
      this.viewW / 2, this.viewH / 2, Math.max(this.viewW, this.viewH) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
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
  drawFloor(ctx, px, py, tile, tx, ty, theme, base, edge) {
    base = base || theme.floor; edge = edge || theme.floorEdge;
    const h = Renderer.hash(tx, ty);
    ctx.fillStyle = base;
    ctx.fillRect(px, py, tile, tile);
    // dezente Materialstruktur
    ctx.fillStyle = `rgba(255,255,255,${0.02 + h * 0.04})`;
    ctx.fillRect(px, py, tile, 6);
    ctx.fillStyle = `rgba(0,0,0,${0.05 + h * 0.08})`;
    ctx.fillRect(px, py + tile - 6, tile, 6);
    // Plattendetails: Schrauben/Nieten
    if (h > 0.72) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.arc(px + 10, py + 10, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + tile - 10, py + tile - 10, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
  }

  drawIceSheen(ctx, px, py, tile, tx, ty) {
    const h = Renderer.hash(tx, ty);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#eaf9ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 8 + h * 20, py + tile - 10);
    ctx.lineTo(px + 26 + h * 20, py + 10);
    ctx.stroke();
    ctx.restore();
  }

  drawWall(ctx, px, py, tile, tx, ty, theme) {
    ctx.fillStyle = theme.wall;
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(px, py, tile, tile - 8);
    ctx.fillStyle = theme.wallHi;
    ctx.fillRect(px, py, tile, 6);
    // weicher Schlagschatten nach unten/rechts
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px, py + tile - 8, tile, 8);
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
  }

  drawDestructibleTile(ctx, px, py, tile, tx, ty, theme) {
    this.drawFloor(ctx, px, py, tile, tx, ty, theme, '#6a5f4a', '#57493a');
    // Risse
    const h = Renderer.hash(tx, ty);
    ctx.strokeStyle = 'rgba(30,25,15,.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 10 + h * 10, py + 6);
    ctx.lineTo(px + 30, py + 30 + h * 10);
    ctx.lineTo(px + 20 + h * 20, py + tile - 8);
    ctx.moveTo(px + 40, py + 12);
    ctx.lineTo(px + 50 - h * 10, py + 40);
    ctx.stroke();
  }

  // ---------------- Objekte ----------------
  renderObjects(ctx, game, x0, y0, x1, y1, tile) {
    const t = game.time;
    for (const o of game.world.objects.objects) {
      const s = o.spec, d = o.dyn;
      const cx = (s.x + 0.5) * tile, cy = (s.y + 0.5) * tile;
      // Sichtbarkeitsfilter
      if (s.x < x0 - 4 || s.x > x1 + 4 || s.y < y0 - 4 || s.y > y1 + 4) continue;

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
          const open = d.open;
          const color = o.type === 'polLock'
            ? (d.require === 'pos' ? '#ff8f6f' : '#6fb8ff')
            : (d.color === 'red' ? '#c85050' : d.color === 'blue' ? '#5080c8' : '#50c878');
          ctx.save();
          // Zarge
          ctx.fillStyle = '#1a1e28';
          ctx.fillRect(s.x * tile, s.y * tile, w, h);
          // Türblatt fährt zur Seite
          ctx.fillStyle = color;
          const slide = open * w;
          ctx.globalAlpha = 1 - open * 0.7;
          ctx.fillRect(s.x * tile + slide, s.y * tile, w - slide, h);
          ctx.globalAlpha = 1;
          // Symbol für Farbsehschwäche
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(o.type === 'polLock' ? (d.require === 'pos' ? '+' : '−') :
            (d.color === 'red' ? '▲' : d.color === 'blue' ? '●' : '■'),
            s.x * tile + w / 2, s.y * tile + h / 2);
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
          ctx.fillStyle = d.active ? '#4a6a4a' : '#3a4152';
          ctx.fillRect(d.rect.x + 8, d.rect.y + 8, d.rect.w - 16, d.rect.h - 16);
          ctx.strokeStyle = d.active ? '#7fe8a0' : '#8a93a8';
          ctx.strokeRect(d.rect.x + 8.5, d.rect.y + 8.5, d.rect.w - 17, d.rect.h - 17);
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
            const wx = d.dir[0] ? r.x + d.dir[0] * off : r.x + 16 + i * 14;
            const wy = d.dir[1] ? r.y + d.dir[1] * off : r.y + 16 + i * 14;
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
          const cracks = d.used;
          ctx.strokeStyle = 'rgba(20,15,10,.8)';
          ctx.lineWidth = 2;
          for (let i = 0; i < cracks; i++) {
            const h = Renderer.hash(i, 7);
            ctx.beginPath();
            ctx.moveTo(d.rect.x + 10 + h * 30, d.rect.y + 4);
            ctx.lineTo(d.rect.x + 20 + h * 20, d.rect.y + d.rect.h / 2);
            ctx.lineTo(d.rect.x + 8 + h * 40, d.rect.y + d.rect.h - 4);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(200,180,140,.4)';
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(d.rect.x + 2, d.rect.y + 2, d.rect.w - 4, d.rect.h - 4);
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
          ctx.fillStyle = '#4a5264';
          ctx.fillRect(px, py, d.w, d.h);
          ctx.strokeStyle = '#8a93a8';
          ctx.strokeRect(px + 1, py + 1, d.w - 2, d.h - 2);
          ctx.fillStyle = 'rgba(255,210,127,.6)';
          ctx.beginPath(); ctx.arc(px + 8, py + d.h - 8, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + d.w - 8, py + d.h - 8, 3, 0, Math.PI * 2); ctx.fill();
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
            ctx.fillStyle = '#6a5a3a';
            ctx.fillRect(d.x - d.radius, d.y - d.radius, d.radius * 2, d.radius * 2);
            ctx.strokeStyle = '#3a3020';
            ctx.lineWidth = 2;
            ctx.strokeRect(d.x - d.radius + 2, d.y - d.radius + 2, d.radius * 2 - 4, d.radius * 2 - 4);
            ctx.beginPath();
            ctx.moveTo(d.x - d.radius, d.y - d.radius); ctx.lineTo(d.x + d.radius, d.y + d.radius);
            ctx.moveTo(d.x + d.radius, d.y - d.radius); ctx.lineTo(d.x - d.radius, d.y + d.radius);
            ctx.stroke();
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
          if (!d.active) break;
          ctx.save();
          const blink = Math.sin(t * (d.fuse < 1 ? 20 : 8)) > 0;
          ctx.fillStyle = blink ? '#ff6f4f' : '#4a3a2a';
          ctx.beginPath(); ctx.arc(d.x, d.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffd27f';
          ctx.strokeRect(d.x - 12, d.y - 12, 24, 24);
          ctx.restore();
          break;
        }
      }
    }
  }

  // ---------------- Kugel ----------------
  drawBall(ctx, player, x, y, time) {
    const b = player.body;
    const r = b.radius;

    let scale = 1;
    if (player.state === 'falling') {
      const t = Math.min(player.fallTimer / 0.9, 1);
      scale = 1 - t * 0.85;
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

    // Polarität wird vom Aufrufer via player.polarityView gesetzt
    if (player.polarityView && player.polarityView !== 'neutral') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = player.polarityView === 'pos' ? '#ff8f6f' : '#6fb8ff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, rr + 4 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Kugelkörper: metallischer Verlauf
    const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.4, rr * 0.15, x, y, rr);
    g.addColorStop(0, '#f2f6fb');
    g.addColorStop(0.45, '#a8b8cc');
    g.addColorStop(0.8, '#5c6b80');
    g.addColorStop(1, '#394352');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();

    // Rollbewegung: Markierungspunkte rotieren entlang der Fahrachse
    if (b.speed > 5 && player.state === 'rolling') {
      const a = b.rollAngle;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#2c3644';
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
    ctx.arc(x - rr * 0.35, y - rr * 0.4, rr * 0.18, 0, Math.PI * 2);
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

    ctx.strokeStyle = 'rgba(20,26,36,.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
}