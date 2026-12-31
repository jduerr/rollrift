// Zwei Startkarten; die Nutzerinteraktion am Titel schaltet Web Audio frei.
import { Game } from './Game.js';
import { registerPwa } from './Pwa.js';

registerPwa();

const startup = document.getElementById('startup');
const studio = document.getElementById('studioScreen');
const title = document.getElementById('titleScreen');
const startButton = document.getElementById('startGame');

function showTitle() {
  if (studio.hidden) return;
  clearTimeout(studioTimer);
  studio.hidden = true;
  title.hidden = false;
  startButton.focus({ preventScroll: true });
}

const studioTimer = setTimeout(showTitle, 1900);
const skipButton = document.getElementById('skipStudio');
skipButton.addEventListener('click', showTitle, { once: true });
skipButton.focus({ preventScroll: true });

startButton.addEventListener('click', async () => {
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
