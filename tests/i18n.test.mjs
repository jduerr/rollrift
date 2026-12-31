import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EN } from '../js/i18n.en.js';
import { DE } from '../js/i18n.de.js';
import { detectLanguage, setLanguagePreference, currentLanguage, t, levelName, levelIntro } from '../js/i18n.js';

test('Englisch und Deutsch besitzen dieselben Schlüssel', () => {
  const en = Object.keys(EN).sort();
  const de = Object.keys(DE).sort();
  assert.deepEqual(de, en);
});

test('detectLanguage: Standard Englisch, Deutsch bei de-Erkennung', () => {
  assert.equal(detectLanguage([]), 'en');
  assert.equal(detectLanguage(['de-DE']), 'de');
  assert.equal(detectLanguage(['de']), 'de');
  assert.equal(detectLanguage(['en-US']), 'en');
  assert.equal(detectLanguage(['en']), 'en');
  assert.equal(detectLanguage(['fr-FR']), 'en');   // nicht unterstützt -> Standard
  assert.equal(detectLanguage(['en', 'de']), 'en'); // erste unterstützte Sprache gewinnt
  assert.equal(detectLanguage(['fr', 'de']), 'de');
  assert.equal(detectLanguage([undefined, 'de_DE']), 'de');
});

test('setLanguagePreference überschreibt die Erkennung', () => {
  setLanguagePreference('de');
  assert.equal(currentLanguage(), 'de');
  assert.equal(t('menu.newGame'), 'Neues Spiel');
  setLanguagePreference('en');
  assert.equal(currentLanguage(), 'en');
  assert.equal(t('menu.newGame'), 'New Game');
  // 'auto' folgt der Browser-/OS-Sprache; ohne Information -> Standard
  assert.equal(setLanguagePreference('auto', []), 'en');
  assert.equal(setLanguagePreference('auto', ['de-DE']), 'de');
  assert.equal(setLanguagePreference('auto', ['en-US']), 'en');
  // Ungültige Werte fallen auf 'auto' zurück
  setLanguagePreference('fr', ['en']);
  assert.equal(currentLanguage(), 'en');
});

test('t ersetzt Parameter und fällt auf Schlüssel bzw. Fallback zurück', () => {
  setLanguagePreference('en');
  assert.equal(t('levelSelect.name', { n: 3 }), 'Level 3');
  assert.equal(t('toast.tradeBought', { cost: 30 }), 'Item obtained for 30 energy');
  assert.equal(t('missing.key'), 'missing.key');
  assert.equal(t('missing.key', null, 'Fallback'), 'Fallback');
  setLanguagePreference('de');
  assert.equal(t('toast.keyTaken', { color: t('color.red') }), 'Schlüssel (rot) aufgenommen');
  assert.equal(t('toast.itemBought', { item: t('item.haftreifen') }), 'Haftreifen gekauft');
});

test('levelName/levelIntro: alle Kampagnen-Level sind übersetzt, eigene Level behalten ihren Namen', () => {
  setLanguagePreference('en');
  assert.equal(levelName({ id: 'level1', name: 'Werkstatt I – Erste Runde' }), 'Workshop I – First Lap');
  assert.equal(levelName({ id: 'level8', name: 'Wind II – Gegenwind' }), 'Wind II – Crosswind');
  assert.equal(levelName({ id: 'level18', name: 'Kern III – Letzte Schleuse' }), 'Core III – Final Lock');
  assert.equal(levelName({ id: 'custom1', name: 'Mein Level' }), 'Mein Level');
  assert.equal(levelIntro({ id: 'level4', intro: 'irgendein Text' }), 'irgendein Text');
  assert.equal(levelIntro({ id: 'custom1', intro: 'Hallo' }), 'Hallo');
  assert.equal(levelIntro({ id: 'level1' }), null);
  setLanguagePreference('de');
  assert.equal(levelName({ id: 'level1', name: 'Werkstatt I – Erste Runde' }), 'Werkstatt I – Erste Runde');
  assert.equal(levelName({ id: 'level18', name: 'Kern III – Letzte Schleuse' }), 'Kern III – Letzte Schleuse');
  assert.equal(levelIntro({ id: 'level4', intro: 'x' }), 'x');
});