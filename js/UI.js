// UI – HUD, alle Menüs, Levelkarte, Physik-Menü (F3), Entwicklermenü (F2),
// Toasts und Schadens-Feedback. Erzeugt sein DOM selbst (index.html bleibt klein).
import { PROFILES, CONFIG, LEVEL_FILES, THEMES } from './Config.js';
import { installApp, isInstalled } from './Pwa.js';
import { VERSION } from './Version.js';
import { fetchPreloaded, preloadedUrl } from './Preloader.js';

const SLIDERS = [
  { key: 'mouseSensitivity', label: 'Mausempfindlichkeit', min: 0.2, max: 3, step: 0.05 },
  { key: 'mass',             label: 'Masse',               min: 0.4, max: 3, step: 0.05 },
  { key: 'impulseScale',     label: 'Impulsstärke',        min: 0.5, max: 8, step: 0.1 },
  { key: 'rollingResistance',label: 'Rollwiderstand',      min: 0,   max: 6, step: 0.1 },
  { key: 'braking',          label: 'Bremswirkung',        min: 0,   max: 4, step: 0.1 },
  { key: 'maxSpeed',         label: 'Max. Geschwindigkeit',min: 300, max: 2000, step: 10 },
  { key: 'restitution',      label: 'Wandabprall',         min: 0,   max: 0.95, step: 0.05 },
  { key: 'wallFriction',     label: 'Wandreibung',         min: 0,   max: 0.5, step: 0.01 },
  { key: 'iceFriction',      label: 'Eisreibung',          min: 0.01,max: 1, step: 0.01, material: 'ice' },
];

const DEFAULT_PHYSICS = {
  mass: 1.0, mouseSensitivity: 1.0, impulseScale: 3.0, rollingResistance: 2.4,
  braking: 1.2, maxSpeed: 950, restitution: 0.55, wallFriction: 0.12,
};

// Animations-Overlay für das Menü-Bild (Koordinaten deckungsgleich mit
// assets/rollrift-cover.svg, viewBox 960x470): ein Leuchtpartikel läuft auf
// der Spur auf den Ball zu, der violette Pfad pulsiert, der Orbit-Ring dreht
// sich langsam und bei der Ankunft des Partikels pulsiert eine Energie-Welle
// am Ball. Bei "reduced motion" wird das Overlay gar nicht erst eingefügt.
const ORBIT_FX = `
<svg class="orbitFx" viewBox="0 0 960 470" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <filter id="orbitGlow" x="-100%" y="-100%" width="300%" height="300%">
      <feGaussianBlur stdDeviation="6"/>
    </filter>
    <path id="orbitTrail" d="M104 327C191 354 401 306 572 192"/>
  </defs>
  <g class="orbitPulse">
    <path d="m343 470 181-147-42-39 77-56-67-40m-30 282 136-129-43-42 85-70-92-64"
          fill="none" stroke="#c264ff" stroke-width="16" filter="url(#orbitGlow)"/>
    <path d="m311 470 185-150-40-37 79-55m-75 242 138-129-43-42 85-70-92-64"
          fill="none" stroke="#f0a8ff" stroke-width="3"/>
  </g>
  <circle class="orbitRing" cx="599" cy="182" r="150" fill="none"
          stroke="#a8b6ee" stroke-width="1.5" stroke-dasharray="3 10" opacity=".5"/>
  <circle cx="599" cy="182" r="90" fill="none" stroke="#c88cff" stroke-width="3" opacity="0">
    <animate attributeName="r" values="90;90;130" keyTimes="0;.7;1" dur="3.8s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;0;.5;0" keyTimes="0;.7;.78;1" dur="3.8s" repeatCount="indefinite"/>
  </circle>
  <g opacity="0">
    <animateMotion dur="3.8s" repeatCount="indefinite" calcMode="spline"
      keyPoints="0;.92;.92" keyTimes="0;.7;1" keySplines=".3 0 .25 1;0 0 1 1">
      <mpath href="#orbitTrail"/>
    </animateMotion>
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.07;.62;1" dur="3.8s" repeatCount="indefinite"/>
    <circle r="9" fill="#77eaff" opacity=".55" filter="url(#orbitGlow)"/>
    <circle r="3.2" fill="#eaffff"/>
  </g>
</svg>`;

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.append(e);
  return e;
}

function button(parent, label, fn, cls = '') {
  const b = el('button', 'menuBtn ' + cls, parent, label);
  b.addEventListener('click', fn);
  return b;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.toasts = [];
    this.levelPreviews = new Map();
    this.buildDom();
    this.buildPhysicsMenu();
  }

  // ---------------- DOM-Grundstruktur ----------------
  buildDom() {
    // HUD
    this.hud = el('div', 'hud hidden', document.body);
    this.hud.innerHTML = `
      <div class="hudTop">
        <div class="hudPanel hudIdentity">
          <span class="hudInsignia" aria-hidden="true">◈</span>
          <div><div class="hudLabel">Sektor</div><div id="hudLevel" class="hudLevel"></div></div>
        </div>
        <div class="hudPanel hudTelemetry">
          <div><div class="hudLabel">Zeit</div><div id="hudTime" class="hudTime"></div></div>
          <div><div class="hudLabel">Wertung</div><div id="hudScore" class="hudScore"></div></div>
        </div>
      </div>
      <div class="hudLower">
        <div class="hudBottom">
          <div class="hudPanel hudSystems">
            <div class="hudEnergyWrap">
              <div class="hudStatus"><span class="hudLabel">Energie</span><span id="hudLives" class="hudLives"></span></div>
              <div class="hudEnergyBar"><div id="hudEnergy" class="hudEnergyFill"></div></div>
            </div>
            <div id="hudChips" class="hudChips"></div>
            <div id="hudKeys" class="hudKeys"></div>
          </div>
          <div id="hudEffects" class="hudEffects"></div>
          <div class="hudPanel hudModules">
            <div id="hudInventory" class="hudInventory"></div>
            <div id="hudPolarity" class="hudPolarity"></div>
          </div>
        </div>
      </div>`;
    this.hudLevel = this.hud.querySelector('#hudLevel');
    this.hudTime = this.hud.querySelector('#hudTime');
    this.hudScore = this.hud.querySelector('#hudScore');
    this.hudEnergy = this.hud.querySelector('#hudEnergy');
    this.hudLives = this.hud.querySelector('#hudLives');
    this.hudKeys = this.hud.querySelector('#hudKeys');
    this.hudChips = this.hud.querySelector('#hudChips');
    this.hudInventory = this.hud.querySelector('#hudInventory');
    this.hudEffects = this.hud.querySelector('#hudEffects');
    this.hudPolarity = this.hud.querySelector('#hudPolarity');
    this.buildTouchControls(this.hud.querySelector('.hudLower'));

    // Bildschirm-Overlay (Menüs)
    this.screenRoot = el('div', 'screenRoot', document.body);
    this.screen = el('div', 'screen hidden', this.screenRoot);

    // Karte
    this.mapRoot = el('div', 'mapRoot hidden', document.body);
    el('div', 'mapKicker', this.mapRoot, 'Navigation / Sektorkarte');
    this.mapCanvas = el('canvas', 'mapCanvas', this.mapRoot);
    this.mapHint = el('div', 'mapHint', this.mapRoot);
    button(this.mapRoot, 'Zurück ins Spiel', () => this.game.toggleMap(), 'mapClose');
    window.addEventListener('resize', () => {
      if (this.game.appState === 'map') this.drawMap(this.game);
    });

    // Toasts
    this.toastRoot = el('div', 'toastRoot', document.body);

    // Schadens-Blitz
    this.damageFlash = el('div', 'damageFlash hidden', document.body);

    // Entwicklermenü
    this.devMenu = el('div', 'devMenu hidden', document.body);
    this.devStats = el('div', 'devStats', this.devMenu);
    const devBtns = el('div', 'devBtns', this.devMenu);
    button(devBtns, 'Unverwundbarkeit', () => this.game.toggleInvuln());
    button(devBtns, 'Zeitlupe', () => this.game.toggleSlowmo());
    button(devBtns, 'Einzelner Physikschritt', () => this.game.devStep());
    button(devBtns, 'Alle Gegenstände', () => this.game.devGiveAll());
    button(devBtns, 'Energie auffüllen', () => this.game.devRefill());
    button(devBtns, 'Zum Ziel teleportieren', () => this.game.devTeleportGoal());
    el('div', 'devHint', this.devMenu,
      'F2 schließt · Testfunktionen verhindern das Speichern von Bestzeiten');

    // Physik-Menü-Verdrahtung
    document.getElementById('pmClose').addEventListener('click', () => this.togglePhysicsMenu(false));
    document.getElementById('pmReset').addEventListener('click', () => this.resetSettings());
  }

  buildTouchControls(parent) {
    const root = this.touchControls = el('nav', 'touchControls hidden', parent);
    root.setAttribute('aria-label', 'Mobile Spielsteuerung');
    const shop = this.touchShop = el('div', 'touchShop hidden', root);
    this.touchOffer = el('span', null, shop);
    this.touchTrade = button(shop, `Für ${CONFIG.shop.energyTradeCost} Energie`, () => this.game.confirmTrade());
    const navigation = el('div', 'touchRow touchNav', root);
    this.touchTilt = button(navigation, 'Neigung an', () => {
      const { tilt } = this.game.input;
      if (tilt.enabled) tilt.disable();
      else tilt.enable();
    });
    this.touchTilt.setAttribute('aria-pressed', 'false');
    this.touchCalibrate = button(navigation, 'Kalibrieren', () => this.game.input.tilt.calibrate());
    button(navigation, 'Karte', () => this.game.toggleMap());
    button(navigation, 'Pause', () => this.game.pause());
    this.touchStatus = el('p', 'touchStatus', root);
    this.touchStatus.setAttribute('role', 'status');
    const actions = el('div', 'touchRow touchActions', root);
    this.touchPolarity = button(actions, 'Pol: neutral', () => this.game.cyclePolarity());
    this.touchCycle = button(actions, 'Inventar ↻', () => this.game.cycleItem(1));
    this.touchUse = button(actions, 'Benutzen', () => this.game.useSelectedItem());
  }

  updateTouchControls(game) {
    const active = game.input.isTouch;
    this.touchControls.classList.toggle('hidden', !active);
    if (!active) return;
    const { tilt } = game.input;
    const status = tilt.status;
    if (this._motionStatus !== status || this._tiltEnabled !== tilt.enabled) {
      this._motionStatus = status;
      this._tiltEnabled = tilt.enabled;
      const statusText = {
        off: 'Handy bequem halten und „Neigung an“ tippen. Wischen geht auch.',
        requesting: 'Sensorzugriff bestätigen.',
        waiting: 'Gerät kurz ruhig halten …',
        active: 'Leicht neigen zum Rollen. Bei Bedarf neu kalibrieren.',
        denied: 'Sensorzugriff verweigert. Auf dem Spielfeld wischen.',
        unavailable: 'Kein Sensorsignal. Auf dem Spielfeld wischen.',
      };
      this.touchStatus.textContent = statusText[status];
      this.touchTilt.textContent = tilt.enabled ? 'Neigung aus' : 'Neigung an';
      this.touchTilt.setAttribute('aria-pressed', String(tilt.enabled));
      this.touchTilt.disabled = status === 'requesting';
      this.touchCalibrate.disabled = !tilt.enabled;
    }
    const pol = game.state.polarity;
    const label = pol === 'pos' ? 'Pol: +' : pol === 'neg' ? 'Pol: −' : 'Pol: neutral';
    if (this.touchPolarity.textContent !== label) this.touchPolarity.textContent = label;
    this.touchCycle.disabled = !game.state.inventory.length;
    this.touchUse.disabled = !game.state.selectedItem();
  }

  // ---------------- Physik-Menü (F3) ----------------
  buildPhysicsMenu() {
    for (const def of SLIDERS) {
      const row = el('div', 'pmRow', document.getElementById('pmSliders'));
      const label = el('label', null, row);
      el('span', null, label, def.label);
      const val = el('span', 'pmVal', label);
      const input = el('input', null, row);
      input.type = 'range';
      input.min = def.min; input.max = def.max; input.step = def.step;
      input.value = this.getCurrent(def);
      const update = () => {
        const v = parseFloat(input.value);
        this.applySetting(def, v);
        val.textContent = this.fmt(def, v);
        this.game.saveManager.setSetting(this.settingKey(def), v);
        this.markProfile(null);
      };
      input.addEventListener('input', update);
      val.textContent = this.fmt(def, parseFloat(input.value));
      this.sliders = this.sliders || {};
      this.sliders[def.key + (def.material || '')] = { def, input, val };
    }
    const pmProfiles = document.getElementById('pmProfiles');
    for (const [id, profile] of Object.entries(PROFILES)) {
      const btn = el('button', null, pmProfiles, profile.label);
      btn.dataset.profile = id;
      btn.addEventListener('click', () => this.applyProfile(id));
    }
  }

  settingKey(def) { return def.material ? `mat_${def.material}_friction` : def.key; }
  getCurrent(def) {
    const saved = this.game.saveManager.settings[this.settingKey(def)];
    if (saved !== undefined) return saved;
    if (def.material) return this.game.cfg.materials[def.material].friction;
    return this.game.cfg.physics[def.key];
  }
  applySetting(def, v) {
    if (def.material) this.game.cfg.materials[def.material].friction = v;
    else this.game.cfg.physics[def.key] = v;
  }
  fmt(def, v) { return def.step >= 1 ? String(Math.round(v)) : v.toFixed(2); }

  applyProfile(id) {
    const profile = PROFILES[id];
    if (!profile) return;
    for (const def of SLIDERS) {
      if (def.material) continue;
      if (profile.values[def.key] !== undefined) {
        const s = this.sliders[def.key];
        s.input.value = profile.values[def.key];
        s.input.dispatchEvent(new Event('input'));
      }
    }
    this.markProfile(id);
  }

  markProfile(id) {
    for (const btn of document.getElementById('pmProfiles').children) {
      btn.classList.toggle('active', btn.dataset.profile === id);
    }
  }

  resetSettings() {
    for (const def of SLIDERS) {
      const v = def.material ? 0.05 : DEFAULT_PHYSICS[def.key];
      const s = this.sliders[def.key + (def.material || '')];
      s.input.value = v;
      s.input.dispatchEvent(new Event('input'));
    }
    this.markProfile(null);
  }

  togglePhysicsMenu(force) {
    const menu = document.getElementById('physicsMenu');
    const show = force !== undefined ? force : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !show);
    if (show) this.releaseMouse(); // Slider brauchen die freie Maus
    if (show && this.game.appState === 'playing') this.game.pause();
    return show;
  }

  toggleDevMenu(force) {
    const show = force !== undefined ? force : this.devMenu.classList.contains('hidden');
    this.devMenu.classList.toggle('hidden', !show);
    if (show) this.releaseMouse(); // Bedienelemente brauchen die freie Maus
    this.game.dev.show = show;
  }

  // ---------------- Menüs ----------------
  // Sobald ein Menü/Overlay angezeigt wird, muss die Maus automatisch
  // freigegeben werden (kein ESC-Druck durch den Spieler nötig).
  releaseMouse() {
    if (document.pointerLockElement) {
      // Marker: das Freigeben kam aus einem Menü/Overlay – das
      // darauffolgende Lock-Verlust-Ereignis darf kein Pause-Screen
      // auslösen (das Menü ist bereits der Zustand).
      this.game._suppressPauseOnce = true;
      try { document.exitPointerLock(); } catch { /* ignorieren */ }
    }
  }

  showScreen(name, buildFn) {
    this.releaseMouse();
    this.screen.innerHTML = '';
    this.screen.removeAttribute('aria-labelledby');
    this.screen.dataset.screen = name;
    this.screenRoot.dataset.screen = name;
    this.screen.classList.remove('hidden');
    this.screenRoot.classList.remove('hidden');
    buildFn(this.screen);
  }

  hideAllOverlays() {
    this.screen.classList.add('hidden');
    this.screenRoot.classList.add('hidden');
    this.mapRoot.classList.add('hidden');
    this.hud.classList.add('hidden');
  }

  buildMenus() { this.showMainMenu(); }

  showMainMenu() {
    this.game.appState = 'menu';
    this.showScreen('main', (s) => {
      const copy = el('div', 'heroCopy', s);
      el('div', 'heroKicker', copy, '◈  Retro-Arcade / Kugelphysik');
      const title = el('h1', 'title heroTitle', copy);
      const logo = el('img', 'heroLogo', title);
      logo.src = preloadedUrl('artwork/RollRift-Splash-Logo.png');
      logo.alt = 'Roll Rift';
      logo.width = 2304;
      logo.height = 1728;
      el('p', 'subtitle', copy, 'Setz die Kugel in Bewegung. Finde deinen Weg durch die verschiedene Sektoren oder gestalte deine eigenen Levels und teile sie mit Freunden');
      const menu = el('div', 'heroMenu', copy);
      button(menu, 'Neues Spiel', () => this.showDifficulty(), 'primaryBtn');
      if (this.game.hasSave()) button(menu, 'Fortsetzen', () => this.game.resumeSave());
      button(menu, 'Levelauswahl', () => this.showLevelSelect());
      button(menu, 'Leveleditor', () => this.game.openEditor());
      button(menu, 'Einstellungen', () => this.showSettings());
      const appRow = el('div', 'heroAppRow', menu);
      button(appRow, 'Statistik', () => this.showStats());
      const install = button(appRow, 'App installieren', async () => {
        install.disabled = true;
        installStatus.textContent = await installApp();
        updateInstallButton();
      });
      const installStatus = el('p', 'installStatus', menu);
      installStatus.setAttribute('role', 'status');
      function updateInstallButton() {
        const installed = isInstalled();
        install.disabled = installed;
        install.textContent = installed ? 'App installiert' : 'App installieren';
      }
      updateInstallButton();
      button(menu, 'Spielanleitung', () => this.showGuide(), 'guideBtn');

      const art = el('div', 'orbitArt', s);
      art.setAttribute('aria-hidden', 'true');
      // Cover als <img>, damit das Animations-Overlay (gleiches viewBox +
      // "slice"-Verhalten) pixelgenau auf der Zeichnung sitzt.
      const cover = el('img', 'orbitCover', art);
      cover.src = preloadedUrl('assets/rollrift-cover.svg');
      cover.alt = '';
      cover.width = 960;
      cover.height = 470;
      if (!this.game.renderer.reducedMotion.matches) {
        art.insertAdjacentHTML('beforeend', ORBIT_FX);
      }
      el('span', 'orbitReadout', art, 'WHILECOFFEE SOFTWARE & MEDIA');

      const footer = el('div', 'heroFooter', s);
      const hints = this.game.input.isTouch
        ? [['NEIGEN', 'Rollen'], ['POL', 'Polarität'], ['KARTE', 'Übersicht']]
        : [['MAUS / WASD', 'Rollen'], ['Q', 'Polarität'], ['M', 'Karte'], ['F3', 'Physik']];
      for (const [key, label] of hints) {
        const hint = el('span', null, footer);
        el('kbd', null, hint, key);
        hint.append(' ' + label);
      }
      el('span', 'heroVersion', footer, `J.Dürr 2026 · Version ${VERSION}`);
    });
    // Ab der ersten Nutzerinteraktion läuft im Menü das Chiptune-Grundthema
    if (this.game.appState === 'menu') this.game.audio.playMusicIfReady('menu');
  }

  showGuide() {
    this.showScreen('guide', (s) => {
      const header = el('header', 'guideHeader', s);
      const heading = el('h2', null, header, 'Spielanleitung');
      heading.id = 'guideTitle';
      s.setAttribute('aria-labelledby', 'guideTitle');
      el('p', 'guideIntro', header,
        'So steuerst du die Kugel, findest den Weg durch die Sektoren und nutzt die Mechaniken im Spiel.');

      const addSection = (title, paragraphs = []) => {
        const section = el('section', 'guideSection', s);
        el('h3', null, section, title);
        for (const text of paragraphs) el('p', null, section, text);
        return section;
      };
      const addObjectList = (section, entries) => {
        const list = el('dl', 'guideObjects', section);
        for (const [name, description] of entries) {
          el('dt', null, list, name);
          el('dd', null, list, description);
        }
      };

      addSection('Spielziel und Ressourcen', [
        'Steuere die Kugel durch die Sektoren und erreiche das Ziel. Start und Ziel sind im Level markiert; auf dem Boden rollst du, an Wänden prallst du ab und über Abgründe fällst du.',
        'Energie und Leben zeigen, wie lange du weitermachen kannst. Ein Checkpoint speichert deine Position und den aktuellen Objektzustand. Chips sind die Währung für den Shop; deine Bestzeit und der Fortschritt werden gespeichert.',
      ]);

      const controls = addSection('Steuerung', [
        'Die Steuerung richtet sich nach dem verwendeten Gerät. Die Bildschirmtasten erscheinen bei Touch-Steuerung automatisch im Spiel.',
      ]);
      const controlGrid = el('div', 'guideControlGrid', controls);
      const addControlPanel = (title, rows) => {
        const panel = el('section', 'guideControl', controlGrid);
        el('h4', null, panel, title);
        const list = el('dl', 'guideKeyList', panel);
        for (const [key, description] of rows) {
          el('dt', null, list, key);
          el('dd', null, list, description);
        }
      };
      addControlPanel('Maus', [
        ['Klick ins Feld', 'Fängt die Maus für die relative Steuerung. Ohne Pointer Lock kannst du stattdessen die linke Taste gedrückt halten und ziehen.'],
        ['Maus bewegen', 'Lenkt die Kugel in die Bewegungsrichtung. Die Empfindlichkeit lässt sich in den Physik-Einstellungen ändern.'],
        ['Linke Maustaste', 'Verwendet den ausgewählten Gegenstand, wenn die Maus bereits gefangen ist.'],
        ['Rechte Maustaste / Mausrad', 'Wechselt den ausgewählten Gegenstand im Inventar.'],
      ]);
      addControlPanel('Tastatur', [
        ['WASD / Pfeiltasten', 'Beschleunigt die Kugel nach oben, unten, links oder rechts.'],
        ['Q', 'Wechselt die Polarität: neutral → positiv (+) → negativ (−).'],
        ['1–9', 'Wählt einen Inventarplatz direkt.'],
        ['M', 'Öffnet oder schließt die Sektorkarte.'],
        ['P / Esc', 'Pausiert das Spiel beziehungsweise setzt es fort; in der Karte schließt sie sie.'],
        ['+ / −', 'Vergrößert beziehungsweise verkleinert die Ansicht.'],
        ['R', 'Startet das aktuelle Level neu.'],
        ['E', 'Bestätigt am Shop einen Energie-Tausch, wenn die Chips nicht ausreichen.'],
        ['F3', 'Öffnet die Physik-Einstellungen mit Profilen und Reglern und pausiert ein laufendes Spiel.'],
      ]);
      addControlPanel('Smartphone / Touch', [
        ['Auf dem Spielfeld wischen', 'Steuert die Kugel als Alternative zur Neigung in Wischrichtung.'],
        ['Neigung an / aus', 'Aktiviert die Lagesteuerung. Der Browser kann eine Sensor-Berechtigung verlangen.'],
        ['Kalibrieren', 'Setzt die aktuelle Haltung der Geräte als neutrale Position.'],
        ['Pol', 'Wechselt zwischen neutral, positiv und negativ.'],
        ['Inventar ↻ / Benutzen', 'Wechselt den Gegenstand beziehungsweise wendet ihn an.'],
        ['Karte / Pause', 'Öffnet die Übersicht oder pausiert das Spiel.'],
      ]);

      const paths = addSection('Wege, Schalter und Transporte', [
        'Viele Objekte lassen sich über Schalter oder Druckplatten aufeinander abstimmen. Die Zielaktion ist im Level beziehungsweise im Editor festgelegt.',
      ]);
      addObjectList(paths, [
        ['Tür', 'Blockiert den Weg. Ein passender farbiger Schlüssel oder ein auslösendes Objekt öffnet sie.'],
        ['Polaritätsschloss', 'Öffnet nur mit der vorgegebenen Polarität: positiv (+) oder negativ (−).'],
        ['Schalter', 'Feuert bei Kontakt seine Ziele. Je nach Modus einmalig, zeitlich begrenzt oder automatisch im Intervall.'],
        ['Druckplatte', 'Wird durch die Kugel oder eine Kiste betätigt. Hold löst bei Betreten aus und kehrt die Aktion beim Verlassen um; weitere Modi feuern beim ersten Betreten.'],
        ['Brücke', 'Fährt aus oder ein und schafft beziehungsweise entfernt einen begehbaren Übergang.'],
        ['Bewegliche Plattform', 'Bewegt sich entlang eines Pfads und transportiert die Kugel mit.'],
        ['Teleporter', 'Objekte mit demselben Netzwerk-Namen bilden ein Paar und verbinden zwei Orte.'],
        ['Röhre', 'Fährt die Kugel entlang eines vorgegebenen Pfads durch die Röhre.'],
        ['Ein-Weg-Durchgang', 'Lässt die Kugel nur in der eingestellten Richtung passieren.'],
      ]);

      const forces = addSection('Kräfte, Untergrund und zerstörbare Objekte', [
        'Magnetfelder und äußere Kräfte können die Bewegung verändern. Achte auf die Polarität und auf den jeweiligen Wirkungsbereich.',
      ]);
      addObjectList(forces, [
        ['Magnet', 'Pull zieht und Push stößt ab; beide beeinflussen auch Kisten und Metallkugeln. Ein Magnetfeld reagiert nur auf die Kugelpolarität: ungleich zieht an, gleich stößt ab, neutral erzeugt keine Kraft.'],
        ['Lüfter', 'Erzeugt Windkraft in Richtung und Reichweite des Lüfters.'],
        ['Förderband', 'Zieht oder schiebt die Kugel auf seiner Fläche; ein Schalter kann die Richtung umkehren.'],
        ['Eis', 'Geeignete Kacheln haben sehr wenig Reibung. Der Haftreifen verbessert die Kontrolle vorübergehend.'],
        ['Brüchiger Boden', 'Bricht nach der vorgegebenen Zahl von Kontakten und entfernt so den Weg.'],
        ['Zerstörbare Wand', 'Kann mit Rammpanzerung bei starkem Aufprall oder mit einer Sprengladung entfernt werden.'],
        ['Sprengladung', 'Zündet nach Countdown und zerstört zerstörbare Objekte in Reichweite. Im Editor startet eine Ladung bei Annäherung.'],
        ['Kiste', 'Eine schiebbare Kiste kann Schalter und Druckplatten betätigen und wird von Pull-/Push-Magneten beeinflusst.'],
        ['Metallkugel', 'Ein zusätzlicher Körper für Magnete und Schiebevorgänge; er kann mit der eigenen Kugel kollidieren.'],
      ]);

      const collectibles = addSection('Sammelobjekte, Shop und Gefahren', []);
      addObjectList(collectibles, [
        ['Schlüssel', 'Farbig einsammeln; er öffnet eine Tür mit derselben Farbe.'],
        ['Chip', 'Erhöht Chips und Punkte und dient als Währung im Shop.'],
        ['Energie-Kugel', 'Füllt Energie auf, ohne den aktuellen Fortschritt zu verwerfen.'],
        ['Checkpoint', 'Speichert Position, Objektzustand und Spielstand für eine spätere Wiederaufnahme.'],
        ['Shop', 'Bleib etwa eine Sekunde im Bereich, um den angebotenen Gegenstand automatisch mit Chips zu kaufen. Reichen Chips nicht, kann E oder der Touch-Shop-Button einen Tausch gegen 30 Energie bestätigen.'],
        ['Stacheln', 'Verursachen beim Rollen Schaden.'],
        ['Säure', 'Verursacht Schaden über die Zeit, solange du dich darin bewegst.'],
        ['Barriere', 'Ist sie aktiv, verursacht sie Schaden; im geöffneten Zustand ist der Durchgang frei.'],
        ['Abgrund', 'Fällt die Kugel in einen freien Bereich, endet der Versuch und sie wird zum letzten Checkpoint zurückgesetzt.'],
      ]);

      const items = addSection('Gegenstände und Polarität', [
        'Wähle einen Gegenstand im Inventar aus und verwende ihn mit der linken Maustaste, der Taste 1–9 für die Auswahl oder dem Touch-Button „Benutzen“. Zeitliche Effekte und Restdauer erscheinen im HUD.',
      ]);
      addObjectList(items, [
        ['Haftreifen', 'Verbessert die Kontrolle auf Eis für 10 Sekunden.'],
        ['Schutzschild', 'Schützt für 8 Sekunden vor Gefahren.'],
        ['Rammpanzerung', 'Durchbricht zerstörbare Wände für 6 Sekunden bei starkem Aufprall.'],
        ['Turbomodul', 'Erhöht die maximale Geschwindigkeit für 6 Sekunden.'],
        ['Brückenmodul', 'Errichtet auf einer geeigneten Stelle eine Bodenplatte über einen Abgrund.'],
        ['Rettungssystem', 'Kann während des Fallens eingesetzt werden und bringt die Kugel auf den letzten sicheren Boden.'],
        ['Sprengladung', 'Platziert eine Ladung mit zwei Sekunden Countdown.'],
        ['Magnetstabilisator', 'Neutralisiert Magnetkräfte für 8 Sekunden.'],
        ['Scanner', 'Zeigt auf der Levelkarte automatisch den vollständigen Kachelplan und wichtige Marker.'],
        ['Polarität', 'Q oder der Touch-Button „Pol“ schaltet neutral → + → −. Magnetfelder und Polaritätsschlösser reagieren darauf.'],
      ]);

      button(el('div', 'guideBack', s), 'Zurück zum Hauptmenü', () => this.showMainMenu());
    });
  }

  showDifficulty() {
    this.showScreen('diff', (s) => {
      el('h2', null, s, 'Schwierigkeitsgrad wählen');

      // Auswahlliste mit kurzen Begriffen
      const list = el('div', 'diffList', s);
      list.setAttribute('role', 'radiogroup');
      list.setAttribute('aria-label', 'Schwierigkeitsgrad');
      for (const [id, d] of Object.entries(CONFIG.difficulties)) {
        const opt = el('label', 'diffOption', list);
        const input = el('input', null, opt);
        input.type = 'radio';
        input.name = 'difficulty';
        input.value = id;
        el('span', 'diffName', opt, d.label);
      }

      // Beschreibungstext des ausgewählten Eintrags
      const desc = el('p', 'diffDesc', s);
      desc.setAttribute('role', 'status');

      // Zuletzt gewählt oder Standard vorauswählen
      const saved = this.game.saveManager.settings.difficulty;
      const initial = CONFIG.difficulties[saved] ? saved : CONFIG.defaultDifficulty;
      let selected = initial;
      const showDesc = (id) => { desc.textContent = CONFIG.difficulties[id].desc; };
      list.addEventListener('change', (e) => { selected = e.target.value; showDesc(selected); });
      list.querySelector(`input[value="${initial}"]`).checked = true;
      showDesc(initial);

      // Zwei Buttons nebeneinander
      const actions = el('div', 'diffActions', s);
      button(actions, 'Zurück', () => this.showMainMenu());
      button(actions, 'Spiel starten', () => this.game.startNewGame(selected), 'primaryBtn');
    });
  }

  showLevelSelect() {
    this.showScreen('levels', (s) => {
      el('h2', null, s, 'Levelauswahl');
      const grid = el('div', 'levelGrid', s);
      const unlocked = this.game.unlockedCount();
      LEVEL_FILES.forEach((file, i) => {
        const card = el('button', 'levelCard', grid);
        card.disabled = i >= unlocked;
        const top = el('span', 'lcTop', card);
        el('span', 'lcNum', top, String(i + 1).padStart(2, '0'));
        const status = el('span', 'lcStatus', top, card.disabled ? 'Gesperrt' : 'Bereit ↗');
        const name = el('span', 'lcName', card, `Level ${i + 1}`);
        const best = this.game.saveManager.bestTimes[this.levelIdOf(i)];
        el('span', 'lcBest', card, best ? `Bestzeit · ${best.toFixed(1)} s` : '');
        card.addEventListener('click', () => this.game.startLevel(i));
        if (!this.levelPreviews.has(file)) {
          this.levelPreviews.set(file, fetchPreloaded(file)
            .then((r) => r.ok ? r.json() : null)
            .catch(() => null));
        }
        this.levelPreviews.get(file).then((level) => {
          if (!level || !card.isConnected) return;
          name.textContent = level.name;
          const theme = THEMES[level.theme] || THEMES.werkstatt;
          card.style.setProperty('--level-accent', theme.glow);
          if (!card.disabled) status.title = theme.label;
        });
      });
      button(el('div', 'menuCol', s), 'Zurück', () => this.showMainMenu());
    });
  }

  levelIdOf(i) { return 'level' + (i + 1); }

  showSettings() {
    this.showScreen('settings', (s) => {
      el('h2', null, s, 'Einstellungen');
      const row = (label, min, max, step, value, fn) => {
        const r = el('div', 'setRow', s);
        el('label', null, r, label);
        const input = el('input', null, r);
        input.type = 'range'; input.min = min; input.max = max; input.step = step;
        input.value = value;
        const val = el('span', 'pmVal', r, Number(value).toFixed(2));
        input.addEventListener('input', () => {
          const v = parseFloat(input.value);
          fn(v); val.textContent = v.toFixed(2);
        });
      };
      row('Musik-Lautstärke', 0, 1, 0.05, this.game.audio.musicVolume,
        (v) => { this.game.audio.setMusicVolume(v); this.game.saveManager.setSetting('musicVolume', v); });
      row('Effekt-Lautstärke', 0, 1, 0.05, this.game.audio.sfxVolume,
        (v) => { this.game.audio.setSfxVolume(v); this.game.saveManager.setSetting('sfxVolume', v); });
      row('Zoom', 0.5, 2, 0.05, this.game.camera.zoom,
        (v) => { this.game.camera.zoom = v; });
      const io = el('div', 'ioRow', s);
      button(io, 'Spielstand exportieren', () => this.game.exportSave());
      const file = el('input', null, io);
      file.type = 'file'; file.accept = '.json';
      file.addEventListener('change', () => {
        if (file.files[0]) this.game.importSave(file.files[0])
          .then(() => this.toast('Spielstand importiert'))
          .catch((e) => this.toast('Import fehlgeschlagen: ' + e.message));
      });
      button(el('div', 'menuCol', s), 'Zurück', () => this.showMainMenu());
    });
  }

  showStats() {
    this.showScreen('stats', (s) => {
      el('h2', null, s, 'Statistik');
      const g = this.game;
      el('p', null, s, `Gespielte Zeit: ${Math.floor(g.state.playTime / 60)}:${String(Math.floor(g.state.playTime % 60)).padStart(2, '0')}`);
      el('p', null, s, `Tode gesamt: ${g.state.deaths}`);
      const list = el('div', 'bestList', s);
      for (const [id, t] of Object.entries(g.saveManager.bestTimes)) {
        el('div', null, list, `${id}: ${t.toFixed(1)} s`);
      }
      if (!Object.keys(g.saveManager.bestTimes).length) el('div', null, list, 'Noch keine Bestzeiten.');
      button(el('div', 'menuCol', s), 'Zurück', () => this.showMainMenu());
    });
  }

  showPause() {
    this.showScreen('pause', (s) => {
      el('h2', null, s, 'Pause');
      const menu = el('div', 'menuCol', s);
      button(menu, 'Weiterspielen', () => this.game.resume());
      if (this.game.fromEditor) {
        button(menu, 'Zurück zum Editor', () => this.game.returnToEditor());
      } else {
        button(menu, 'Level neu starten', () => { this.game.restartLevel(); this.game.input.requestPointerLock(); });
        button(menu, 'Levelauswahl', () => this.showLevelSelect());
        button(menu, 'Hauptmenü', () => this.showMainMenu());
      }
      this.hud.classList.add('hidden');
    });
  }

  showGameOver() {
    const g = this.game;
    this.showScreen('gameover', (s) => {
      el('h2', null, s, 'Spiel beendet');
      el('p', null, s, `Erreichte Zeit: ${g.levelTime.toFixed(1)} s · Punkte: ${g.state.score}`);
      const menu = el('div', 'menuCol', s);
      if (g.fromEditor) {
        button(menu, 'Zurück zum Editor', () => g.returnToEditor());
        return;
      }
      button(menu, 'Level erneut versuchen', () => {
        g.state.lives = CONFIG.difficulties[g.state.difficulty].lives;
        g.restartLevel();
        g.input.requestPointerLock();
      });
      button(menu, 'Hauptmenü', () => this.showMainMenu());
    });
  }

  showLevelDone(g, isBest) {
    this.showScreen('leveldone', (s) => {
      el('h2', null, s, 'Level abgeschlossen!');
      el('p', null, s, `Zeit: ${g.levelTime.toFixed(1)} s${isBest ? ' · Neue Bestzeit!' : ''}`);
      el('p', null, s, `Punkte: ${g.state.score} · Chips: ${g.state.chips}`);
      const menu = el('div', 'menuCol', s);
      if (g.fromEditor) {
        button(menu, 'Zurück zum Editor', () => g.returnToEditor());
        return;
      }
      if (g.levelIndex + 1 < LEVEL_FILES.length && g.levelIndex + 2 <= g.unlockedCount()) {
        button(menu, 'Nächstes Level', () => { g.startLevel(g.levelIndex + 1); g.input.requestPointerLock(); });
      }
      button(menu, 'Levelauswahl', () => this.showLevelSelect());
      button(menu, 'Hauptmenü', () => this.showMainMenu());
    });
  }

  // ---------------- Levelkarte (M) ----------------
  showMap(game) {
    this.releaseMouse();
    this.mapHint.textContent = game.input.isTouch
      ? 'Erkundete Bereiche · Scanner (◉) zeigt mehr'
      : 'Erkundete Bereiche · M oder Esc schließt · Scanner (◉) zeigt mehr';
    this.mapRoot.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.drawMap(game);
  }

  drawMap(game) {
    const c = this.mapCanvas;
    const world = game.world;
    const theme = THEMES[world.level.theme] || THEMES.werkstatt;
    const scale = Math.max(.5, Math.min(
      (window.innerWidth - 80) / world.width,
      (window.innerHeight - 132) / world.height));
    c.width = world.width * scale;
    c.height = world.height * scale;
    const ctx = c.getContext('2d');
    ctx.fillStyle = theme.void;
    ctx.fillRect(0, 0, c.width, c.height);

    const explored = game.explored;
    const scanner = game.state.scanner;

    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        const known = scanner || explored.has(tx + ',' + ty);
        if (!known) continue;
        const tile = world.tileAt(tx, ty);
        let color = null;
        if (tile === '#') color = theme.wall;
        else if (tile === 'i') color = theme.iceEdge;
        else if (tile === 'b') color = '#5a6478';
        else if (tile === 'x') color = '#8a7a5a';
        else if ('.SZ'.includes(tile)) color = theme.floor;
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(tx * scale, ty * scale, Math.ceil(scale), Math.ceil(scale));
        }
      }
    }

    // Marker: Checkpoints, Shops, Ziel, Schlüssel – nur bekannte oder mit Scanner
    const drawMarker = (x, y, color) => {
      const tx = Math.floor(x), ty = Math.floor(y);
      if (!scanner && !explored.has(tx + ',' + ty)) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x * scale + scale / 2, y * scale + scale / 2, Math.max(3, scale * 0.3), 0, Math.PI * 2);
      ctx.fill();
    };
    for (const o of world.objects.objects) {
      if (o.type === 'checkpoint') drawMarker(o.spec.x, o.spec.y, '#7fe8a0');
      if (o.type === 'shop') drawMarker(o.spec.x, o.spec.y, '#ffd27f');
      if (o.type === 'key' && !o.dyn.taken) drawMarker(o.spec.x, o.spec.y, '#ff8f8f');
      if (o.type === 'door') drawMarker(o.spec.x, o.spec.y, '#c878e8');
    }
    if (world.goal && (scanner || explored.has(Math.floor(world.goal.x) + ',' + Math.floor(world.goal.y)))) {
      drawMarker(world.goal.x - 0.5, world.goal.y - 0.5, '#7fe8ff');
    }

    // Aktuelle Position
    const b = game.player.body;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = theme.glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x / 64 * scale, b.y / 64 * scale, Math.max(3, scale * 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // ---------------- HUD ----------------
  updateHudLevel(name) {
    this.hudLevel.textContent = name;
    const theme = THEMES[this.game.world.level?.theme] || THEMES.werkstatt;
    this.hud.style.setProperty('--level-accent', theme.glow);
  }

  updateHud(game) {
    if (game.appState !== 'playing') {
      this.hud.classList.add('hidden');
      this._shopHint?.classList.add('hidden');
      return;
    }
    this.hud.classList.remove('hidden');
    const st = game.state;
    const m = Math.floor(game.levelTime / 60), s = Math.floor(game.levelTime % 60);
    this.hudTime.textContent = `${m}:${String(s).padStart(2, '0')}`;
    this.hudScore.textContent = String(st.score);
    this.hudEnergy.style.width = (st.energy / st.maxEnergy * 100) + '%';
    this.hudEnergy.classList.toggle('low', st.energy < st.maxEnergy * 0.25);
    this.hudLives.textContent = st.difficulty === 'entspannt' ? '∞' : '♥'.repeat(Math.max(0, st.lives));
    this.hudChips.textContent = `⬡ ${st.chips}`;

    // Schlüssel
    this.hudKeys.textContent = [...st.keys].map(([color, count]) => {
      const icon = ({ red: '🔴', blue: '🔵', green: '🟢' })[color] || '⚿';
      return count > 1 ? `${icon}×${count}` : icon;
    }).join(' ');

    // Inventar
    const inventory = st.inventory.map(({ item, count }) => `${item}:${count}`).join(',');
    if (this._inventory !== inventory || this._invSel !== st.selected) {
      this.hudInventory.innerHTML = '';
      st.inventory.forEach((e, i) => {
        const def = CONFIG.items[e.item];
        const slot = el('div', 'invSlot' + (i === st.selected ? ' selected' : ''), this.hudInventory);
        slot.title = def.label;
        el('span', 'invSym', slot, def.symbol);
        if (e.count > 1) el('span', 'invCount', slot, '×' + e.count);
        el('span', 'invNum', slot, String(i + 1));
      });
      this._inventory = inventory;
      this._invSel = st.selected;
    }

    // Aktive Fähigkeiten mit Restzeit
    const effects = Object.entries(st.effects).map(([item, t]) => `${CONFIG.items[item].symbol} ${t.toFixed(1)} s`);
    const effectText = effects.join('|');
    if (effectText !== this._effectText) {
      this._effectText = effectText;
      this.hudEffects.innerHTML = '';
      for (const text of effects) el('span', 'effectChip', this.hudEffects, text);
    }

    // Polarität
    const pol = st.polarity;
    this.hudPolarity.textContent = (game.input.isTouch ? '' : 'Q · ') +
      (pol === 'pos' ? 'Positiv +' : pol === 'neg' ? 'Negativ −' : 'Neutral');
    this.hudPolarity.className = 'hudPolarity ' + pol;

    // Shop-Hinweis
    this.updateTouchControls(game);
    this.updateShopHint(game);

    // Entwickler-Anzeige
    if (game.dev.show) this.updateDev(game);
  }

  updateShopHint(game) {
    const st = game.state;
    const cost = game.cfg.shop.energyTradeCost;
    const touch = game.input.isTouch;
    let hint = null;
    let canTrade = false;
    for (const o of game.world.objects.objects) {
      if (o.type !== 'shop') continue;
      const r = o.dyn.rect;
      const b = game.player.body;
      if (b.x >= r.x - 40 && b.x <= r.x + r.w + 40 && b.y >= r.y - 40 && b.y <= r.y + r.h + 40) {
        const offer = o.dyn.items[o.dyn.bought % o.dyn.items.length];
        if (!offer) break;
        const def = CONFIG.items[offer.item];
        const afford = st.chips >= offer.price;
        const inside = b.x >= r.x && b.x <= r.x + r.w && b.y >= r.y && b.y <= r.y + r.h;
        canTrade = !afford && inside && st.energy > cost &&
          o.dyn.cooldown <= 0 && o.dyn.dwell >= game.cfg.shop.dwellTime;
        hint = `${def.label}: ${offer.price} ⬡ – zum Kauf kurz im Shop bleiben` +
          (afford || touch ? '' : ` (oder E: für ${cost} Energie)`);
        break;
      }
    }
    this.touchShop.classList.toggle('hidden', !touch || !hint);
    if (touch && hint) {
      if (this.touchOffer.textContent !== hint) this.touchOffer.textContent = hint;
      this.touchTrade.disabled = !canTrade;
    }
    if (hint && !touch) {
      if (!this._shopHint) {
        this._shopHint = el('div', 'shopHint', document.body);
      }
      this._shopHint.textContent = hint;
      this._shopHint.classList.remove('hidden');
    } else if (this._shopHint) {
      this._shopHint.classList.add('hidden');
    }
  }

  updateDev(game) {
    const b = game.player.body;
    const forces = game.world.objects.getForces(b.x, b.y, game.state.polarity, false);
    this.devStats.innerHTML = `
      FPS: ${game._fps ? game._fps.toFixed(0) : '?'}<br>
      Position: ${b.x.toFixed(0)}, ${b.y.toFixed(0)}<br>
      Geschwindigkeit: ${b.speed.toFixed(0)} px/s<br>
      Vektor: ${b.vx.toFixed(0)}, ${b.vy.toFixed(0)}<br>
      Externe Kräfte: ${forces.ax.toFixed(0)}, ${forces.ay.toFixed(0)}<br>
      Material: ${game.world.materialAt(b.x, b.y) === game.cfg.materials.ice ? 'Eis' : 'Boden'}<br>
      Tile: ${Math.floor(b.x / 64)}, ${Math.floor(b.y / 64)}<br>
      Objekte: ${game.world.objects.objects.length}<br>
      Physikzeit: ${game.physicsMs.toFixed(2)} ms<br>
      Unverwundbar: ${game.dev.invuln ? 'AN' : 'aus'} · Zeitlupe: ${game.dev.slowmo ? 'AN' : 'aus'}`;
  }

  // ---------------- Feedback ----------------
  toast(msg) {
    const t = el('div', 'toast', this.toastRoot, msg);
    setTimeout(() => t.classList.add('fade'), 1800);
    setTimeout(() => t.remove(), 2400);
  }

  flashDamage() {
    this.damageFlash.classList.remove('hidden');
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => this.damageFlash.classList.add('hidden'), 180);
  }
}
