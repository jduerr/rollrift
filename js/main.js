// Einstiegspunkt – erzeugt das Spiel und startet es.
import { Game } from './Game.js';

const canvas = document.getElementById('gameCanvas');
const game = new Game(canvas);
game.bindOverlayResume();

// Neustart-Taste auch nach Levelabschluss erlauben
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') game._finished = false;
});

game.start().catch((err) => {
  console.error('Start fehlgeschlagen:', err);
  const t = document.getElementById('overlayText');
  if (t) t.textContent = 'Fehler beim Laden: ' + err.message +
    ' – bitte über einen lokalen Server starten (siehe README.md).';
});

// Für Tests/Debug-Konsole verfügbar machen
window.__game = game;