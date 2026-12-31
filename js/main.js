// Splash-Preload, danach zwei Startkarten; die Nutzerinteraktion am Titel
// schaltet Web Audio frei.
import { Game } from './Game.js';
import { registerPwa } from './Pwa.js';
import { applyPreloadedAssets, preloadGame } from './Preloader.js';
import { VERSION } from './Version.js';

document.documentElement.dataset.version = VERSION;
const versionLabel = document.getElementById('gameVersion');
if (versionLabel) versionLabel.textContent = `Version ${VERSION} · MIT-Lizenz`;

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
    ? `Alle ${total} Dateien geladen. Offline-Cache wird aktiviert …`
    : `Spiel wird geladen … ${loaded}/${total} Dateien`;
}

function showTitle() {
  if (studio.hidden) return;
  clearTimeout(studioTimer);
  studio.hidden = true;
  title.hidden = false;
  if (assetsReady && !startButton.hidden) startButton.focus({ preventScroll: true });
}

studioTimer = setTimeout(showTitle, 1900);
const skipButton = document.getElementById('skipStudio');
skipButton.addEventListener('click', showTitle, { once: true });
skipButton.focus({ preventScroll: true });

function finishLoading() {
  assetsReady = true;
  applyPreloadedAssets();
  document.documentElement.dataset.loading = 'false';
  loader.hidden = true;
  startButton.hidden = false;
  startupHint.hidden = false;
  if (!title.hidden) startButton.focus({ preventScroll: true });
}

function failLoading(error) {
  console.error('Splash-Preload fehlgeschlagen:', error);
  showTitle();
  loader.classList.add('error');
  loadStatus.textContent = 'Laden fehlgeschlagen. Bitte die Seite neu laden.';
  loadStatus.setAttribute('role', 'alert');
  loadTrack.setAttribute('aria-valuetext', 'Ladefehler');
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
    const game = new Game(document.getElementById('gameCanvas'));
    window.__game = game;
    game.audio.unlock();
    await game.boot();
    // Manche Browser schalten den AudioContext erst nach resume() frei.
    const ctx = game.audio.ctx;
    if (ctx?.state === 'suspended') await ctx.resume().catch(() => {});
    if (game.appState === 'menu' && game.audio.currentSong() !== 'menu') game.audio.playMusic('menu');
  } catch (err) {
    console.error('Start fehlgeschlagen:', err);
    const root = document.createElement('div');
    root.className = 'startupError';
    root.setAttribute('role', 'alert');
    root.textContent = 'Rollrift konnte nicht gestartet werden: ' + err.message;
    document.body.append(root);
  }
}, { once: true });
