# PROJECT – JD's RockRift Roller

## Idee

JD's RockRift Roller ist ein eigenständiges Geschicklichkeits- und Rätselspiel
mit einer rollenden Kugel in der klassischen Draufsicht – inspiriert vom
Genre der klassischen Amiga-Kugelspiele (insbesondere Rock 'n Roll,
Rainbow Arts 1989), mit eigener Identität, eigener Physik, eigenen Levels
und eigener audiovisueller Gestaltung. Kern des Spiels ist die präzise,
analoge Maussteuerung mit glaubwürdiger Massenträgheit.

## Welt

Die Spielwelt besteht aus schwebenden technischen Anlagen, verlassenen
Forschungsstationen und mechanischen Gärten, verbunden durch schmale Wege,
Brücken und Energieplattformen.

## Ziele

- Vollständig lokal lauffähiges HTML5-Browsergame (kein Internet nötig)
- Hautklasse Kugelsteuerung mit Massenträgheit (höchste Priorität)
- Große, erkundbare Level mit Rätseln, Geheimnissen und Alternativen
  Routen
- Eigene Spielmechanik: Polaritätssystem (magnetische Anziehung/Abstoßung)
- Gegenstände, Inventar, Shop-System mit Energiechips als Währung
- Energiesystem, Leben, Checkpoints, Schwierigkeitsgrade
- Levelkarte, intergrierter Leveleditor, Entwicklermodus
- Saubere, datengetriebene, erweiterbare Architektur

## Technische Eckdaten

- HTML5, CSS3, modernes JavaScript (ES-Module), Canvas 2D
- Web Audio API, Pointer Lock API, LocalStorage, JSON-Level
- Keine externen Bibliotheken, keine Cloud, keine Telemetrie
- Fester Physikzeitschritt (1/120 s) mit Accumulator und interpolierter
  Darstellung – framerateunabhängig
- Ziel: 60+ FPS, unterschiedliche Auflösungen und Pixeldichten

## Quelle der Aufgabenstellung

`masterprompt.md` (Maßgabe für alle Entwicklungsschritte).
