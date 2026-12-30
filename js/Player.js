// Spielerkugel: Zustand (rollen / fallen / Ziel erreicht), Materialabhängigkeit,
// adaptive Substeps gegen Durchdringen dünner Wände bei hoher Geschwindigkeit.
import { Body } from './Physics.js';
import { resolveCircleRects } from './Collision.js';

export const STATE = { ROLLING: 'rolling', FALLING: 'falling', RESPAWN: 'respawn', FINISHED: 'finished' };

export class Player {
  constructor(cfg) {
    this.cfg = cfg;
    this.body = new Body(0, 0, cfg.ball.radius);
    this.state = STATE.ROLLING;
    this.fallTimer = 0;
    this.lastImpact = -1; // stärkster Wandkontakt dieses Schritts (px/s)
    this.wallContact = { impact: -1, x: 0, y: 0, nx: 0, ny: 0 };
  }

  spawnAt(x, y) {
    this.body.reset(x, y);
    this.state = STATE.ROLLING;
    this.fallTimer = 0;
  }

  // Ein fester Physikschritt. hasImpulse: wurde in diesem Schritt ein
  // Maus-/Tastaturimpuls verarbeitet? extAx/extAy: externe Beschleunigung.
  // iceFrictionOverride: Haftreifen wirken auf Eis (höherer Reibungsgrad).
  step(dt, world, hasImpulse, extAx, extAy, iceFrictionOverride = null) {
    this.lastImpact = -1;
    this.wallContact.impact = -1;
    if (this.state === STATE.FINISHED) return;

    if (this.state === STATE.FALLING) {
      // Fallanimation: Kugel zieht minimal weiter und schrumpft (Renderer)
      this.fallTimer += dt;
      this.body.prevX = this.body.x;
      this.body.prevY = this.body.y;
      this.body.x += this.body.vx * dt * 0.3;
      this.body.y += this.body.vy * dt * 0.3;
      this.body.vx *= 0.98; this.body.vy *= 0.98;
      if (this.fallTimer >= this.cfg.fall.duration) this.state = STATE.RESPAWN;
      return;
    }

    const body = this.body;
    const cfg = this.cfg.physics;
    let material = world.materialAt(body.x, body.y);
    if (iceFrictionOverride !== null && material === this.cfg.materials.ice) {
      material = { friction: iceFrictionOverride };
    }

    // Startposition merken für interpolierte Darstellung
    body.prevX = body.x;
    body.prevY = body.y;

    // Adaptive Teil schritte: maximal cfg.substepTravel * Radius pro Teilschritt,
    // damit die Kugel bei hoher Geschwindigkeit keine dünnen Wände durchdringt.
    const travel = body.speed * dt;
    let steps = Math.ceil(travel / (body.radius * cfg.substepTravel));
    steps = Math.min(Math.max(steps, 1), cfg.maxSubsteps);
    const subDt = dt / steps;

    for (let i = 0; i < steps; i++) {
      body.integrate(subDt, cfg, material.friction, extAx, extAy, hasImpulse);

      // Kollision mit Wand-Tiles, Türen und zerstörbaren Wänden
      const rects = world.solidRectsAround(body.x, body.y, body.radius);
      const impact = resolveCircleRects(body, rects, cfg, this.wallContact);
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
