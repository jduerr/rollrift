// Kamera: klassische Draufsicht, folgt der Kugel weich, ohne Rotation.
export class Camera {
  constructor() {
    this.x = 0; this.y = 0;   // Mittelpunkt in Weltkoordinaten (Pixel)
    this.zoom = 1;
    this.inited = false;
  }

  snapTo(x, y) {
    this.x = x; this.y = y;
    this.inited = true;
  }

  // cfg: camera-Konfiguration. levelW/H, viewW/H in logischen Pixeln.
  update(dt, targetX, targetY, levelW, levelH, viewW, viewH, cfg) {
    const z = this.zoom;
    const halfW = viewW / (2 * z);
    const halfH = viewH / (2 * z);

    // Weiche multidirektionale Nachführung (exponentiell, framerateunabhängig)
    if (!this.inited) { this.snapTo(targetX, targetY); this.inited = true; }
    const k = 1 - Math.exp(-cfg.lag * dt);
    this.x += (targetX - this.x) * k;
    this.y += (targetY - this.y) * k;

    // Begrenzung an den Levelgrenzen
    this.x = this.clampAxis(this.x, levelW, halfW);
    this.y = this.clampAxis(this.y, levelH, halfH);
  }

  overview(progress, levelW, levelH, viewW, viewH) {
    const fit = Math.min(viewW / levelW, viewH / levelH) * .94;
    const wideZoom = Math.min(fit, this.zoom * .9);
    const ease = progress * progress * (3 - 2 * progress);
    const zoom = wideZoom + (this.zoom - wideZoom) * ease;
    const centerX = levelW / 2, centerY = levelH / 2;
    return {
      x: this.clampAxis(centerX + (this.x - centerX) * ease, levelW, viewW / (2 * zoom)),
      y: this.clampAxis(centerY + (this.y - centerY) * ease, levelH, viewH / (2 * zoom)),
      zoom,
    };
  }

  clampAxis(v, size, half) {
    if (size <= half * 2) return size / 2; // Level kleiner als Ansicht: zentrieren
    return Math.min(Math.max(v, half), size - half);
  }
}
