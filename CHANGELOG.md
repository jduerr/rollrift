# CHANGELOG

## 1.2.0 – Erweiterbare Kampagne und anspruchsvollere Passagen

- Weitere Level lassen sich als `levels/level19.json`, `level20.json` usw.
  ergänzen. Levelauswahl, Freischaltung, Bestzeiten und Offline-Build
  berücksichtigen die Dateien automatisch.
- Ab Level 4 liegen Schlüssel in entfernten Räumen. Ab Level 9 verlangen
  schmale Wege, versetzte Durchfahrten und Querkräfte gezieltes Gegenlenken.
- Polaritätsschlösser reagieren in der Nähe und schließen nach der Durchfahrt.
  Der Gegenpol hilft, das anschließende Förderband auszugleichen.
- Sprengladungen öffnen rissige Wände. Brüchige Stege warnen vor dem
  Einsturz mit einem roten Ausrufezeichen.
- Spielstände aus 1.1.0 starten in den überarbeiteten Leveln 4–18 am
  Levelanfang. Freischaltungen und Bestzeiten bleiben erhalten.

## 1.1.0 – Neue Raumpläne für alle 18 Level

- Die Kampagne wächst von 3 auf 29 Räume. Nebenwege führen zu farbigen
  Schlüsseln und Brückenschaltern, Portale verbinden getrennte Bereiche.
  Eis, Ventilatoren, Magnetfelder und Energiebarrieren kommen schrittweise dazu.
- Die Spielphysik-Tests fahren alle Level in drei Schwierigkeitsgraden und
  die Ausweichwege bei vollständig eingestürzten Stegen ab.
- Musik und Effekte lassen sich im Pausenmenü getrennt einstellen.
  Die Stummschaltung der Musik behält die gewählte Lautstärke bei.
- Ein Neustart stellt eingesammelte Schlüssel wieder her. Alte Spielstände
  starten am Anfang des gespeicherten Levels; Freischaltungen bleiben erhalten.

## 2026-12-31 – 18-Level-Kampagne in sechs Themen

- Die sieben bisherigen Levels wurden vollständig durch 18 neue Levels
  ersetzt: Werkstatt, Frost, Wind, Magnet, Garten und Kern erhalten jeweils
  drei Levels in fester Reihenfolge.
- `tools/campaign.mjs` erzeugt die Kampagne deterministisch. Jeder weitere
  Level erhält ein zusätzliches Pflicht-Gate; mit jeder Themengruppe kommt
  außerdem eine weitere Kurvenreihe hinzu.
- `tests/playthrough.test.mjs` prüft alle 18 Level auf entspannt, klassisch
  und experte mit der echten Spielphysik. Alle 54 Kampagnen-Routen sowie der
  zusätzliche Röhrentest sind Grün.
- Levelregistrierung, Offline-Preload, deutsche und englische Levelnamen
  sowie der zyklische Chiptune-Fallback wurden auf die neue Kampagne
  umgestellt.

## 2026-12-31 – Oberfläche auf Englisch und Deutsch

- Die Oberfläche erscheint jetzt in Englisch und Deutsch. Standard ist
  Englisch; ist Deutsch als Browser- oder Betriebssystemsprache erkannt,
  nutzt das Spiel automatisch Deutsch.
- In den Einstellungen lässt sich die Sprache fest wählen
  (Auto / English / Deutsch). Die Auswahl wird gespeichert und hat
  Vorrang vor der Erkennung.
- Lokalisiert sind alle Texte: Menüs, Spielanleitung, HUD, Physik-Menü,
  Entwicklermenü, Touch-Steuerung, Toasts, Level-Editor inklusive
  Validierungsmeldungen sowie die Namen und Intro-Texte der Levels.
  `js/i18n.js` bündelt die Umschaltung, die Tabellen liegen in
  `js/i18n.en.js` / `js/i18n.de.js`; ein Test stellt sicher, dass beide
  Sprachen dieselben Schlüssel enthalten.

## 2026-12-31 – Menü-Feinschliff und frühere Menümusik

- Die Schwierigkeitswahl erscheint als Auswahlliste (Entspannt / Klassisch /
  Experte); darunter zeigt sie den Beschreibungstext des markierten Eintrags.
  „Zurück" und „Spiel starten" stehen nebeneinander.
- Das Bild im Hauptmenü ist nicht mehr statisch: ein Leuchtpartikel läuft auf
  der Spur auf den Ball zu, der violette Pfad pulsiert, der Orbit-Ring dreht
  sich langsam und bei der Ankunft pulsiert eine Energie-Welle am Ball.
  Bei aktivierter Option „reduzierte Bewegung" entfällt die Animation. Auf
  schmalen Bildschirmen sitzt das Bild zentriert über dem Menü; unter 400 px
  Breite wird es ausgeblendet, um Platz für das Menü zu schaffen.
- Unten im Hauptmenü nennt die Versionszeile den Urheber:
  „J.Dürr 2026 · Version …".
- Das Studio-Intro hat keinen „Weiter"-Button mehr; der Screen wechselt
  automatisch zum Ladebildschirm.
- Die Menümusik startet auf dem Ladebildschirm, sobald alle Daten geladen
  sind. Erlaubt der Browser Audio erst nach Interaktion, beginnt sie beim
  ersten Klick oder Tastendruck.

## 2026-12-31 – Installierbare Web-App

- „App installieren“ steht neben „Statistik“ im Hauptmenü. Ohne
  Browserdialog zeigt der Button die Installationsanleitung.
- GitHub Actions veröffentlicht einen versionierten Offline-Build. Updates
  werden im Hintergrund vorbereitet und beim erneuten Öffnen übernommen.
- Der Splash-Screen lädt den kompletten Spielbestand mit Ladebalken vorab in
  den Cache. **Click to start** wird erst nach erfolgreichem Preload gezeigt;
  Level und Musik laden während des Spiels nicht mehr nach.

## 2026-12-31 – Mobil per Neigung spielbar

- Kalibrierbarer Neigungssensor im Hoch- und Querformat. Wenn der Browser
  keinen Sensorzugriff erlaubt, lässt sich die Kugel per Wischen steuern.
- Bildschirmtasten für Polarität, Pause, Karte, Inventar und den Energiekauf
  im Shop. Die Desktop-Steuerung bleibt verfügbar.

## 2026-12-31 – Rollrift

- Umbenennung mit eigenem Vektor-Artwork und Logo. Das Studio-Intro nennt
  WhileCoffee Software & Media und Johannes Dürr; anschließend führt der
  animierte Titelbildschirm ins Spiel.
- Öffentliche MIT-Lizenz und spielbare GitHub-Pages-Version.

## 2026-12-30 – Editor-Werkzeuge einzeln geprüft

- Pfadvorlagen für Plattformen und Röhren beginnen an der angeklickten
  Kachel. Beim Rückgängigmachen bis zum gespeicherten Stand verschwindet
  der Hinweis auf ungespeicherte Änderungen.
- Platzierte Sprengladungen zünden bei Annäherung mit dem eingestellten
  Countdown und Radius. Zerstörte Wände lassen sich im Testspiel passieren;
  Checkpoints stellen ihren Zustand wieder her. Einbahnen lassen sich
  nicht mehr in kleinen Schritten rückwärts durchqueren.

## 2026-12-30 – Spielbarkeit aller sieben Level überprüft

- Automatisierte Fahrten vom Start bis zum Abschluss auf allen drei
  Schwierigkeitsgraden, mit normaler Kugelphysik und Mausimpulsen.
- Das Plus-Schloss im Magnetwerk liest jetzt die tatsächliche Polarität
  der Kugel. Im Garten bleibt die Zeitbrücke offen, solange einer ihrer
  beiden Schalter aktiv ist. Die Röhre in der Schleusentreppe transportiert
  die Kugel entlang ihres vollständigen Pfads.
- Zwei Chips in der Frostkammer aus dem Abgrund auf erreichbaren Boden
  verlegt. Die Strukturprüfung meldet solche Platzierungsfehler jetzt.

## 2026-12-30 – Tiefeneffekte und räumliche Sounds

- Funken mit Flughöhe und Bodenschatten, geschwindigkeitsabhängige
  Lichtspuren und gestaffelte Portale für Teleport, Absturz und Polarwechsel.
  Plattformen haben eine sichtbare Seitenfläche; die Kugel fällt unter die
  Levelkanten. Die Systemoption „Bewegung reduzieren“ dämpft die Effekte.
- Neue synthetische Klänge für Wand- und Kistenkontakt, Portale, Schalter,
  Türen und Brücken. Ereignisse im Level klingen je nach Richtung und
  Entfernung unterschiedlich laut im Stereo-Bild. Eis hat ein helleres
  Rollgeräusch als Metallboden. Musik und Effekte bleiben separat regelbar.

## 2026-12-30 – Orbital Arcade: neues Erscheinungsbild

- Neues Hauptmenü mit Glasflächen, Orbit-Illustration und thematisch
  eingefärbter Levelauswahl; kompakte HUD-Module und Kartenansicht.
- Prozedurale Metall- und Eisflächen, farbiges Sektorlicht, leuchtende
  Abgrundkanten, neue Kugelreflexe und überarbeitete Objekte. Kachelmaterialien
  und Leuchten werden vorbereitet und beim Zeichnen wiederverwendet.

## 2026-12-30 – Leveleditor überarbeitet

- Mehrere Türen und andere Objekte lassen sich unabhängig platzieren,
  auswählen, verschieben und bearbeiten. Ziele behalten ihre IDs;
  gleichfarbige Schlüssel werden für mehrere Türen einzeln gezählt.
- Undo/Redo stellt auch Rastermaße und Leveldaten wieder her. Start und Ziel
  sind vor versehentlichem Übermalen geschützt.
- Plattformen und Transportröhren haben sichtbare, editierbare Pfade.
  Import und Export behalten Zusatzfelder wie Musik und Intro bei.
- Das Testspiel blendet den Editor aus, speichert keinen Kampagnenfortschritt
  und bietet eine direkte Rückkehr zum Entwurf.

## 2026-12-30 – Kisten-Schub erklärt (Nutzerfrage)

### Neu
- **Hinweis-Toast für Kisten** (`js/Game.js`): Beim ersten Nahen an eine
  Kiste (≤2,5 Kacheln) wird der Schub erklärt – „dagegen rollen und
  gedrückt halten". Wer die Kiste nur anstupsst, hielt sie zuvor für
  unbeweglich.

### Geprüft
- Browser mit echten Eingabe-Ereignissen (nicht erzwungener Geschwindigkeit):
  Tastatur-Impulse schieben die Kiste 5,8 Kacheln; Dauerdruck (vertikal)
  8,2 Kacheln in 2,1 s bei perfekter Ausrichtung; Mausbewegung (750 px/s)
  10,2 Kacheln in 4 s. Der Schub-Mechanismus funktioniert damit
  nachweislich – ein vorher scheinbarer Fehler war ein Test-Harness-Fehler
  (Ball neu positioniert, während die Kiste noch rutschte).
- Kisten-Hinweis feuert beim Nahen und ruht aus der Ferne; Node-Suite
  bleibt grün.

## 2026-12-30 – Magnet-Nachbesserung: Level 4 „Magnetwerk“ wieder lesbar und lösbar

### Problem (Nutzer-Feedback)
Die Magnete in Level 4 waren nicht verstehbar: Magnetkraft war unspürbar,
die Polarität (Q) hatte im „Magnetwerk“ keine Funktion, und das
Kiste-auf-Platte-Rätsel wurde von den Magneten durcheinandergebracht.

### Behoben
- **Ruheschwelle blockierte externe Kräfte** (`js/Physics.js`): Kräfte, die
  pro Schritt kleiner als die Ruheschwelle (6 px/s) waren, wurden sofort
  weggenullt – eine liegende Kugel ließ sich von Magneten/Fans/Förderbändern
  nie in Bewegung bringen. Die Ruheschwelle gilt jetzt nur ohne externe
  Kraft (Regressionstest ergänzt).
- **Magnetkraft war unspürbar** (`js/Config.js`, `js/Objects.js`): Die Kraft
  auf die Spielerkugel betrug ~15 px/s² (≈0,6 % der Tastatursteuerung).
  Neues `polarity.forceScale` (30) macht sie spürbar (~470 px/s² bei
  2 Tiles Abstand).
- **Feld-Magnete wirken nicht mehr auf Metall**: `field`-Magnete (Polaritäts-
  felder) beeinflussen nur noch die Polarität der Spielerkugel. Kisten/
  Metallkugeln bleiben unbeeinflusst – zuvor sog mag1/mag2 Kiste1 von der
  Halteplatte weg, womit das Level-4-Rätsel unlösbar war (Tür fiel wieder zu).
- **Level 4 neu designt**: mag1/mag2 sind jetzt `field`-Magnete (Polarität
  „−“) – die Q-Taste wird zum Kern des Levels (Q „−“ = angezogen,
  Q „+“ = abgestoßen, neutral = ignorieren). mag3 bleibt `push`-Gefahrenmagnet,
  deaktiviert per Schalter sw1.

### Neu
- **Magnet-Visualisierung** (`js/Renderer.js`): Wirkungsbereich als gefüllter
  Kreis mit gestrichelter Grenze, pulsierende Ringe, Kraft-Pfeile in
  Richtung (grün = Anziehung/innen, rot = Abstoßung/außen). `field`-Magnete
  zeigen die Pfeile passend zur aktuellen Polarität; bei neutraler Polarität
  erscheint ein „Q: + / −“-Hinweis.
- **Einmalige Hinweis-Toasts** (`js/Game.js`): Beim ersten Betreten eines
  Magnetbereichs wird der Betriebsmodus erklärt; beim ersten Nahen an ein
  Polaritätsschloss erscheint die benötigte Polarität.
- **Level-Intro-Toasts** (`intro`-Feld in der Level-JSON): Level 4 erklärt
  beim Start die Q-Polarität („ungleiche Pole ziehen an, gleiche stoßen ab“),
  damit die Kernmechanik nicht erst durch Ausprobieren erraten werden muss.
- **No-Cache-Entwicklungsserver** (`tools/dev_server.py`, in `start.sh`
  eingebunden): Browser cached ES-Module sonst auch nach Code-Änderungen
  (Query-String auf index.html bustet sie nicht) → „alte Engine im Browser“.

### Geprüft
- Node-Tests: 14 Physik (inkl. Ruheschwellen-Regression), 18 Objekte (inkl.
  forceScale- und Feld-wirkt-nicht-auf-Kisten-Test), 7 Level, Musik (898
  Assertions) – alle grün.
- Browser (Level 4, frische Module): Kiste1 von (34,5, 6,5) zur Halteplatte
  (40,6, 11,3) geschoben – Platte aktiv, Tür2 offen; Halte-Verhalten: Kiste
  bleibt nach Wegfahren der Kugel liegen, Tür offen. Polaritäts-Kräfte
  gemessen: „+“ = Anziehung (−141 px/s), „−“ = Abstoßung (+103), neutral = 0.
  Hinweis-Toasts feuern; Magnet-Pfeile wie designed.
- Test-Falle gefunden: Chrome cached ES-Module trotz Query-String auf
  index.html – der Test-Server erzwingt jetzt `no-store` für alle Antworten.

## 2026-12-30 – 8-Bit-Hintergrundmusik: ein Chiptune-Lied pro Level

### Neu
- **Chiptune-Sequencer** (`js/ChipEngine.js`): vier Kanäle im Konsolen-Stil –
  zwei Puls-Wellen (Melodie 50 %, Arpeggio 25 % als PeriodicWave), Dreieck-Bass
  und Noise-Schlagzeug (Kick/Snare/Hat/Openhat). Tracker-artiges Pattern-Scheduling
  mit Lookahead (25 ms-Intervall, AudioContext-Zeitachse) → exakt und
  framerateunabhängig; Suspend/Resume hält die Position.
- **Acht Lieder** (`js/Songs.js`), jedes mit eigenem Charakter zum Level:
  Menü (ruhig), Die Werkstatt (federnd-rockig, 140), Frostkammer (eisig-weit, 108),
  Windkanal (fließend dorisch, 132), Magnetwerk (mystisch-phrygisch, 128),
  Zerbrochener Garten (verspielt, 138), Energiekern (hektisch, 152),
  Schleusentreppe (episch, 145). Akkorde pro Takt erzeugen Auto-Arpeggio und
  Auto-Bass; Melodie + Drums sind handgeschriebene 16-Sechzehntel-Muster.
- **Anbindung:** Level-JSON bekommt Feld `music` (Generator: `l1`–`l7`);
  `beginLevelPlay` spielt das Lied des Levels. Hauptmenü: Grundthema ab der
  ersten Nutzerinteraktion (Autoplay-Regel). Pause hält die Musik an der
  Stelle, Editor stoppt sie. Alter generativer Ambiente-Pad entfernt –
  der Musik-Lautstärkeregler der Einstellungen wirkt wie bisher.

### Geprüft
- Neuer Test `tests/music.test.mjs`: alle Notentoken parsebar, exakt 16 Tokens
  pro Takt, Akkorde/Figuren/Stile/Drum-Muster existieren (898 Assertions,
  dabei drei Fehler in meinen ersten Notations-Versionen aufgeflogen und
  behoben). Suite jetzt 4 Dateien, alle grün.
- Browser (OfflineAudioContext-Render): alle vier getesteten Lieder liefern
  echtes Signal (RMS 0,17–0,22, kein Clipping im Spiel-Pfad über musicGain);
  Live-Test: Menü- und Level-Songs schalten korrekt (l1–l7), Sequencer
  läuft mit exakt 9 Schritten/s bei 140 BPM, Pause friert Step ein,
  Resume setzt fort, Editor stoppt; null Konsolen-Fehler.

## 2026-12-30 – Abgrund-Parallax (künstliche Tiefe unter den Löchern)

### Neu
- Unter den Abgründen gezeichnet jetzt drei parallaxbewegte Ebenen aus
  prozeduralen, nahtlos kachelbaren Texturen: ferne Dunstschleier,
  mittlere Gesteins-Silhouetten, nahe Staubpunkte plus Theme-Glow-Sprenkel.
  Pro Theme an Void-/Glow-Farbe adaptiert und deterministisch geseed
  (`js/Renderer.js`, `ABYSS_LAYERS`/`abyssLayer`/`renderAbyss`).
- Tiefe entsteht durch Parallax (Ebenenfactor 0.06/0.18/0.42 zur Kamera)
  plus langsame eigene Drift (sinkender Staub) – wirkt auch bei stiller
  Kamera lebendig.
- Gezeichnet nach dem Void-Fill und vor den undurchsichtigen Tiles: sichtbar
  nur in den Löchern, Tile-Optik und Fallanimation unberührt.
  Editor, Levelkarte und Menüs bleiben wie bisher.

### Geprüft
- Browser: Textur- und Versatz-Verhalten per Pixel-Analyse verifiziert
  (Kameraversatz × Factor), 61 FPS ohne Konsolen-Fehler; alle Themes
  mit eigenen Texturen; 36 Node-Tests weiter grün.

## 2026-12-30 – Level-Audit: alle Level nach Completion prüfbar gemacht

### Behoben
- **Halte-Platten schlossen Türen nie:** `fireOnEdge` hat den `on`-Parameter
  ignoriert – beim Verlassen der Platte wurde erneut "open" statt der
  Gegen-Aktion ("close") gesendet. Alle `mode:'hold'`-Platten verhielten
  sich wie Latch-Platten. Jetzt wird bei Entlastung korrekt reversed.
- **Kisten/Metallkugeln saßen halbe Kachel versetzt:** Sie wurden an der
  Tile-Ecke (`spec.x * tile`) statt am Tile-Zentrum initialisiert –
  sichtbar falsch gezeichnet und beim Schieben nur streifend getroffen
  (meist impulsive Seite parallel zur Rollrichtung verloren). Jetzt wie
  alle anderen Objekte zentriert; das Kiste-auf-Platte-Schieben in Level 4
  und 5 ist damit endlich kontrollierbar (verifiziert per Physik-Test).
- **Level 4 ("Magnetwerk") war unspielbar:** Die obere Lücke (x31–32) zwischen
  den Magnet-Kammern war reiner Abgrund – Magnete können kein Fallen
  verhindern. Neu: Schalter `sw0` in Kammer 1 fährt Brücke `br1` über die
  Lücke. Der Magnet `mag1` bleibt als Flavory-Element ohne "protect"-Hack.
- **Level 4, unterer Bereich (Soft-Lock):** Schalter `sw1` lag im westlichen
  Bereich, obwohl die Brücke `br2` nur vom östlichen Bereich aus erreichbar
  war (zirkular). `sw1` liegt jetzt im östlichen Bereich (dorthin führt der
  Weg über die Halteplatte + Tür).
- **Level 1:** Die rote Tür war optional umgehbar (Zielraum ohne Tür
  erreichbar). Jetzt umgibt ein Wandband den Zielraum – einziger Zugang ist
  Tür `door1` (mit Schlüssel).
- **Level 2:** Verbindung Nord→Ost war zu breit für die Tür (Tür deckte nur
  einen Teil, Rest war umgehbar). Korridor verschmälert, Tür deckt jetzt
  volle Breite; überlappende Raum-Schnitte bereinigt.
- **Level 5:** Zerbrechlicher Boden `fr1` brach beim ersten Kontakt (steps:1
  = sofortiger Abgrund-Tod ohne Chance). Jetzt steps:3. Zusätzlich: Zweiter
  Schalter `sw2` im Ost-Flügel, damit man nach dem Einfahren der Timer-Brücke
  `br3` nicht dort feststeckt (Soft-Lock). Zwei zusätzliche Chips, damit die
  Sprengladung im Shop affordable ist.

### Verbessert
- **Level-Validierung (`tests/levels.test.mjs`) neu geschrieben** mit
  ehrlichem Mechanik-Modell: `protect`-Rechtecke zählen nicht mehr als
  begehbar (das maskierte den Level-4-Fehler); Brücken/Plattformen/Türen
  zählen nur, wenn ihr Auslöser erreichbar ist (Fixpunkt-BFS über alle
  Level); zerbrechliche Böden mit steps<2 werden als Fehler gemeldet.
- **Level-Laden:** `fetch(url, {cache:'no-cache'})` – Level-Änderungen
  kommen nicht mehr an alten HTTP-Cache-Einträgen scheitern.

### Tests
- Bestehende Objekt-Tests repariert: `receiveAction` wurde mit falscher
  Signatur aufgerufen (Objekt statt ID+Aktion) – der Test zum Einfahren der
  Brücke war seit Einführung ein Schein-Erfolg.
- 13 Physik- + 16 Objekt- + 7 Level-Tests grün.

## 2026-12-30 – Robustheits-Fixes (nutzergemeldete Freeze-Fälle)

### Behoben
- **Spiel konnte dauerhaft einfrieren:** Jede unbehandelte Exception in der
  Game-Loop (Physikstep, Renderer, HUD) riss die Frame-Kette ab – das Spiel
  blieb daraufhin stecken, ohne Fehlermeldung. Die gesamte Loop ist jetzt
  abgesichert: `requestAnimationFrame` wird immer weitergeplant, Fehler
  werden in der Konsole protokolliert und einmalig per Toast gemeldet.
- **Levelabschluss konnte ausfallen:** `onLevelFinished` ist jetzt
  idempotent (Schutz über den App-Zustand statt eines Einzel-Flags) und
  resistent: Audio- und Speicherfehler (z.B. voller LocalStorage) verhindern
  den Abschluss-Screen nicht mehr.
- **Pointer Lock:** `requestPointerLock`-Promise-Rejections (Chrome
  "UnknownError") werden jetzt abgefangen.

### Hinzugefügt
- Selbstheilung: Bleibt die Kugel im Zustand "finished", ohne dass der
  Abschluss-Screen kam, wird der Abschluss automatisch erneut ausgelöst.

## 2026-12-30 – Phasen 2–10 abgeschlossen (vollständige Spielversion + Editor)

### Neu – Spielmechanik (Phase 2–5)
- Datengetriebenes Objekt-/Ereignissystem (`js/Objects.js`): 24 Objekttypen
  aus Level-JSON – Schlüssel, Türen, Polaritätsschlösser, Schalter
  (once/timed/auto) und Druckplatten mit Ziel-IDs + Aktionen
  (open/close/toggle/extend/retract/activate/deactivate/reverse),
  Checkpoints mit vollständigem Zustands-Snapshot, Sammelobjekte, Shop,
  Gefahren (Stacheln, Säure, Impulsbarrieren), Kräfte (Ventilatoren,
  Förderbänder, Magnete pull/push/field), zerbrechlicher Boden,
  Ausfahrbrücken, movende Plattformen, Teleporter, Transportröhren,
  Kisten/Metallkugeln mit Masse und Magnet-Einfluss, zerbrechbare Wände,
  Einbahn-Passagen, Sprengladungen
- Spielzustand (`js/GameState.js`): Energie, Leben, Chips, Schlüssel,
  Inventar, Polarität, temporäre Effekte, Punkte; Serialisierung
- Drei Schwierigkeitsgrade; Respawn am Checkpoint mit Zustands-Restore
- Polaritätssystem (Q): neutral/plus/minus, Magnetfeld-Reaktion,
  Polaritätsschlösser
- Inventar + 9 Gegenstände (zeitlich begrenzt oder verbrauchbar),
  Shop-Kauf per Verweilen, Brücken-Modul, Rettungssystem, Sprengladung,
  Scanner (passiv, Levelkarte)
- Levelkarte (M) mit Scanner-Unterstützung und Exploration
- Sieben Level (`levels/level1–7.json`), Generator `tools/gen_levels.mjs`,
  Validierung `tests/levels.test.mjs` (BFS-Lösbarkeit, Objekt-Referenzen,
  Schlüssel/Tür-Paarung)

### Neu – Grafik, Audio, Menüs (Phase 6–7)
- Überarbeiteter Renderer (`js/Renderer.js`): sechs Themen-Paletten,
  prozedurale Materialtexturen, animierte Objekte, Vignette,
  hochwertige Kugel mit Rollmarken, Polaritäts-Glühen und Fallanimation
- Partikeleffekte (`js/Effects.js`)
- Prozedurales Audio (`js/AudioManager.js`): Soundeffekte, rollabhängiges
  Rollgeräusch, generativer Hintergrund-Teppich – vollständig über
  Web Audio synthetisiert, keine Audiodateien
- Menüs (`js/UI.js` v2): Hauptmenü, Schwierigkeitswahl, Levelauswahl mit
  Freischaltung/Bestzeiten, Einstellungen, Statistik, Pause,
  Levelabschluss, Game-Over, HUD, Toasts

### Neu – Spielstände (Phase 7/8)
- Speichern/Laden via LocalStorage; Export/Import als JSON-Datei
- Bestzeiten pro Level

### Neu – Leveleditor (Phase 9)
- `js/Editor.js`: Kacheln malen/radieren/Füllen, Start/Ziel setzen,
  Raster ein/aus, Zoom/Pan, Undo/Redo, 24 Objekttypen mit
  Eigenschaften-Panel, Objekte verschieben/löschen, Schalter-Ziel-
  Verbindung („id:aktion“), Levelgröße änderbar, Validierung,
  Testspielen mit derselben Engine, Speichern in LocalStorage,
  JSON-Export/-Import

### Geändert / Behoben (Fehlersuche)
- `Game`-Konstruktion: Einstellungen wurden vor Anlage von State/Audio
  angewendet → Reihenfolge korrigiert
- `UI.updateHudLevel` fehlte (Levelname im HUD)
- Unhandled Promise Rejections bei Level-Import und Audio-Resume
  → abgefangen (Chromium „UnknownError“)
- Render im Menü ohne geladenes Level erzeugte NaN-Geometrie
  → Render nur mit geladenem Level
- `_env` in AudioManager erhielt AudioParam statt GainNode
  (doppelte `.gain`-Zugriffe) → korrigiert
- Druckplatten besaßen keinen Wirkbereichs-Rechteck (abrufbar in
  Level 4/5) → ergänzt
- Editor: Platzierung von Start und Ziel löschte sich gegenseitig
  → getrennte Marker-Bereinigung
- Editor-Shortcuts laufen in Capture-Phase, damit die Spiel-Eingabe
  im Editor-Modus nicht stört

### Tests
- `tests/physics.test.mjs`: 13 Tests (unverändert bestanden)
- `tests/objects.test.mjs`: 15 neue Tests (Objekte, Kräfte, Snapshots,
  Gefahren, Shop-NAHE-Events, GameState)
- `tests/levels.test.mjs`: 7 Level-Validierungen
- Browser-Verifikation: alle Menüs, Spielablauf, Editor-Flow,
  Game-Over – ohne Konsolen-Fehler, 60 FPS

## 2026-12-30 – Phase 1 abgeschlossen (Physikprototyp)

### Neu
- Projektstruktur: `index.html`, `css/style.css`, `js/` (12 Module),
  `levels/`, `tests/`, `tools/`, Startskript `start.sh`
- Game-Loop: fester Physikzeitschritt 1/120 s mit Accumulator und
  interpolierter Darstellung (framerateunabhängig)
- Kugelphysik (`Physics.js`): Masse, Geschwindigkeitsimpulse, exponentieller
  Rollwiderstand, Bremswirkung, Ruheschwelle, Maximalgeschwindigkeit,
  sichtbare Rollbewegung
- Kollisionssystem (`Collision.js`): Kreis-vs.-Rechteck über nächsten-Punkt-
  Methode, Ecken und Mehrfachkontakte, Positionskorrektur getrennt von der
  Geschwindigkeitsauflösung (keine Energievermehrung, kein Kleben)
- Adaptive Substeps (`Player.js`): kein Durchdringen dünner Wände bei
  hoher Geschwindigkeit
- Maussteuerung (`Input.js`): Pointer Lock, relative Bewegungen werden
  zwischen Physikschritten gesammelt und exakt einmal verbraucht;
  Auto-Pause bei Lock-/Fokusverlust mit Impuls-Löschung; Tastatur-Fallback
- Scrollende Kamera mit Levelgrenzen und Mausrad-Zoom
- Materialien: normaler Boden und Eis; Abgründe mit Fallanimation und Respawn
- Physik-Konfigurationsmenü (F3): 9 Schieberegler, 3 Steuerungsprofile,
  Reset, LocalStorage-Persistenz (`SaveManager.js`, versioniert)
- Testparcours „Die Werkstatt“ (`levels/testparcours.json`, 44×32 Tiles) mit
  Generator-Skript `tools/gen_level_testparcours.mjs`
- 13 automatisierte Tests (`tests/physics.test.mjs`) – alle bestanden
- Dokumentation: README, PROJECT, ARCHITECTURE, ROADMAP, STATUS, CHANGELOG,
  PHYSICS, LEVELFORMAT

### Geändert
- Rollwiderstand auf Eis wirkt nun auch auf die Bremswirkung
  (Materialreibung skaliert die gesamte Dämpfung); Eisreibung 0.05.
