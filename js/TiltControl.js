// Projektion der Gerätesensoren auf die aktuelle Bildschirmrichtung.
const RAD = Math.PI / 180;
const DEAD_ZONE = .027;
const FULL_TILT = .22;
const WAIT_TIMEOUT = 2400;
const ZERO = Object.freeze({ ax: 0, ay: 0 });

export function projectTilt(beta, gamma, screenAngle) {
  const x = Math.cos(beta * RAD) * Math.sin(gamma * RAD);
  const y = Math.sin(beta * RAD);
  const cos = Math.cos(screenAngle * RAD), sin = Math.sin(screenAngle * RAD);
  return { x: x * cos + y * sin, y: y * cos - x * sin };
}

export class TiltControl {
  constructor(host) {
    this.host = host;
    this.enabled = false;
    this.permission = 'off';
    this.onOrientation = (event) => this.sample(event);
    this.resetSample();
  }

  get screenAngle() {
    return this.host.screen?.orientation?.angle ?? this.host.orientation ?? 0;
  }

  get status() {
    if (!this.enabled) return this.permission;
    if (this.latest && this.angle === this.screenAngle) return 'active';
    return this.host.performance.now() - this.waitSince >= WAIT_TIMEOUT ? 'unavailable' : 'waiting';
  }

  async enable() {
    if (this.enabled || this.permission === 'requesting') return;
    const orientation = this.host.DeviceOrientationEvent;
    if (!orientation || !this.host.isSecureContext) {
      this.permission = 'unavailable';
      return;
    }
    this.permission = 'requesting';
    try {
      if (typeof orientation.requestPermission === 'function' &&
          await orientation.requestPermission() !== 'granted') {
        this.permission = 'denied';
        return;
      }
      this.permission = 'off';
      this.enabled = true;
      this.resetSample();
      this.host.addEventListener('deviceorientation', this.onOrientation);
    } catch {
      this.permission = 'denied';
    }
  }

  disable() {
    this.host.removeEventListener('deviceorientation', this.onOrientation);
    this.enabled = false;
    this.permission = 'off';
    this.resetSample();
  }

  resetSample() {
    this.latest = null;
    this.calibrate();
  }

  calibrate() {
    // Manche Browser senden nur bei einer Änderung der Haltung ein Ereignis.
    this.neutral = this.angle === this.screenAngle ? this.latest : null;
    this.waitSince = this.host.performance.now();
    this.target = ZERO;
    this.axis = ZERO;
  }

  sample({ beta, gamma }) {
    if (!this.enabled) return;
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) {
      if (this.latest) this.resetSample();
      return;
    }
    const angle = this.screenAngle;
    const point = projectTilt(beta, gamma, angle);
    if (!this.neutral || angle !== this.angle) {
      this.neutral = point;
      this.axis = ZERO;
    }
    this.angle = angle;
    this.latest = point;
    const x = point.x - this.neutral.x, y = point.y - this.neutral.y;
    const distance = Math.hypot(x, y);
    const gain = Math.min(1, (distance - DEAD_ZONE) / (FULL_TILT - DEAD_ZONE));
    this.target = gain > 0 ? { ax: x / distance * gain, ay: y / distance * gain } : ZERO;
  }

  movement(dt) {
    if (this.latest && this.angle !== this.screenAngle) this.resetSample();
    if (this.status !== 'active') {
      this.axis = ZERO;
      return ZERO;
    }
    const k = 1 - Math.exp(-dt / .065);
    const ax = this.axis.ax + (this.target.ax - this.axis.ax) * k;
    const ay = this.axis.ay + (this.target.ay - this.axis.ay) * k;
    this.axis = this.target === ZERO && Math.hypot(ax, ay) < .008 ? ZERO : { ax, ay };
    return this.axis;
  }
}
