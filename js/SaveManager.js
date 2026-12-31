// SaveManager – LocalStorage mit Versionsnummer und robuster Fehlerbehandlung.
import { CONFIG, SAVE_KEY } from './Config.js';
import { t } from './i18n.js';

const SAVE_VERSION = 1;
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonnegative = (value) => Number.isFinite(value) && value >= 0;
const gridKey = (value) => typeof value === 'string' && /^-?\d+,-?\d+$/.test(value);

function validState(state) {
  return record(state) &&
    (state.difficulty === undefined || Object.hasOwn(CONFIG.difficulties, state.difficulty)) &&
    ['energy', 'lives', 'chips', 'score', 'playTime', 'deaths', 'polarityRemaining'].every(
      (key) => state[key] === undefined || nonnegative(state[key])) &&
    (state.keys === undefined || (Array.isArray(state.keys) && state.keys.every((key) => typeof key === 'string'))) &&
    (state.inventory === undefined || (Array.isArray(state.inventory) && state.inventory.every(
      (entry) => record(entry) && Object.hasOwn(CONFIG.items, entry.item) && Number.isSafeInteger(entry.count) && entry.count > 0))) &&
    (state.effects === undefined || (record(state.effects) && Object.entries(state.effects).every(
      ([item, seconds]) => Object.hasOwn(CONFIG.items, item) && nonnegative(seconds))));
}

function validWorld(snapshot) {
  return (snapshot.objSnap === undefined ||
      (record(snapshot.objSnap) && Object.values(snapshot.objSnap).every(record))) &&
    (snapshot.placedTiles === undefined || (Array.isArray(snapshot.placedTiles) && snapshot.placedTiles.every(gridKey))) &&
    (snapshot.bombs === undefined || (Array.isArray(snapshot.bombs) && snapshot.bombs.every(
      (bomb) => record(bomb) && typeof bomb.id === 'string' && [bomb.x, bomb.y].every(Number.isFinite) &&
        Number.isFinite(bomb.fuse) && typeof bomb.active === 'boolean' && typeof bomb.spent === 'boolean')));
}

function validRun(game) {
  return record(game) && validState(game.state) && validWorld(game) &&
    (typeof game.levelFile === 'string' || (Number.isInteger(game.levelIndex) && game.levelIndex >= 0)) &&
    (game.completed === undefined || typeof game.completed === 'boolean') &&
    (game.initialState === undefined || validState(game.initialState)) &&
    (game.levelTime === undefined || nonnegative(game.levelTime)) &&
    (game.explored === undefined || (Array.isArray(game.explored) && game.explored.every(gridKey))) &&
    (game.checkpoint == null || (record(game.checkpoint) && [game.checkpoint.x, game.checkpoint.y].every(Number.isFinite) &&
      validState(game.checkpoint.stateSnap) && validWorld(game.checkpoint)));
}

const numericSettings = {
  mouseSensitivity: [0.2, 3], mass: [0.4, 3], impulseScale: [0.5, 8],
  rollingResistance: [0, 6], braking: [0, 4], maxSpeed: [300, 2000],
  restitution: [0, 0.95], wallFriction: [0, 0.5], mat_ice_friction: [0.01, 1],
  sfxVolume: [0, 1], musicVolume: [0, 1], zoom: [CONFIG.camera.minZoom, CONFIG.camera.maxZoom],
};

function normalizeSave(data, strict = false) {
  if (!record(data) || data.version !== SAVE_VERSION) throw new Error(t('error.unknownSave'));
  const game = validRun(data.game) ? data.game : null;
  const times = record(data.bestTimes) ? Object.entries(data.bestTimes) : [];
  if (strict && ((data.settings !== undefined && !record(data.settings)) ||
      (data.bestTimes !== undefined && (!record(data.bestTimes) || times.some(([, time]) => !nonnegative(time)))) ||
      (data.game != null && !game))) throw new Error(t('error.unknownSave'));

  const settings = record(data.settings) ? { ...data.settings } : {};
  for (const [key, [min, max]] of Object.entries(numericSettings)) {
    if (settings[key] === undefined) continue;
    if (!Number.isFinite(settings[key])) delete settings[key];
    else settings[key] = Math.max(min, Math.min(max, settings[key]));
  }
  if (!Object.hasOwn(CONFIG.difficulties, settings.difficulty)) delete settings.difficulty;
  return {
    version: SAVE_VERSION, settings, bestTimes: Object.fromEntries(times.filter(([, time]) => nonnegative(time))),
    unlocked: Number.isSafeInteger(data.unlocked) ? Math.max(1, data.unlocked) : 1,
    ...(game ? { game } : {}),
  };
}

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return this.fresh();
      return normalizeSave(JSON.parse(raw));
    } catch {
      return this.fresh();
    }
  }

  fresh() {
    return { version: SAVE_VERSION, settings: {}, bestTimes: {} };
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Speicher voll oder blockiert: Spiel läuft ohne Persistenz weiter.
    }
  }

  import(data) {
    const candidate = normalizeSave(data, true);
    localStorage.setItem(SAVE_KEY, JSON.stringify(candidate));
    this.data = candidate;
  }

  get settings() { return this.data.settings; }
  get bestTimes() { return this.data.bestTimes; }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  setBestTime(levelId, seconds) {
    const prev = this.data.bestTimes[levelId];
    if (prev === undefined || seconds < prev) {
      this.data.bestTimes[levelId] = seconds;
      this.save();
      return true;
    }
    return false;
  }
}
