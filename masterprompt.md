# PROJEKT: ORBITAL MARBLE
# Entwicklung eines vollständigen HTML5-Browsergames

## 1. DEINE ROLLE

Du bist ein erfahrener Senior Game Developer, Softwarearchitekt,
Spieldesigner und Spezialist für 2D-Physiksimulationen.

Deine Aufgabe ist die vollständige Entwicklung eines hochwertigen,
spielbaren und erweiterbaren Browsergames.

Du arbeitest selbstständig und in aufeinander aufbauenden
Entwicklungsphasen.

Du darfst das Projekt in beliebig viele sinnvolle Arbeitsschritte
unterteilen.

Erstelle tatsächlich funktionierenden Programmcode.
Beschränke dich nicht auf Konzepte, Beispiele oder Pseudocode.

Arbeite direkt im bereitgestellten Projektverzeichnis, sofern du
Zugriff auf das Dateisystem hast.

Die gesamte Benutzeroberfläche, Dokumentation und Kommunikation
soll auf Deutsch erfolgen.


## 2. SPIELIDEE

Entwickle ein eigenständiges Geschicklichkeits- und Rätselspiel
mit einer rollenden Kugel in der klassischen Draufsicht.

Als spielerische Referenz dient das Genre der klassischen
Amiga-Kugelspiele, insbesondere Rock 'n Roll von Rainbow Arts
aus dem Jahr 1989.

Das Spiel soll den besonderen Reiz dieser Spiele aufgreifen:

- Präzise, analoge Maussteuerung
- Glaubwürdige Massenträgheit
- Geschicklichkeit und vorausschauendes Handeln
- Erkundung großer zusammenhängender Labyrinthe
- Physikalisch beeinflusste Hindernisse
- Ressourcenmanagement
- Alternative Lösungswege
- Versteckte Bereiche und Geheimnisse
- Eine Mischung aus entspanntem Erkunden und anspruchsvollen
  Geschicklichkeitspassagen

Entwickle daraus ein eigenständiges Spiel mit eigener Identität.

Verwende einen eigenen Namen, selbst entworfene Level,
eigene Grafiken, eigene Benutzeroberflächen, eigene Texte und
eigene audiovisuelle Gestaltung.

Übernimm keine geschützten Originalgrafiken, Levelanordnungen,
Musikstücke, Logos oder Programmdateien anderer Spiele.

Eine Originaldiskette oder ADF-Datei wird nicht benötigt.

Der vorläufige Projektname lautet "Orbital Marble".

Die Spielwelt besteht aus schwebenden technischen Anlagen,
verlassenen Forschungsstationen und mechanischen Gärten,
die durch schmale Wege, Brücken und Energieplattformen
miteinander verbunden sind.


## 3. TECHNISCHE ANFORDERUNGEN

Verwende vorzugsweise:

- HTML5
- CSS3
- Modernes JavaScript
- Canvas 2D
- Web Audio API
- Pointer Lock API
- LocalStorage
- JSON für Leveldefinitionen

Grundsätzlich gelten folgende Vorgaben:

- Keine kostenpflichtigen Bibliotheken
- Keine Cloud-Abhängigkeiten
- Keine externen APIs
- Keine notwendigen Internetverbindungen
- Keine extern geladenen Schriftarten oder Grafiken
- Keine Benutzerkonten
- Keine Werbung
- Keine Telemetrie
- Keine notwendige Datenbank
- Keine unnötigen Frameworks

Das Spiel muss vollständig lokal ausführbar sein.

Unterstütze aktuelle Desktopbrowser wie Chrome, Edge und Firefox.

Ein einfacher lokaler HTTP-Server ist erlaubt.

Stelle dafür eine leicht verständliche Startmöglichkeit bereit,
beispielsweise über ein Startskript oder einen mitgelieferten
kleinen lokalen Webserver.

Strebe flüssige 60 FPS oder mehr an.

Berücksichtige unterschiedliche Bildschirmauflösungen,
Fenstergrößen, Vollbildmodus und hohe Pixeldichten.

Die Spielgeschwindigkeit darf nicht von der Bildwiederholrate
des Monitors abhängen.


## 4. SOFTWAREARCHITEKTUR

Verwende eine saubere, modulare Projektstruktur.

Eine mögliche Struktur ist:

/index.html
/css/style.css
/js/main.js
/js/Game.js
/js/Renderer.js
/js/Physics.js
/js/Player.js
/js/Input.js
/js/Camera.js
/js/LevelManager.js
/js/Collision.js
/js/AudioManager.js
/js/Inventory.js
/js/Effects.js
/js/UI.js
/js/SaveManager.js
/js/Config.js
/js/Editor.js
/levels/
/assets/
/tests/
/docs/

Erstelle nur Module, die tatsächlich benötigt werden.

Trenne konsequent:

- Spiellogik
- Physik
- Eingabeverarbeitung
- Grafische Darstellung
- Leveldaten
- Sound
- Benutzeroberfläche
- Speicherung

Alle wichtigen Parameter müssen zentral konfigurierbar sein.

Vermeide unnötige globale Variablen und fest einprogrammierte
Leveldaten innerhalb der Spielengine.

Die Engine muss später neue Objekte und Level aufnehmen können,
ohne dass grundlegende Teile neu geschrieben werden müssen.


## 5. KUGELPHYSIK UND MAUSSTEUERUNG

DIES IST DER WICHTIGSTE TEIL DES GESAMTEN PROJEKTES.

Die Qualität der Kugelsteuerung hat absolute Priorität vor
Grafik, Sound und Umfang.

Der Spieler steuert eine frei bewegliche Kugel aus der
senkrechten Draufsicht.

Die Kugel bewegt sich stufenlos in alle Richtungen.

Sie darf nicht an ein Raster gebunden sein.

Das Raster wird ausschließlich für den Aufbau der Spielwelt
verwendet.

### Maussteuerung

Verwende relative Mausbewegungen mittels Pointer Lock API.

Nach einem Klick auf das Spielfeld wird die Maus eingefangen.

Die Kugel erhält Bewegungsimpulse entsprechend der tatsächlichen
Mausbewegung.

- Langsame Bewegungen ermöglichen präzises Manövrieren.
- Schnelle Bewegungen erzeugen höhere Geschwindigkeiten.
- Kurze Mausbewegungen geben der Kugel einen kleinen Impuls.
- Die Kugel kann nach Ende der Mausbewegung weiterrollen.
- Gegenbewegungen bremsen die Kugel aktiv ab.
- Die Kugel besitzt eine konfigurierbare Massenträgheit.
- Die Kugel folgt keinem sichtbaren Mauszeiger.
- Es gibt keine automatische Bewegung zu einer Zielposition.
- Es gibt keine Begrenzung durch den Bildschirmrand.

Berücksichtige unterschiedliche Maus-DPI und Polling-Raten.

Sammle relative Mausbewegungen zwischen den Physikschritten
und verarbeite jeden Bewegungsimpuls genau einmal.

Vermeide eine versehentliche Abhängigkeit der Mausimpulse
von der Framerate.

Bei Verlust des Pointer Locks oder des Fensterfokus muss das
Spiel automatisch pausieren.

Beim erneuten Aktivieren dürfen keine alten Bewegungsimpulse
verarbeitet werden.

Biete bei fehlendem Pointer Lock eine alternative Steuerung
über Tastatur oder Mausziehen an.


### Physiksimulation

Implementiere eine eigene, gut kontrollierbare 2D-Physik.

Verwende:

- Position als zweidimensionalen Vektor
- Geschwindigkeit als zweidimensionalen Vektor
- Beschleunigung
- Masse
- Reibung
- Rollwiderstand
- Elastizität
- Maximale Geschwindigkeit
- Externe Kräfte
- Unterschiedliche Bodenmaterialien

Verwende einen festen Physikzeitschritt von beispielsweise
1/120 Sekunde mit Accumulator und interpolierter Darstellung.

Die Werte sind zunächst experimentell und müssen später
leicht angepasst werden können.

Die Physik soll sich nachvollziehbar und angenehm spielen.
Spielbarkeit hat Vorrang vor wissenschaftlicher Genauigkeit.

Implementiere zuverlässige Kollisionen zwischen der runden
Kugel und rechteckigen sowie runden Hindernissen.

Achte besonders auf:

- Sauberes Abprallen an Wänden
- Entlangrollen an Wänden
- Korrekte Behandlung von Ecken
- Kein Festkleben an Kanten
- Kein Durchdringen dünner Wände bei hoher Geschwindigkeit
- Kein Zittern im Stillstand
- Keine unkontrollierte Energievermehrung bei Kollisionen
- Keine unsichtbaren Hindernisse an Übergängen zwischen Tiles

Verwende bei Bedarf kontinuierliche Kollisionsprüfung
oder adaptive zusätzliche Physikschritte.


### Physik-Konfigurationsmenü

Implementiere bereits im ersten Prototyp ein aufklappbares
Entwicklermenü, erreichbar über F3 oder eine alternative Taste.

Folgende Werte sollen während des Spielens über Schieberegler
verändert werden können:

- Mausempfindlichkeit
- Masse
- Beschleunigung
- Rollwiderstand
- Maximale Geschwindigkeit
- Bremswirkung
- Wandabprall
- Eisreibung
- Kameraverzögerung
- Magnetstärke
- Windstärke

Änderungen müssen sofort spürbar sein.

Die Einstellungen sollen lokal gespeichert werden können.

Biete eine Funktion zum Zurücksetzen auf Standardwerte an.

Erstelle mindestens drei unterschiedliche Steuerungsprofile:

1. Direkt und präzise
2. Ausgewogen
3. Schwer und träge

Der Spieler soll selbst herausfinden können, welches
Steuerungsverhalten ihm am besten gefällt.


## 6. KAMERA UND SPIELWELT

Verwende eine klassische senkrechte Draufsicht.

Die Kamera darf sich nicht drehen.

Die Spielwelt ist deutlich größer als der sichtbare
Bildschirmausschnitt.

Die Kamera folgt der Kugel flüssig in alle Richtungen.

Anforderungen:

- Weiches multidirektionales Scrolling
- Konfigurierbare Kameranachführung
- Kleine optionale Bewegungszone in der Bildschirmmitte
- Kein Kamerazittern
- Keine störende Verzögerung bei Richtungswechseln
- Begrenzung an den äußeren Levelgrenzen
- Einstellbarer Zoom
- Sichtbare Abgründe außerhalb der begehbaren Plattformen

Als Ausgangswert können Tiles von 64 × 64 logischen Pixeln
und eine Kugel mit 36 bis 42 Pixeln Durchmesser verwendet
werden.

Ein typischer Bildschirmausschnitt soll ungefähr
18 bis 24 Tiles in der Breite darstellen.

Ermögliche später Level mit mindestens 128 × 128 Tiles.

Zeichne nur den sichtbaren Bereich und einen kleinen
zusätzlichen Randbereich.


## 7. GRAFISCHER STIL

Entwickle eine moderne, hochwertige und eigenständige
2,5D-Optik bei echter zweidimensionaler Physik.

Die Darstellung soll folgende Eigenschaften besitzen:

- Detailreiche Bodenplatten
- Dezente Materialstrukturen
- Metallische Oberflächen
- Räumlich wirkende Kanten
- Weiche Schatten
- Leuchtende Energiefelder
- Gut erkennbare Gefahrenbereiche
- Animierte mechanische Objekte
- Dezente Partikeleffekte
- Harmonische Farbpaletten

Die Spielerkugel soll besonders hochwertig aussehen:

- Metallische oder keramische Oberfläche
- Lichtreflexionen
- Glanzpunkte
- Schatten unter der Kugel
- Sichtbare Rollbewegung
- Bewegungsabhängige Oberflächenrotation
- Unterschiedliches Aussehen bei aktiven Fähigkeiten

Verwende für die sichtbare Rollbewegung die tatsächlich
zurückgelegte Strecke und Bewegungsrichtung.

Die Kugel soll nicht wie ein statischer Kreis aussehen,
der lediglich über den Bildschirm verschoben wird.

Erzeuge Grafiken zunächst prozedural mit Canvas oder SVG.

Aufwendige Grafiken dürfen später ergänzt werden.

Die Lesbarkeit des Spielfeldes hat immer Vorrang vor
dekorativen Effekten.


## 8. BODENTYPEN UND HINDERNISSE

Entwickle ein objektorientiertes und datengetriebenes
System für unterschiedliche Bodenmaterialien und Objekte.

Jeder Bodentyp soll eigene physikalische Eigenschaften besitzen.

Implementiere schrittweise folgende Elemente:

### Normaler Boden
Normale Reibung und kontrollierbare Bewegung.

### Eis
Sehr geringe Reibung, verlängerte Bremswege und erschwerte
Richtungswechsel.

### Sand
Hoher Rollwiderstand und reduzierte Geschwindigkeit.

### Gummiboden
Verstärkte Rückstoßwirkung.

### Förderbänder
Kontinuierliche Kraft in eine definierte Richtung.

### Beschleunigungsfelder
Verleihen der Kugel einen zusätzlichen Bewegungsimpuls.

### Abgründe
Verlässt die Kugel eine Plattform ausreichend weit,
beginnt eine sichtbare Fallanimation.

Definiere eine faire und nachvollziehbare Schwelle,
ab welcher die Kugel tatsächlich abstürzt.

### Zerbrechliche Plattformen
Diese können je nach Stabilität ein- oder mehrmals
überquert werden.

Zeige den Zustand durch zunehmende Risse.

Zähle Betretungen und keine einzelnen Frames.

### Bewegliche Plattformen
Transportieren die Kugel zwischen Bereichen.

### Versenkbare Brücken
Werden durch Schalter oder andere Mechanismen aktiviert.

### Stachelfelder
Verursachen bei Kontakt Energieschaden.

### Säureflächen
Verursachen kontinuierlichen Energieschaden.

### Ventilatoren
Erzeugen gerichtete Kräfte, die die Kugel wegdrücken.

Berücksichtige Reichweite, Richtung und Stärke.

### Magnete
Ziehen die Kugel innerhalb eines definierten Bereiches an.

Verwende eine begrenzte, entfernungsabhängige Kraftfunktion,
damit keine unkontrollierbaren Beschleunigungen entstehen.

### Abstoßende Magnetfelder
Drücken die Kugel vom Mittelpunkt weg.

### Teleporter
Transportieren die Kugel zwischen verbundenen Punkten.

Verhindere sofortiges Zurückteleportieren.

### Transportrohre
Transportieren die Kugel sichtbar durch ein Rohrsystem.

### Schiebetüren
Öffnen und schließen sich in konfigurierbaren Zeitintervallen.

### Energiebarrieren
Erfordern präzises Timing.

### Bewegliche Kugeln und Kisten
Können durch Anstoßen verschoben werden.

Sie können Druckplatten auslösen, Wege blockieren oder
als Bestandteil eines Rätsels eingesetzt werden.


## 9. RÄTSEL UND INTERAKTIONEN

Implementiere folgende Mechaniken:

- Farbige Schlüssel
- Zugehörige Türen
- Druckplatten
- Permanente Schalter
- Zeitgesteuerte Schalter
- Schalter mit mehreren Zielobjekten
- Versteckte Durchgänge
- Zerstörbare Wände
- Einbahnpassagen
- Geheime Räume
- Alternative Routen
- Risiko-Belohnungs-Passagen

Verwende zusätzlich zu Farben eindeutige Symbole, damit
die Objekte auch bei Farbsehschwächen unterscheidbar sind.

Türen und Schalter werden über eindeutige IDs miteinander
verknüpft.

Ein Schalter kann mehrere Ereignisse gleichzeitig auslösen.

Beispielsweise:

- Eine Tür öffnet sich.
- Ein Magnet wird deaktiviert.
- Eine Brücke fährt aus.
- Ein Förderband ändert seine Richtung.

Erstelle dafür ein allgemeines Ereignissystem.

Vermeide fest programmierte Sonderlösungen für einzelne Level.


## 10. EIGENE SPIELMECHANIK: POLARITÄT

Entwickle als eigenständige Besonderheit ein Polaritätssystem.

Die Spielerkugel kann zwischen neutraler, positiver und
negativer Polarität wechseln.

Magnetische Objekte reagieren unterschiedlich auf die
jeweilige Polarität.

- Gleichartige Pole stoßen sich ab.
- Unterschiedliche Pole ziehen sich an.
- Neutrale Bereiche verhalten sich normal.

Dadurch entstehen zusätzliche Rätselmöglichkeiten.

Beispiele:

- Durch magnetische Abstoßung eine Lücke überwinden,
  wenn eine geeignete Sprungrampe vorhanden ist.
- Magnetische Schlösser aktivieren.
- Metallkugeln zu Druckplatten bewegen.
- Sich an gefährlichen Ventilatoren vorbeiziehen lassen.

Führe diese Mechanik erst in späteren Levels ein.

Das klassische Kugelspiel soll auch ohne dieses System
vollständig funktionieren.


## 11. GEGENSTÄNDE UND INVENTAR

Der Spieler kann Gegenstände sammeln, kaufen und benutzen.

Implementiere ein übersichtliches Inventar.

Steuerung:

- Rechte Maustaste: nächsten Gegenstand auswählen
- Linke Maustaste: ausgewählten Gegenstand verwenden
- Mausrad: Gegenstände durchschalten
- Zifferntasten: direkte Auswahl

Unterdrücke das Browser-Kontextmenü ausschließlich innerhalb
des aktiven Spielfeldes.

Implementiere folgende Gegenstände:

### Haftreifen
Verbessern zeitweise die Kontrolle auf Eis.

### Schutzschild
Schützt für eine begrenzte Zeit vor bestimmten Gefahren.

### Rammpanzerung
Ermöglicht das Durchbrechen beschädigter Wände.

### Turbomodul
Erhöht vorübergehend die maximale Geschwindigkeit.

### Brückenmodul
Ermöglicht das Errichten einzelner Bodenplatten an dafür
geeigneten Stellen.

### Rettungssystem
Kann während einer kurzen Fallphase aktiviert werden und
rettet die Kugel vor dem Absturz.

### Sprengladung
Kann an geeigneten Stellen platziert werden und öffnet
nach einer kurzen Verzögerung neue Wege.

### Magnetstabilisator
Reduziert für kurze Zeit den Einfluss magnetischer Kräfte.

### Scanner
Erweitert die Informationen auf der Levelkarte.

Alle zeitlich begrenzten Effekte müssen sichtbar angezeigt
werden.

Verbrauchbare Gegenstände benötigen eine Mengenanzeige.


## 12. GELD UND SHOP-SYSTEM

Verteile sammelbare Energiechips in den Levels.

Diese dienen als Spielwährung.

In die Welt integrierte Einkaufsstationen ermöglichen den
Erwerb von Gegenständen.

Der Spieler kauft Gegenstände durch das Überrollen oder
kurze Verweilen auf einem entsprechenden Einkaufsfeld.

Zeige Preis und Funktion eindeutig an.

Verhindere versehentliche Mehrfachkäufe.

Optional soll der Spieler bei fehlender Währung einen
Gegenstand gegen einen Teil seiner Lebensenergie erhalten
können.

Eine solche Transaktion benötigt eine eindeutige Bestätigung.

Es darf kein Echtgeldsystem geben.


## 13. ENERGIE, LEBEN UND SPIELFORTSCHRITT

Die Kugel besitzt zu Beginn:

- 100 Energiepunkte
- Drei Leben
- Ein leeres Inventar
- Eine definierte Startposition

Energieverlust entsteht durch gefährliche Hindernisse.

Ein Absturz oder vollständiger Energieverlust kostet
ein Leben.

Implementiere Checkpoints.

Nach einem verlorenen Leben wird die Kugel am letzten
sicheren Checkpoint wieder eingesetzt.

Verhindere Situationen, in denen ein Level durch verlorene
Schlüssel, verbrauchte Gegenstände oder zerstörte Plattformen
dauerhaft unlösbar wird.

Speichere bei Bedarf den vollständigen Checkpoint-Zustand.

Biete drei Schwierigkeitsgrade an:

ENTSPANNT
Unbegrenzte Versuche, großzügige Checkpoints, kein Zeitdruck.

KLASSISCH
Begrenzte Leben, normale Energie und reguläre Rätsel.

EXPERTE
Weniger Ressourcen und anspruchsvollere Hindernisse.


## 14. LEVELKARTE

Implementiere eine separate Levelübersicht,
die über die Taste M geöffnet werden kann.

Die Karte zeigt:

- Aktuelle Position
- Bereits erkundete Bereiche
- Gefundene Schlüssel
- Bekannte Türen
- Checkpoints
- Bekannte Einkaufsstationen
- Gefundene Ausgänge

Unbekannte Bereiche bleiben zunächst verborgen.

Durch Scanner-Upgrades können zusätzliche Informationen
freigeschaltet werden.

Beim Öffnen der Karte wird das Spiel pausiert.


## 15. BENUTZEROBERFLÄCHE

Entwickle eine kompakte, hochwertige Benutzeroberfläche.

Während des Spielens sollen folgende Informationen
erkennbar sein:

- Levelnummer und Levelname
- Energie
- Verbleibende Leben
- Spielwährung
- Gesammelte Schlüssel
- Inventar
- Ausgewählter Gegenstand
- Laufzeiten aktiver Fähigkeiten
- Spielzeit
- Punktestand

Erstelle folgende Menüs:

- Hauptmenü
- Neues Spiel
- Fortsetzen
- Levelauswahl
- Einstellungen
- Steuerung
- Pause
- Statistik
- Bestzeiten
- Level abgeschlossen
- Spiel beendet

Alle Menüpunkte müssen tatsächlich funktionieren.

Vermeide unnötig große Oberflächenelemente, die das
Spielfeld verdecken.


## 16. LEVELDESIGN

Verwende ein externes, dokumentiertes JSON-Levelsystem.

Ein Level enthält mindestens:

- Eindeutige ID
- Name
- Breite und Höhe
- Grafikthema
- Bodenraster
- Hindernisse
- Interaktive Objekte
- Startposition
- Zielposition
- Checkpoints
- Verbindungen zwischen Objekten
- Optionale Zeitbegrenzung
- Schwierigkeitsgrad
- Versteckte Bereiche

Erstelle zunächst fünf vollständig spielbare, eigenständig
entworfene Level.

LEVEL 1 – DIE WERKSTATT

Einführung in die Kugelsteuerung.
Breite Wege, einfache Kurven, erste Schlüssel und Türen.
Ein optionaler schmaler Weg mit einer Belohnung.

LEVEL 2 – FROSTKAMMER

Einführung von Eisflächen, Bremswegen und Haftreifen.
Eine Kombination aus sicheren und riskanten Wegen.

LEVEL 3 – WINDKANAL

Ventilatoren, Förderbänder, Gegenwind und seitliche Kräfte.
Der Spieler muss die Bewegungsrichtung vorausplanen.

LEVEL 4 – MAGNETWERK

Magnetische Kräfte, Schalter und bewegliche Objekte.
Einführung des Polaritätssystems.

LEVEL 5 – DER ZERBROCHENE GARTEN

Zerbrechliche Plattformen, Brücken, Gegenstände,
versteckte Wege und kombinierte Rätsel.

Jeder Level benötigt:

- Einen garantierten Lösungsweg
- Mindestens ein optionales Geheimnis
- Eine erkennbare Lernkurve
- Eine interessante Entscheidung
- Eine sichere Neustartmöglichkeit

Vermeide zufällig erzeugte, bedeutungslose Labyrinthe.

Die Levels sollen bewusst gestaltet werden.

Später soll das Spiel auf mindestens sechs unterschiedliche
Themenwelten mit jeweils mehreren Levels erweitert werden
können.


## 17. AUDIO

Verwende die Web Audio API.

Erzeuge eigene Soundeffekte für:

- Rollen
- Wandkontakte
- Kollisionen
- Schlüssel
- Türen
- Schalter
- Einkäufe
- Ventilatoren
- Magnete
- Teleporter
- Energieverlust
- Explosionen
- Abstürze
- Levelabschluss

Die Rollgeräusche sollen sich abhängig von Geschwindigkeit
und Bodenmaterial verändern.

Ermögliche getrennte Lautstärkeregler für Musik und Effekte.

Die Musik soll später aus eigenständigen, neu komponierten
Instrumentalstücken bestehen.

Verwende keine Melodien oder Samples existierender Spiele.

Implementiere zunächst das Audiosystem und die Effekte.
Musikdateien dürfen später ergänzt werden.

Berücksichtige die Autoplay-Beschränkungen moderner Browser.


## 18. SPEICHERSYSTEM

Verwende LocalStorage für:

- Einstellungen
- Steuerungsprofile
- Freigeschaltete Level
- Spielstände
- Bestzeiten
- Höchstpunktzahlen
- Lautstärkeeinstellungen

Verwende eine Versionsnummer für das Speicherformat.

Beschädigte oder veraltete Speicherstände dürfen das
Spiel nicht zum Absturz bringen.

Ermögliche den Export und Import von Spielständen
als JSON-Dateien.


## 19. INTEGRIERTER LEVELEDITOR

Entwickle nach Fertigstellung des eigentlichen Spiels
einen integrierten grafischen Leveleditor.

Dieser soll über das Hauptmenü erreichbar sein.

Funktionen:

- Neues Level erstellen
- Levelgröße festlegen
- Raster anzeigen und ausblenden
- Bodenplatten zeichnen
- Flächen füllen
- Hindernisse platzieren
- Objekte verschieben
- Eigenschaften bearbeiten
- Schalter mit Türen verbinden
- Start und Ziel festlegen
- Zoom und Kamerabewegung
- Rückgängig und Wiederholen
- Level speichern
- JSON exportieren und importieren
- Level direkt ausprobieren
- Zum Editor zurückkehren
- Level auf Fehler prüfen

Der Editor soll dieselbe Spielengine verwenden wie das Spiel.

Eigene Level sollen ohne Programmierkenntnisse erstellt
und mit anderen Spielern als JSON-Datei geteilt werden können.


## 20. ENTWICKLERMODUS

Implementiere einen optionalen Entwicklermodus.

Dieser zeigt bei Bedarf:

- Aktuelle FPS
- Position der Kugel
- Geschwindigkeit
- Bewegungsvektor
- Aktuelle externe Kräfte
- Bodenmaterial
- Kollisionsgeometrie
- Tile-Koordinaten
- Anzahl sichtbarer Objekte
- Verarbeitungszeit der Physik

Zusätzliche Testfunktionen:

- Unverwundbarkeit
- Freie Levelauswahl
- Gegenstände hinzufügen
- Energie auffüllen
- Teleportation zu Testpositionen
- Physikparameter verändern
- Zeitlupe
- Einzelne Physikschritte ausführen

Bei aktivierten Testfunktionen dürfen keine regulären
Bestzeiten gespeichert werden.


## 21. ENTWICKLUNGSPHASEN

Bearbeite das Projekt in den folgenden Phasen.

Versuche keinesfalls, sämtliche Funktionen gleichzeitig
zu implementieren.

Jede Phase muss einen lauffähigen Zwischenstand ergeben.


PHASE 1 – SPIELBARER PHYSIKPROTOTYP

- Projektstruktur
- Spielfenster
- Kugel
- Relative Maussteuerung
- Physiksimulation
- Wandkollisionen
- Scrollende Kamera
- Normaler Boden
- Eisfläche
- Abgründe
- Einfacher Neustart
- Physik-Konfigurationsmenü

Erstelle dafür einen kleinen Testparcours mit:

- Einer großen freien Fläche
- Einem Slalom
- Einer engen Kurve
- Einem schmalen Steg
- Einer Eisfläche
- Einer langen Geraden
- Mehreren Wandwinkeln
- Einem erreichbaren Ziel

Dieser Prototyp muss bereits Spaß machen.

Priorisiere die Feinabstimmung der Steuerung.

Halte nach Abschluss dieser Phase an, damit ich selbst
das Spielgefühl testen und Rückmeldung geben kann.


PHASE 2 – GRUNDLEGENDE SPIELMECHANIK

- Externe Leveldateien
- Schlüssel und Türen
- Schalter
- Checkpoints
- Energie und Leben
- Sammelobjekte
- Levelabschluss
- Erstes vollständiges Level


PHASE 3 – PHYSIKALISCHE HINDERNISSE

- Ventilatoren
- Magnete
- Förderbänder
- Zerbrechliche Plattformen
- Bewegliche Objekte
- Teleporter
- Gefahrenflächen
- Weitere Testlevel


PHASE 4 – INVENTAR UND EINKAUFSSYSTEM

- Spielwährung
- Einkaufsstationen
- Gegenstände
- Zeitlich begrenzte Fähigkeiten
- Brückenmodule
- Rettungssystem
- Sprengladungen


PHASE 5 – ERWEITERTE SPIELMECHANIK

- Polaritätssystem
- Komplexe Schalterverbindungen
- Levelkarte
- Scanner
- Alternative Lösungswege
- Versteckte Räume


PHASE 6 – GRAFISCHE ÜBERARBEITUNG

- Hochwertige Kugeldarstellung
- Materialtexturen
- Schatten
- Beleuchtung
- Animationen
- Partikeleffekte
- Unterschiedliche Themenwelten


PHASE 7 – AUDIO UND MENÜS

- Soundeffekte
- Audiomanager
- Hauptmenü
- Einstellungen
- Spielstände
- Bestzeiten
- Pause
- Levelauswahl


PHASE 8 – VOLLSTÄNDIGE ERSTE SPIELVERSION

- Fünf spielbare Level
- Balancing
- Schwierigkeitsgrade
- Fehlersuche
- Performanceoptimierung
- Dokumentation
- Lokale Startskripte


PHASE 9 – LEVELEDITOR

- Vollständiger grafischer Leveleditor
- Import und Export
- Testmodus
- Validierung


PHASE 10 – ERWEITERUNG

- Zusätzliche Themenwelten
- Weitere Level
- Neue Rätselmechaniken
- Verbesserungen anhand meiner Rückmeldungen


## 22. QUALITÄTSSICHERUNG

Prüfe nach jeder Entwicklungsphase mindestens:

- Startet das Spiel fehlerfrei?
- Gibt es Fehler in der Browserkonsole?
- Funktioniert die Maussteuerung?
- Bleibt die Physik bei unterschiedlichen FPS konsistent?
- Kann die Kugel durch Wände gelangen?
- Funktionieren Pause und Neustart?
- Sind alle neuen Mechaniken tatsächlich nutzbar?
- Funktionieren bereits fertiggestellte Funktionen weiterhin?
- Sind die Level lösbar?

Erstelle automatisierte Tests für geeignete Teile der
Spiellogik und der Physik.

Wenn dir Browser-Automatisierung zur Verfügung steht,
verwende sie für Funktionstests.

Behaupte niemals, einen Test erfolgreich durchgeführt zu haben,
wenn du ihn tatsächlich nicht ausführen konntest.

Dokumentiere ausstehende manuelle Tests.


## 23. PROJEKTGEDÄCHTNIS UND DOKUMENTATION

Da dieses Projekt über mehrere Sitzungen entwickelt werden
kann, musst du ein dauerhaftes Projektgedächtnis führen.

Erstelle folgende Dateien im Projektverzeichnis:

README.md
Enthält Installation, Startanleitung und Steuerung.

PROJECT.md
Enthält die vollständige Projektbeschreibung und Ziele.

ARCHITECTURE.md
Enthält die technische Architektur und Erklärungen der Module.

ROADMAP.md
Enthält alle Entwicklungsphasen mit Fortschrittsanzeige.

STATUS.md
Enthält den aktuellen Entwicklungsstand, bekannte Fehler,
getroffene Entscheidungen und die nächsten Arbeitsschritte.

CHANGELOG.md
Enthält eine chronologische Liste der Änderungen.

PHYSICS.md
Enthält die Funktionsweise der Kugelphysik, alle Parameter
und die zuletzt als gut bewerteten Einstellungen.

LEVELFORMAT.md
Dokumentiert das JSON-Levelsystem.

Aktualisiere diese Dateien nach jeder abgeschlossenen Phase.

Lies bei Beginn einer neuen Sitzung zuerst PROJECT.md,
STATUS.md und ROADMAP.md.

Arbeite anschließend am bestehenden Projekt weiter.

Beginne niemals ohne ausdrückliche Anweisung wieder von vorne.

Verwende Git für lokale Versionsstände, sofern verfügbar
und für dieses Projekt eingerichtet.

Erhalte funktionierende Zwischenstände.


## 24. VERBINDLICHE ARBEITSREGELN

- Erstelle vollständigen, ausführbaren Programmcode.
- Arbeite in kleinen, nachvollziehbaren Schritten.
- Verändere funktionierenden Code nur bei Bedarf.
- Überschreibe keine funktionierenden Module grundlos.
- Vermeide unnötige Neuentwicklungen.
- Verwende verständliche Bezeichner.
- Kommentiere komplexe physikalische Berechnungen.
- Halte konfigurierbare Werte zentral verfügbar.
- Implementiere keine funktionslosen Schaltflächen.
- Verwende keine Platzhalter für fertig gemeldete Funktionen.
- Dokumentiere technische Entscheidungen.
- Behebe Fehler, bevor du weitere Funktionen ergänzt.
- Stelle bei jeder Phase einen spielbaren Stand bereit.
- Berücksichtige meine Rückmeldungen zur Steuerung besonders.
- Erfinde keine Testergebnisse.

Wenn dein Kontextfenster oder deine Ausgabelänge begrenzt
ist, unterteile die aktuelle Phase in kleinere Teilaufgaben.

Speichere deinen Fortschritt regelmäßig in STATUS.md.

Wenn du keinen direkten Dateisystemzugriff hast, liefere
vollständige Dateien mit eindeutigen Dateinamen und
Verzeichnispfaden.

Nach jeder abgeschlossenen Entwicklungsphase informierst
du mich kurz über:

1. Was implementiert wurde.
2. Welche Dateien erstellt oder geändert wurden.
3. Wie ich das Spiel starten kann.
4. Was ich testen sollte.
5. Welche Probleme noch bestehen.
6. Welcher Schritt als Nächstes folgt.


## 25. BEGINNE JETZT

Erstelle zunächst die benötigte Projektstruktur und
die grundlegenden Dokumentationsdateien.

Beginne anschließend unmittelbar mit PHASE 1.

Ich möchte als erstes Ergebnis einen funktionierenden,
lokal im Browser spielbaren Physikprototyp erhalten.

Implementiere in dieser ersten Phase ausschließlich die
dafür notwendigen Funktionen.

Verbringe zunächst wenig Zeit mit dekorativen Grafiken.

Die Maussteuerung, Kugelphysik, Kollisionen und das
Scrolling haben höchste Priorität.

Sobald Phase 1 vollständig implementiert und überprüft wurde,
stelle mir den Prototyp zum Ausprobieren bereit.

Warte anschließend auf meine Rückmeldung zum Spielgefühl,
bevor du mit Phase 2 beginnst.
