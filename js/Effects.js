// Effects – kurzlebige Grafik in Weltkoordinaten, mit eigener visueller Höhe z.
// Alle Projektionen bleiben unabhängig von der ebenen Spielphysik.

export class Effects {
  constructor(reducedMotion = { matches: false }) {
    this.reducedMotion = reducedMotion;
    this.reset();
  }

  reset() {
    this.particles = [];
    this.trail = [];
    this.trailClock = 0;
    this.trailPrev = null;
  }

  burst(x, y, color, count = 12, speed = 180, life = 0.6, normal = null) {
    if (this.reducedMotion.matches) count = Math.ceil(count * .4);
    for (let i = 0; i < count; i++) {
      const a = normal ? Math.atan2(normal.ny, normal.nx) + (Math.random() - .5) * 2.2
        : Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        z: 2, vz: 40 + Math.random() * 115,
        life: life * (0.5 + Math.random() * 0.5), age: 0,
        color, size: 1.5 + Math.random() * 2.5, kind: 'spark',
      });
    }
  }

  ring(x, y, color, maxR = 60) {
    this.particles.push({ x, y, maxR, life: 0.5, age: 0, color, kind: 'ring' });
  }

  portal(x, y, color, inward = false) {
    if (this.reducedMotion.matches) {
      this.ring(x, y, color, 33);
      return;
    }
    this.particles.push({ x, y, color, inward, life: .56, age: 0, kind: 'portal' });
  }

  track(body, dt, color, boosted) {
    if (this.reducedMotion.matches || !body) {
      this.clearTrail();
      return;
    }
    // Nach Teleport/Versatz keine Linie quer durch das Level ziehen.
    const last = this.trailPrev;
    if (last && Math.hypot(body.x - last.x, body.y - last.y) > 24 + body.speed * dt) this.clearTrail();
    this.trailPrev = { x: body.x, y: body.y };
    this.trailClock += dt;
    if (body.speed < (boosted ? 100 : 250) || this.trailClock < .025) return;
    this.trailClock = 0;
    if (this.trail.length >= 14) this.trail.shift();
    this.trail.push({ x: body.x, y: body.y, age: 0, color, boosted });
  }

  clearTrail() {
    this.trail.length = 0;
    this.trailPrev = null;
    this.trailClock = 0;
  }

  update(dt) {
    for (const point of this.trail) point.age += dt;
    while (this.trail.length && this.trail[0].age >= .23) this.trail.shift();
    const drag = Math.exp(-3 * dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) { this.particles.splice(i, 1); continue; }
      if (p.kind === 'ring' || p.kind === 'portal') continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= drag; p.vy *= drag;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz = p.z > 0 ? p.vz - 420 * dt : 0;
    }
    // Obergrenze gegen Bildlast
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  renderTrail(ctx) {
    if (this.trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1], b = this.trail[i];
      const strength = 1 - a.age / .23;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 42) continue;
      ctx.strokeStyle = b.color;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineWidth = (b.boosted ? 14 : 9) * strength;
      ctx.globalAlpha = .18 * strength; ctx.stroke();
      ctx.lineWidth = 2.5 * strength;
      ctx.globalAlpha = .66 * strength; ctx.stroke();
    }
    ctx.restore();
  }

  render(ctx) {
    for (const p of this.particles) {
      const k = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, k);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        const radius = 4 + p.maxR * (1 - k * k * k);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = 6; ctx.globalAlpha = .18 * k; ctx.stroke();
        ctx.lineWidth = 1.5; ctx.globalAlpha = .9 * k; ctx.stroke();
      } else if (p.kind === 'portal') {
        this.drawPortal(ctx, p, k);
      } else {
        const size = p.size * k;
        if (p.z > 2) {
          ctx.globalAlpha = .24 * k;
          ctx.fillStyle = '#000817';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, size * 1.6, size, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y - p.z * .72);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-size * 1.6, -size / 2, size * 2.6, size);
        ctx.fillStyle = '#fff5db'; ctx.globalAlpha = k * .65;
        ctx.fillRect(-size / 3, -size / 3, size, size * .66);
      }
      ctx.restore();
    }
  }

  drawPortal(ctx, p, k) {
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = p.color;
    ctx.fillStyle = p.color;
    const travel = p.inward ? k : 1 - k;
    const base = 12 + travel * 20;
    const height = travel * 46 * (p.inward ? -1 : 1);
    ctx.globalAlpha = .19 * k;
    ctx.beginPath();
    ctx.moveTo(-base, 0); ctx.lineTo(-base * .56, -height);
    ctx.lineTo(base * .56, -height); ctx.lineTo(base, 0);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const r = base * (1 - .44 * t);
      ctx.globalAlpha = k * (.7 - t * .1);
      ctx.lineWidth = i === 0 ? 2 : 1.3;
      ctx.beginPath(); ctx.ellipse(0, -height * t, r, r * .43, 0, 0, Math.PI * 2); ctx.stroke();
      const a = i * Math.PI / 2 + travel * 4;
      ctx.fillRect(Math.cos(a) * r - 1, -height * t + Math.sin(a) * r * .43 - 1, 2, 2);
    }
  }
}
