# ARCHITECTURE – Technische Architektur

## Grundprinzipien

- Klare Trennung von Spiellogik, Physik, Eingabe, Darstellung, Leveldaten,
  Speicherung und Oberfläche – je ein Modul.
- Alle einstellbaren Parameter zentral in `js/Config.js` (Physik, Materialen,
  Kamera, Kugel, Gegenstände, Schwierigkeitsgrade, Polarität, Shop, Themen).
- Leveldaten ausschließlich extern als JSON (`levels/*.json`), die Engine
  enthält keine fest einprogrammierten Level.
- Alle Spielmechaniken datengetrieben über das Objekt-/Ereignissystem
  (`js/Objects.js`): kein Mechanik-Typ ist fest im Game-Loop verdrahtet.
- ES-Module ohne Framework, ohne Build-Schritt, ohne globale Variablen
  (Ausnahme: `window.__game` bewusst für Debug-Konsole/Tests).
- Node testbare Kernmodule (Config, Physics, Collision, LevelManager,
  Objects, GameState) sind DOM-frei gehalten.
- Vollständig offline: keine externen Bibliotheken; JSON-Level, Artwork und
  MP3-Tracks werden lokal geladen. Soundeffekte und Chiptunes werden synthetisiert.

## Module

| Datei | Aufgabe |
|---|---|
| `index.html` | Einstieg, Canvas, HUD, Overlay-Gerüst |
| `css/style.css` | Styles für HUD, Menüs, Overlay, Physik-Menü, Editor |
| `js/main.js` | Startpunkt: erzeugt `Game`, startet Schleife |
| `js/Game.js` | Hauptsteuerung: App-Zustände (Menü/Spiel/Pause/Karte/Editor/Game-Over/Levelabschluss), Game-Loop (fester Zeitschritt + Accumulator + Interpolation), Pause-Regeln, Hazards/Leben, Checkpoints, Gegenstände, Shop, Speichern/Laden/Export/Import, Entwicklermodus, Editor-Anbindung |
| `js/Config.js` | zentrale Parameter, Steuerungsprofile, Themen-Paletten und numerisch sortierte Leveldateien aus dem Preload-Manifest |
| `tools/campaign.mjs` | deterministische Kampagnendefinition: 6 Themes × 3 Levels, Gates und Testrouten |
| `js/Physics.js` | `Body`: Position/Geschwindigkeit, Impulse, exponentielle Dämpfung, Ruheschwelle, Rollwinkel |
| `js/Collision.js` | Kreis-vs.-Rechteck: nächster-Punkt-Methode, getrennte Positions-/Geschwindigkeitsauflösung, `wallRectsAround` |
| `js/Player.js` | Kugelzustand (rollen/fallen/Respawn/Ziel), adaptive Substeps, Abgrund-Prüfung |
| `js/Objects.js` | datengetriebenes Objekt-/Ereignissystem: 24 Objekttypen, Kräfte (Lüfter/Bänder/Magnete), Snapshot/Restore für Checkpoints, Event-Weiterleitung an das Spiel |
| `js/GameState.js` | Energie, Leben, Chips, Schlüssel, Inventar, Polarität, temporäre Effekte, Punkte; Serialisierung |
| `js/LevelManager.js` | lädt JSON-Level, Welt-API (`tileAt`, `isFloorAt` inkl. dynamischer Böden, `solidRectsAround`, Brückenmodul-Platzierung), Start/Ziel |
| `js/Input.js` | Pointer Lock + relative Mausbewegung (sammeln → exakt einmal verbrauchen), Tastatur-Fallback, Gegenstandsauswahl, Polarität (Q), Karte (M), Editor-Tasten |
| `js/Camera.js` | weiches multidirektionales Scrolling, Levelgrenzen-Clamping, Zoom |
| `js/Renderer.js` | Canvas-2D: nur sichtbarer Bereich (+Rand), Themen-Paletten, prozedurale Materialien, animierte Objekte, Partikel, hochwertige Kugel, Vignette |
| `js/Effects.js` | Partikelsystem (Staub, Bruch, Explosion, Teleport …) |
| `js/AudioManager.js` | Audio-Wiedergabe, Lautstärke, Pause/Resume, MP3-Tracks und Chiptune-Fallback |
| `js/MusicTracks.js` | Zentrale Track-IDs, Validierung und zufällige Level-Musikauswahl |
| `js/UI.js` | HUD, alle Menüs (Hauptmenü, Schwierigkeit, Levelauswahl, Einstellungen, Statistik, Pause, Levelabschluss, Game-Over), Dev-Menü, Toasts |
| `js/Editor.js` | integrierter Leveleditor: Malen/Füllen, Objekte platzieren/verschieben, Eigenschaften, Undo/Redo, Validierung, Testspielen, JSON-Import/-Export (dynamischer Import, wird nur bei Bedarf geladen) |
| `js/SaveManager.js` | LocalStorage mit Versionsnummer, Spielstände, Bestzeiten, Editor-Level, Einstellungen |
| `js/i18n.js` | Sprachwahl (Einstellung > Browser-/OS-Erkennung, Standard Englisch) und Übersetzungen (`t()`, statische `data-i18n`-Texte, Level-Namen); Tabellen in `js/i18n.en.js` / `js/i18n.de.js` |

## Game-Loop (Kernentscheidung)

1. `requestAnimationFrame` misst die Frames-dauer (gedeckelt).
2. Accumulator füllt feste Schritte à 1/120 s; max. 30 Schritte pro Frame.
3. Pro festem Schritt: Mausdelta **einmal** als Impuls verarbeitet, dann
   Tastaturachse + externe Kräfte (Objektsystem), dann `Player.step` mit
   adaptiven Substeps, dann `Objects.update` (Aufnehmen, Gefahren, Schalter,
   Shop, Dynamik), dann Kisten-/Kugel-Kollisionen.
4. Darstellung interpoliert zwischen letztem und aktuellem Physikzustand
   (`alpha = Accumulator / fixedDt`) → flüssig bei beliebiger Bildrate.

## Pause-Regeln

- Verlust des Pointer Locks oder des Fensterfokus → automatisches
  Pause-Overlay; gesammelte Impulse werden verworfen.
- Öffnen des Physik-Menü (F3) pausiert (Slider brauchen die freie Maus).
- Klick ins Spielfeld/Overlay fängt die Maus wieder ein und setzt fort.
- Im Editor-Modus blockiert der Editor die Spiel-Eingabe über
  Capture-Phase-Listener (Shortcuts), Esc führt über das Spiel zum
  Editor-Verlassen.

## Checkpoints (Zustands-Snapshot)

Ein Checkpoint sichert `Objects.snapshot()` (alle Objektdyn-Zustände, ohne
abgeleitete Rechtecke) + `GameState.serialize()`. Respawn stellt beides
wieder her und füllt Energie auf; Leben/Tode/Schwierigkeit bleiben erhalten.
