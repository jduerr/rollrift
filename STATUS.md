# STATUS – Aktueller Entwicklungsstand

Stand: 2026-12-30, **alle 10 Phasen abgeschlossen** – vollständige
Spielversion mit Leveleditor.

## Erledigt (Phasen 2–10)

### Spielmechanik (Phase 2–5)
- Datengetriebenes Objekt-/Ereignissystem (`js/Objects.js`): alle Mechaniken
  werden aus der Level-JSON erzeugt – Schlüssel, Türen (inkl. Farb- und
  Polaritätsschlösser), Schalter (once/timed/auto) mit Ziel-IDs und Aktionen
  (open/close/toggle/extend/retract/activate/deactivate/reverse),
  Druckplatten, Checkpoints (vollständiger Zustands-Snapshot), Chips,
  Energie-Orbs, Shop, Stacheln, Säure, Impulsbarrieren, Ventilatoren,
  Förderbänder, Magnete (pull/push = physikalisch, wirkt auch auf
  Kisten/Metallkugeln; field = nur Spieler-Polarität), zerbrechlicher Boden,
  Ausfahrbrücken, movende Plattformen, Teleporter, Transportröhren,
  Kisten/Metallkugeln (Masse, Magnet Einfluss),zerbrechbare Wände,
  Einbahn-Passagen, Sprengladungen
- Energie-, Lebens- und Chip-System (`js/GameState.js`), drei
  Schwierigkeitsgrade (klassisch/entspannt/hart), Respawn am Checkpoint
- Polaritätssystem (Q-Taste): neutral/plus/minus – Magnetfelder und
  Polaritätsschlösser reagieren darauf
- Inventar + Gegenstände mit zeitlich begrenzten Effekten (Haftreifen,
  Turbo-Modul, Magnetstabilisator, Rammpanzerung, Schutzschild, …),
  Shop-Kauf per Verweilen auf der Station, Brücken-Modul (Ziel-Tile
  anklicken), Sprengladung, Rettungssystem
- Levelkarte (M) mit Scanner und erkundeten Bereichen

### Grafik, Audio, Menüs (Phase 6–7)
- Überarbeiteter Renderer: Themen-Paletten (6 Welten), prozedurale
  Materialstruktur, animierte Objekte, Partikeleffekte (`js/Effects.js`),
  hochwertige Kugel (Verlauf, Glanzpunkt, Rollmarken, Schatten,
  Polaritäts-Glühen, Fallanimation), Vignette
- Abgrund-Parallax: drei prozedurale Schleier-Ebenen unter den Löchern
  (ferne Dunstschleier, Gesteins-Silhouetten, Staub + Theme-Glow),
  parallaxbewegt zur Kamera + eigene Drift → suggerierte Tiefe
- Prozedurales Audio (`js/AudioManager.js`): Web-Audio-Oszillatoren und
  Rauschen – Aufprall-/Schalter-/Tür-/Chip-/Schaden-/Fall-Effekte und
  rollabhängiges Rollgeräusch
- Musik: `menu.mp3` im Menü; Levels wählen `track1.mp3` bis `track6.mp3`
  per JSON-Feld `music` oder Leveleditor aus `artwork/tracks/`. Fehlt die
  Angabe, wird zufällig einer der sechs Tracks gewählt. Chiptune-Engine
  (`js/ChipEngine.js` + `js/Songs.js`) bleibt als Fallback; Pause hält die Position.
- Komplette Menüs: Hauptmenü, Schwierigkeitswahl, Levelauswahl
  (Freischaltung + Bestzeiten), Einstellungen, Statistik, Pause,
  Levelabschluss, Game-Over; Toast-Meldungen

### Spielinhalte (Phase 8, 10)
- Sieben Levels: „Die Werkstatt“, „Frostkammer“, „Windkanal“, „Magnetwerk“,
  „Der zerbrochene Garten“, „Energiekern“, „Die Schleusentreppe“
  (Generator: `tools/gen_levels.mjs`), alle per Mechanik-Modell-Validierung
  nachweislich vollständig vom Start bis zum Ziel lösbar
  (Completion-Audit 2026-12-30, alle Level spielerisch abschließbar)
- Speichern/Laden/Export/Import von Spielständen (JSON)

### Leveleditor (Phase 9)
- `js/Editor.js`: Kacheln malen/radieren/füllen, Wände/Boden/Eis/Steg/
  Zerbrechbar, Start/Ziel setzen, Raster, Zoom/Pan, Undo/Redo (60 Schritte),
  Objekttypen mit Eigenschaften-Panel, Verschieben inkl. Plattform- und
  Röhrenpfaden, Schalter→Ziel-Verbindung per „id:aktion“, Validierung
  mit Hinweisen zur Erreichbarkeit, isoliertes Testspielen mit derselben Engine,
  Speichern in LocalStorage, JSON-Export/-Import

### Qualität
- Testsuiten: `tests/physics.test.mjs` (14), `tests/objects.test.mjs` (18),
  `tests/editor.test.mjs` (Objektplatzierung, Undo/Redo, Importprüfung),
  `tests/levels.test.mjs` (7 Level, Mechanik-Modell mit Fixpunkt-Erreichbarkeit),
  `tests/music.test.mjs` (8 Chiptune-Lieder: Token-Parser, Taktlängen,
  Akkord-/Stil-Referenzen)
- Browser-Verifikation: Menü→Spiel→Pause→Karte→Editor→Testspielen→
  Game-Over→Menü ohne Konsolen-Fehler, 60 FPS

## Bekannte Einschränkungen

- Balancing (Schwierigkeitskurve) ist noch nicht nutzerfein abgestimmt;
  die Lösbarkeit aller Level ist jedoch überprüft und durch Tests
  abgesichert
- Das Spiel unterstützt auf Mobilgeräten Neigungssteuerung und Wischen;
  der Leveleditor ist weiterhin für Maus und Tastatur ausgelegt.
