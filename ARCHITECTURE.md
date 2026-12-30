# ARCHITECTURE – Technische Architektur

## Grundprinzipien

- Klare Trennung von Spiellogik, Physik, Eingabe, Darstellung, Leveldaten,
  Speicherung und Oberfläche – je ein Modul.
- Alle einstellbaren Parameter zentral in `js/Config.js`.
- Leveldaten ausschließlich extern als JSON (`levels/*.json`), die Engine
  enthält keine fest einprogrammierten Level.
- ES-Module ohne Framework, ohne Build-Schritt, ohne globale Variablen
  (Ausnahme: `window.__game` bewusst für Debug-Konsole/Tests).
- Node testbare Kernmodule (Config, Physics, Collision, LevelManager) sind
  DOM-frei gehalten.

## Module

| Datei | Aufgabe |
|---|---|
| `index.html` | Einstieg, Canvas, HUD, Overlay, Physik-Menü-Gerüst |
| `css/style.css` | Styles für HUD, Overlay, Physik-Menü |
| `js/main.js` | Startpunkt: erzeugt `Game`, startet Schleife |
| `js/Game.js` | Hauptsteuerung: Game-Loop (fester Zeitschritt + Accumulator + Interpolation), Pause-Regeln, Neustart, Levelladung, Verdrahtung aller Module |
| `js/Config.js` | zentrale Parameter (Physik, Materialen, Kamera, Kugel) + Steuerungsprofile |
| `js/Physics.js` | `Body`: Position/Geschwindigkeit/Vektorgrößen, Impulse, exponentielle Dämpfung (Rollwiderstand + Bremswirkung, materialabhängig), Ruheschwelle, Rollwinkel |
| `js/Collision.js` | Kreis-vs.-Rechteck-Kollision: nächster-Punkt-Methode, Positionskorrektur getrennt von Geschwindigkeitsauflösung (keine Energievermehrung), 3 Durchläufe für Ecken/Mehrfachkontakt |
| `js/Player.js` | Kugelzustand (rollen/fallen/Respawn/Ziel), adaptive Substeps gegen Tunnelung, Abgrund-Prüfung (Mittelpunkt verlässt Plattform) |
| `js/Input.js` | Pointer Lock + relative Mausbewegung (Sammeln zwischen Physikschritten, exakt einmal verbrauchen), Tastatur-Fallback (WASD), Maucharren-Zoom, Tastenkürzel, automatische Impuls-Löschung bei Fokus-/Lock-Verlust |
| `js/Camera.js` | weiches multidirektionales Scrolling (exponentiell), Levelgrenzen-Clamping, Zoom |
| `js/Renderer.js` | Canvas-2D-Darstellung nur des sichtbaren Bereichs (+1 Tile Rand), prozedurale Boden-/Wand-/Eis-Optik, Kugel mit Verlauf, Schatten, Glanzpunkt und sichtbarer Rollbewegung, Fallanimation |
| `js/LevelManager.js` | lädt JSON-Level, stellt Welt-API bereit (`tileAt`, `isWall`, `materialAt`, `isFloorAt`, Start/Ziel) |
| `js/UI.js` | HUD, Overlay (Pause/Ziel), Physik-Konfigurationsmenü mit Schiebereglern, Profilen und Reset |
| `js/SaveManager.js` | LocalStorage mit Versionsnummer, robust gegen beschädigte/veraltete Stände, Bestzeiten |

## Game-Loop (Kernentscheidung)

1. `requestAnimationFrame` misst die Frames-dauer (gedeckelt).
2. Accumulator füllt feste Schritte à 1/120 s; max. 30 Schritte pro Frame.
3. Pro festem Schritt: Mausdelta **einmal** als Impuls verarbeitet, danach
   Tastaturachse, dann `Player.step` mit adaptiven Substeps.
4. Darstellung interpoliert zwischen letztem und aktuellem Physikzustand
   (`alpha = Accumulator / fixedDt`) → flüssig bei beliebiger Bildrate.

## Pause-Regeln

- Verlust des Pointer Locks oder des Fensterfokus → automatisches
  Pause-Overlay; gesammelte Impulse werden verworfen.
- Öffnen des Physik-Menü (F3) pausiert (Slider brauchen die freie Maus).
- Klick ins Spielfeld/Overlay fängt die Maus wieder ein und setzt fort.

## Bewusst noch nicht enthalten (folgende Phasen)

AudioManager, Inventory, Effects, Editor, Shop, Polarität, Levelkarte –
siehe ROADMAP.md.