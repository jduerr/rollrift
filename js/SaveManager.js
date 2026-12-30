// SaveManager – LocalStorage mit Versionsnummer und robuster Fehlerbehandlung.
import { SAVE_KEY } from './Config.js';

const SAVE_VERSION = 1;

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return this.fresh();
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== SAVE_VERSION || typeof parsed.settings !== 'object') {
        return this.fresh(); // veraltet/beschädigt -> neu starten, nie abstürzen
      }
      return parsed;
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