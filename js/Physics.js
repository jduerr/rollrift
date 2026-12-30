// Kugelphysik: Integration, Impulse, Dämpfung.
// Bewusst einfach und kontrollierbar gehalten – Spielbarkeit vor Genauigkeit.

export class Body {
  constructor(x, y, radius) {
    this.x = x; this.y = y;             // Position (Vektor, frei ohne Raster)
    this.vx = 0; this.vy = 0;           // Geschwindigkeit
    this.prevX = x; this.prevY = y;     // für interpolierte Darstellung
    this.radius = radius;
    this.rollAngle = 0;                 // sichtbare Rollbewegung (Radien)
    this.rollDirX = 1; this.rollDirY = 0; // Rollachse für die Grafik
  }

  get speed() { return Math.hypot(this.vx, this.vy); }

  reset(x, y) {
    this.x = x; this.y = y;
    this.prevX = x; this.prevY = y;
    this.vx = 0; this.vy = 0;
    this.rollAngle = 0;
  }

  // Relative Mausbewegung wird als Geschwindigkeitsimpuls (px/s) aufgeschaltet.
  // Impulse sind ereignisbasiert und damit unabhängig von der Framerate.
  applyImpulse(ix, iy, cfg) {
    this.vx += ix / cfg.mass;
    this.vy += iy / cfg.mass;
    this.clampSpeed(cfg);
  }

  clampSpeed(cfg) {
    const s = this.speed;
    if (s > cfg.maxSpeed) {
      const k = cfg.maxSpeed / s;
      this.vx *= k; this.vy *= k;
    }
  }

  // Ein Teilschritt Integration (dt klein, z.B. fester Physikschritt oder Substep).
  // materialFriction: Multiplikator des Rollwiderstands (Eis << 1).
  // extAx/extAy: externe Beschleunigungen (z.B. Tastatursteuerung).
  integrate(dt, cfg, materialFriction, extAx, extAy, hasImpulse) {
    // Externe Beschleunigungen (Beschleunigung = Kraft/Masse, hier direkt vorgegeben)
    if (extAx || extAy) {
      this.vx += (extAx / cfg.mass) * dt;
      this.vy += (extAy / cfg.mass) * dt;
    }

    // Rollwiderstand: exponentielle lineare Dämpfung (physikalisch plausible
    // Näherung für rollende Reibung). Auf Eis gilt die Dämpfung (inkl.
    // Bremswirkung) jeweils nur Anteilig nach Materialreibungsgrad.
    let damp = cfg.rollingResistance;
    if (!hasImpulse) damp += cfg.braking;
    damp *= materialFriction;
    this.vx *= Math.exp(-damp * dt);
    this.vy *= Math.exp(-damp * dt);

    // Ruheschwelle: verhindert Zittern im Stillstand. Gilt nur OHNE externe
    // Kraft – sonst könnte eine liegende Kugel von Magneten/Ventilatoren/
    // Förderbändern nie in Bewegung gebracht werden (Kraft pro Schritt
    // < Schwelle => sofortiges Wegnullen, für immer).
    if (hasImpulse === false && !extAx && !extAy) {
      const s = this.speed;
      if (s < cfg.restSpeed && s > 0) {
        const k = Math.max(0, (s - cfg.restSpeed) / s);
        this.vx *= k; this.vy *= k;
        if (this.speed < 0.5) { this.vx = 0; this.vy = 0; }
      }
    }

    this.clampSpeed(cfg);

    // Position aktualisieren
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Sichtbare Rollbewegung: zurückgelegte Strecke / Radius, Richtung = Fahrtrichtung
    const dist = Math.hypot(this.vx, this.vy) * dt;
    if (dist > 0.001) {
      this.rollDirX = this.vx / (this.speed || 1);
      this.rollDirY = this.vy / (this.speed || 1);
      this.rollAngle += dist / this.radius;
    }
  }
}