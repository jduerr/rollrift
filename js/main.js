// Einstiegspunkt – erzeugt das Spiel und startet es.
import { Game } from './Game.js';

const canvas = document.getElementById('gameCanvas');
const game = new Game(canvas);

game.boot().catch((err) => {
  console.error('Start fehlgeschlagen:', err);
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#f88;font-family:sans-serif;';
  root.textContent = 'Fehler beim Start: ' + err.message +
    ' – bitte über einen lokalen Server starten (siehe README.md).';
  document.body.append(root);
});

// Für Tests/Debug-Konsole verfügbar machen
window.__game = game;