// UI – HUD, alle Menüs, Levelkarte, Physik-Menü (F3), Entwicklermenü (F2),
// Toasts und Schadens-Feedback. Erzeugt sein DOM selbst (index.html bleibt klein).
import { PROFILES, CONFIG, LEVEL_FILES, THEMES, campaignId } from './Config.js';
import { installApp, isInstalled, offlineStatus } from './Pwa.js';
import { VERSION } from './Version.js';
import { fetchPreloaded } from './Preloader.js';
import { t, levelName, currentLanguage } from './i18n.js';
import { makeHighscoreImage, HIGHSCORE_FILENAME } from './HighscoreImage.js';

const KEY_COLORS = ['red', 'blue', 'green'];

const SLIDERS = [
  { key: 'mouseSensitivity', labelKey: 'physics.mouseSensitivity', min: 0.2, max: 3, step: 0.05 },
  { key: 'mass',             labelKey: 'physics.mass',             min: 0.4, max: 3, step: 0.05 },
  { key: 'impulseScale',     labelKey: 'physics.impulseScale',     min: 0.5, max: 8, step: 0.1 },
  { key: 'rollingResistance',labelKey: 'physics.rollingResistance',min: 0,   max: 6, step: 0.1 },
  { key: 'braking',          labelKey: 'physics.braking',          min: 0,   max: 4, step: 0.1 },
  { key: 'maxSpeed',         labelKey: 'physics.maxSpeed',         min: 300, max: 2000, step: 10 },
  { key: 'restitution',      labelKey: 'physics.restitution',      min: 0,   max: 0.95, step: 0.05 },
  { key: 'wallFriction',     labelKey: 'physics.wallFriction',     min: 0,   max: 0.5, step: 0.01 },
  { key: 'iceFriction',      labelKey: 'physics.iceFriction',      min: 0.01,max: 1, step: 0.01, material: 'ice' },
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

function updateText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function button(parent, label, fn, cls = '') {
  const b = el('button', 'menuBtn ' + cls, parent, label);
  b.addEventListener('click', fn);
  return b;
}

const RESULT_ICONS = {
  time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6m3 4 2-2"/>',
  score: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  chips: '<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  deaths: '<path d="M4 13a8 8 0 1 1 16 0c0 3-2 4-4 4v4H8v-4c-2 0-4-1-4-4Z"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>',
};

function resultMetric(parent, icon, label, value) {
  const metric = el('div', `resultMetric resultMetric--${icon}`, parent);
  const heading = el('dt', 'resultMetricLabel', metric);
  const symbol = el('span', 'resultMetricIcon', heading);
  symbol.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RESULT_ICONS[icon]}</svg>`;
  heading.append(label);
  el('dd', 'resultMetricValue', metric, value);
}

function resultHero(screen, kicker, title) {
  const hero = el('header', 'resultHero', screen);
  el('div', 'heroKicker', hero, kicker);
  const heading = el('h2', null, hero, title);
  heading.tabIndex = -1;
  screen.scrollTop = 0;
  heading.focus({ preventScroll: true });
  return hero;
}

function resultTime(seconds) {
  return `${seconds.toLocaleString(currentLanguage(), {
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  })} s`;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.toasts = [];
    this.levelPreviews = new Map();
    this.buildDom();
    this.buildPhysicsMenu();
    window.addEventListener('rollrift-offline-status', () => {
      const readout = this.screen.querySelector('.offlineStatus');
      if (readout) readout.textContent = offlineStatus();
    });
  }

  // ---------------- DOM-Grundstruktur ----------------
  buildDom() {
    // HUD
    this.hud = el('div', 'hud hidden', document.body);
    this.hud.innerHTML = `
      <div class="hudTop">
        <div class="hudPanel hudIdentity">
          <span class="hudInsignia" aria-hidden="true">◈</span>
          <div><div class="hudLabel" data-i18n="hud.sector">Sector</div><div id="hudLevel" class="hudLevel"></div></div>
        </div>
        <div class="hudPanel hudTelemetry">
          <div><div class="hudLabel" data-i18n="hud.time">Time</div><div id="hudTime" class="hudTime"></div></div>
          <div><div class="hudLabel" data-i18n="hud.score">Score</div><div id="hudScore" class="hudScore"></div></div>
        </div>
      </div>
      <div class="hudLower">
        <div class="hudBottom">
          <div class="hudPanel hudSystems">
            <div class="hudEnergyWrap">
              <div class="hudStatus"><span class="hudLabel" data-i18n="hud.energy">Energy</span><span id="hudLives" class="hudLives"></span></div>
              <div class="hudEnergyBar"><div id="hudEnergy" class="hudEnergyFill"></div></div>
            </div>
            <div id="hudChips" class="hudChips"></div>
            <div class="hudKeyRack" role="group" aria-labelledby="hudKeysLabel">
              <div id="hudKeysLabel" class="hudLabel" data-i18n="hud.keys">Keys</div>
              <div id="hudKeys" class="hudKeys"></div>
            </div>
          </div>
          <div id="hudEffects" class="hudEffects"></div>
          <div class="hudPanel hudModules">
            <div id="hudInventory" class="hudInventory"></div>
            <div id="hudPolarity" class="hudPolarity">
              <span id="hudPolarityLabel"></span>
              <span id="hudPolarityTimer" class="hudPolarityTimer" role="timer" hidden></span>
            </div>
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
    this.hudPolarityLabel = this.hud.querySelector('#hudPolarityLabel');
    this.hudPolarityTimer = this.hud.querySelector('#hudPolarityTimer');
    this.buildTouchControls(this.hud.querySelector('.hudLower'));

    // Bildschirm-Overlay (Menüs)
    this.screenRoot = el('div', 'screenRoot', document.body);
    this.screen = el('div', 'screen hidden', this.screenRoot);

    // Karte
    this.mapRoot = el('div', 'mapRoot hidden', document.body);
    el('div', 'mapKicker', this.mapRoot, t('map.kicker')).dataset.i18n = 'map.kicker';
    this.mapCanvas = el('canvas', 'mapCanvas', this.mapRoot);
    this.mapHint = el('div', 'mapHint', this.mapRoot);
    const mapBack = button(this.mapRoot, t('map.back'), () => this.game.toggleMap(), 'mapClose');
    mapBack.dataset.i18n = 'map.back';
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
    const devButton = (labelKey, fn) => {
      const b = button(devBtns, t(labelKey), fn);
      b.dataset.i18n = labelKey;
      return b;
    };
    devButton('dev.invuln', () => this.game.toggleInvuln());
    devButton('dev.slowmo', () => this.game.toggleSlowmo());
    devButton('dev.step', () => this.game.devStep());
    devButton('dev.allItems', () => this.game.devGiveAll());
    devButton('dev.refill', () => this.game.devRefill());
    devButton('dev.teleport', () => this.game.devTeleportGoal());
    const devHint = el('div', 'devHint', this.devMenu, t('dev.hint'));
    devHint.dataset.i18n = 'dev.hint';

    // Physik-Menü-Verdrahtung
    document.getElementById('pmClose').addEventListener('click', () => this.togglePhysicsMenu(false));
    document.getElementById('pmReset').addEventListener('click', () => this.resetSettings());
  }

  buildTouchControls(parent) {
    const root = this.touchControls = el('nav', 'touchControls hidden', parent);
    root.setAttribute('aria-label', t('touch.aria'));
    root.dataset.i18nAria = 'touch.aria';
    const shop = this.touchShop = el('div', 'touchShop hidden', root);
    this.touchOffer = el('span', null, shop);
    this.touchTrade = button(shop, t('touch.trade', { cost: CONFIG.shop.energyTradeCost }), () => this.game.confirmTrade());
    const navigation = el('div', 'touchRow touchNav', root);
    this.touchTilt = button(navigation, t('touch.tiltOn'), () => {
      const { tilt } = this.game.input;
      if (tilt.enabled) tilt.disable();
      else tilt.enable();
    });
    this.touchTilt.setAttribute('aria-pressed', 'false');
    this.touchCalibrate = button(navigation, t('touch.calibrate'), () => this.game.input.tilt.calibrate());
    this.touchCalibrate.dataset.i18n = 'touch.calibrate';
    const mapBtn = button(navigation, t('touch.map'), () => this.game.toggleMap());
    mapBtn.dataset.i18n = 'touch.map';
    const pauseBtn = button(navigation, t('touch.pause'), () => this.game.pause());
    pauseBtn.dataset.i18n = 'touch.pause';
    this.touchStatus = el('p', 'touchStatus', root);
    this.touchStatus.setAttribute('role', 'status');
    const actions = el('div', 'touchRow touchActions', root);
    this.touchPolarity = button(actions, t('touch.polNeutral'), () => this.game.cyclePolarity());
    this.touchCycle = button(actions, t('touch.inventory'), () => this.game.cycleItem(1));
    this.touchCycle.dataset.i18n = 'touch.inventory';
    this.touchUse = button(actions, t('touch.use'), () => this.game.useSelectedItem());
    this.touchUse.dataset.i18n = 'touch.use';
  }

  updateTouchControls(game) {
    const active = game.input.isTouch;
    this.touchControls.classList.toggle('hidden', !active);
    if (!active) return;
    // Die Sprache kann gewechselt worden sein: Beschriftungen laufend neu setzen.
    const tradeLabel = t('touch.trade', { cost: game.cfg.shop.energyTradeCost });
    if (this.touchTrade.textContent !== tradeLabel) this.touchTrade.textContent = tradeLabel;
    const { tilt } = game.input;
    const status = tilt.status;
    if (this._motionStatus !== status || this._tiltEnabled !== tilt.enabled || this._touchLang !== currentLanguage()) {
      this._motionStatus = status;
      this._tiltEnabled = tilt.enabled;
      this._touchLang = currentLanguage();
      const statusText = {
        off: t('touch.status.off'),
        requesting: t('touch.status.requesting'),
        waiting: t('touch.status.waiting'),
        active: t('touch.status.active'),
        denied: t('touch.status.denied'),
        unavailable: t('touch.status.unavailable'),
      };
      this.touchStatus.textContent = statusText[status];
      this.touchTilt.textContent = tilt.enabled ? t('touch.tiltOff') : t('touch.tiltOn');
      this.touchTilt.setAttribute('aria-pressed', String(tilt.enabled));
      this.touchTilt.disabled = status === 'requesting';
      this.touchCalibrate.disabled = !tilt.enabled;
    }
    const pol = game.state.polarity;
    const label = pol === 'pos' ? t('touch.polPos') : pol === 'neg' ? t('touch.polNeg') : t('touch.polNeutral');
    if (this.touchPolarity.textContent !== label) this.touchPolarity.textContent = label;
    this.touchCycle.disabled = !game.state.inventory.length;
    this.touchUse.disabled = !game.state.selectedItem();
  }

  // ---------------- Physik-Menü (F3) ----------------
  buildPhysicsMenu() {
    for (const def of SLIDERS) {
      const row = el('div', 'pmRow', document.getElementById('pmSliders'));
      const label = el('label', null, row);
      const name = el('span', null, label, t(def.labelKey));
      name.dataset.i18n = def.labelKey;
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
      const btn = el('button', null, pmProfiles, t(profile.labelKey));
      btn.dataset.i18n = profile.labelKey;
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
    this.game.cancelLevelLoad();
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
      el('div', 'heroKicker', copy, t('menu.kicker'));
      const title = el('h1', 'title heroTitle', copy);
      const logo = el('img', 'heroLogo', title);
      logo.src = 'artwork/jds-rockrift-roller-logo.png';
      logo.alt = "JD's RockRift Roller";
      logo.width = 2304;
      logo.height = 1728;
      el('p', 'subtitle', copy, t('menu.subtitle'));
      const menu = el('div', 'heroMenu', copy);
      button(menu, t('menu.newGame'), () => this.showDifficulty(), 'primaryBtn');
      if (this.game.hasSave()) button(menu, t('menu.continue'), () => this.game.resumeSave());
      button(menu, t('menu.levelSelect'), () => this.showLevelSelect());
      button(menu, t('menu.editor'), () => this.game.openEditor());
      button(menu, t('menu.settings'), () => this.showSettings());
      const appRow = el('div', 'heroAppRow', menu);
      button(appRow, t('menu.stats'), () => this.showStats());
      const install = button(appRow, t('menu.install'), async () => {
        install.disabled = true;
        installStatus.textContent = await installApp();
        updateInstallButton();
      });
      const installStatus = el('p', 'installStatus', menu);
      installStatus.setAttribute('role', 'status');
      if (document.documentElement.dataset.pwa === 'on') {
        el('p', 'installStatus offlineStatus', menu, offlineStatus()).setAttribute('role', 'status');
      }
      function updateInstallButton() {
        const installed = isInstalled();
        install.disabled = installed;
        install.textContent = installed ? t('menu.installed') : t('menu.install');
      }
      updateInstallButton();
      button(menu, t('menu.guide'), () => this.showGuide(), 'guideBtn');

      const art = el('div', 'orbitArt', s);
      art.setAttribute('aria-hidden', 'true');
      // Cover als <img>, damit das Animations-Overlay (gleiches viewBox +
      // "slice"-Verhalten) pixelgenau auf der Zeichnung sitzt.
      const cover = el('img', 'orbitCover', art);
      cover.src = 'assets/rollrift-cover.svg';
      cover.alt = '';
      cover.width = 960;
      cover.height = 470;
      if (!this.game.renderer.reducedMotion.matches) {
        art.insertAdjacentHTML('beforeend', ORBIT_FX);
      }
      el('span', 'orbitReadout', art, 'WHILECOFFEE SOFTWARE & MEDIA');

      const footer = el('div', 'heroFooter', s);
      const hints = this.game.input.isTouch
        ? [[t('hints.tilt'), t('hints.roll')], [t('hints.pol'), t('hints.polarity')], [t('hints.map'), t('hints.overview')]]
        : [[t('hints.mouse'), t('hints.roll')], ['Q', t('hints.polarity')], ['M', t('hints.map')], ['F3', t('hints.physics')]];
      for (const [key, label] of hints) {
        const hint = el('span', null, footer);
        el('kbd', null, hint, key);
        hint.append(' ' + label);
      }
      el('span', 'heroVersion', footer, t('app.heroVersion', { version: VERSION }));
    });
    // Ab der ersten Nutzerinteraktion läuft im Menü das Chiptune-Grundthema
    if (this.game.appState === 'menu') this.game.audio.playMusicIfReady('menu');
  }

  showGuide() {
    this.showScreen('guide', (s) => {
      const header = el('header', 'guideHeader', s);
      const heading = el('h2', null, header, t('guide.title'));
      heading.id = 'guideTitle';
      s.setAttribute('aria-labelledby', 'guideTitle');
      el('p', 'guideIntro', header, t('guide.intro'));

      const addSection = (titleKey, paragraphs = []) => {
        const section = el('section', 'guideSection', s);
        el('h3', null, section, t(titleKey));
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

      addSection('guide.goal.title', [
        t('guide.goal.p1'),
        t('guide.goal.p2'),
      ]);

      const controls = addSection('guide.controls.title', [
        t('guide.controls.p1'),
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
      addControlPanel(t('guide.panel.mouse'), [
        [t('guide.mouse.click'), t('guide.mouse.clickDesc')],
        [t('guide.mouse.move'), t('guide.mouse.moveDesc')],
        [t('guide.mouse.left'), t('guide.mouse.leftDesc')],
        [t('guide.mouse.right'), t('guide.mouse.rightDesc')],
      ]);
      addControlPanel(t('guide.panel.keyboard'), [
        [t('guide.key.wasd'), t('guide.key.wasdDesc')],
        [t('guide.key.q'), t('guide.key.qDesc')],
        [t('guide.key.digits'), t('guide.key.digitsDesc')],
        [t('guide.key.m'), t('guide.key.mDesc')],
        [t('guide.key.pause'), t('guide.key.pauseDesc')],
        [t('guide.key.zoom'), t('guide.key.zoomDesc')],
        [t('guide.key.r'), t('guide.key.rDesc')],
        [t('guide.key.e'), t('guide.key.eDesc')],
        [t('guide.key.f3'), t('guide.key.f3Desc')],
      ]);
      addControlPanel(t('guide.panel.touch'), [
        [t('guide.touch.swipe'), t('guide.touch.swipeDesc')],
        [t('guide.touch.tilt'), t('guide.touch.tiltDesc')],
        [t('guide.touch.calibrate'), t('guide.touch.calibrateDesc')],
        [t('guide.touch.pol'), t('guide.touch.polDesc')],
        [t('guide.touch.inv'), t('guide.touch.invDesc')],
        [t('guide.touch.map'), t('guide.touch.mapDesc')],
      ]);

      const paths = addSection('guide.paths.title', [
        t('guide.paths.p1'),
      ]);
      addObjectList(paths, [
        [t('guide.paths.door'), t('guide.paths.doorDesc')],
        [t('guide.paths.polLock'), t('guide.paths.polLockDesc')],
        [t('guide.paths.switch'), t('guide.paths.switchDesc')],
        [t('guide.paths.plate'), t('guide.paths.plateDesc')],
        [t('guide.paths.bridge'), t('guide.paths.bridgeDesc')],
        [t('guide.paths.platform'), t('guide.paths.platformDesc')],
        [t('guide.paths.teleporter'), t('guide.paths.teleporterDesc')],
        [t('guide.paths.tube'), t('guide.paths.tubeDesc')],
        [t('guide.paths.oneway'), t('guide.paths.onewayDesc')],
      ]);

      const forces = addSection('guide.forces.title', [
        t('guide.forces.p1'),
      ]);
      addObjectList(forces, [
        [t('guide.forces.magnet'), t('guide.forces.magnetDesc')],
        [t('guide.forces.fan'), t('guide.forces.fanDesc')],
        [t('guide.forces.conveyor'), t('guide.forces.conveyorDesc')],
        [t('guide.forces.ice'), t('guide.forces.iceDesc')],
        [t('guide.forces.fragile'), t('guide.forces.fragileDesc')],
        [t('guide.forces.destructible'), t('guide.forces.destructibleDesc')],
        [t('guide.forces.bomb'), t('guide.forces.bombDesc')],
        [t('guide.forces.crate'), t('guide.forces.crateDesc')],
        [t('guide.forces.ball'), t('guide.forces.ballDesc')],
      ]);

      const collectibles = addSection('guide.items.title', []);
      addObjectList(collectibles, [
        [t('guide.items.key'), t('guide.items.keyDesc')],
        [t('guide.items.chip'), t('guide.items.chipDesc')],
        [t('guide.items.orb'), t('guide.items.orbDesc')],
        [t('guide.items.checkpoint'), t('guide.items.checkpointDesc')],
        [t('guide.items.shop'), t('guide.items.shopDesc')],
        [t('guide.items.spikes'), t('guide.items.spikesDesc')],
        [t('guide.items.acid'), t('guide.items.acidDesc')],
        [t('guide.items.barrier'), t('guide.items.barrierDesc')],
        [t('guide.items.void'), t('guide.items.voidDesc')],
      ]);

      const items = addSection('guide.power.title', [
        t('guide.power.p1'),
      ]);
      addObjectList(items, [
        [t('guide.power.tires'), t('guide.power.tiresDesc')],
        [t('guide.power.shield'), t('guide.power.shieldDesc')],
        [t('guide.power.ram'), t('guide.power.ramDesc')],
        [t('guide.power.turbo'), t('guide.power.turboDesc')],
        [t('guide.power.bridge'), t('guide.power.bridgeDesc')],
        [t('guide.power.rescue'), t('guide.power.rescueDesc')],
        [t('guide.power.bomb'), t('guide.power.bombDesc')],
        [t('guide.power.magnet'), t('guide.power.magnetDesc')],
        [t('guide.power.scanner'), t('guide.power.scannerDesc')],
        [t('guide.power.polarity'), t('guide.power.polarityDesc')],
      ]);

      button(el('div', 'guideBack', s), t('guide.back'), () => this.showMainMenu());
    });
  }

  showDifficulty() {
    this.showScreen('diff', (s) => {
      el('h2', null, s, t('difficulty.heading'));

      // Auswahlliste mit kurzen Begriffen
      const list = el('div', 'diffList', s);
      list.setAttribute('role', 'radiogroup');
      list.setAttribute('aria-label', t('difficulty.groupAria'));
      for (const [id, d] of Object.entries(CONFIG.difficulties)) {
        const opt = el('label', 'diffOption', list);
        const input = el('input', null, opt);
        input.type = 'radio';
        input.name = 'difficulty';
        input.value = id;
        el('span', 'diffName', opt, t(d.labelKey));
      }

      // Beschreibungstext des ausgewählten Eintrags
      const desc = el('p', 'diffDesc', s);
      desc.setAttribute('role', 'status');

      // Zuletzt gewählt oder Standard vorauswählen
      const saved = this.game.saveManager.settings.difficulty;
      const initial = CONFIG.difficulties[saved] ? saved : CONFIG.defaultDifficulty;
      let selected = initial;
      const showDesc = (id) => { desc.textContent = t(CONFIG.difficulties[id].descKey); };
      list.addEventListener('change', (e) => { selected = e.target.value; showDesc(selected); });
      list.querySelector(`input[value="${initial}"]`).checked = true;
      showDesc(initial);

      // Zwei Buttons nebeneinander
      const actions = el('div', 'diffActions', s);
      button(actions, t('common.back'), () => this.showMainMenu());
      button(actions, t('menu.startGame'), () => this.game.startNewGame(selected), 'primaryBtn');
    });
  }

  showLevelSelect() {
    this.showScreen('levels', (s) => {
      el('h2', null, s, t('levelSelect.heading'));
      const grid = el('div', 'levelGrid', s);
      const unlocked = this.game.unlockedCount();
      LEVEL_FILES.forEach((file, i) => {
        const card = el('button', 'levelCard', grid);
        card.disabled = i >= unlocked;
        const top = el('span', 'lcTop', card);
        el('span', 'lcNum', top, String(i + 1).padStart(2, '0'));
        const status = el('span', 'lcStatus', top, card.disabled ? t('levelSelect.locked') : t('levelSelect.ready'));
        const name = el('span', 'lcName', card, t('levelSelect.name', { n: i + 1 }));
        const id = campaignId(file);
        const best = this.game.saveManager.bestTimes[id];
        el('span', 'lcBest', card, best ? t('levelSelect.best', { time: best.toFixed(1) }) : '');
        card.addEventListener('click', () => this.game.startLevel(i));
        this.levelPreview(file).then((level) => {
          if (!level || !card.isConnected) return;
          name.textContent = levelName({ ...level, id });
          const theme = THEMES[level.theme] || THEMES.werkstatt;
          card.style.setProperty('--level-accent', theme.glow);
          if (!card.disabled) status.title = t(theme.nameKey);
        });
      });
      button(el('div', 'menuCol', s), t('common.back'), () => this.showMainMenu());
    });
  }

  levelPreview(file) {
    if (!this.levelPreviews.has(file)) {
      this.levelPreviews.set(file, fetchPreloaded(file)
        .then((r) => r.ok ? r.json() : null)
        .catch(() => null));
    }
    return this.levelPreviews.get(file);
  }

  addSlider(parent, label, min, max, value, onInput, format = v => v.toFixed(2)) {
    const row = el('label', 'setRow sliderRow', parent);
    el('span', null, row, label);
    const input = el('input', null, row);
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = 0.05;
    input.value = value;
    input.setAttribute('aria-label', label);
    const val = el('span', 'pmVal', row, format(value));
    input.addEventListener('input', () => {
      const v = input.valueAsNumber;
      onInput(v);
      val.textContent = format(v);
    });
  }

  addAudioControls(parent) {
    const { audio, saveManager } = this.game;
    const group = el('div', 'audioControls', parent);
    const percent = v => `${Math.round(v * 100)} %`;
    this.addSlider(group, t('settings.music'), 0, 1, audio.musicVolume, v => {
      audio.setMusicVolume(v);
      saveManager.setSetting('musicVolume', v);
    }, percent);
    this.addSlider(group, t('settings.sfx'), 0, 1, audio.sfxVolume, v => {
      audio.setSfxVolume(v);
      saveManager.setSetting('sfxVolume', v);
    }, percent);
    const label = el('label', 'muteMusic', group);
    const mute = el('input', null, label);
    mute.type = 'checkbox';
    mute.checked = audio.musicMuted;
    el('span', null, label, t('settings.muteMusic'));
    mute.addEventListener('change', () => {
      audio.setMusicMuted(mute.checked);
      saveManager.setSetting('musicMuted', mute.checked);
    });
  }

  showSettings() {
    this.showScreen('settings', (s) => {
      el('h2', null, s, t('settings.heading'));
      // Sprache: „Auto" folgt der Browser-/OS-Erkennung, eine feste Auswahl
      // wird gespeichert und hat Vorrang.
      const langRow = el('div', 'setRow', s);
      el('label', null, langRow, t('settings.language'));
      const langSelect = el('select', null, langRow);
      for (const [value, label] of [
        ['auto', t('settings.language.auto')],
        ['en', 'English'],
        ['de', 'Deutsch'],
      ]) {
        const opt = el('option', null, langSelect, label);
        opt.value = value;
      }
      const savedLang = this.game.saveManager.settings.language;
      langSelect.value = ['auto', 'en', 'de'].includes(savedLang) ? savedLang : 'auto';
      langSelect.addEventListener('change', () => {
        this.game.setLanguage(langSelect.value);
        this.showSettings(); // Ansicht in der neuen Sprache neu zeichnen
      });
      this.addAudioControls(s);
      this.addSlider(s, t('settings.zoom'), 0.5, 2, this.game.camera.zoom,
        (v) => { this.game.camera.zoom = v; });
      const io = el('div', 'ioRow', s);
      button(io, t('settings.export'), () => this.game.exportSave());
      const file = el('input', null, io);
      file.type = 'file'; file.accept = '.json';
      file.addEventListener('change', () => {
        if (file.files[0]) this.game.importSave(file.files[0])
          .then(() => this.toast(t('toast.saveImported')))
          .catch((e) => this.toast(t('toast.importFailed', { message: e.message })));
      });
      button(el('div', 'menuCol', s), t('common.back'), () => this.showMainMenu());
    });
  }

  showStats() {
    this.showScreen('stats', (s) => {
      const { state, saveManager } = this.game;
      const times = new Map(Object.entries(saveManager.bestTimes));
      const records = [];
      LEVEL_FILES.forEach((file, index) => {
        const id = campaignId(file);
        if (!times.has(id)) return;
        const fallback = t('levelSelect.name', { n: index + 1 });
        const name = levelName({ id, name: '' });
        records.push({
          number: String(index + 1).padStart(2, '0'),
          name: name || fallback,
          namePending: name ? null : this.levelPreview(file).then(level => level?.name || fallback),
          time: resultTime(times.get(id)),
        });
        times.delete(id);
      });
      for (const [id, time] of times) records.push({ name: id, time: resultTime(time) });

      const hero = resultHero(s, t('stats.kicker'), t('stats.heading'));
      el('p', 'resultSubtitle', hero, t('stats.subtitle'));
      const content = el('div', 'resultContent', s);
      const metrics = el('dl', 'resultMetrics', content);
      const minutes = Math.floor(state.playTime / 60);
      const seconds = String(Math.floor(state.playTime % 60)).padStart(2, '0');
      resultMetric(metrics, 'time', t('stats.playTime'), `${minutes}:${seconds}`);
      resultMetric(metrics, 'deaths', t('stats.deaths'), state.deaths.toLocaleString(currentLanguage()));

      const actions = el('div', 'resultActions', content);
      button(actions, t('common.back'), () => this.showMainMenu());
      const status = el('p', 'resultStatus', content);
      status.setAttribute('role', 'status');
      const listHeading = el('h3', 'resultListHeading', content, t('stats.records'));
      el('span', 'resultCount', listHeading, records.length.toLocaleString(currentLanguage()));
      if (!records.length) {
        el('p', 'resultEmpty', content, t('stats.none'));
        return;
      }

      const list = el('ul', 'resultList', content);
      const namesReady = records.map(async (record) => {
        const card = el('li', 'resultRecord', list);
        el('span', 'resultNumber', card, record.number || '◇');
        const name = el('span', 'resultName', card, record.name);
        el('span', 'resultTime', card, record.time);
        if (record.namePending) {
          record.name = await record.namePending;
          name.textContent = record.name;
        }
      });
      this.addHighscoreExport(actions, status, records, namesReady);
    });
  }

  addHighscoreExport(actions, status, records, namesReady) {
    let file;
    let canShare = false;
    const exportButton = button(actions, t('stats.imagePreparing'), async () => {
      if (!file) return prepare();
      status.textContent = '';
      if (canShare) {
        exportButton.disabled = true;
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        } finally {
          exportButton.disabled = false;
        }
      }
      const url = URL.createObjectURL(file);
      const link = el('a', 'hidden', document.body);
      link.href = url;
      link.download = HIGHSCORE_FILENAME;
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      status.textContent = t('stats.imageDownloaded');
    }, 'resultPrimary');

    async function prepare() {
      exportButton.disabled = true;
      exportButton.textContent = t('stats.imagePreparing');
      status.textContent = '';
      try {
        await Promise.all(namesReady);
        const image = await makeHighscoreImage(records);
        canShare = !!(navigator.share && navigator.canShare?.({ files: [image] }));
        file = image;
        exportButton.textContent = t(canShare ? 'stats.imageShare' : 'stats.imageDownload');
      } catch {
        exportButton.textContent = t('stats.imageRetry');
        status.textContent = t('stats.imageFailed');
      } finally {
        exportButton.disabled = false;
      }
    }
    prepare();
  }

  showPause() {
    this.showScreen('pause', (s) => {
      el('h2', null, s, t('pause.heading'));
      const menu = el('div', 'menuCol', s);
      button(menu, t('pause.resume'), () => this.game.resume());
      this.addAudioControls(menu);
      if (this.game.fromEditor) {
        button(menu, t('pause.toEditor'), () => this.game.returnToEditor());
      } else {
        button(menu, t('pause.restart'), () => { this.game.restartLevel(); this.game.input.requestPointerLock(); });
        button(menu, t('menu.levelSelect'), () => this.showLevelSelect());
        button(menu, t('pause.mainMenu'), () => this.showMainMenu());
      }
      this.hud.classList.add('hidden');
    });
  }

  showGameOver() {
    const g = this.game;
    this.showScreen('gameover', (s) => {
      el('h2', null, s, t('gameover.heading'));
      el('p', null, s, t('gameover.summary', { time: g.levelTime.toFixed(1), score: g.state.score }));
      const menu = el('div', 'menuCol', s);
      if (g.fromEditor) {
        button(menu, t('pause.toEditor'), () => g.returnToEditor());
        return;
      }
      button(menu, t('gameover.retry'), () => {
        g.state.lives = CONFIG.difficulties[g.state.difficulty].lives;
        g.restartLevel();
        g.input.requestPointerLock();
      });
      button(menu, t('pause.mainMenu'), () => this.showMainMenu());
    });
  }

  showLevelDone(g, isBest) {
    this.showScreen('leveldone', (s) => {
      const hero = resultHero(s, t('levelDone.kicker'), t('levelDone.heading'));
      el('p', 'resultSubtitle', hero, levelName(g.world.level));
      if (isBest) el('p', 'resultBadge', hero, t('levelDone.newBest'));
      const content = el('div', 'resultContent', s);
      const metrics = el('dl', 'resultMetrics', content);
      resultMetric(metrics, 'time', t('hud.time'), resultTime(g.levelTime));
      resultMetric(metrics, 'score', t('levelDone.points'), g.state.score.toLocaleString(currentLanguage()));
      resultMetric(metrics, 'chips', t('levelDone.chips'), g.state.chips.toLocaleString(currentLanguage()));
      const menu = el('div', 'resultActions', content);
      if (g.fromEditor) {
        button(menu, t('pause.toEditor'), () => g.returnToEditor(), 'resultPrimary');
        return;
      }
      if (g.levelIndex + 1 < LEVEL_FILES.length && g.levelIndex + 2 <= g.unlockedCount()) {
        button(menu, t('levelDone.next'), () => { g.startLevel(g.levelIndex + 1); g.input.requestPointerLock(); }, 'resultPrimary');
      }
      button(menu, t('menu.levelSelect'), () => this.showLevelSelect());
      button(menu, t('pause.mainMenu'), () => this.showMainMenu());
    });
  }

  // ---------------- Levelkarte (M) ----------------
  showMap(game) {
    this.releaseMouse();
    this.mapHint.textContent = game.input.isTouch
      ? t('map.hintTouch')
      : t('map.hint');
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
    const level = this.game.world.level;
    const theme = THEMES[level?.theme] || THEMES.werkstatt;
    this.hud.style.setProperty('--level-accent', theme.glow);
    this.levelKeyColors = new Set(KEY_COLORS);
    for (const obj of level?.objects || []) {
      if ((obj.type === 'key' || obj.type === 'door') && obj.color) this.levelKeyColors.add(obj.color);
    }
  }

  updateHudKeys(keys) {
    const language = currentLanguage();
    const previous = this._keyDisplay;
    if (previous?.language === language && previous.colors === this.levelKeyColors && previous.keys.size === keys.size) {
      let changed = false;
      for (const [color, count] of keys) {
        if (previous.keys.get(color) !== count) { changed = true; break; }
      }
      if (!changed) return;
    }
    this._keyDisplay = { language, colors: this.levelKeyColors, keys: new Map(keys) };
    const colors = new Set([...this.levelKeyColors, ...keys.keys()]);
    this.hudKeys.replaceChildren();
    for (const color of colors) {
      const count = keys.get(color) ?? 0;
      const name = t(`color.${color}`, null, color);
      const slot = el('span', 'hudKey', this.hudKeys);
      slot.dataset.color = color;
      slot.classList.toggle('held', count > 0);
      slot.setAttribute('role', 'img');
      slot.setAttribute('aria-label', `${name}: ${count}`);
      slot.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="5" cy="5" r="3"/><path d="m7 7 6 6m-2-2 2-2m-4 0 2-2"/>
      </svg>`;
      if (!KEY_COLORS.includes(color)) el('span', '', slot, name);
      el('span', 'hudKeyCount', slot, String(count));
    }
  }

  updateHud(game) {
    if (game.appState !== 'playing') {
      this.hud.classList.add('hidden');
      this._shopHint?.classList.add('hidden');
      return;
    }
    this.hud.classList.remove('hidden');
    const st = game.state;
    const second = Math.floor(game.levelTime + 1e-9);
    if (this._hudSecond !== second) {
      this._hudSecond = second;
      updateText(this.hudTime, `${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')}`);
    }
    updateText(this.hudScore, String(st.score));
    const width = st.energy / st.maxEnergy * 100;
    if (this._hudEnergyWidth !== width) {
      this.hudEnergy.style.width = `${width}%`;
      this._hudEnergyWidth = width;
    }
    this.hudEnergy.classList.toggle('low', st.energy < st.maxEnergy * 0.25);
    updateText(this.hudLives, st.difficulty === 'entspannt' ? '∞' : '♥'.repeat(Math.max(0, st.lives)));
    updateText(this.hudChips, `⬡ ${st.chips}`);

    this.updateHudKeys(st.keys);

    // Inventar
    const inventory = st.inventory.map(({ item, count }) => `${item}:${count}`).join(',');
    if (this._inventory !== inventory || this._invSel !== st.selected) {
      this.hudInventory.innerHTML = '';
      st.inventory.forEach((e, i) => {
        const def = CONFIG.items[e.item];
        const slot = el('div', 'invSlot' + (i === st.selected ? ' selected' : ''), this.hudInventory);
        slot.title = t(def.labelKey);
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
    updateText(this.hudPolarityLabel, (game.input.isTouch ? '' : 'Q · ') +
      (pol === 'pos' ? t('hud.polPos') : pol === 'neg' ? t('hud.polNeg') : t('hud.polNeutral')));
    const polarityClass = 'hudPolarity ' + pol;
    if (this.hudPolarity.className !== polarityClass) this.hudPolarity.className = polarityClass;
    const seconds = Math.ceil(st.polarityRemaining);
    if (this.hudPolarityTimer.hidden !== (seconds === 0)) this.hudPolarityTimer.hidden = seconds === 0;
    const countdown = seconds > 0 ? `${seconds} s` : '';
    if (this.hudPolarityTimer.textContent !== countdown) this.hudPolarityTimer.textContent = countdown;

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
        hint = t('shop.hint', { item: t(def.labelKey), price: offer.price }) +
          (afford || touch ? '' : t('shop.hintTrade', { cost }));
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
    const on = t('dev.on'), off = t('dev.off');
    this.devStats.innerHTML = `
      FPS: ${game._fps ? game._fps.toFixed(0) : '?'}<br>
      ${t('dev.position')}: ${b.x.toFixed(0)}, ${b.y.toFixed(0)}<br>
      ${t('dev.speed')}: ${b.speed.toFixed(0)} px/s<br>
      ${t('dev.vector')}: ${b.vx.toFixed(0)}, ${b.vy.toFixed(0)}<br>
      ${t('dev.forces')}: ${forces.ax.toFixed(0)}, ${forces.ay.toFixed(0)}<br>
      ${t('dev.material')}: ${game.world.materialAt(b.x, b.y) === game.cfg.materials.ice ? t('dev.materialIce') : t('dev.materialFloor')}<br>
      ${t('dev.tile')}: ${Math.floor(b.x / 64)}, ${Math.floor(b.y / 64)}<br>
      ${t('dev.objects')}: ${game.world.objects.objects.length}<br>
      ${t('dev.physicsTime')}: ${game.physicsMs.toFixed(2)} ms<br>
      ${t('dev.invulnState')}: ${game.dev.invuln ? on : off} · ${t('dev.slowmoState')}: ${game.dev.slowmo ? on : off}`;
  }

  // ---------------- Feedback ----------------
  toast(msg) {
    const node = el('div', 'toast', this.toastRoot, msg);
    setTimeout(() => node.classList.add('fade'), 1800);
    setTimeout(() => node.remove(), 2400);
  }

  flashDamage() {
    this.damageFlash.classList.remove('hidden');
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => this.damageFlash.classList.add('hidden'), 180);
  }
}
