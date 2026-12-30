// Spielerkugel: Zustand (rollen / fallen / Ziel erreicht), Materialabhängigkeit,
// adaptive Substeps gegen Durchdringen dünner Wände bei hoher Geschwindigkeit.
import { Body } from './Physics.js';
import { resolveCircleRects, wallRectsAround } from './Collision.js';

export const STATE = { ROLLING: 'rolling', FALLING: 'falling', RESPAWN: 'respawn', FINISHED: 'finished' };

export class Player {
  constructor(cfg) {
    this.cfg = cfg;
    this.body = new Body(0, 0, cfg.ball.radius);
    this.state = STATE.ROLLING;
    this.fallTimer = 0;
    this.lastImpact = -1; // stärkster Wandkontakt dieses Schritts (px/s)
  }

  spawnAt(x, y) {
    this.body.reset(x, y);
    this.state = STATE.ROLLING;
    this.fallTimer = 0;
  }

  // Ein fester Physikschritt. hasImpulse: wurde in diesem Schritt ein
  // Maus-/Tastaturimpuls verarbeitet? extAx/extAy: externe Beschleunigung.
  step(dt, world, hasImpulse, extAx, extAy) {
    if (this.state === STATE.FINISHED) return;

    if (this.state === STATE.FALLING) {
      // Fallanimation: Kugel zieht minimal weiter und schrumpft (Renderer)
      this.fallTimer += dt;
      this.body.x += this.body.vx * dt * 0.3;
      this.body.y += this.body.vy * dt * 0.3;
      this.body.vx *= 0.98; this.body.vy *= 0.98;
      if (this.fallTimer >= this.cfg.fall.duration) this.state = STATE.RESPAWN;
      return;
    }

    const body = this.body;
    const cfg = this.cfg.physics;

    // Startposition merken für interpolierte Darstellung
    body.prevX = body.x;
    body.prevY = body.y;

    // Adaptive Teil schritte: maximal cfg.substepTravel * Radius pro Teilschritt,
    // damit die Kugel bei hoher Geschwindigkeit keine dünnen Wände durchdringt.
    const travel = body.speed * dt;
    let steps = Math.ceil(travel / (body.radius * cfg.substepTravel));
    steps = Math.min(Math.max(steps, 1), cfg.maxSubsteps);
    const subDt = dt / steps;

    this.lastImpact = -1;
    const mat = world.materialAt(body.x, body.y, this.cfg.materials);

    for (let i = 0; i < steps; i++) {
      body.integrate(subDt, cfg, mat.friction, extAx, extAy, hasImpulse);

      // Kollision mit Wand-Tiles in der Nähe
      const rects = wallRectsAround(world, body.x, body.y, body.radius, 64);
      const impact = resolveCircleRects(body, rects, cfg);
      if (impact > this.lastImpact) this.lastImpact = impact;

      // Abgrund: Mittelpunkt verlässt die Plattform ausreichend weit
      if (!world.isFloorAt(body.x, body.y)) {
        this.state = STATE.FALLING;
        this.fallTimer = 0;
        return;
      }
    }

    if (world.isGoalAt(body.x, body.y)) this.state = STATE.FINISHED;
  }
}