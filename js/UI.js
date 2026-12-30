// UI – HUD, Overlay, Physik-Konfigurationsmenü (F3).
import { PROFILES } from './Config.js';

// Slider-Definitionen für das Physik-Menü (Phase 1).
// magnet/wind usw. folgen in späteren Phasen, wenn die Mechaniken existieren.
const SLIDERS = [
  { key: 'mouseSensitivity', label: 'Mausempfindlichkeit', min: 0.2, max: 3, step: 0.05 },
  { key: 'mass',             label: 'Masse',               min: 0.4, max: 3, step: 0.05 },
  { key: 'impulseScale',     label: 'Impulsstärke',        min: 0.5, max: 8, step: 0.1 },
  { key: 'rollingResistance',label: 'Rollwiderstand',      min: 0,   max: 6, step: 0.1 },
  { key: 'braking',          label: 'Bremswirkung',        min: 0,   max: 4, step: 0.1 },
  { key: 'maxSpeed',         label: 'Max. Geschwindigkeit',min: 300, max: 2000, step: 10 },
  { key: 'restitution',      label: 'Wandabprall',         min: 0,   max: 0.95, step: 0.05 },
  { key: 'wallFriction',     label: 'Wandreibung',         min: 0,   max: 0.5, step: 0.01 },
  { key: 'iceFriction',      label: 'Eisreibung',          min: 0.01,max: 1, step: 0.01, material: 'ice' },
];

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      hudLevel: document.getElementById('hudLevel'),
      hudTime: document.getElementById('hudTime'),
      hudSpeed: document.getElementById('hudSpeed'),
      overlay: document.getElementById('overlay'),
      overlayTitle: document.getElementById('overlayTitle'),
      overlayText: document.getElementById('overlayText'),
      physicsMenu: document.getElementById('physicsMenu'),
      pmSliders: document.getElementById('pmSliders'),
      pmProfiles: document.getElementById('pmProfiles'),
    };
    this.sliders = {};
    this.buildPhysicsMenu();
    document.getElementById('pmClose').addEventListener('click', () => this.togglePhysicsMenu(false));
    document.getElementById('pmReset').addEventListener('click', () => this.resetSettings());
  }

  buildPhysicsMenu() {
    const cfg = this.game.cfg.physics;
    for (const def of SLIDERS) {
      const row = document.createElement('div');
      row.className = 'pmRow';
      const label = document.createElement('label');
      const val = document.createElement('span');
      val.className = 'pmVal';
      label.append(def.label, val);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = def.min; input.max = def.max; input.step = def.step;
      input.value = this.getCurrent(def);
      const update = () => {
        const v = parseFloat(input.value);
        this.applySetting(def, v);
        val.textContent = this.fmt(def, v);
        this.game.saveManager.setSetting(this.settingKey(def), v);
        this.markProfile(null);
      };
      input.addEventListener('input', update);
      val.textContent = this.fmt(def, parseFloat(input.value));
      row.append(label, input);
      this.el.pmSliders.append(row);
      this.sliders[def.key + (def.material || '')] = { def, input, val };
    }

    for (const [id, profile] of Object.entries(PROFILES)) {
      const btn = document.createElement('button');
      btn.textContent = profile.label;
      btn.dataset.profile = id;
      btn.addEventListener('click', () => this.applyProfile(id));
      this.el.pmProfiles.append(btn);
    }
  }

  settingKey(def) { return def.material ? `mat_${def.material}_friction` : def.key; }
  getCurrent(def) {
    const saved = this.game.saveManager.settings[this.settingKey(def)];
    if (saved !== undefined) return saved;
    if (def.material) return this.game.cfg.materials[def.material].friction;
    return this.game.cfg.physics[def.key];
  }
  applySetting(def, v) {
    if (def.material) this.game.cfg.materials[def.material].friction = v;
    else this.game.cfg.physics[def.key] = v;
  }
  fmt(def, v) { return def.step >= 1 ? String(Math.round(v)) : v.toFixed(2); }

  applyProfile(id) {
    const profile = PROFILES[id];
    if (!profile) return;
    for (const def of SLIDERS) {
      if (def.material) continue;
      if (profile.values[def.key] !== undefined) {
        const s = this.sliders[def.key];
        s.input.value = profile.values[def.key];
        s.input.dispatchEvent(new Event('input'));
      }
    }
    this.markProfile(id);
  }

  markProfile(id) {
    for (const btn of this.el.pmProfiles.children) {
      btn.classList.toggle('active', btn.dataset.profile === id);
    }
  }

  resetSettings() {
    // Zurück auf Config-Standardwerte
    for (const def of SLIDERS) {
      let v;
      if (def.material) v = { ice: 0.05 }[def.material];
      else v = DEFAULT_PHYSICS[def.key];
      const s = this.sliders[def.key + (def.material || '')];
      s.input.value = v;
      s.input.dispatchEvent(new Event('input'));
    }
    this.markProfile(null);
  }

  togglePhysicsMenu(force) {
    const show = force !== undefined ? force : this.el.physicsMenu.classList.contains('hidden');
    this.el.physicsMenu.classList.toggle('hidden', !show);
    if (show) this.game.setPaused(true); // Menü bedarf Pause (Slider brauchen Maus)
    return show;
  }

  showOverlay(title, text, sub) {
    this.el.overlayTitle.textContent = title;
    this.el.overlayText.textContent = text;
    const subEl = this.el.overlay.querySelector('.overlaySub');
    if (sub !== undefined) subEl.textContent = sub;
    this.el.overlay.classList.remove('hidden');
  }

  hideOverlay() { this.el.overlay.classList.add('hidden'); }

  updateHud(levelName, timeSec, speed) {
    this.el.hudLevel.textContent = levelName;
    const m = Math.floor(timeSec / 60), s = Math.floor(timeSec % 60);
    this.el.hudTime.textContent = `${m}:${String(s).padStart(2, '0')}`;
    this.el.hudSpeed.textContent = `${Math.round(speed)} px/s`;
  }
}

// Standardwerte zum Zurücksetzen (Spiegel von CONFIG.physics,Phase 1-relevant)
const DEFAULT_PHYSICS = {
  mass: 1.0, mouseSensitivity: 1.0, impulseScale: 3.0, rollingResistance: 2.4,
  braking: 1.2, maxSpeed: 950, restitution: 0.55, wallFriction: 0.12,
};