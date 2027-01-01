# LEVELFORMAT – JSON-Levelformat (Stand Phase 10)

Level liegen als JSON-Dateien unter `levels/` und werden zur Laufzeit per
`fetch` geladen. Die Engine enthält keine fest einprogrammierten Level.
Das Editor-Format ist identisch (Export/Import). Die Kampagne umfasst alle
Dateien nach dem Muster `levels/level<N>.json` mit positiver Nummer ohne
führende Nullen, numerisch sortiert. Zum Erweitern `level19.json`, dann
`level20.json` usw. ergänzen. Unterordner und `testparcours.json` bleiben
außen vor. Die Kampagnen-ID für Übersetzungen und Bestzeiten ist der
Dateiname ohne `.json`, unabhängig von der ID im Editor.

## Schema

```json
{
  "id": "level1",                  // ID im Editor
  "name": "Die Werkstatt",
  "theme": "werkstatt",            // werkstatt | frost | wind | magnet | garten | kern
  "width": 44,                     // Breite in Tiles
  "height": 32,                    // Höhe in Tiles
  "tileSize": 64,                  // logische Pixel pro Tile
  "difficulty": "leicht",          // leicht | mittel | schwer
  "campaign": {                    // optional: Metadaten der 18-Level-Kampagne
    "order": 1, "theme": 1, "variant": 1, "rows": 2,
    "gates": 2, "difficultyScore": 1
  },
  "tiles": ["...", "..."],         // height Zeilen à width Zeichen
  "objects": [ ... ],             // Objekte (siehe unten)
  "music": "track1",              // optional: track1…track11; fehlt sie, wird zufällig gewählt
  "intro": "…"                    // optional: Hinweis-Toast beim Levelstart
}
```

`campaign` ist reine Metadaten für die mitgelieferte Kampagne und verändert
keine Physik. `difficultyScore` und `gates` steigen mit `order` fortlaufend;
`rows` wächst zu Beginn jeder neuen Themengruppe.

`music` akzeptiert `track1` bis `track11` (auch die Zahlen `1` bis `11` oder Dateinamen wie `track11.mp3`).
Ohne Feld, bei `null` oder bei einer ungültigen Angabe wird zufällig einer der
elf Level-Tracks gewählt. Das Menü verwendet fest `menu.mp3`. Der Leveleditor
bietet dieselbe Auswahl unter **Musik / Song** an; „Zufällig“ entfernt das Feld.

## Tile-Zeichen

| Zeichen | Bedeutung | Physik |
|---|---|---|
| `#` | Wand | undurchlässig, prallt ab (Elastizität + Wandreibung) |
| `.` | Boden | normaler Rollwiderstand |
| `i` | Eis | Reibungsgrad 0.05 (lange Bremswege) |
| `b` | Steg/Brücke | wie Boden; Ränder bleiben frei (Abstand zum Abgrund!) |
| `x` | zerbrechbare Wand | Untergrund wie Boden; blockiert nur solang ein `destructible`-Objekt sie trägt (Sprengladung/Rammpanzerung); danach wird sie zu `.` |
| `S` | Startposition (Boden) | Kugel-Spawn in Tile-Mitte |
| `Z` | Zielposition (Boden) | Levelabschluss bei Kontakt |
| jedes andere Zeichen (z.B. Leerzeichen) | **Abgrund/Void** | Mittelpunkt der Kugel über Void → Fallanimation → Respawn |

Wand-Tiles werden beim Bauen eines Levels automatisch um alle Bodenflächen
erzeugt – außer an Steg-Kanten und in „geschützten“ Objektbereichen
(Brücken/zerbrechlicher Boden/movende Plattformen), damit Objekte sie
zur Laufzeit füllen dürfen.

## Objekte

Jedes Objekt: `{ "id": "eindeutig", "type": "...", "x": Tile, "y": Tile, ... }`.
`x/y` sind Tile-Koordinaten (Ecken bei Regionen, Mitte bei punktförmigen
Objekten). Schalter/Platten verbinden Ziele über `targets:
[{"id":"tuer1","action":"open"}]` – Aktionen: `open`, `close`, `toggle`,
`extend`, `retract`, `activate`, `deactivate`, `reverse`.

| Typ | zusätzliche Felder | Wirkung |
|---|---|---|
| `key` | `color` (red/blue/green) | wird eingesammelt, öffnet gleichfarbige Tür |
| `chip` | `value` | Währung (+Wert) |
| `energyOrb` | `amount` | Energie (+amount) |
| `door` | `w,h,color,locked` | verschlossen bis Schlüssel (Farbe) bzw. Auslöser |
| `polLock` | `w,h,require` (pos/neg), `sustained` | Bei `sustained: true` nur in der Nähe und mit passender Polarität offen; während der Durchfahrt bleibt das Tor offen. Sonst genügt einmaliges Umschalten. |
| `switch` | `mode` (once/timed/auto), `duration`, `targets` | feuert Ziele bei Kontakt |
| `plate` | `w,h,mode` (hold/toggle), `targets` | feuert bei Besetzung (auch Kiste/Kugel) |
| `checkpoint` | – | Snapshot von Objekten + Spielzustand |
| `spikes` | `w,h` | Schaden beim Rollen |
| `acid` | `w,h` | Schaden pro Sekunde |
| `barrier` | `w,h,period,open` | zeitgesteuert: aktiv = Schaden, offen = passierbar |
| `fan` | `dir,range,strength` | Windkraft in Wirkungsbereich |
| `conveyor` | `w,h,dir,strength,reverse` | Förderkraft auf Fläche |
| `magnet` | `mode` (pull/push/field), `polarity,strength,range` | pull/push: physikalisch – wirkt auf Kugel **und** Kisten/Metallkugeln; field: wirkt nur auf Spieler-Polarität (Q) (neutral=keine Kraft, ungleich=anziehend, gleich=abstoßend), Kisten bleiben unbeeinflusst |
| `fragile` | `w,h,steps` | bricht nach N Tritten |
| `bridge` | `w,h,extended` | fährt aus (per Schalter) |
| `movingPlatform` | `w,h,speed,path:[[x,y],…]` | transportiert Kugel |
| `teleporter` | `net` | Paare mit gleichem `net`-Namen |
| `tube` | `speed,path:[[x,y],…]` (Kacheln, auch Dezimalwerte) | transportiert Kugel entlang Pfad |
| `crate` | `size,mass` | schiebbare Kiste (Masse, Magnet) |
| `ball` | `radius,mass` | metallische Kugel (Magnet) |
| `shop` | `w,h,items:[{item,price}]` | Kauf per Verweilen (Chips) |
| `destructible` | `w,h` | Wand, zerstörbar durch Sprengladung/Rammpanzerung |
| `oneway` | `w,h,dir` | passage nur in eine Richtung |
| `bomb` | `fuse` (s, Standard 2), `radius` (px, Standard 120) | Im Editor gesetzte Ladung startet bei Annäherung ihren Countdown und zerstört `destructible`-Objekte in Reichweite. |

## Werkzeug

- `tools/gen_levels.mjs` erzeugt alle 18 Spiel-Level aus der Kampagnen-
  definition in `tools/campaign.mjs` (Aufruf: `node tools/gen_levels.mjs`).
  Die Kampagne besteht aus sechs Themen mit je drei Levels; jedes weitere
  Level erhält ein zusätzliches Pflicht-Gate und damit eine steigende
  Schwierigkeit. Das resultierende JSON ist das maßgebliche Level.
- `tools/gen_level_testparcours.mjs` erzeugt den Phase-1-Testparcours.
- Validierung: `node tests/levels.test.mjs` prüft Start/Ziel,
  BFS-Lösbarkeit (Brücken/zerbrechliches/Plattformen als begehbar gewertet),
  Schalter-Ziele, Schlüssel/Tür-Paarungen.
- Der Leveleditor (Hauptmenü → Leveleditor) prüft Raster, Objektgeometrie,
  IDs und Zielaktionen. Hinweise zur Erreichbarkeit ersetzen kein
  Testspiel. Plattform- und Röhrenpfade werden in Kacheln eingegeben,
  z. B. `10.5:5.5, 15.5:5.5, 15.5:8.5`.
