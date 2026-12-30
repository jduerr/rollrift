# LEVELFORMAT – JSON-Levelformat (Stand Phase 1)

Level liegen als JSON-Dateien unter `levels/` und werden zur Laufzeit per
`fetch` geladen. Die Engine enthält keine fest einprogrammierten Level.

## Schema (Phase 1)

```json
{
  "id": "testparcours",          // eindeutige ID (auch für Bestzeiten)
  "name": "Testparcours – Die Werkstatt",
  "width": 44,                   // Breite in Tiles
  "height": 32,                  // Höhe in Tiles
  "tileSize": 64,                // logische Pixel pro Tile
  "theme": "werkstatt",          // Grafikthema (Phase 6)
  "difficulty": "leicht",
  "tiles": ["...", "..."]        // height Zeilen à width Zeichen
}
```

## Tile-Zeichen

| Zeichen | Bedeutung | Physik |
|---|---|---|
| `#` | Wand | undurchlässig, prallt ab (Elastizität + Wandreibung) |
| `.` | Boden | normaler Rollwiderstand |
| `i` | Eis | Reibungsgrad 0.05 (lange Bremswege) |
| `b` | Steg/Brücke | wie Boden; Ränder bleiben frei (Abstand zum Abgrund!) |
| `S` | Startposition (Boden) | Kugel-Spawn in Tile-Mitte |
| `Z` | Zielposition (Boden) | Levelabschluss bei Kontakt |
| jedes andere Zeichen (z.B. Leerzeichen) | **Abgrund/Void** | Mittelpunkt der Kugel über Void → Fallanimation → Respawn |

Wand-Tiles werden beim Bauen eines Levels automatisch um alle Bodenflächen
erzeugt – außer an Steg-Kanten, damit der Steg abstürzende Ränder behält.

## Erweiterte Felder (geplant, Phase 2+)

`objects` (Schalter, Türen, Checkpoints, Sammelobjekte …), `connections`
(Schalter→Türen-Verknüpfung über IDs), `timeLimit`, `secrets`. Das Format
wird phasenweise erweitert, ohne Phase-1-Level brechen zu lassen.

## Werkzeug

- `tools/gen_level_testparcours.mjs` erzeugt das Testparcours-JSON aus einer
  lesbaren Raumbeschreibung (Aufruf: `node tools/gen_level_testparcours.mjs`).
  Das resultierende JSON ist das maßgebliche Level.
- Validierung: `node tests/physics.test.mjs` prüft u.a. Lösbarkeit per BFS
  über behbare Tiles und das Vorhandensein von Start/Ziel.