// Splash-Preload, danach zwei Startkarten. Die Menümusik läuft bereits auf
// dem Ladebildschirm, sobald alle Daten geladen sind; Browser erlauben Audio
// allerdings erst nach der ersten Nutzerinteraktion, daher gibt es einen
// Fallback über Klick/Tastendruck.
import { Game } from './Game.js';
import { registerPwa } from './Pwa.js';
import { applyPreloadedAssets, preloadGame } from './Preloader.js';
import { AudioManager } from './AudioManager.js';
import { SaveManager } from './SaveManager.js';
import { CONFIG } from './Config.js';
import { VERSION } from './Version.js';
import { setLanguagePreference, applyStaticI18n, t } from './i18n.js';

// Sprache früh setzen (Einstellung oder Browser-/OS-Erkennung, Standard
// Englisch) – alle weiteren sichtbaren Texte folgen dann derselben Sprache.
const savedSettings = new SaveManager().settings;
setLanguagePreference(savedSettings.language);
applyStaticI18n(document);

document.documentElement.dataset.version = VERSION;
const versionLabel = document.getElementById('gameVersion');
if (versionLabel) versionLabel.textContent = t('app.versionFooter', { version: VERSION });

const startup = document.getElementById('startup');
const studio = document.getElementById('studioScreen');
const title = document.getElementById('titleScreen');
const startButton = document.getElementById('startGame');
const startupHint = document.querySelector('.startupHint');
const loader = document.getElementById('gameLoader');
const loadStatus = document.getElementById('loadStatus');
const loadPercent = document.getElementById('loadPercent');
const loadTrack = document.getElementById('loadTrack');
const loadFill = document.getElementById('loadFill');
let assetsReady = false;
let studioTimer;

function updateLoading({ loaded, total, percent }) {
  loadFill.style.width = `${percent}%`;
  loadTrack.setAttribute('aria-valuenow', String(percent));
  loadPercent.textContent = `${percent} %`;
  loadStatus.textContent = percent === 100
    ? t('load.complete', { total })
    : t('load.loading', { loaded, total });
}

function showTitle() {
  if (studio.hidden) return;
  clearTimeout(studioTimer);
  studio.hidden = true;
  title.hidden = false;
  if (assetsReady && !startButton.hidden) startButton.focus({ preventScroll: true });
}

// Der Studio-Screen läuft nach kurzer Zeit automatisch über; ein Weiter-Button
// ist dafür bewusst nicht nötig.
studioTimer = setTimeout(showTitle, 1900);

function showStartError(error) {
  console.error('Start fehlgeschlagen:', error);
  const root = document.createElement('div');
  root.className = 'startupError';
  root.setAttribute('role', 'alert');
  root.textContent = t('app.startFailed', { message: error.message });
  document.body.append(root);
}

// Eigene Instanz, die später an das Game übergeben wird: so kann die
// Menümusik schon auf dem Ladebildschirm laufen, ohne dass das Spiel früh
// erzeugt werden muss. Gespeicherte Lautstärke gilt sofort.
const menuAudio = new AudioManager(CONFIG);
if (typeof savedSettings.musicVolume === 'number') menuAudio.setMusicVolume(savedSettings.musicVolume);
menuAudio.setMusicMuted(savedSettings.musicMuted === true);

// Menümusik so früh wie möglich starten. Ist der AudioContext noch gesperrt
// (keine Nutzerinteraktion), wird nach dem resume erneut versucht.
function tryMenuMusic() {
  menuAudio.unlock();
  const ctx = menuAudio.ctx;
  if (!ctx) return;
  const start = () => {
    if (menuAudio.currentSong() !== 'menu') menuAudio.playMusic('menu');
  };
  if (ctx.state === 'running') start();
  else ctx.resume().then(start).catch(() => {});
}

function finishLoading() {
  assetsReady = true;
  applyPreloadedAssets();
  document.documentElement.dataset.loading = 'false';
  loader.hidden = true;
  startButton.hidden = false;
  startupHint.hidden = false;
  tryMenuMusic();
  // Autoplay-Policy: erlaubt erst nach Interaktion – beim ersten Klick oder
  // Tastendruck noch einmal versuchen.
  window.addEventListener('pointerdown', tryMenuMusic, { once: true });
  window.addEventListener('keydown', tryMenuMusic, { once: true });
  if (!title.hidden) startButton.focus({ preventScroll: true });
}

function failLoading(error) {
  console.error('Splash-Preload fehlgeschlagen:', error);
  showTitle();
  loader.classList.add('error');
  loadStatus.textContent = t('load.failed');
  loadStatus.setAttribute('role', 'alert');
  loadTrack.setAttribute('aria-valuetext', t('load.error'));
  // Der Startbutton bleibt bewusst verdeckt, bis ein vollständiger Preload
  // nach einem Neuladen erfolgreich war.
}

// registerPwa() hält die Installations-Listener sofort aktiv, wartet aber mit
// der Service-Worker-Registrierung auf diesen Preload.
const preloadPromise = preloadGame(updateLoading);
const pwaPromise = registerPwa(preloadPromise);
Promise.all([preloadPromise, pwaPromise]).then(finishLoading).catch(failLoading);

startButton.addEventListener('click', async () => {
  if (!assetsReady) return;
  startup.remove();
  try {
    const game = new Game(document.getElementById('gameCanvas'), { audio: menuAudio });
    window.__game = game;
    tryMenuMusic();
    await game.boot();
  } catch (err) {
    showStartError(err);
  }
}, { once: true });
