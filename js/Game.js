// Game – Hauptsteuerung: Game-Loop mit festem Physikzeitschritt und
// Accumulator, interpolierte Darstellung, Pause-Regeln, Neustart, Levelladung.
import { CONFIG } from './Config.js';
import { SaveManager } from './SaveManager.js';
import { LevelManager } from './LevelManager.js';
import { Player, STATE } from './Player.js';
import { Camera } from './Camera.js';
import { Input } from './Input.js';
import { Renderer } from './Renderer.js';
import { UI } from './UI.js';

export class Game {
  constructor(canvas) {
    this.cfg = structuredClone(CONFIG);
    this.saveManager = new SaveManager();
    this.applySavedSettings();

    this.world = new LevelManager();
    this.player = new Player(this.cfg);
    this.camera = new Camera();
    this.camera.zoom = this.cfg.camera.zoom;
    this.renderer = new Renderer(canvas);
    this.ui = new UI(this);
    this.input = new Input(canvas, {
      requestPointerLock: () => this.input.requestPointerLock(),
      onLockChange: (locked) => this.onLockChange(locked),
      onTogglePhysics: () => this.ui.togglePhysicsMenu(),
      onRestart: () => this.restart(),
      onEscape: () => { if (!this.paused) this.setPaused(true); },
      onBlur: () => this.setPaused(true),
      onZoom: (d) => this.changeZoom(d),
    });

    this.paused = true;
    this.time = 0;          // Gesamzeit für Animationen
    this.levelTime = 0;     // Spielzeit des aktuellen Laufs
    this.accumulator = 0;
    this.lastFrame = performance.now();
    this.deaths = 0;
  }

  applySavedSettings() {
    const s = this.saveManager.settings;
    for (const key of ['mouseSensitivity', 'mass', 'impulseScale', 'rollingResistance',
                       'braking', 'maxSpeed', 'restitution', 'wallFriction']) {
      if (typeof s[key] === 'number') this.cfg.physics[key] = s[key];
    }
    if (typeof s.mat_ice_friction === 'number') this.cfg.materials.ice.friction = s.mat_ice_friction;
  }

  async start() {
    await this.world.loadLevel('levels/testparcours.json');
    this.restart(true);
    requestAnimationFrame((t) => this.loop(t));
  }

  restart(first = false) {
    this._finished = false;
    const s = this.world.spawn;
    this.player.spawnAt(s.x * 64, s.y * 64);
    this.camera.snapTo(this.player.body.x, this.player.body.y);
    if (!first) {
      this.levelTime = 0;
      this.deaths = 0;
    }
    this.ui.hideOverlay();
    if (!first && this.paused) this.setPaused(false);
  }

  changeZoom(delta) {
    const c = this.cfg.camera;
    this.camera.zoom = Math.min(Math.max(this.camera.zoom + delta, c.minZoom), c.maxZoom);
  }

  onLockChange(locked) {
    if (locked) {
      // Frisch fokussiert: keine alten Impulse verarbeiten
      this.input.clear();
      if (!this.ui.el.physicsMenu.classList.contains('hidden')) return; // Menü bleibt offen
      this.ui.hideOverlay();
      this.setPaused(false);
    } else if (!this.paused) {
      this.setPaused(true);
    }
  }

  setPaused(paused, showOverlay = true) {
    this.paused = paused;
    if (paused) {
      this.input.clear();
      if (showOverlay) {
        this.ui.showOverlay('PAUSE',
          'Klicke ins Spielfeld, um weiterzuspielen.',
          'F3: Physik-Menü · R: Neustart');
      }
    } else {
      this.ui.hideOverlay();
    }
  }

  // Overlay-Klick: fortsetzen und Maus einfangen
  bindOverlayResume() {
    this.ui.el.overlay.addEventListener('click', () => {
      if (this.paused && this.ui.el.physicsMenu.classList.contains('hidden')) {
        this.input.requestPointerLock();
        this.setPaused(false);
      }
    });
  }

  loop(now) {
    let frameDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (frameDt > this.cfg.physics.maxAccumulator) frameDt = this.cfg.physics.maxAccumulator;
    this.time += frameDt;

    if (!this.paused) {
      this.accumulator += frameDt;
      const dt = this.cfg.physics.fixedDt;
      let steps = 0;
      while (this.accumulator >= dt && steps < 30) {
        this.fixedStep(dt);
        this.accumulator -= dt;
        steps++;
      }
      this.levelTime += frameDt;
    }

    // Kamera läuft auch in der Pause nicht weiter (kein Drift)
    const cam = this.camera;
    cam.update(this.paused ? 0 : frameDt, this.player.body.x, this.player.body.y,
      this.world.pixelWidth, this.world.pixelHeight,
      this.renderer.viewW, this.renderer.viewH, this.cfg.camera);

    this.renderer.render(this, this.paused ? 1 : this.accumulator / this.cfg.physics.fixedDt);
    this.ui.updateHud(this.world.level.name, this.levelTime, this.player.body.speed);

    requestAnimationFrame((t) => this.loop(t));
  }

  fixedStep(dt) {
    const p = this.player;

    // Zustandswechsel ausfall/ziel behandeln
    if (p.state === STATE.RESPAWN) {
      const s = this.world.spawn;
      p.spawnAt(s.x * 64, s.y * 64);
      this.deaths++;
      this.camera.snapTo(p.body.x, p.body.y);
      return;
    }
    if (p.state === STATE.FINISHED) {
      this.onLevelFinished();
      return;
    }

    // 1) Relative Mausbewegung genau einmal als Impuls verarbeiten
    const { dx, dy } = this.input.consumeMouseDelta(this.cfg.physics.mouseSensitivity);
    const hasMouse = dx !== 0 || dy !== 0;
    if (hasMouse) {
      p.body.applyImpulse(dx * this.cfg.physics.impulseScale,
                          dy * this.cfg.physics.impulseScale,
                          this.cfg.physics);
    }

    // 2) Tastatur-Fallback als externe Beschleunigung
    const { ax, ay } = this.input.getKeyboardAxis();
    const extAx = ax * this.cfg.physics.keyboardAccel;
    const extAy = ay * this.cfg.physics.keyboardAccel;

    p.step(dt, this.world, hasMouse || ax !== 0 || ay !== 0, extAx, extAy);
  }

  onLevelFinished() {
    if (this._finished) return;
    this._finished = true;
    const isBest = this.saveManager.setBestTime(this.world.level.id, this.levelTime);
    this.setPaused(true, false);
    this.ui.showOverlay('ZIEL ERREICHT!',
      `Zeit: ${this.levelTime.toFixed(1)} s · Neustarts: ${this.deaths}` +
      (isBest ? ' · Neue Bestzeit!' : ''),
      'R: Nochmal spielen');
    this.input.clear();
  }
}