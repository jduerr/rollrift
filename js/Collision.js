// Kollisionen: Kreis (Kugel) vs. Achsenparallele Rechtecke (Wand-Tiles).
// Methode: nächster Punkt auf dem Rechteck -> penetration -> Positionskorrektur
// getrennt von der Geschwindigkeitsauflösung (verhindert Energievermehrung).

// rects: Array von {x, y, w, h}. cfg: Physik-Konfiguration.
// Gibt den stärksten Aufprall (Geschwindigkeitsänderung normal zur Wand) zurück,
// damit Sound/Effekte angeschaltet werden können. -1 wenn kein Kontakt.
export function resolveCircleRects(body, rects, cfg, contact) {
  let maxImpact = -1;
  const r = body.radius;

  // Mehrfachdurchlauf, damit Ecken und gleichzeitige Mehrfachkontakte sauber sitzen
  for (let pass = 0; pass < 3; pass++) {
    let any = false;
    for (const rect of rects) {
      // Nächstliegender Punkt des Rechtecks zum Kugelmittelpunkt
      const cx = Math.max(rect.x, Math.min(body.x, rect.x + rect.w));
      const cy = Math.max(rect.y, Math.min(body.y, rect.y + rect.h));
      let dx = body.x - cx;
      let dy = body.y - cy;
      let distSq = dx * dx + dy * dy;

      if (distSq >= r * r) continue; // kein Kontakt

      any = true;
      let dist = Math.sqrt(distSq);
      let nx, ny;
      if (dist > 1e-6) {
        nx = dx / dist; ny = dy / dist;
      } else {
        // Mittelpunkt liegt im Rechteck: aus der/flachsten Richtung herausdrücken
        const left = body.x - rect.x, right = rect.x + rect.w - body.x;
        const top = body.y - rect.y, bottom = rect.y + rect.h - body.y;
        const m = Math.min(left, right, top, bottom);
        nx = m === left ? -1 : m === right ? 1 : 0;
        ny = m === top ? -1 : m === bottom ? 1 : 0;
        dist = 0;
      }

      // 1) Positionskorrektur (ohne Slop: kein Kleben, kein Zittern)
      const penetration = r - dist;
      body.x += nx * penetration;
      body.y += ny * penetration;

      // 2) Geschwindigkeitsauflösung nur wenn die Kugel auf die Wand zusteuert
      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        const impact = -vn;
        if (impact > maxImpact) maxImpact = impact;
        if (contact && impact > contact.impact) {
          contact.impact = impact;
          contact.x = body.x - nx * r;
          contact.y = body.y - ny * r;
          contact.nx = nx;
          contact.ny = ny;
        }

        // Normalenanteil abwerfen und mit Elastizität reflektieren
        body.vx -= (1 + cfg.restitution) * vn * nx;
        body.vy -= (1 + cfg.restitution) * vn * ny;

        // Tangentialdämpfung (Reibung an der Wand)
        const tx = -ny, ty = nx;
        const vt = body.vx * tx + body.vy * ty;
        body.vx -= vt * cfg.wallFriction * tx;
        body.vy -= vt * cfg.wallFriction * ty;
      }
    }
    if (!any) break;
  }
  return maxImpact;
}

// Hilfsfunktion: rechteckige Wand-Tiles in der Nachbarschaft einer Position
// sammeln (nur sichtbare/naheliegende Tiles -> schnell).
export function wallRectsAround(world, x, y, radius, tileSize) {
  const rects = [];
  const minX = Math.floor((x - radius) / tileSize) - 1;
  const maxX = Math.floor((x + radius) / tileSize) + 1;
  const minY = Math.floor((y - radius) / tileSize) - 1;
  const maxY = Math.floor((y + radius) / tileSize) + 1;
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (world.isWall(tx, ty)) {
        rects.push({ x: tx * tileSize, y: ty * tileSize, w: tileSize, h: tileSize });
      }
    }
  }
  return rects;
}
