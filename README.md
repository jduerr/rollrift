# Rollrift

![Rollrift: Eine metallische Kugel rollt über eine leuchtende Spalte](assets/rollrift-cover.svg)

**[▶ Jetzt im Browser spielen](https://jduerr.github.io/rollrift/)** ·
[MIT-Lizenz](LICENSE) · WhileCoffee Software & Media — Johannes Dürr

Geschicklichkeits- und Rätselspiel mit einer rollenden Kugel in der
Draufsicht – inspiriert von klassischen Amiga-Kugelspielen, mit eigener
Identität, eigener Physik, sieben eigenen Levels und integrierten
Leveleditor.

Aktueller Stand: **Alle 10 Entwicklungsphasen abgeschlossen**
(siehe ROADMAP.md / STATUS.md).

## Als App installieren

Öffne die [öffentliche Version](https://jduerr.github.io/rollrift/) und wähle
im Hauptmenü neben **Statistik** den Punkt **App installieren**. Chrome und
Edge öffnen den Installationsdialog, wenn der Browser ihn anbietet. Auf
iPhone und iPad kannst du Rollrift in Safari über **Teilen → Zum
Home-Bildschirm** hinzufügen. Safari auf dem Mac bietet **Ablage → Zum Dock
hinzufügen**.

Nach dem ersten vollständigen Laden spielt Rollrift auch offline. Bei einer
neuen Veröffentlichung über GitHub Pages lädt die App das Update im
Hintergrund, sobald sie wieder Internet hat. Schließe danach alle offenen
Rollrift-Fenster und -Tabs und öffne die App erneut, um die neue Version zu
nutzen. Spielstände und eigene Levels im selben App-Speicher bleiben erhalten.

## Lokal starten

Für den lokalen Start wird ein HTTP-Server benötigt
(Browser blockieren `fetch` bei `file://`).

```bash
./start.sh          # startet auf http://localhost:8000/
./start.sh 9000     # alternativ mit eigenem Port
```

Ohne das Skript genügt ebenfalls:

```bash
python3 -m http.server 8000
```

Danach im Browser `http://localhost:8000/` öffnen (Chrome, Edge, Firefox).

Den installierbaren Offline-Build kannst du mit Node.js 24 lokal erzeugen:

```bash
node tools/build_web.mjs _site
python3 -m http.server 8001 --directory _site
```

GitHub Actions erzeugt denselben Build bei jedem Push auf `main` und
veröffentlicht ihn auf GitHub Pages.

## Steuerung

**Smartphone und Tablet:** Tippe im Spiel auf **Neigung an** und erlaube den
Sensorzugriff, falls der Browser danach fragt. Halte das Gerät bequem und
neige es leicht in die gewünschte Richtung. Mit **Kalibrieren** setzt du
die Neutralposition neu. Beides funktioniert im Hoch- und Querformat.
Ohne Sensorzugriff kannst du direkt auf dem Spielfeld wischen. **Pol**,
**Karte**, **Pause** und das Inventar sind per Bildschirmtaste erreichbar.
Der Sensor benötigt HTTPS oder `localhost`.

| Eingabe | Wirkung |
|---|---|
| „Click to start“ / Enter | Titelbild verlassen und Hauptmenü öffnen |
| Linksklick ins Spielfeld | Maus für die Kugelsteuerung einfangen (Pointer Lock) |
| Mausbewegung | Kugel rollen – langsame Bewegungen = präzises Manövrieren |
| WASD / Pfeiltasten | Alternativsteuerung ohne Maus |
| Q | Polarität durchschalten (neutral → + → −) |
| 1–9 / Mausrad / Rechtsklick | Gegenstand wählen / durchschalten |
| Linksklick (gesammelt) | Gewählten Gegenstand verwenden |
| M | Levelkarte (mit Scanner-Unterstützung) |
| + / − | Zoom |
| R | Neustart (im Editor-Test: zurück in den Editor) |
| F2 | Entwicklermodus (FPS, Schritt-Weise, Slow-Mo, Unverwundbarkeit) |
| F3 | Physik-Konfigurationsmenü (Schieberegler, Profile, Reset) |
| Esc / Fensterwechsel | Pause (Maus wird automatisch freigegeben) |
| Klick ins Spielfeld | Weiterspielen |

## Level

Sieben Levels mit steigendem Schwierigkeitsgrad (Hauptmenü → Levelauswahl):

1. **Die Werkstatt** – Grundlagen: Brücke, Schlüssel/Tür, Chips
2. **Frostkammer** – Eisfläche, Stacheln, Säure, erster Shop
3. **Windkanal** – Ventilatoren, Förderbänder, Einbahn, Barriere
4. **Magnetwerk** – Magnete, Polaritätsschloss, movende Plattform, Kisten
5. **Der zerbrochene Garten** – zerbrechlicher Boden, Sprengungen, Geheimnis
6. **Energiekern** (Bonus) – Barrieren, Magnetfeld, Förderbänder
7. **Die Schleusentreppe** (Bonus) – Transportröhre, Teleporter, Einbahn

Eigene Levels: über das Hauptmenü → „Leveleditor“ (malen, Objekte
platzieren, validieren, sofort testen, als JSON exportieren/importieren).
Mit **Hand** oder **Leertaste + linke Maustaste** ziehst du die Ansicht.
Das Mausrad zoomt am Zeiger; **Ansicht einpassen** zeigt das ganze Level.
Im Objekt-Modus: Typ wählen und auf eine freie Kachel klicken. Vorhandene
Objekte lassen sich anklicken und ziehen; Rechtsklick löscht. Mit Alt+Klick
kannst du Objekte überlagern und mit Umschalt+Klick zwischen ihnen wechseln.
Die Objekt-ID im Eigenschaftenfeld kannst du als Ziel eines Schalters oder
einer Druckplatte verwenden (z. B. `door1:open, door2:open`).
Türen brauchen einen Durchgang aus Bodenkacheln; Wandkacheln darunter
bleiben auch nach dem Öffnen massiv.

## Tests

```bash
node --test tests/*.test.mjs
node --test tests/playthrough.test.mjs  # Start bis Ziel auf allen drei Schwierigkeitsgraden
```

## Dokumentation

- `PROJECT.md` – Projektbeschreibung und Ziele
- `ARCHITECTURE.md` – Module und technische Entscheidungen
- `PHYSICS.md` – Kugelphysik, Parameter, Profile, externe Kräfte
- `LEVELFORMAT.md` – JSON-Levelformat (Kacheln + Objekte)
- `ROADMAP.md` / `STATUS.md` / `CHANGELOG.md` – Fortschritt

Quellcode und Artwork stehen unter der [MIT-Lizenz](LICENSE).
