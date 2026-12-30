// Effects – dezente Partikeleffekte (Phasen 3/6): Funken, Staub, Splitter,
// Aufnehmer-Glanz, Explosionen. Reine Grafik, keine Spiellogik.

export class Effects {
  constructor() {
    this.particles = [];
  }

  burst(x, y, color, count = 12, speed = 180, life = 0.6) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: life * (0.5 + Math.random() * 0.5), age: 0,
        color, size: 1.5 + Math.random() * 2.5, kind: 'spark',
      });
    }
  }

  dust(x, y, dirX, dirY, color = 'rgba(200,200,200,0.5)') {
    this.particles.push({
      x, y, vx: -dirX * 40 + (Math.random() - 0.5) * 30,
      vy: -dirY * 40 + (Math.random() - 0.5) * 30,
      life: 0.4, age: 0, color, size: 2 + Math.random() * 2, kind: 'dust',
    });
  }

  ring(x, y, color, maxR = 60) {
    this.particles.push({ x, y, r: 4, maxR, life: 0.5, age: 0, color, kind: 'ring' });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) { this.particles.splice(i, 1); continue; }
      if (p.kind === 'ring') { p.r += (p.maxR - p.r) * 8 * dt; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-3 * dt); p.vy *= Math.exp(-3 * dt);
    }
    // Obergrenze gegen Bildlast
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  render(ctx) {
    for (const p of this.particles) {
      const k = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, k);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        const size = p.size * k;
        if (p.kind === 'spark') {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillRect(-size * 1.6, -size / 2, size * 2.6, size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
