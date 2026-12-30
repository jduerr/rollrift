// Renderer – Canvas 2D, zeichnet nur den sichtbaren Bereich plus Rand.
// Phase 1: bewusst schlicht, aber mit Materialunterschieden, Abgründen,
// Wandkanten und einer kugel mit Schatten, Glanzpunkt und Rollbewegung.

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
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

  // Deterministischer Pseudo-Zufall pro Tile (für dezente Struktur)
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

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Abgrund-Hintergrund
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Welttransformation: Kamera-Mittelpunkt -> Bildschirmmitte, mit Zoom
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(z, z);
    ctx.translate(-cam.x, -cam.y);

    // Sichtbarer Bereich plus 1 Tile Rand
    const halfW = this.viewW / (2 * z), halfH = this.viewH / (2 * z);
    const x0 = Math.floor((cam.x - halfW) / tile) - 1;
    const x1 = Math.ceil((cam.x + halfW) / tile) + 1;
    const y0 = Math.floor((cam.y - halfH) / tile) - 1;
    const y1 = Math.ceil((cam.y + halfH) / tile) + 1;

    // --- Boden- und Wand-Tiles ---
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = world.tileAt(tx, ty);
        const px = tx * tile, py = ty * tile;
        if (c === '#') {
          this.drawWall(ctx, px, py, tile, tx, ty);
        } else if (c === 'i') {
          this.drawFloor(ctx, px, py, tile, tx, ty, '#bfe3f2', '#8fc8de');
          this.drawIceSheen(ctx, px, py, tile, tx, ty);
        } else if (c === 'b') {
          this.drawFloor(ctx, px, py, tile, tx, ty, '#5a6478', '#49536a');
        } else if (c === '.' || c === 'S' || c === 'Z') {
          this.drawFloor(ctx, px, py, tile, tx, ty);
        }
        // ' ' (Abgrund): nichts zeichnen -> Hintergrund bleibt sichtbar
      }
    }

    // Zielmarker
    if (world.goal) {
      const gx = world.goal.x * tile, gy = world.goal.y * tile;
      const pulse = 0.75 + 0.25 * Math.sin(game.time * 4);
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = `rgba(120, 230, 160, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx, gy, 20 + 4 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(120, 230, 160, ${0.25 * pulse})`;
      ctx.beginPath();
      ctx.arc(gx, gy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // --- Kugel (interpolierte Position) ---
    const b = game.player.body;
    const rx = b.prevX + (b.x - b.prevX) * alpha;
    const ry = b.prevY + (b.y - b.prevY) * alpha;
    this.drawBall(ctx, game.player, rx, ry, game.time);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawFloor(ctx, px, py, tile, tx, ty, base = '#3d4657', edge = '#2f3747') {
    const h = Renderer.hash(tx, ty);
    ctx.fillStyle = base;
    ctx.fillRect(px, py, tile, tile);
    // dezente Materialstruktur: leichte Helligkeitsschwankung
    ctx.fillStyle = `rgba(255,255,255,${0.02 + h * 0.05})`;
    ctx.fillRect(px, py, tile, 6);
    ctx.fillStyle = `rgba(0,0,0,${0.05 + h * 0.08})`;
    ctx.fillRect(px, py + tile - 6, tile, 6);
    // Fugenraster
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

  drawWall(ctx, px, py, tile, tx, ty) {
    // Wand mit räumlich wirkender Oberkante
    ctx.fillStyle = '#20242e';
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = '#39404f';
    ctx.fillRect(px, py, tile, tile - 8);
    ctx.fillStyle = '#4a5264';
    ctx.fillRect(px, py, tile, 6);
    ctx.strokeStyle = '#171a22';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
  }

  drawBall(ctx, player, x, y, time) {
    const b = player.body;
    const r = b.radius;

    // Fallanimation: schrumpfende Kugel + verschwindender Schatten
    let scale = 1;
    if (player.state === 'falling') {
      const t = Math.min(player.fallTimer / 0.9, 1);
      scale = 1 - t * 0.85;
    }
    if (scale <= 0.02) return;
    const rr = r * scale;

    // Schatten (bleibt bei Fall kurz stehen und verblasst)
    ctx.save();
    ctx.globalAlpha = player.state === 'falling' ? Math.max(0, 0.35 - player.fallTimer * 0.4) : 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, rr * 0.95, rr * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Kugelkörper: metallischer Verlauf
    const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.4, rr * 0.15, x, y, rr);
    g.addColorStop(0, '#e8eef6');
    g.addColorStop(0.45, '#9fb0c4');
    g.addColorStop(0.8, '#5c6b80');
    g.addColorStop(1, '#394352');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();

    // Rollbewegung: zwei Markierungspunkte rotieren entlang der Fahrachse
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

    // Glanzpunkt
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - rr * 0.35, y - rr * 0.4, rr * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rand
    ctx.strokeStyle = 'rgba(20,26,36,.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
}