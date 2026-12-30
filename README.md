# Orbital Marble

Geschicklichkeits- und Rätselspiel mit einer rollenden Kugel in der
Draufsicht – inspiriert von klassischen Amiga-Kugelspielen, mit eigener
Identität, eigener Physik und selbst entworfenen Levels.

Aktueller Stand: **Phase 1 – spielbarer Physikprototyp** (siehe ROADMAP.md).

## Start

Das Spiel muss über einen lokalen HTTP-Server gestartet werden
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

## Steuerung (Phase 1)

| Eingabe | Wirkung |
|---|---|
| Linksklick ins Spielfeld | Maus einfangen (Pointer Lock), Spiel starten |
| Mausbewegung | Kugel rollen – langsame Bewegungen = präzises Manövrieren |
| WASD / Pfeiltasten | Alternativsteuerung ohne Maus |
| Maucharren | Zoom |
| F3 | Physik-Konfigurationsmenü (Schieberegler, Profile, Reset) |
| R | Neustart |
| Esc / Fensterwechsel | Pause (Maus wird automatisch freigegeben) |
| Klick ins Spielfeld | Weiterspielen |

## Testparcours

Der enthaltene Testparcours („Die Werkstatt“) enthält: eine große Halle,
eine lange Gerade, einen Slalom, ein Eisfeld, einen schmalen Steg über dem
Abgrund, einen Kurvenraum mit einem inneren Block und ein Ziel.

## Tests

```bash
node tests/physics.test.mjs
```

13 automatisierte Tests für Kugelphysik, Kollisionen und Level-Validierung.

## Dokumentation

- `PROJECT.md` – Projektbeschreibung und Ziele
- `ARCHITECTURE.md` – Module und technische Entscheidungen
- `PHYSICS.md` – Kugelphysik, Parameter, Profile
- `LEVELFORMAT.md` – JSON-Levelformat
- `ROADMAP.md` / `STATUS.md` / `CHANGELOG.md` – Fortschritt