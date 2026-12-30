# STATUS – Aktueller Entwicklungsstand

Stand: 2026-12-30, nach Abschluss von **Phase 1 (Physikprototyp)**.

## Erledigt

- Projektstruktur angelegt (index.html, css/, js/, levels/, tests/, tools/ – alles im Projektordner)
- Game-Loop mit festem Physikzeitschritt 1/120 s, Accumulator, interpolierter Darstellung
- Relative Maussteuerung via Pointer Lock: Impulse werden zwischen
  Physikschritten gesammelt und exakt einmal verbrauchen (framerateunabhängig)
- Kugelphysik: Masse, Impulse, exponenteller Rollwiderstand, Bremswirkung,
  Ruheschwelle, Maxgeschwindigkeit, sichtbare Rollbewegung
- Kollisionen Kreis↔Rechteck: nächster-Punkt-Methode, Ecken, Entlangrollen,
  keine Energievermehrung, kein Kleben/Zittern
- Adaptive Substeps: kein Durchdringen dünner Wände auch bei hoher Geschwindigkeit
  (im Browser mit überhöhter Geschwindigkeit gegen eine Wand verifiziert)
- Materialien: normaler Boden und Eis (materials.ice.friction = 0.05)
- Abgründe: Mittelpunkt verlässt die Plattform → Fallanimation → Respawn am Start
- Scrollende Kamera: weiche Nachführung, Levelgrenzen, Zoom (Mausrad)
- Auto-Pause bei Pointer-Lock-Verlust/Fokusverlust, Impuls-Löschung beim Fortsetzen
- Tastatur-Fallback (WASD/Pfeile), Mausziehen als Notnagel ohne Pointer Lock
- Physik-Konfigurationsmenü (F3): 9 Schieberegler, 3 Steuerungsprofile
  (direkt/ausgewogen/träge), Reset auf Standardwerte, LocalStorage-Persistenz
- Testparcours „Die Werkstatt“ (44×32 Tiles): Halle, lange Gerade, Slalom,
  Eisfeld, schmaler Steg über Abgrund, Kurvenraum, Ziel; per BFS-Laufweg
  als lösbar validiert
- 13 automatisierte Tests (node tests/physics.test.mjs) – alle bestanden
- Browser-Verifikation: Seite startet ohne Konsolenfehler, Level lädt,
  Physikimpulse im Browser nachgemessen (Dämpfung entspricht der Theorie),
  F3-Menü mit 9 Slidern und 3 Profilen geöffnet, Wandkontakt abgeprallt
- Startskript `start.sh`, Dokumentation (README, PROJECT, ARCHITECTURE,
  ROADMAP, STATUS, CHANGELOG, PHYSICS, LEVELFORMAT)

## Getroffene Entscheidungen

- Kugelphysik: Impulse wirken direkt als Geschwindigkeitsänderung (px/s);
  die Masse skaliert nur die Impuls-/Beschleunigungswirkung – einfach über F3 regelbar.
- Dämpfung gilt als `(Rollwiderstand + Bremswirkung) * Materialreibung` –
  auf Eis dadurch auch Bremswirkung fast wirkungslos.
- Abgrund-Schwelle: Kugelmittelpunkt über Void-Tile (fair und vorhersagbar).
- Testparcours wurde per Generator-Skript (`tools/gen_level_testparcours.mjs`)
  aus einer handgestalteten Raumbeschreibung erzeugt; das JSON ist das
  maßgebliche Level.
- Bestzeiten werden erst in Phase 7/8 gematched (UI folgt dort).

## Bekannte Fehler / Einschränkungen

- Keine. (Bewusst nicht enthalten in Phase 1: Sound, Inventar, Händler,
  Polarität – siehe ROADMAP.)

## Ausstehende manuelle Tests

- Gefühl der Maussteuerung bei verschiedenen DPI/Polling-Raten (Nutergebörung)
- Verhalten bei sehr hohen Bildwiederholraten (z.B. 240 Hz) und im Vollbild
- Pointer-Lock-Verhalten in allen Zielbrowsern (Chrome/Edge/Firefox)

## Nächste Arbeitsschritte

1. Warten auf Nutzerfeedback zum Spielgefühl (gemäß Masterprompt).
2. Danach Phase 2: Schlüssel/Türen, Schalter, Checkpoints, Energie/Leben,
   Sammelobjekte, Levelabschluss-Mechanik, erstes vollständiges Level.