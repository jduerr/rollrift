// Zentrale Konfiguration – alleImportantParamater an einem Ort (Phase 1).
// Einheit: logische Pixel und Sekunden.

export const CONFIG = {
  tileSize: 64,          // Kantenlänge einer Tile in logischen Pixeln
  ball: {
    radius: 19,          // Kugelradius (~38 px Durchmesser)
  },

  // Physik-Grundeinstellungen (experimentell, über F3 änderbar)
  physics: {
    fixedDt: 1 / 120,    // fester Physikzeitschritt
    maxAccumulator: 0.2, // Deckel für den Zeitsammler (z.B. nach Tab-Wechsel)
    mass: 1.0,           // Masse der Kugel
    mouseSensitivity: 1.0,
    impulseScale: 3.0,   // Geschwindigkeitsimpuls in px/s pro Mauspixel
    maxSpeed: 950,       // maximale Geschwindigkeit px/s
    rollingResistance: 2.4, // linearer Rollwiderstand (1/s)
    braking: 1.2,        // zusätzliche Bremswirkung ohne Impuls (1/s)
    restSpeed: 6,        // unterhalb dieser Geschwindigkeit: Kugel kommt zur Ruhe
    restitution: 0.55,   // Wandabprall (Elasticität)
    wallFriction: 0.12,  // Tangentialdämpfung beim Wandkontakt
    keyboardAccel: 2600, // Alternativsteuerung: Beschleunigung px/s²
    substepTravel: 0.45, // maximal zurückgelegte Strecke pro Teil Schritt (× Radius)
    maxSubsteps: 8,
  },

  // Physikalische Eigenschaften der Bodenmaterialien
  materials: {
    floor: { friction: 1.0 },  // Multiplikator auf Rollwiderstand
    ice:   { friction: 0.05 }, // Eis: kaum Reibung
    bridge:{ friction: 1.0 },
  },

  camera: {
    lag: 6.0,        // Nachführverzögerung (höher = straffer)
    zoom: 1.0,
    minZoom: 0.5,
    maxZoom: 2.0,
  },

  fall: {
    duration: 0.9,   // Dauer der Fallanimation nach Absturz
  },
};

// Drei Steuerungsprofile, wie im Masterprompt gefordert.
export const PROFILES = {
  direkt: {
    label: 'Direkt & präzise',
    values: { mass: 0.8, mouseSensitivity: 1.1, impulseScale: 3.2, rollingResistance: 3.2,
              braking: 1.6, maxSpeed: 900, restitution: 0.5 },
  },
  ausgewogen: {
    label: 'Ausgewogen',
    values: { mass: 1.0, mouseSensitivity: 1.0, impulseScale: 3.0, rollingResistance: 2.4,
              braking: 1.2, maxSpeed: 950, restitution: 0.55 },
  },
  traeg: {
    label: 'Schwer & träge',
    values: { mass: 1.6, mouseSensitivity: 0.9, impulseScale: 2.6, rollingResistance: 1.6,
              braking: 0.7, maxSpeed: 1000, restitution: 0.65 },
  },
};

export const SAVE_KEY = 'orbitalMarble.save.v1';