# JD's RockRift Roller

![Animierte Vorschau: Titelbildschirm und Hauptmenü von JD's RockRift Roller](docs/previews/title.gif)

**JD's RockRift Roller** ist ein Geschicklichkeits- und Rätselspiel mit einer rollenden
Kugel in der Draufsicht. Es verbindet klassische Amiga-Kugelspiele mit eigener
Physik, 18 Levels in sechs Themen, Musik und einem integrierten Leveleditor.

**[▶ Jetzt im Browser spielen](https://jduerr.github.io/rollrift/)** ·
[Desktop-Downloads](https://github.com/jduerr/rollrift/releases/latest) ·
[MIT-Lizenz](LICENSE) · WhileCoffee Software & Media — Johannes Dürr

## Highlights

- 18 Levels in sechs Themen mit je drei Levels und fortlaufend steigendem
  Schwierigkeitsgrad sowie unterschiedlichen Spielmechaniken
- Präzise Maus-, Tastatur- und Touch-Steuerung sowie optionale Neigungssteuerung
- Kurze Gesamtansicht vor dem Levelstart mit Zoom zur Kugel; die Stoppuhr
  startet erst bei der ersten Bewegung
- Schlüsselbestand im HUD, Polaritätszeichen auf der Kugel und ein Ton, wenn
  Magnetkraft auf die Kugel wirkt
- Polarität, Gegenstände, Shop, Checkpoints und drei Schwierigkeitsgrade
- Integrierter Leveleditor mit JSON-Import und -Export
- Level-Musik mit Track-Auswahl und Chiptune-Fallback
- Installierbare PWA mit Offline-Nutzung und automatischen Updates
- Englische und deutsche Oberfläche mit automatischer Spracherkennung;
  in den Einstellungen lässt sich die Sprache fest wählen

## Animierte Vorschauen

### Gameplay

Gesamtansicht, Kamerazoom und Schlüsselsuche in **Werkstatt I – Erste Runde**.

![Animierte Vorschau: Die Kamera zoomt ins Level, die Kugel sammelt den roten Schlüssel und öffnet die Tür](docs/previews/gameplay.gif)

### Leveleditor

Kacheln malen, rückgängig machen und wiederherstellen in **Magnet I – Polarität**.

![Animierte Vorschau: Im Leveleditor wird eine Reihe Eiskacheln gemalt, rückgängig gemacht und wiederhergestellt](docs/previews/editor.gif)

## Direkt spielen und installieren

Öffne die [öffentliche Version](https://jduerr.github.io/rollrift/) und wähle
im Hauptmenü **App installieren**. Chrome und Edge bieten den Installationsdialog
an, wenn der Browser ihn unterstützt. Auf iPhone und iPad funktioniert die
Installation in Safari über **Teilen → Zum Home-Bildschirm**. Auf dem Mac bietet
Safari **Ablage → Zum Dock hinzufügen**.

Sobald im Hauptmenü **Offline spielbereit** steht, ist das ganze Spiel auch
offline nutzbar. Online kannst du schon während des Downloads spielen. Updates
werden im Hintergrund geladen. Während eines laufenden Spiels oder Editors
bestätigst du den Neustart selbst, damit kein Spielfortschritt verloren geht.

Für die Desktop-App gibt es auf [GitHub Releases](https://github.com/jduerr/rollrift/releases/latest)
Snap und Flatpak für Linux, einen Installer und eine portable EXE für Windows
sowie ein DMG für Apple Silicon und ZIPs für Intel- und Apple-Silicon-Macs.

## Lokal starten

Für den lokalen Start wird ein HTTP-Server benötigt, weil Browser `fetch` bei
`file://` blockieren. Python 3 oder Node.js wird vorausgesetzt.

```bash
./start.sh          # http://localhost:8000/
./start.sh 9000     # alternativ mit eigenem Port
```

Ohne das Skript genügt ebenfalls:

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000/` in Chrome, Edge oder Firefox öffnen.

Für Android steht ein Capacitor-Projekt bereit. Der Debug-APK-Build und die
Installation werden in [`android/README.md`](android/README.md) beschrieben.

Den installierbaren Offline-Build erzeugst du mit Node.js 24:

```bash
node tools/build_web.mjs _site
python3 -m http.server 8001 --directory _site
```

## Steuerung

**Smartphone und Tablet:** Tippe im Spiel auf **Neigung an** und erlaube den
Sensorzugriff, falls der Browser danach fragt. **Kalibrieren** setzt die
Neutralposition. Ohne Sensorzugriff kannst du direkt auf dem Spielfeld wischen.
**Pol**, **Karte**, **Pause** und das Inventar sind über Bildschirmtasten
erreichbar. Der Sensor benötigt HTTPS oder `localhost`.

| Eingabe | Wirkung |
|---|---|
| „Klicken zum Starten“ / Enter / Leertaste | Titelbild verlassen und Hauptmenü öffnen |
| Linksklick ins Spielfeld | Maus für die Kugelsteuerung einfangen |
| Mausbewegung | Kugel rollen; langsame Bewegungen für präzise Kontrolle |
| WASD / Pfeiltasten | Alternative Steuerung ohne Maus |
| Q | Polarität durchschalten (neutral → + → −); nach sieben Spielsekunden automatisch zurück zu neutral, mit Countdown im HUD |
| 1–9 / Mausrad / Rechtsklick | Gegenstand wählen beziehungsweise durchschalten |
| Linksklick bei eingefangener Maus | Gewählten Gegenstand verwenden |
| M | Levelkarte |
| + / − | Zoom |
| R | Neustart; im Editor-Test zurück in den Editor |
| F2 | Entwicklermodus mit FPS, Schrittweise, Slow-Mo und Unverwundbarkeit |
| F3 | Physik-Konfigurationsmenü |
| P / Esc / Fensterwechsel | Pause; die Maus wird automatisch freigegeben |
| Klick ins Spielfeld nach der Pause | Weiterspielen |

## Level und Editor

18 Levels mit fortlaufend steigendem Schwierigkeitsgrad. Jede Themengruppe
enthält drei Levels; mit jedem weiteren Level kommt ein zusätzliches
Pflicht-Gate hinzu:

1. **Werkstatt I–III** – Brücken, Schalter und Türen
2. **Frost I–III** – Eisflächen, Stacheln und Säure
3. **Wind I–III** – Förderbänder, Ventilatoren und Zeitbarrieren
4. **Magnet I–III** – Magnetfelder und Polaritätsschlösser
5. **Garten I–III** – zerbrechliche Böden und optionale zerstörbare Wandblöcke
6. **Kern I–III** – Energiebarrieren, Förderbänder und längere Impulsrouten

`tools/campaign.mjs` erzeugt die 18 Basislevel reproduzierbar.
`tests/playthrough.test.mjs` fährt die hinterlegten Lösungswege auf allen
drei Schwierigkeitsgraden mit der echten Spielphysik ab.

### Weitere Level hinzufügen

1. Im Editor ein Level erstellen, validieren, durchspielen und als JSON exportieren.
2. Die Datei als `levels/level19.json` speichern, danach `level20.json` usw.
   Verwende fortlaufende Nummern ohne führende Nullen. Der Dateiname bestimmt
   die Reihenfolge und die ID für Bestzeiten. Der Anzeigename kommt aus `name`.
3. Bei `./start.sh` die Seite neu laden. Für die Webversion den Offline-Build
   neu erstellen und veröffentlichen. Desktop-Pakete beim nächsten Build neu
   synchronisieren. Eine bereits installierte Version liest keine lokalen
   Dateien außerhalb des Pakets ein.

Startbildschirm, Levelauswahl, Freischaltung und Offline-Cache berücksichtigen
weitere Level automatisch. Wer das bisher letzte Level mit einer Bestzeit
abgeschlossen hat, kann das nächste direkt über die Levelauswahl starten.
`node tests/levels.test.mjs` prüft auch ergänzte Dateien auf Erreichbarkeit.
Der Generator `node tools/gen_levels.mjs` überschreibt nur die 18 Basislevel.

Eigene Levels erstellst du über **Hauptmenü → Leveleditor**: Kacheln malen,
Objekte platzieren, Level validieren, direkt testen und als JSON exportieren
oder importieren. Mit **Hand** oder **Leertaste + linker Maustaste** ziehst du
die Ansicht. Das Mausrad zoomt am Zeiger; **Ansicht einpassen** zeigt das ganze
Level. Im Objekt-Modus wählst du einen Typ und klickst auf eine freie Kachel.
Vorhandene Objekte lassen sich anklicken und ziehen; Rechtsklick löscht.

## Tests und Dokumentation

```bash
node --test tests/*.test.mjs
```

Weitere technische Dokumentation:

- `ARCHITECTURE.md` – Module und technische Entscheidungen
- `PHYSICS.md` – Kugelphysik, Parameter und externe Kräfte
- `LEVELFORMAT.md` – JSON-Levelformat mit Kacheln und Objekten

Quellcode und Artwork stehen unter der [MIT-Lizenz](LICENSE).
