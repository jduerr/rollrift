// Objects – datengetriebenes Objekt- und Ereignissystem.
// Alle interaktiven Weltobjekte (Türen, Schalter, Gefahren, Kräfte, Kisten …)
// werden aus der Level-JSON erzeugt. Keine DOM-Abhängigkeit (node-testbar).
//
// Objekt-Spec (JSON): { id, type, x, y, ...typspezifisch }
// Koordinaten in Tiles (Flkommawerte erlaubt); x/y = Mittelpunkt bzw. Ecke,
// je nach Typ dokumentiert.

export const DIRS = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

const COLLECTIBLE_STATE = ['taken', 'bob'];
const BODY_STATE = ['x', 'y', 'vx', 'vy'];
const SNAPSHOT_FIELDS = {
  key: COLLECTIBLE_STATE, chip: COLLECTIBLE_STATE, energyOrb: COLLECTIBLE_STATE,
  door: ['open', 'target', 'timer'], polLock: ['open', 'target'],
  switch: ['fired', 'timer'], plate: ['active', 'wasActive'], checkpoint: ['active'],
  barrier: ['timer', 'active', 'phase'], conveyor: ['reverse'], magnet: ['active'],
  fragile: ['used', 'inside', 'broken'], bridge: ['extended', 'anim'],
  movingPlatform: ['t', 'dirSign', 'x', 'y', 'dx', 'dy'],
  teleporter: ['cooldown'], tube: ['active', 't'],
  crate: BODY_STATE, ball: BODY_STATE, shop: ['dwell', 'cooldown', 'bought'],
  destructible: ['destroyed'], bomb: ['fuse', 'active', 'spent'],
};

export function dirVec(d) {
  if (Array.isArray(d)) return d;
  return DIRS[d] || [0, 0];
}

// Regionsobjekt: {x,y,w,h} in Tiles -> Weltpixel-Rechteck
import { resolveCircleRects, wallRectsAround } from './Collision.js';

function regionRect(o, tile = 64) {
  return { x: o.x * tile, y: o.y * tile, w: (o.w || 1) * tile, h: (o.h || 1) * tile };
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function circleRectDist(px, py, r) {
  const cx = Math.max(r.x, Math.min(px, r.x + r.w));
  const cy = Math.max(r.y, Math.min(py, r.y + r.h));
  return Math.hypot(px - cx, py - cy);
}

function pathMetrics(path) {
  const segLens = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const length = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    segLens.push(length);
    total += length;
  }
  return { segLens, total };
}

export class WorldObjects {
  constructor(level, cfg) {
    this.cfg = cfg;
    this.tile = level.tileSize || 64;
    this.objects = (level.objects || []).map((spec) => this.create(spec));
    this.byId = new Map();
    this.bodies = [];
    this.forces = [];
    this.magnets = [];
    this.tubes = [];
    this.floors = [];
    this.destructibles = [];
    this.solids = [];
    this.portals = new Map();
    this.timedSwitches = [];
    for (const o of this.objects) {
      const { type, spec, dyn } = o;
      this.byId.set(o.id, o);
      if (type === 'crate' || type === 'ball') this.bodies.push(o);
      if (type === 'fan' || type === 'conveyor' || type === 'magnet') this.forces.push(o);
      if (type === 'magnet' && dyn.mode !== 'field') this.magnets.push(o);
      if (type === 'tube') this.tubes.push(o);
      if (type === 'bridge' || type === 'fragile' || type === 'movingPlatform') this.floors.push(o);
      if (type === 'destructible') this.destructibles.push(o);
      if (type === 'door' || type === 'polLock' || type === 'destructible') {
        this.solids.push({ ...(dyn.rect || regionRect(spec, this.tile)), dyn: o });
      }
      if (type === 'teleporter') {
        if (!this.portals.has(dyn.net)) this.portals.set(dyn.net, []);
        this.portals.get(dyn.net).push(o);
      }
      if (type === 'switch' && dyn.mode === 'timed') this.timedSwitches.push(o);
    }
    this.pulses = []; // reine Grafik-Ereignisse (Renderer), z.B. Explosionen
  }

  create(spec) {
    const o = {
      id: spec.id || `${spec.type}_${Math.random().toString(36).slice(2, 8)}`,
      type: spec.type,
      spec,
      dyn: {},
    };
    switch (spec.type) {
      case 'key':
        o.dyn = { taken: false, color: spec.color || 'red', bob: Math.random() * 6 };
        break;
      case 'chip':
        o.dyn = { taken: false, value: spec.value ?? 5, bob: Math.random() * 6 };
        break;
      case 'energyOrb':
        o.dyn = { taken: false, amount: spec.amount ?? 25, bob: Math.random() * 6 };
        break;
      case 'door':
        o.dyn = { open: 0, target: 0, locked: !!spec.locked,
                  color: spec.color || 'red', timed: spec.timed || null, timer: 0 };
        break;
      case 'polLock':
        o.dyn = { open: 0, target: 0, require: spec.require || 'pos' };
        break;
      case 'switch':
        o.dyn = { fired: false, timer: 0,
                  mode: spec.mode || 'once', // once | timed | auto
                  duration: spec.duration ?? 4, period: spec.period ?? 4 };
        break;
      case 'plate':
        o.dyn = { rect: regionRect(spec, this.tile),
                  active: false, wasActive: false, mode: spec.mode || 'hold' };
        break;
      case 'checkpoint':
        o.dyn = { active: false };
        break;
      case 'spikes':
        o.dyn = { rect: regionRect(spec, this.tile) };
        break;
      case 'acid':
        o.dyn = { rect: regionRect(spec, this.tile) };
        break;
      case 'barrier': // Energiebarriere: zeitgesteuert aktiv (Schaden) oder passierbar
        o.dyn = { rect: regionRect(spec, this.tile), period: spec.period ?? 3,
                  open: spec.open ?? 1.2, timer: 0, active: true, phase: 0 };
        break;
      case 'fan': {
        const [dx, dy] = dirVec(spec.dir);
        o.dyn = { dir: [dx, dy], range: (spec.range ?? 4) * this.tile,
                  strength: spec.strength ?? 1400, rect: null, phase: Math.random() * 6 };
        const r = regionRect(spec, this.tile);
        // Wirkbereich: quer 1 Tile breit, in Richtung `range` lang
        const vertical = dx !== 0;
        o.dyn.rect = vertical
          ? { x: dx > 0 ? r.x + r.w : r.x - o.dyn.range, y: r.y, w: o.dyn.range, h: r.h }
          : { x: r.x, y: dy > 0 ? r.y + r.h : r.y - o.dyn.range, w: r.w, h: o.dyn.range };
        break;
      }
      case 'conveyor': {
        const [dx, dy] = dirVec(spec.dir);
        o.dyn = { dir: [dx, dy], strength: spec.strength ?? 900,
                  rect: regionRect(spec, this.tile), reverse: !!spec.reverse, phase: 0 };
        break;
      }
      case 'magnet':
        o.dyn = { polarity: spec.polarity || 'pos', mode: spec.mode || 'field',
                  strength: spec.strength ?? 2200, range: (spec.range ?? 5) * this.tile,
                  active: true, phase: Math.random() * 6 };
        break;
      case 'fragile':
        o.dyn = { rect: regionRect(spec, this.tile), maxSteps: spec.steps ?? 1,
                  used: 0, inside: false, broken: false };
        break;
      case 'bridge':
        o.dyn = { rect: regionRect(spec, this.tile), extended: !!spec.extended,
                  anim: spec.extended ? 1 : 0 };
        break;
      case 'movingPlatform': {
        const path = (spec.path || [[spec.x, spec.y]]).map(([px, py]) => [px * this.tile, py * this.tile]);
        o.dyn = { path, w: (spec.w ?? 3) * this.tile, h: (spec.h ?? 2) * this.tile,
                  speed: spec.speed ?? 90, t: 0, dirSign: 1,
                  x: path[0][0], y: path[0][1], dx: 0, dy: 0, phase: 0, ...pathMetrics(path) };
        break;
      }
      case 'teleporter':
        o.dyn = { net: spec.net, cooldown: 0, phase: Math.random() * 6 };
        break;
      case 'tube': {
        const path = (spec.path || []).map(([px, py]) => [px * this.tile, py * this.tile]);
        o.dyn = { path, speed: spec.speed ?? 260, active: false, t: 0, ...pathMetrics(path) };
        break;
      }
      case 'crate':
      case 'ball': {
        const r = spec.type === 'ball' ? (spec.radius ?? 20) : (spec.size ?? 40) / 2;
        // Zentrum = Tile-Mitte (wie bei allen anderen Objekten) – sonst
        // sitzt die Kiste halbe Tile versetzt und wird nur streifend getroffen
        o.dyn = { x: (spec.x + 0.5) * this.tile, y: (spec.y + 0.5) * this.tile,
                  vx: 0, vy: 0,
                  radius: r, mass: spec.mass ?? 2.2, kind: spec.type,
                  color: spec.color || 'steel', phase: 0 };
        break;
      }
      case 'shop':
        o.dyn = { rect: regionRect(spec, this.tile), dwell: 0, cooldown: 0,
                  items: spec.items || [], bought: 0 };
        break;
      case 'destructible':
        o.dyn = { rect: regionRect(spec, this.tile), destroyed: false, crack: 0 };
        break;
      case 'oneway':
        o.dyn = { dir: dirVec(spec.dir), rect: regionRect(spec, this.tile) };
        break;
      case 'bomb': {
        const placed = Number.isFinite(spec.x) && Number.isFinite(spec.y);
        o.dyn = {
          x: placed ? (spec.x + .5) * this.tile : 0,
          y: placed ? (spec.y + .5) * this.tile : 0,
          fuse: spec.fuse ?? 2, active: false, placed, spent: false,
        };
        break;
      }
      default:
        o.dyn = {};
    }
    return o;
  }

  // ---------- Abfragen für LevelManager/Kollision ----------

  // Solide Rechtecke (geschlossene Türen, zerstörbare Wände) in der Nähe
  solidRectsAround(x, y, radius) {
    const reach = radius + this.tile;
    return this.solids.filter((rect) => {
      const { open, destroyed } = rect.dyn.dyn;
      return !destroyed && !(open > .75) && circleRectDist(x, y, rect) <= reach;
    });
  }

  // Externe Kräfte auf die Spielerkugel an dieser Position
  // Gesamtbeschleunigung und Betrag der Magnet-Beschleunigung in px/s².
  getForces(px, py, playerPolarity, magnetStabilized) {
    let ax = 0, ay = 0;
    let magnetAx = 0, magnetAy = 0;
    for (const o of this.forces) {
      const d = o.dyn;
      if (o.type === 'conveyor') {
        if (pointInRect(px, py, d.rect)) {
          const s = d.reverse ? -1 : 1;
          ax += d.dir[0] * d.strength * s;
          ay += d.dir[1] * d.strength * s;
        }
      } else if (o.type === 'fan') {
        if (pointInRect(px, py, d.rect) && o.dyn.active !== false) {
          // Kraft klingt mit Abstand zur Quelle ab
          const s = o.spec;
          const [dx, dy] = d.dir;
          const qx = dx > 0 ? (s.x + (s.w ?? 1)) * this.tile : s.x * this.tile;
          const qy = dy > 0 ? (s.y + (s.h ?? 1)) * this.tile : s.y * this.tile;
          const distAlong = Math.abs((px - qx) * dx + (py - qy) * dy);
          const fall = Math.max(0.15, 1 - distAlong / d.range);
          ax += dx * d.strength * fall;
          ay += dy * d.strength * fall;
        }
      } else if (o.type === 'magnet' && d.active) {
        const mx = (o.spec.x + 0.5) * this.tile, my = (o.spec.y + 0.5) * this.tile;
        const dist = Math.hypot(px - mx, py - my);
        if (dist > d.range || dist < 1) continue;
        if (magnetStabilized) continue;
        let sign = 0;
        if (d.mode === 'push') sign = -1;
        else if (d.mode === 'pull') sign = 1;
        else if (d.mode === 'field' && playerPolarity !== 'neutral') {
          sign = playerPolarity === d.polarity ? -1 : 1; // gleich=abstoßend, ungleich=anziehend
        }
        if (sign !== 0) {
          // begrenzte, entfernungsabhängige Kraft (kein unkontrollierbares Breakout);
          // forceScale macht die Kraft im Maßstab der Tastatursteuerung fühlbar
          const f = d.strength * sign * (this.cfg.polarity?.forceScale ?? 1)
                  / Math.max(dist, this.cfg.polarity.minDist);
          const fx = ((mx - px) / dist) * f;
          const fy = ((my - py) / dist) * f;
          ax += fx;
          ay += fy;
          magnetAx += fx;
          magnetAy += fy;
        }
      }
    }
    return { ax, ay, magnetStrength: Math.hypot(magnetAx, magnetAy) };
  }

  // Kollision der Kugel mit Kisten/Kugeln (dynamische Kreise).
  // Gibt den stärksten Aufprall zurück; Rammpänzerung kann Wände melden.
  resolveBodies(body, cfg, ramActive, onBreakDestructible) {
    let impact = -1;
    for (const o of this.bodies) {
      const d = o.dyn;
      const dx = body.x - d.x, dy = body.y - d.y;
      const dist = Math.hypot(dx, dy);
      const minDist = body.radius + d.radius;
      if (dist >= minDist || dist === 0) continue;
      const nx = dx / dist, ny = dy / dist;
      const penetration = minDist - dist;
      // Positionsteilung nach Masse
      const total = cfg.mass + d.mass;
      body.x += nx * penetration * (d.mass / total);
      body.y += ny * penetration * (d.mass / total);
      d.x -= nx * penetration * (cfg.mass / total);
      d.y -= ny * penetration * (cfg.mass / total);
      // Geschwindigkeitsaustausch entlang der Normale (vollkommen, etwas dämpft)
      const rvn = (body.vx - d.vx) * nx + (body.vy - d.vy) * ny;
      if (rvn < 0) {
        const e = 0.4;
        const j = -(1 + e) * rvn / (1 / cfg.mass + 1 / d.mass);
        body.vx += (j / cfg.mass) * nx; body.vy += (j / cfg.mass) * ny;
        d.vx -= (j / d.mass) * nx; d.vy -= (j / d.mass) * ny;
        impact = Math.max(impact, -rvn);
      }
    }
    return impact;
  }

  // ---------- Aktionen (Ereignissystem) ----------

  receiveAction(objId, action) {
    const o = this.byId.get(objId);
    if (!o) return false;
    const d = o.dyn;
    switch (action) {
      case 'open': if (d.target !== undefined) d.target = 1; return true;
      case 'close': if (d.target !== undefined) d.target = 0; return true;
      case 'toggle': if (d.target !== undefined) d.target = d.target > 0.5 ? 0 : 1; return true;
      case 'extend': if (o.type === 'bridge') d.extended = true; return true;
      case 'retract': if (o.type === 'bridge') d.extended = false; return true;
      case 'activate': if (o.type === 'magnet') d.active = true; return true;
      case 'deactivate': if (o.type === 'magnet') d.active = false; return true;
      case 'reverse': if (o.type === 'conveyor') d.reverse = !d.reverse; return true;
      default: return false;
    }
  }

  fireSwitch(sw, game) {
    for (const t of (sw.spec.targets || [])) this.receiveAction(t.id, t.action);
    const x = (sw.spec.x + .5) * this.tile, y = (sw.spec.y + .5) * this.tile;
    game?.soundAt?.('switch', x, y);
    game?.effects?.burst(x, y, '#ffd27f', 10);
  }

  // ---------- Simulation pro festem Schritt ----------

  update(dt, ctx) {
    // ctx: { world, player, game, forcesAlreadyApplied? }
    const { world, player, game } = ctx;
    const state = game.state;
    const appState = game.appState;
    const body = player.body;
    const tile = this.tile;

    for (const o of this.objects) {
      const d = o.dyn;
      switch (o.type) {
        case 'key': case 'chip': case 'energyOrb': {
          if (d.taken) break;
          const ox = (o.spec.x + 0.5) * tile, oy = (o.spec.y + 0.5) * tile;
          d.bob += dt;
          if (Math.hypot(body.x - ox, body.y - oy) < body.radius + 14) {
            d.taken = true;
            if (o.type === 'key') game.pickupKey(d.color);
            else if (o.type === 'chip') game.pickupChip(d.value);
            else game.pickupEnergy(d.amount);
          }
          break;
        }
        case 'door': case 'polLock': {
          if (d.timed) {
            d.timer += dt;
            const cycle = d.timer % (d.timed.period);
            d.target = cycle < d.timed.open ? 1 : 0;
          }
          if (o.type === 'polLock' && o.spec.sustained) {
            const distance = circleRectDist(body.x, body.y, regionRect(o.spec, tile));
            const matches = game.state.polarity === d.require && distance < 3 * tile;
            // Beim Umschalten im Tor die Kugel nicht einklemmen.
            const occupied = d.open > .75 && distance < body.radius + 2;
            d.target = matches || occupied ? 1 : 0;
          } else if (o.type === 'polLock' && game.state.polarity === d.require) d.target = 1;
          if (d.open === 0 && d.target > 0) {
            const x = (o.spec.x + (o.spec.w ?? 1) / 2) * tile;
            const y = (o.spec.y + (o.spec.h ?? 1) / 2) * tile;
            game.soundAt?.('door', x, y);
            game.effects?.burst(x, y, o.type === 'polLock' ? '#b5a2ff' : '#9ee8ff', 9, 110, .43);
          }
          // Öffnen-Animation
          const speed = 2.2 * dt;
          d.open += Math.max(-speed, Math.min(speed, d.target - d.open));
          // Tür berühren mit passendem Schlüssel -> öffnet und verbraucht ihn
          if ((o.type === 'door') && d.target < 0.5 && !d.locked) {
            const r = { x: o.spec.x * tile, y: o.spec.y * tile,
                        w: (o.spec.w ?? 1) * tile, h: (o.spec.h ?? 1) * tile };
            if (circleRectDist(body.x, body.y, r) < body.radius + 2 &&
                game.state.keys.has(d.color)) {
              game.useKey(d.color);
              d.target = 1;
            }
          }
          break;
        }
        case 'switch': {
          const r = { x: o.spec.x * tile, y: o.spec.y * tile,
                      w: (o.spec.w ?? 1) * tile, h: (o.spec.h ?? 1) * tile };
          const occupied = pointInRect(body.x, body.y, r) ||
            this.bodies.some((b) =>
              Math.hypot(b.dyn.x - (r.x + r.w / 2), b.dyn.y - (r.y + r.h / 2)) <
              b.dyn.radius + 10 && pointInRect(b.dyn.x, b.dyn.y, r));
          if (d.mode === 'auto') {
            d.timer += dt;
            const phase = Math.floor(d.timer / d.period) % 2 === 1;
            if (phase !== d.fired) { d.fired = phase; this.fireSwitch(o, game); }
          } else if (d.mode === 'timed') {
            if (occupied && !d.fired) { d.fired = true; d.timer = 0; this.fireSwitch(o, game); }
            if (d.fired) {
              d.timer += dt;
              if (d.timer > d.duration) {
                d.fired = false;
                for (const target of o.spec.targets || []) {
                  // Gleichgerichtete Zeitschalter (z. B. an beiden Brückenenden)
                  // halten ihre Aktion bis zum letzten abgelaufenen Timer.
                  const shared = target.action !== 'reverse' && target.action !== 'toggle' &&
                    this.timedSwitches.some((other) =>
                      other.dyn.fired && other.spec.targets?.some((t) => t.id === target.id && t.action === target.action));
                  if (!shared) this.reverseAction(target);
                }
              }
            }
          } else { // once
            if (occupied && !d.fired) { d.fired = true; this.fireSwitch(o, game); }
          }
          break;
        }
        case 'plate': {
          const occupied = pointInRect(body.x, body.y, d.rect) ||
            this.bodies.some((b) =>
              pointInRect(b.dyn.x, b.dyn.y, d.rect));
          d.active = occupied;
          if (d.mode === 'hold') {
            if (occupied && !d.wasActive) this.fireOnEdge(o, game, true);
            if (!occupied && d.wasActive) this.fireOnEdge(o, game, false);
            d.wasActive = occupied;
          } else if (occupied && !d.wasActive) {
            d.wasActive = true;
            this.fireOnEdge(o, game, true);
          }
          break;
        }
        case 'spikes': {
          if (pointInRect(body.x, body.y, d.rect) && player.state === 'rolling') {
            game.hazardHit(this.cfg.energy.spikeDamage);
          }
          break;
        }
        case 'acid': {
          if (pointInRect(body.x, body.y, d.rect) && player.state === 'rolling') {
            game.hazardHit(this.cfg.energy.acidDamagePerSec * dt, true);
          }
          break;
        }
        case 'barrier': {
          d.timer += dt;
          const cycle = d.timer % d.period;
          d.active = cycle >= d.open; // aktiv = Energie Wand mit Schaden
          d.phase += dt * 6;
          if (d.active && pointInRect(body.x, body.y, d.rect) && player.state === 'rolling') {
            game.hazardHit(this.cfg.energy.spikeDamage * 0.7);
          }
          break;
        }
        case 'checkpoint': {
          const ox = (o.spec.x + 0.5) * tile, oy = (o.spec.y + 0.5) * tile;
          if (!d.active && Math.hypot(body.x - ox, body.y - oy) < body.radius + 20) {
            d.active = true;
            game.setCheckpoint(o);
          }
          break;
        }
        case 'fragile': {
          if (d.broken) break;
          const inside = pointInRect(body.x, body.y, d.rect);
          if (inside && !d.inside) {
            d.used++;
            if (game.audio) game.audio.play('crack');
            if (d.used >= d.maxSteps) {
              d.broken = true;
              game.effects && game.effects.burst(body.x, body.y, '#c8b89a', 18);
              if (game.audio) game.audio.play('break');
            }
          }
          d.inside = inside;
          break;
        }
        case 'bridge': {
          if (d.extended && d.anim === 0) {
            const x = d.rect.x + d.rect.w / 2, y = d.rect.y + d.rect.h / 2;
            game.soundAt?.('bridge', x, y);
            game.effects?.ring(x, y, '#9ee8ff', Math.min(64, d.rect.w / 2));
          }
          d.anim += Math.max(-3 * dt, Math.min(3 * dt, (d.extended ? 1 : 0) - d.anim));
          break;
        }
        case 'movingPlatform': {
          // Bewegt sich endlos entlang des Pfads (Vor- und Zurück)
          d.t += d.speed * d.dirSign * dt;
          const total = d.total;
          if (total > 0) {
            if (d.t >= total) { d.t = total; d.dirSign = -1; }
            if (d.t <= 0) { d.t = 0; d.dirSign = 1; }
          }
          const pos = this.pathPoint(d, d.t);
          d.dx = pos.x - d.x; d.dy = pos.y - d.y;
          d.x = pos.x; d.y = pos.y;
          // Kugel transportieren, wenn auf der Plattform
          const pr = { x: d.x - d.w / 2, y: d.y - d.h / 2, w: d.w, h: d.h };
          if (pointInRect(body.x, body.y + body.radius * 0.6, pr)) {
            body.x += d.dx; body.y += d.dy;
            d.carrier = true;
          }
          break;
        }
        case 'teleporter': {
          if (d.cooldown > 0) { d.cooldown -= dt; break; }
          const ox = (o.spec.x + 0.5) * tile, oy = (o.spec.y + 0.5) * tile;
          if (Math.hypot(body.x - ox, body.y - oy) < body.radius + 12) {
            const dest = this.portals.get(d.net).find((b) => b !== o);
            if (dest) {
              game.portalAt?.(ox, oy);
              body.x = (dest.spec.x + 0.5) * tile;
              body.y = (dest.spec.y + 0.5) * tile;
              body.prevX = body.x; body.prevY = body.y;
              body.vx *= 0.4; body.vy *= 0.4;
              d.cooldown = 1.5; dest.dyn.cooldown = 1.5; // kein Sofort zurückspringen
              game.portalAt?.(body.x, body.y, true);
            }
          }
          break;
        }
        case 'tube': {
          if (!d.active && player.state === 'rolling' && d.path.length > 1 &&
              !this.tubes.some((other) => other.dyn.active)) {
            const [ex, ey] = d.path[0];
            if (Math.hypot(body.x - ex, body.y - ey) < body.radius + 8) {
              d.active = true; d.t = 0;
              game.portalAt?.(ex, ey);
            }
          } else if (d.active) {
            d.t += d.speed * dt;
            if (d.t >= d.total) {
              d.active = false;
              const [lx, ly] = d.path[d.path.length - 1];
              body.x = lx; body.y = ly;
              body.prevX = lx; body.prevY = ly;
              body.vx = 0; body.vy = 0;
              game.portalAt?.(lx, ly, true);
            } else {
              const p = this.pathPoint(d, d.t);
              body.prevX = body.x; body.prevY = body.y;
              body.x = p.x; body.y = p.y;
              body.vx = 0; body.vy = 0;
            }
          }
          break;
        }
        case 'crate': case 'ball': {
          // Einfache Dynamik: Reibung, Wandkollision, Magnetinfluence
          const cfg = this.cfg.physics;
          d.vx *= Math.exp(-3.0 * dt); d.vy *= Math.exp(-3.0 * dt);
          // Magnet beeinflusst metallische Kisten/Kugeln: nur physikalische
          // Magnete (pull/push). Polaritäts-Felder ('field') wirken nur auf
          // die polarisierte Kugel des Spielers – sonst würden z.B.
          // Kiste-auf-Platte-Rätsel unter der Handlung von Magneten
          // zerrieben (Kiste wird abgezogen, Hold-Platte hält nicht).
          for (const m of this.magnets) {
            if (!m.dyn.active) continue;
            const mx = (m.spec.x + 0.5) * tile, my = (m.spec.y + 0.5) * tile;
            const dist = Math.hypot(d.x - mx, d.y - my);
            if (dist > m.dyn.range || dist < 1) continue;
            const sign = m.dyn.mode === 'push' ? -1 : 1; // Metall: angezogen (field/pull) oder abgestoßen (push)
            const f = m.dyn.strength * sign / Math.max(dist, this.cfg.polarity.minDist);
            d.vx += ((mx - d.x) / dist) * f / d.mass * dt * 60;
            d.vy += ((my - d.y) / dist) * f / d.mass * dt * 60;
          }
          d.x += d.vx * dt; d.y += d.vy * dt;
          // Wandkollision (einfach: Kreis gegen Wand-Tiles in Nachbarschaft)
          const rects = wallRectsAround(world, d.x, d.y, d.radius, tile);
          const proxy = { x: d.x, y: d.y, vx: d.vx, vy: d.vy, radius: d.radius };
          resolveCircleRects(proxy, rects, { restitution: 0.3, wallFriction: 0.3 });
          d.x = proxy.x; d.y = proxy.y; d.vx = proxy.vx; d.vy = proxy.vy;
          // Solide Türen blockieren Kisten ebenfalls
          const solid = this.solidRectsAround(d.x, d.y, d.radius);
          const proxy2 = { x: d.x, y: d.y, vx: d.vx, vy: d.vy, radius: d.radius };
          resolveCircleRects(proxy2, solid, { restitution: 0.2, wallFriction: 0.3 });
          d.x = proxy2.x; d.y = proxy2.y; d.vx = proxy2.vx; d.vy = proxy2.vy;
          break;
        }
        case 'shop': {
          if (d.cooldown > 0) d.cooldown -= dt;
          const inside = pointInRect(body.x, body.y, d.rect);
          if (inside && d.cooldown <= 0) {
            d.dwell += dt;
            const offer = d.items[d.bought % d.items.length];
            if (offer && d.dwell >= this.cfg.shop.dwellTime) {
              if (game.state.chips >= offer.price) {
                game.buyItem(offer.item, offer.price, o);
                d.dwell = 0; d.cooldown = this.cfg.shop.repurchaseCooldown; d.bought++;
              } else if (ctx.trade) {
                // Energie-Tausch als Alternative (Bestätigung per E)
                if (game.tryEnergyTrade(o, offer.item)) {
                  d.dwell = 0; d.cooldown = this.cfg.shop.repurchaseCooldown; d.bought++;
                }
              }
            }
          } else {
            d.dwell = Math.max(0, d.dwell - dt * 2);
          }
          break;
        }
        case 'oneway': {
          // Verhindert auch die schon integrierte Verschiebung gegen die Richtung.
          const [dx, dy] = d.dir;
          if (pointInRect(body.x, body.y, d.rect)) {
            const travel = (body.x - (body.prevX ?? body.x)) * dx + (body.y - (body.prevY ?? body.y)) * dy;
            if (travel < 0) { body.x -= travel * dx; body.y -= travel * dy; }
            const vn = body.vx * dx + body.vy * dy;
            if (vn < 0) { body.vx -= vn * dx; body.vy -= vn * dy; }
          }
          break;
        }
        case 'bomb': {
          if (d.placed && !d.spent && !d.active && player.state === 'rolling' &&
              Math.hypot(body.x - d.x, body.y - d.y) < body.radius + 12) {
            d.active = true;
            game.soundAt?.('switch', d.x, d.y);
          }
          if (!d.active) break;
          d.fuse -= dt;
          if (d.fuse <= 0) {
            d.active = false;
            d.spent = true;
            // Editor-Objekte speichern Pixel; Inventarladungen verwenden Kacheln.
            const radius = d.placed ? (o.spec.radius ?? 120) : (o.spec.radius ?? 2) * tile;
            game.explode(d.x, d.y, radius);
          }
          break;
        }
      }
      if (state !== game.state || appState !== game.appState) return;
    }
  }

  reverseAction(t) {
    const undo = { open: 'close', close: 'open', toggle: 'toggle',
                   extend: 'retract', retract: 'extend',
                   activate: 'deactivate', deactivate: 'activate',
                   reverse: 'reverse' };
    this.receiveAction(t.id, undo[t.action] || t.action);
  }

  fireOnEdge(plate, game, on) {
    // on=true  -> Ziel-Aktion auslösen (z.B. open/extend)
    // on=false -> Gegen-Aktion (z.B. close/retract) – nur bei mode:'hold'
    for (const t of (plate.spec.targets || [])) {
      if (on) this.receiveAction(t.id, t.action);
      else this.reverseAction(t);
    }
    const x = plate.dyn.rect.x + plate.dyn.rect.w / 2;
    const y = plate.dyn.rect.y + plate.dyn.rect.h / 2;
    game.soundAt?.('switch', x, y);
    if (on) game.effects?.ring(x, y, '#a4ffca', 39);
  }

  pathPoint(d, t) {
    let acc = 0;
    for (let i = 1; i < d.path.length; i++) {
      const seg = d.segLens[i - 1];
      if (acc + seg >= t || i === d.path.length - 1) {
        const k = seg > 0 ? Math.min(1, (t - acc) / seg) : 0;
        return { x: d.path[i - 1][0] + (d.path[i][0] - d.path[i - 1][0]) * k,
                 y: d.path[i - 1][1] + (d.path[i][1] - d.path[i - 1][1]) * k };
      }
      acc += seg;
    }
    return { x: d.path[0][0], y: d.path[0][1] };
  }

  // ---------- Checkpoint-Zustand ----------

  snapshot() {
    const snap = Object.create(null);
    for (const o of this.objects) {
      const fields = SNAPSHOT_FIELDS[o.type];
      if (o.runtime || !fields) continue;
      snap[o.id] = Object.fromEntries(fields.map((field) => [field, o.dyn[field]]));
    }
    return snap;
  }

  placeBomb(x, y, saved) {
    const bomb = this.create({ type: 'bomb', id: saved?.id, radius: 2 });
    if (this.byId.has(bomb.id)) return;
    bomb.runtime = true;
    Object.assign(bomb.dyn, { x, y, fuse: saved?.fuse ?? 2, active: saved?.active ?? true, spent: saved?.spent ?? false });
    this.objects.push(bomb);
    this.byId.set(bomb.id, bomb);
  }

  snapshotBombs() {
    return this.objects.filter((o) => o.runtime).map(({ id, dyn: { x, y, fuse, active, spent } }) =>
      ({ id, x, y, fuse, active, spent }));
  }

  restore(snap, bombs = []) {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const object = this.objects[i];
      if (!object.runtime) continue;
      this.objects.splice(i, 1);
      this.byId.delete(object.id);
    }
    for (const o of this.objects) {
      if (!snap || !Object.hasOwn(snap, o.id) || !snap[o.id]) continue;
      for (const key of SNAPSHOT_FIELDS[o.type] || []) {
        const current = o.dyn[key];
        const value = snap[o.id][key];
        // Geometrie, Pfade und andere abgeleitete Daten stammen aus dem Level.
        if ((typeof current === 'number' && Number.isFinite(value)) ||
            (typeof current === 'boolean' && typeof value === 'boolean')) o.dyn[key] = value;
      }
    }
    for (const bomb of bombs) this.placeBomb(bomb.x, bomb.y, bomb);
  }
}
