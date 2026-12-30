# CHANGELOG

## 2026-12-30 – Robustheits-Fixes (nutzergemeldete Freeze-Fälle)

### Behoben
- **Spiel konnte dauerhaft einfrieren:** Jede unbehandelte Exception in der
  Game-Loop (Physikstep, Renderer, HUD) riss die Frame-Kette ab – das Spiel
  blieb daraufhin stecken, ohne Fehlermeldung. Die gesamte Loop ist jetzt
  abgesichert: `requestAnimationFrame` wird immer weitergeplant, Fehler
  werden in der Konsole protokolliert und einmalig per Toast gemeldet.
- **Levelabschluss konnte ausfallen:** `onLevelFinished` ist jetzt
  idempotent (Schutz über den App-Zustand statt eines Einzel-Flags) und
  resistent: Audio- und Speicherfehler (z.B. voller LocalStorage) verhindern
  den Abschluss-Screen nicht mehr.
- **Pointer Lock:** `requestPointerLock`-Promise-Rejections (Chrome
  "UnknownError") werden jetzt abgefangen.

### Hinzugefügt
- Selbstheilung: Bleibt die Kugel im Zustand "finished", ohne dass der
  Abschluss-Screen kam, wird der Abschluss automatisch erneut ausgelöst.

## 2026-12-30 – Phasen 2–10 abgeschlossen (vollständige Spielversion + Editor)

### Neu – Spielmechanik (Phase 2–5)
- Datengetriebenes Objekt-/Ereignissystem (`js/Objects.js`): 24 Objekttypen
  aus Level-JSON – Schlüssel, Türen, Polaritätsschlösser, Schalter
  (once/timed/auto) und Druckplatten mit Ziel-IDs + Aktionen
  (open/close/toggle/extend/retract/activate/deactivate/reverse),
  Checkpoints mit vollständigem Zustands-Snapshot, Sammelobjekte, Shop,
  Gefahren (Stacheln, Säure, Impulsbarrieren), Kräfte (Ventilatoren,
  Förderbänder, Magnete pull/push/field), zerbrechlicher Boden,
  Ausfahrbrücken, movende Plattformen, Teleporter, Transportröhren,
  Kisten/Metallkugeln mit Masse und Magnet-Einfluss, zerbrechbare Wände,
  Einbahn-Passagen, Sprengladungen
- Spielzustand (`js/GameState.js`): Energie, Leben, Chips, Schlüssel,
  Inventar, Polarität, temporäre Effekte, Punkte; Serialisierung
- Drei Schwierigkeitsgrade; Respawn am Checkpoint mit Zustands-Restore
- Polaritätssystem (Q): neutral/plus/minus, Magnetfeld-Reaktion,
  Polaritätsschlösser
- Inventar + 9 Gegenstände (zeitlich begrenzt oder verbrauchbar),
  Shop-Kauf per Verweilen, Brücken-Modul, Rettungssystem, Sprengladung,
  Scanner (passiv, Levelkarte)
- Levelkarte (M) mit Scanner-Unterstützung und Exploration
- Sieben Level (`levels/level1–7.json`), Generator `tools/gen_levels.mjs`,
  Validierung `tests/levels.test.mjs` (BFS-Lösbarkeit, Objekt-Referenzen,
  Schlüssel/Tür-Paarung)

### Neu – Grafik, Audio, Menüs (Phase 6–7)
- Überarbeiteter Renderer (`js/Renderer.js`): sechs Themen-Paletten,
  prozedurale Materialtexturen, animierte Objekte, Vignette,
  hochwertige Kugel mit Rollmarken, Polaritäts-Glühen und Fallanimation
- Partikeleffekte (`js/Effects.js`)
- Prozedurales Audio (`js/AudioManager.js`): Soundeffekte, rollabhängiges
  Rollgeräusch, generativer Hintergrund-Teppich – vollständig über
  Web Audio synthetisiert, keine Audiodateien
- Menüs (`js/UI.js` v2): Hauptmenü, Schwierigkeitswahl, Levelauswahl mit
  Freischaltung/Bestzeiten, Einstellungen, Statistik, Pause,
  Levelabschluss, Game-Over, HUD, Toasts

### Neu – Spielstände (Phase 7/8)
- Speichern/Laden via LocalStorage; Export/Import als JSON-Datei
- Bestzeiten pro Level

### Neu – Leveleditor (Phase 9)
- `js/Editor.js`: Kacheln malen/radieren/Füllen, Start/Ziel setzen,
  Raster ein/aus, Zoom/Pan, Undo/Redo, 24 Objekttypen mit
  Eigenschaften-Panel, Objekte verschieben/löschen, Schalter-Ziel-
  Verbindung („id:aktion“), Levelgröße änderbar, Validierung,
  Testspielen mit derselben Engine, Speichern in LocalStorage,
  JSON-Export/-Import

### Geändert / Behoben (Fehlersuche)
- `Game`-Konstruktion: Einstellungen wurden vor Anlage von State/Audio
  angewendet → Reihenfolge korrigiert
- `UI.updateHudLevel` fehlte (Levelname im HUD)
- Unhandled Promise Rejections bei Level-Import und Audio-Resume
  → abgefangen (Chromium „UnknownError“)
- Render im Menü ohne geladenes Level erzeugte NaN-Geometrie
  → Render nur mit geladenem Level
- `_env` in AudioManager erhielt AudioParam statt GainNode
  (doppelte `.gain`-Zugriffe) → korrigiert
- Druckplatten besaßen keinen Wirkbereichs-Rechteck (abrufbar in
  Level 4/5) → ergänzt
- Editor: Platzierung von Start und Ziel löschte sich gegenseitig
  → getrennte Marker-Bereinigung
- Editor-Shortcuts laufen in Capture-Phase, damit die Spiel-Eingabe
  im Editor-Modus nicht stört

### Tests
- `tests/physics.test.mjs`: 13 Tests (unverändert bestanden)
- `tests/objects.test.mjs`: 15 neue Tests (Objekte, Kräfte, Snapshots,
  Gefahren, Shop-NAHE-Events, GameState)
- `tests/levels.test.mjs`: 7 Level-Validierungen
- Browser-Verifikation: alle Menüs, Spielablauf, Editor-Flow,
  Game-Over – ohne Konsolen-Fehler, 60 FPS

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