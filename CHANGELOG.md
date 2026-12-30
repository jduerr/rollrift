# CHANGELOG

## 2026-12-30 – Phase 1 abgeschlossen (Physikprototyp)

### Neu
- Projektstruktur: `index.html`, `css/style.css`, `js/` (12 Module),
  `levels/`, `tests/`, `tools/`, Startskript `start.sh`
- Game-Loop: fester Physikzeitschritt 1/120 s mit Accumulator und
  interpolierter Darstellung (framerateunabhängig)
- Kugelphysik (`Physics.js`): Masse, Geschwindigkeitsimpulse, exponentieller
  Rollwiderstand, Bremswirkung, Ruheschwelle, Maximalgeschwindigkeit,
  sichtbare Rollbewegung
- Kollisionssystem (`Collision.js`): Kreis-vs.-Rechteck über nächsten-Punkt-
  Methode, Ecken und Mehrfachkontakte, Positionskorrektur getrennt von der
  Geschwindigkeitsauflösung (keine Energievermehrung, kein Kleben)
- Adaptive Substeps (`Player.js`): kein Durchdringen dünner Wände bei
  hoher Geschwindigkeit
- Maussteuerung (`Input.js`): Pointer Lock, relative Bewegungen werden
  zwischen Physikschritten gesammelt und exakt einmal verbraucht;
  Auto-Pause bei Lock-/Fokusverlust mit Impuls-Löschung; Tastatur-Fallback
- Scrollende Kamera mit Levelgrenzen und Mausrad-Zoom
- Materialien: normaler Boden und Eis; Abgründe mit Fallanimation und Respawn
- Physik-Konfigurationsmenü (F3): 9 Schieberegler, 3 Steuerungsprofile,
  Reset, LocalStorage-Persistenz (`SaveManager.js`, versioniert)
- Testparcours „Die Werkstatt“ (`levels/testparcours.json`, 44×32 Tiles) mit
  Generator-Skript `tools/gen_level_testparcours.mjs`
- 13 automatisierte Tests (`tests/physics.test.mjs`) – alle bestanden
- Dokumentation: README, PROJECT, ARCHITECTURE, ROADMAP, STATUS, CHANGELOG,
  PHYSICS, LEVELFORMAT

### Geändert
- Rollwiderstand auf Eis wirkt nun auch auf die Bremswirkung
  (Materialreibung skaliert die gesamte Dämpfung); Eisreibung 0.05.