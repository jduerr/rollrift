// i18n – Sprachwahl und Übersetzung. Standard ist Englisch; Deutsch wird
// genutzt, wenn es in den Einstellungen gewählt ist oder Browser-/
// Betriebssystemsprache „de" erkannt wird. GespeicherteEinstellung gewinnt.
// Bewusst Node-safe (keine DOM-Zugriffe beim Import) – Tests laden die Module
// ohne Browser-Umgebung.
import { EN } from './i18n.en.js';
import { DE } from './i18n.de.js';
import { LEVEL_FILES, THEMES } from './Config.js';

const TABLES = { en: EN, de: DE };
const DEFAULT_LANG = 'en';

let lang = DEFAULT_LANG;

// Reine Erkennung: die erste unterstützte Sprache in der Liste entscheidet
// (de -> Deutsch, en -> Englisch); sonst gilt der Standard Englisch.
export function detectLanguage(codes) {
  for (const code of codes) {
    const base = String(code || '').toLowerCase().split(/[-_]/)[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return DEFAULT_LANG;
}

function browserLanguages() {
  if (typeof navigator === 'undefined') return [];
  const list = navigator.languages?.length ? navigator.languages : [navigator.language];
  return list.filter(Boolean);
}

// 'auto' | 'de' | 'en' – 'auto'folgt der Browser-/Betriebssystemsprache.
// `languages` ist absichtlich injizierbar, damit Tests nicht von der
// Systemsprache des Rechners abhängen.
export function setLanguagePreference(preference, languages = browserLanguages()) {
  const pref = TABLES[preference] ? preference : 'auto';
  lang = pref === 'auto' ? detectLanguage(languages) : pref;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  return lang;
}

export function currentLanguage() { return lang; }

// Übersetzt einen Schlüssel; fehlende Einträge fallen auf Englisch bzw. den
// Übergabe-Text zurück. {param} wird ersetzt, wenn params übergeben wird.
export function t(key, params, fallback) {
  let text = TABLES[lang][key];
  if (text === undefined && lang !== DEFAULT_LANG) text = TABLES[DEFAULT_LANG][key];
  if (text === undefined) text = fallback ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

// Aktualisiert statische DOM-Texte: data-i18n (Text), data-i18n-title
// (Tooltip), data-i18n-aria (aria-label).
export function applyStaticI18n(root = document) {
  for (const node of root.querySelectorAll('[data-i18n]')) {
    const key = node.dataset.i18n;
    node.textContent = t(key, key === 'startup.kicker'
      ? { levels: LEVEL_FILES.length, themes: Object.keys(THEMES).length } : undefined);
  }
  for (const node of root.querySelectorAll('[data-i18n-title]')) {
    node.title = t(node.dataset.i18nTitle);
  }
  for (const node of root.querySelectorAll('[data-i18n-aria]')) {
    node.setAttribute('aria-label', t(node.dataset.i18nAria));
  }
}

// Eingebaute Level tragen ihren Namen (und Intro-Text) nur Deutsch in der
// JSON; die Übersetzung liegt hier. Eigene Editor-Level fallen auf den
// gespeicherten Namen zurück.
export function levelName(level) {
  return level ? t(`level.${level.id}.name`, null, level.name) : '';
}

export function levelIntro(level) {
  if (!level?.intro) return null;
  return t(`level.${level.id}.intro`, null, level.intro);
}
