# PHYSICS – Kugelphysik

## Modell

Die Kugel ist ein Kreis (Radius 19 logische px) in einer 2D-Ebene mit
freier Position (kein Rasterbezug). Integration mit festem Zeitschritt
1/120 s; pro Schritt werden bei hoher Geschwindigkeit adaptive Substeps
gebildet (max. 45 % des Radius pro Substep, max. 8 Substeps).

## Kräfte und Dämpfung pro Schritt

1. **Impulse** (Maus/Tastatur): relative Mausbewegung wird als
   Geschwindigkeitsimpuls aufgeschaltet: `Δv = Delta * Impulsstärke / Masse`.
   Maus deltas werden zwischen den Physikschritten gesammelt und pro Schritt
   genau einmal verbraucht → unabhängig von FPS und Polling-Rate.
2. **Externe Beschleunigung** (Tastatur-Fallback): `a * dt / Masse`.
3. **Rollwiderstand + Bremswirkung**: exponentielle Dämpfung
   `v *= exp(-(Rollwiderstand + ggf. Bremswirkung) * Materialreibung * dt)`.
   Bremswirkung wirkt nur ohne aktuellen Impuls. Auf Eis (Reibung 0.05)
   ist die gesamte Dämpfung stark reduziert.
4. **Ruheschwelle**: unter `restSpeed` (6 px/s) und ohne Impuls **und ohne
   externe Kraft** wird die Kugel vollständig zum Stillstand gebracht (kein
   Zittern). Wirkt sie nur ohne externe Kräfte: sonst könnte eine liegende
   Kugel von Magneten/Ventilatoren/Förderbändern nie in Bewegung gebracht
   werden (Kraft pro Schritt < Schwelle → dauerhaftes Wegnullen).
5. **Maximalgeschwindigkeit**: harte Begrenzung auf `maxSpeed`.

## Kollisionen (Kreis ↔ Rechteck)

- Nächstliegender Punkt des Rechtecks zum Kugelmittelpunkt → Penetration.
- **Positionskorrektur** und **Geschwindigkeitsauflösung** sind getrennt:
  die Korrektur ändert nie die Geschwindigkeit → keine Energievermehrung.
- Reflektion nur beim Auf-Steuern auf die Wand, mit Elastizität
  (`restitution`) und Tangentialdämpfung (`wallFriction`).
- 3 Durchläufe pro Schritt löst Ecken und gleichzeitige Mehrfachkontakte.
- Dünne Wände: durch adaptive Substeps zuverlässig abgedeckt.

## Parameter (Standardwerte, `js/Config.js`, live änderbar via F3)

| Parameter | Standard | Bereich (Menü) | Bedeutung |
|---|---|---|---|
| Mausempfindlichkeit | 1.00 | 0.2–3 | Skalierung der Mausbewegung |
| Masse | 1.00 | 0.4–3 | trägheit bei Impulsen/Beschleunigung |
| Impulsstärke | 3.0 | 0.5–8 | Δv (px/s) pro Mauspixel |
| Rollwiderstand | 2.4 | 0–6 | exponentielle Dämpfung (1/s) |
| Bremswirkung | 1.2 | 0–4 | Zusatzdämpfung ohne Impuls (1/s) |
| Max. Geschwindigkeit | 950 | 300–2000 | px/s |
| Wandabprall | 0.55 | 0–0.95 | Elastizität |
| Wandreibung | 0.12 | 0–0.5 | Tangentialdämpfung |
| Eisreibung | 0.05 | 0.01–1 | Materialreibungsgrad Eis |

Nicht im Menü: Kameraverzögerung (in Config), Magnetstärke und
Windstärke (Config `polarity`/Objekt-Specs, per Level-JSON definiert).

## Externe Kräfte (Objektsystem)

Zusätzlich zur Steuerung wirken Kräfte aus der Level-Ausstattung
(`Objects.getForces`, additiv zur Tastaturachse, in px/s²):

- **Förderbänder**: konstante Kraft in Bandrichtung auf der Fläche
  (`strength`, umkehrbar).
- **Ventilatoren**: Kraft in Richtung, linear mit Abstand zur Quelle
  abfallend (`fall = max(0.15, 1 − dist/range)`).
- **Magnete**: entfernungsabhängige Basis-Kraft `strength / max(dist, minDist)`,
  zwei grundverschiedene Betriebsarten:
  - `pull`/`push` („physikalische“ Magnete): ziehen/stoßen polaritätsunabhängig
    ab; wirken auf die Kugel **und** auf metallische Kisten/Metallkugeln
    (eigene Masse).
  - `field` („Polaritätsfeld“): wirkt **nur** auf die Polarität (Q) der
    Spielerkugel – neutrale Polarität = keine Kraft, ungleiche Polarität =
    Anziehung, gleiche = Abstoßung. Kisten/Metallkugeln bleiben unbeeinflusst
    (sonst würden z.B. Kiste-auf-Platte-Rätsel unter der Handlung zerrieben).
  - Die Kraft auf die Spielerkugel wird mit `polarity.forceScale` (30)
    multipliziert, damit der Magnet gegenüber der Tastatursteuerung
    (~2600 px/s²) spürbar wird: ca. 470 px/s² bei 2 Tiles Abstand.
  - `Magnetstabilisator` (Gegenstand) neutralisiert alle Magnetkräfte.

## Steuerungsprofile

| Profil | Masse | Empfindl. | Impuls | Rollwiderst. | Bremsung | Max | Abprall |
|---|---|---|---|---|---|---|---|
| Direkt & präzise | 0.8 | 1.1 | 3.2 | 3.2 | 1.6 | 900 | 0.50 |
| Ausgewogen | 1.0 | 1.0 | 3.0 | 2.4 | 1.2 | 950 | 0.55 |
| Schwer & träge | 1.6 | 0.9 | 2.6 | 1.6 | 0.7 | 1000 | 0.65 |

## Bewertung

- Die Dämpfung entspricht analytisch `v(t) = v0 * e^(-λt)`; im Browser
  nachgemessen und bestätigt (z.B. 180 px/s → nach 0.7 s ca. 14 px/s).
- Als gut bewertete Ausgangseinstellung gilt das Profil „Ausgewogen“
  (Standard). Nutzerfeedback zum Spielgefühl steht noch aus.