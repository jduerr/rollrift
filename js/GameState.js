// GameState – Energie, Leben, Währung, Schlüssel, Inventar, Polarität,
// aktive Fähigkeiten und Schwierigkeitsgrad. Serialisierbar für Spielstände.
import { CONFIG } from './Config.js';

export class GameState {
  constructor(difficulty = CONFIG.defaultDifficulty) {
    this.reset(difficulty);
  }

  reset(difficulty = CONFIG.defaultDifficulty) {
    this.difficulty = Object.hasOwn(CONFIG.difficulties, difficulty) ? difficulty : CONFIG.defaultDifficulty;
    const d = CONFIG.difficulties[this.difficulty];
    this.maxEnergy = d.energy;
    this.energy = d.energy;
    this.lives = d.lives;
    this.damageMul = d.damageMul;
    this.chips = 0;
    this.keys = new Map();
    this.inventory = [];        // [{item, count}]
    this.selected = -1;         // Index in inventory
    this.setPolarity('neutral');
    this.effects = {};          // { item: Restsekunden }
    this.score = 0;
    this.playTime = 0;
    this.deaths = 0;
    this.scanner = false;       // passives Upgrade
  }

  hasItem(item) { return this.inventory.some((e) => e.item === item && e.count > 0); }
  itemCount(item) { const e = this.inventory.find((x) => x.item === item); return e ? e.count : 0; }

  addKey(color) {
    this.keys.set(color, (this.keys.get(color) ?? 0) + 1);
  }

  useKey(color) {
    const count = this.keys.get(color) ?? 0;
    if (count > 1) this.keys.set(color, count - 1);
    else this.keys.delete(color);
  }

  addItem(item, count = 1) {
    const e = this.inventory.find((x) => x.item === item);
    if (e) e.count += count;
    else this.inventory.push({ item, count });
    if (item === 'scanner') this.scanner = true;
  }

  removeItem(item, count = 1) {
    const i = this.inventory.findIndex((x) => x.item === item);
    if (i < 0) return false;
    this.inventory[i].count -= count;
    if (this.inventory[i].count <= 0) {
      this.inventory.splice(i, 1);
      if (this.selected >= this.inventory.length) this.selected = this.inventory.length - 1;
    }
    return true;
  }

  cycleItem(dir = 1) {
    if (!this.inventory.length) { this.selected = -1; return; }
    this.selected = ((this.selected + dir) % this.inventory.length + this.inventory.length) % this.inventory.length;
  }

  selectedItem() {
    return this.selected >= 0 && this.selected < this.inventory.length
      ? this.inventory[this.selected].item : null;
  }

  damage(amount) {
    this.energy = Math.max(0, this.energy - amount * this.damageMul);
    return this.energy <= 0;
  }

  addEnergy(amount) { this.energy = Math.min(this.maxEnergy, this.energy + amount); }

  setPolarity(polarity, remaining = CONFIG.polarity.duration) {
    const charged = (polarity === 'pos' || polarity === 'neg') && remaining > 0;
    this.polarity = charged ? polarity : 'neutral';
    this.polarityRemaining = charged ? remaining : 0;
  }

  cyclePolarity(duration = CONFIG.polarity.duration) {
    const order = ['neutral', 'pos', 'neg'];
    this.setPolarity(order[(order.indexOf(this.polarity) + 1) % 3], duration);
    return this.polarity;
  }

  tickPolarity(dt) {
    if (this.polarityRemaining <= 0) return false;
    this.polarityRemaining -= dt;
    // Rundungsreste des festen Physikschritts nicht als zusätzlichen Tick zählen.
    if (this.polarityRemaining > 1e-9) return false;
    this.setPolarity('neutral');
    return true;
  }

  // Aktive Fähigkeiten ticken; Effekte enden sichtbar (UI zeigt Restzeit)
  tickEffects(dt) {
    for (const k of Object.keys(this.effects)) {
      this.effects[k] -= dt;
      if (this.effects[k] <= 0) delete this.effects[k];
    }
  }

  activateEffect(item, duration) {
    if (duration > 0) this.effects[item] = Math.max(this.effects[item] || 0, duration);
  }

  serialize() {
    return {
      difficulty: this.difficulty, energy: this.energy, lives: this.lives,
      chips: this.chips, keys: [...this.keys].flatMap(([color, count]) => Array(count).fill(color)),
      inventory: this.inventory.map(({ item, count }) => ({ item, count })),
      selected: this.selected, polarity: this.polarity,
      polarityRemaining: this.polarityRemaining, effects: { ...this.effects },
      score: this.score, playTime: this.playTime, deaths: this.deaths,
      scanner: this.scanner,
    };
  }

  static deserialize(data) {
    const s = new GameState(data.difficulty);
    for (const key of ['energy', 'lives', 'chips', 'score', 'playTime', 'deaths']) {
      if (Number.isFinite(data[key]) && data[key] >= 0) s[key] = data[key];
    }
    s.lives = Math.min(CONFIG.difficulties[s.difficulty].lives, Math.trunc(s.lives));
    s.energy = Math.min(s.energy, s.maxEnergy);
    for (const color of data.keys || []) s.addKey(color);
    for (const { item, count } of data.inventory || []) s.addItem(item, count);
    if (Number.isInteger(data.selected) && data.selected >= 0 && data.selected < s.inventory.length) {
      s.selected = data.selected;
    }
    for (const [item, seconds] of Object.entries(data.effects || {})) s.activateEffect(item, seconds);
    s.scanner ||= data.scanner === true;
    const remaining = Number.isFinite(data.polarityRemaining)
      ? Math.min(data.polarityRemaining, CONFIG.polarity.duration)
      : CONFIG.polarity.duration;
    s.setPolarity(data.polarity, remaining);
    return s;
  }
}
