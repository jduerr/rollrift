// Zentrale Konfiguration – alle important Parameter an einem Ort.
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
    restitution: 0.55,   // Wandabprall (Elastizität)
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

  // --- Phase 2+: Energie, Leben, Schwierigkeitsgrade ---
  energy: { max: 100, spikeDamage: 25, acidDamagePerSec: 18, invulnTime: 1.0 },
  difficulties: {
    // labelKey/descKey zeigen in die i18n-Tabellen (js/i18n.*.js).
    entspannt: { labelKey: 'difficulty.entspannt.label', descKey: 'difficulty.entspannt.desc', lives: 99, energy: 120, damageMul: 0.6 },
    klassisch: { labelKey: 'difficulty.klassisch.label', descKey: 'difficulty.klassisch.desc', lives: 3,  energy: 100, damageMul: 1.0 },
    experte:   { labelKey: 'difficulty.experte.label',   descKey: 'difficulty.experte.desc',   lives: 2,  energy: 80,  damageMul: 1.5 },
  },
  defaultDifficulty: 'klassisch',

  // --- Phase 4+: Gegenstände ---
  // duration: Sekunden (0 = sofort/passiv), consumable: Verbrauch mit Anzahl.
  // labelKey/desc zeigen in die i18n-Tabellen; desc bleibt rein dokumentativ.
  items: {
    haftreifen:      { labelKey: 'item.haftreifen',       symbol: '◍', duration: 10, desc: 'Verbessert die Kontrolle auf Eis (10 s).' },
    schutzschild:    { labelKey: 'item.schutzschild',     symbol: '⛨', duration: 8,  desc: 'Schützt vor Gefahren (8 s).' },
    rammpanzerung:   { labelKey: 'item.rammpanzerung',    symbol: '⛊', duration: 6,  desc: 'Durchbricht beschädigte Wände (6 s).' },
    turbomodul:      { labelKey: 'item.turbomodul',       symbol: '»', duration: 6,  desc: 'Erhöht max. Geschwindigkeit (6 s).' },
    brueckenmodul:   { labelKey: 'item.brueckenmodul',    symbol: '▦', consumable: true, desc: 'Errichtet eine Bodenplatte über Abgrund.' },
    rettungssystem:  { labelKey: 'item.rettungssystem',   symbol: '✚', consumable: true, desc: 'Rettet während des Falles.' },
    sprengladung:    { labelKey: 'item.sprengladung',     symbol: '⁕', consumable: true, desc: 'Öffnet nach 2 s neue Wege.' },
    magnetstabilisator: { labelKey: 'item.magnetstabilisator', symbol: '≋', duration: 8, desc: 'Neutralisiert Magnetkräfte (8 s).' },
    scanner:         { labelKey: 'item.scanner',          symbol: '◉', passive: true, desc: 'Zeigt mehr auf der Levelkarte (M).' },
  },

  // Polarität (Phase 5)
  polarity: { cycleMs: 0, forceScale: 30.0, minDist: 40 },
  // forceScale: Multiplikator auf Magnet-Kraft (strength/dist * forceScale = px/s²).
  // 30 => strength 2000 in 2 Tiles Abstand ~= 470 px/s² (fühlbar, aber steuerbar;
  // Tastaturbeschleunigung liegt bei 2600 px/s²).

  // shop
  shop: { dwellTime: 0.9, repurchaseCooldown: 2.0, energyTradeCost: 30 },

  // Punkte
  score: { chip: 10, levelBonus: 500, key: 25 },
};

// Drei Steuerungsprofile, wie im Masterprompt gefordert.
export const PROFILES = {
  direkt: {
    labelKey: 'profile.direkt',
    values: { mass: 0.8, mouseSensitivity: 1.1, impulseScale: 3.2, rollingResistance: 3.2,
              braking: 1.6, maxSpeed: 900, restitution: 0.5 },
  },
  ausgewogen: {
    labelKey: 'profile.ausgewogen',
    values: { mass: 1.0, mouseSensitivity: 1.0, impulseScale: 3.0, rollingResistance: 2.4,
              braking: 1.2, maxSpeed: 950, restitution: 0.55 },
  },
  traeg: {
    labelKey: 'profile.traeg',
    values: { mass: 1.6, mouseSensitivity: 0.9, impulseScale: 2.6, rollingResistance: 1.6,
              braking: 0.7, maxSpeed: 1000, restitution: 0.65 },
  },
};

// --- themes (Phase 6): Farbpaletten pro Themenwelt ---
// label bleibt intern (Renderer nutzt ihn als Stabilisator für die
// prozedurale Deko); nameKey liefert den angezeigten Namen via i18n.
export const THEMES = {
  werkstatt: { label: 'Werkstatt', nameKey: 'theme.werkstatt',
    floor: '#3d4657', floorEdge: '#2f3747', floorHi: 'rgba(255,255,255,0.05)',
    wall: '#20242e', wallTop: '#39404f', wallHi: '#4a5264',
    ice: '#bfe3f2', iceEdge: '#8fc8de', void: '#07090f', accent: '#5aa2e8', glow: '#7fd0ff' },
  frost: { label: 'Frostkammer', nameKey: 'theme.frost',
    floor: '#3a4a5c', floorEdge: '#2c3a4a', floorHi: 'rgba(200,235,255,0.06)',
    wall: '#1d2733', wallTop: '#33465c', wallHi: '#48607c',
    ice: '#cfeafa', iceEdge: '#9cd0e8', void: '#060a12', accent: '#8fd8ff', glow: '#bfeaff' },
  wind: { label: 'Windkanal', nameKey: 'theme.wind',
    floor: '#4a4a3f', floorEdge: '#3a3a30', floorHi: 'rgba(255,240,200,0.05)',
    wall: '#26261e', wallTop: '#44443a', wallHi: '#5c5c4e',
    ice: '#cfe8d8', iceEdge: '#9cc8ae', void: '#0a0c07', accent: '#d8c878', glow: '#ffe9a0' },
  magnet: { label: 'Magnetwerk', nameKey: 'theme.magnet',
    floor: '#463a4e', floorEdge: '#352b3c', floorHi: 'rgba(230,190,255,0.05)',
    wall: '#241d2a', wallTop: '#3d3147', wallHi: '#544462',
    ice: '#e2cfe8', iceEdge: '#c0a0cc', void: '#0c0712', accent: '#c878e8', glow: '#e8a0ff' },
  garten: { label: 'Zerbrochener Garten', nameKey: 'theme.garten',
    floor: '#3c4a3a', floorEdge: '#2d3a2b', floorHi: 'rgba(210,255,190,0.05)',
    wall: '#1e281c', wallTop: '#35452f', wallHi: '#4a603f',
    ice: '#cfe8cf', iceEdge: '#9cc89c', void: '#070c06', accent: '#78d878', glow: '#a0ffb0' },
  kern: { label: 'Energiekern', nameKey: 'theme.kern',
    floor: '#4e463a', floorEdge: '#3c352b', floorHi: 'rgba(255,220,170,0.05)',
    wall: '#2a241d', wallTop: '#473d31', wallHi: '#625444',
    ice: '#e8dccf', iceEdge: '#ccb8a0', void: '#120c07', accent: '#e8a058', glow: '#ffc078' },
};

export const SAVE_KEY = 'orbitalMarble.save.v1';

// Level-Registry (Reihenfolge = Levelauswahl). Editor-Level werden dynamisch
// unter levels/custom/... geführt und sind hier nicht hinterlegt.
export const LEVEL_FILES = [
  'levels/level1.json',
  'levels/level2.json',
  'levels/level3.json',
  'levels/level4.json',
  'levels/level5.json',
  'levels/level6.json',
  'levels/level7.json',
  'levels/level8.json',
  'levels/level9.json',
  'levels/level10.json',
  'levels/level11.json',
  'levels/level12.json',
  'levels/level13.json',
  'levels/level14.json',
  'levels/level15.json',
  'levels/level16.json',
  'levels/level17.json',
  'levels/level18.json',
];
