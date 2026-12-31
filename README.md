# Rollrift

![Rollrift – Titelbildschirm](docs/screenshots/title.png)

**Rollrift** ist ein Geschicklichkeits- und Rätselspiel mit einer rollenden
Kugel in der Draufsicht. Es verbindet klassische Amiga-Kugelspiele mit eigener
Physik, sieben Levels, Musik und einem integrierten Leveleditor.

**[▶ Jetzt im Browser spielen](https://jduerr.github.io/rollrift/)** ·
[MIT-Lizenz](LICENSE) · WhileCoffee Software & Media — Johannes Dürr

## Highlights

- Sieben Levels mit steigendem Schwierigkeitsgrad und unterschiedlichen
  Spielmechaniken
- Präzise Maus-, Tastatur- und Touch-Steuerung sowie optionale Neigungssteuerung
- Polarität, Gegenstände, Shop, Checkpoints und drei Schwierigkeitsgrade
- Integrierter Leveleditor mit JSON-Import und -Export
- Level-Musik mit Track-Auswahl und Chiptune-Fallback
- Installierbare PWA mit Offline-Nutzung und automatischen Updates

## Screenshots

### Gameplay

![Rollrift – Level „Die Werkstatt“](docs/screenshots/gameplay.png)

### Leveleditor

![Rollrift – Leveleditor mit dem Level „Magnetwerk“](docs/screenshots/editor.png)

## Direkt spielen und installieren

Öffne die [öffentliche Version](https://jduerr.github.io/rollrift/) und wähle
im Hauptmenü **App installieren**. Chrome und Edge bieten den Installationsdialog
an, wenn der Browser ihn unterstützt. Auf iPhone und iPad funktioniert die
Installation in Safari über **Teilen → Zum Home-Bildschirm**. Auf dem Mac bietet
Safari **Ablage → Zum Dock hinzufügen**.

Nach dem ersten vollständigen Laden ist Rollrift auch offline nutzbar. Updates
werden im Hintergrund geladen. Während eines laufenden Spiels oder Editors
bestätigst du den Neustart selbst, damit kein Spielfortschritt verloren geht.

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
| „Click to start“ / Enter | Titelbild verlassen und Hauptmenü öffnen |
| Linksklick ins Spielfeld | Maus für die Kugelsteuerung einfangen |
| Mausbewegung | Kugel rollen; langsame Bewegungen für präzise Kontrolle |
| WASD / Pfeiltasten | Alternative Steuerung ohne Maus |
| Q | Polarität durchschalten (neutral → + → −) |
| 1–9 / Mausrad / Rechtsklick | Gegenstand wählen beziehungsweise durchschalten |
| Linksklick mit gesammeltem Gegenstand | Gewählten Gegenstand verwenden |
| M | Levelkarte |
| + / − | Zoom |
| R | Neustart; im Editor-Test zurück in den Editor |
| F2 | Entwicklermodus mit FPS, Schrittweise, Slow-Mo und Unverwundbarkeit |
| F3 | Physik-Konfigurationsmenü |
| Esc / Fensterwechsel | Pause; die Maus wird automatisch freigegeben |
| Klick ins Spielfeld nach der Pause | Weiterspielen |

## Level und Editor

Sieben Levels mit steigendem Schwierigkeitsgrad:

1. **Die Werkstatt** – Brücke, Schlüssel/Tür und Chips
2. **Frostkammer** – Eisfläche, Stacheln, Säure und erster Shop
3. **Windkanal** – Ventilatoren, Förderbänder, Einbahn und Barriere
4. **Magnetwerk** – Magnete, Polaritätsschloss und bewegliche Plattform
5. **Der zerbrochene Garten** – zerbrechlicher Boden, Sprengungen und Geheimnisse
6. **Energiekern** (Bonus) – Barrieren, Magnetfeld und Förderbänder
7. **Die Schleusentreppe** (Bonus) – Transportröhre, Teleporter und Einbahn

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
