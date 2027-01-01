// Game – Hauptsteuerung: Zustände (Menü/Spiel/Pause/Karte/Editor), Game-Loop
// mit festem Physikzeitschritt + Accumulator + Interpolation, Spielzustand,
// Checkpoints, Gefahren, Gegenstände, Shop, Speichern/Laden, Entwicklermodus.
import { CONFIG, LEVEL_FILES, campaignId } from './Config.js';
import { SaveManager } from './SaveManager.js';
import { LevelManager } from './LevelManager.js';
import { levelErrors } from './LevelSchema.js';
import { Player, STATE } from './Player.js';
import { GameState } from './GameState.js';
import { Camera } from './Camera.js';
import { Input } from './Input.js';
import { Renderer } from './Renderer.js';
import { Effects } from './Effects.js';
import { AudioManager } from './AudioManager.js';
import { levelFallbackSong } from './MusicTracks.js';
import { UI } from './UI.js';
import { t, levelName, levelIntro, setLanguagePreference, applyStaticI18n } from './i18n.js';

export const APP = {
  MENU: 'menu', PREVIEW: 'preview', PLAYING: 'playing', PAUSED: 'paused', MAP: 'map',
  EDITOR: 'editor', GAMEOVER: 'gameover', LEVELDONE: 'leveldone',
};

const LEVEL_OVERVIEW_SECONDS = 2;
const LEVEL_ZOOM_SECONDS = .8;

export class Game {
  // opts.audio: bereits erzeugter AudioManager (z.B. von main.js, damit die
  // Menümusik schon auf dem Ladebildschirm laufen kann).
  constructor(canvas, opts = {}) {
    this.cfg = structuredClone(CONFIG);
    this.saveManager = new SaveManager();

    this.state = new GameState();
    this.world = new LevelManager(this.cfg);
    this.player = new Player(this.cfg);
    this.camera = new Camera();
    this.renderer = new Renderer(canvas);
    this.effects = new Effects(this.renderer.reducedMotion);
    this.audio = opts.audio || new AudioManager(this.cfg);
    this.ui = new UI(this);
    this.editor = null; // wird bei Bedarf erzeugt

    // Einstellungen erst anwenden, wenn state/audio/kamera existieren
    this.applySavedSettings();
    this.camera.zoom = this.cfg.camera.zoom;

    this.input = new Input(canvas, {
      canControl: () => this.appState === APP.PLAYING,
      requestPointerLock: () => this.input.requestPointerLock(),
      onLockChange: (locked) => this.onLockChange(locked),
      onTogglePhysics: () => this.ui.togglePhysicsMenu(),
      onDev: () => this.ui.toggleDevMenu(),
      onRestart: () => this.restartLevel(),
      onEscape: () => this.onEscape(),
      onBlur: () => { if (this.appState === APP.PLAYING) this.pause(); },
      onZoom: (d) => this.changeZoom(d),
      onItemCycle: (d) => this.cycleItem(d),
      onUseItem: () => this.useSelectedItem(),
      onSelectItem: (i) => this.selectItem(i),
      onPolarity: () => this.cyclePolarity(),
      onMap: () => this.toggleMap(),
    });
    if (this.input.isTouch && typeof this.saveManager.settings.zoom !== 'number') {
      this.camera.zoom = Math.max(.58, Math.min(1, Math.min(window.innerWidth, window.innerHeight) / 510));
    }

    this.appState = APP.MENU;
    this.levelIndex = 0;
    this.levelTime = 0;
    this.accumulator = 0;
    this.lastFrame = performance.now();
    this.time = 0;
    this.explored = new Set();
    this.checkpoint = null;
    this.initialSnapshot = null;
    this.invulnTimer = 0;
    this.testMode = false;      // Testfunktionen aktiv -> keine Bestzeiten
    this.dev = { invuln: false, slowmo: false, show: false };
    this.timeScale = 1;
    this.physicsMs = 0;         // Physikverarbeitungszeit (Dev-Anzeige)
    this.confirmPressed = false;
    this.fromEditor = false;
    this.hintedSeen = new Set();   // schon erklärten Magnete/Schlösser merken

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyE') this.confirmTrade();
    });
  }

  applySavedSettings() {
    const s = this.saveManager.settings;
    for (const key of ['mouseSensitivity', 'mass', 'impulseScale', 'rollingResistance',
                       'braking', 'maxSpeed', 'restitution', 'wallFriction']) {
      if (typeof s[key] === 'number') this.cfg.physics[key] = s[key];
    }
    if (typeof s.mat_ice_friction === 'number') this.cfg.materials.ice.friction = s.mat_ice_friction;
    // Setter statt direkter Zuweisung: aktualisiert auch ein bereits
    // erzeugtes Audio-Graph (Musik läuft ggf. schon vom Ladebildschirm her).
    if (typeof s.sfxVolume === 'number') this.audio.setSfxVolume(s.sfxVolume);
    if (typeof s.musicVolume === 'number') this.audio.setMusicVolume(s.musicVolume);
    this.audio.setMusicMuted(s.musicMuted === true);
    if (typeof s.zoom === 'number') this.cfg.camera.zoom = s.zoom;
    if (typeof s.difficulty === 'string') this.state.difficulty = s.difficulty;
  }

  // ---------------- Start / Levelverwaltung ----------------

  async boot() {
    this.ui.buildMenus();
    requestAnimationFrame((t) => this.loop(t));
  }

  unlockedCount() {
    const { unlocked = 1, bestTimes = {} } = this.saveManager.data;
    // Frühere Releases begrenzten die Freischaltung auf das damalige Ende.
    // Eine Bestzeit dort belegt, dass das nächste Level freigeschaltet ist.
    let count = Math.min(unlocked, LEVEL_FILES.length);
    while (count > 0 && count < LEVEL_FILES.length &&
      Number.isFinite(bestTimes[campaignId(LEVEL_FILES[count - 1])])) count++;
    return count;
  }

  startNewGame(difficulty) {
    return this.loadLevel(0, () => {
      this.state.reset(difficulty);
      this.saveManager.setSetting('difficulty', difficulty);
      this.testMode = false;
    });
  }

  startLevel(index) {
    return this.loadLevel(index);
  }

  async loadLevel(index, prepare, restore) {
    const request = this.levelRequest = {};
    const file = LEVEL_FILES[index];
    if (!file) return;
    try {
      const level = await this.world.fetchLevel(file);
      if (request !== this.levelRequest) return;
      this.world.setLevel(level);
      this.levelIndex = index;
      prepare?.();
      this.beginLevelPlay();
      restore?.(level);
    } catch (error) {
      if (request !== this.levelRequest) return;
      console.error('Level konnte nicht geladen werden:', error);
      this.ui.toast(t('error.fileLoad', { path: file, status: error.message }));
    }
  }

  cancelLevelLoad() {
    this.levelRequest = null;
  }

  // Leveldaten (z.B. aus dem Editor) direkt spielen
  async loadLevelData(levelData) {
    this.cancelLevelLoad();
    const errors = levelErrors(levelData, true);
    if (errors.length) throw new Error(errors[0]);
    this.world.setLevel(levelData);
    this.beginLevelPlay();
  }

  beginLevelPlay() {
    const lv = this.world.level;
    this.levelTime = 0;
    this.accumulator = 0;
    this.previewStartedAt = null;
    this._suppressPauseOnce = false;
    this._gameErrorShown = false;
    this._loopErrorCount = 0;
    this.explored.clear();
    this.exploredTile = null;
    this.effects.reset();
    this._impactCooldown = 0;
    this._damageFeedbackCooldown = 0;
    this._fallSound = false;
    this.invulnTimer = 0;
    this.confirmPressed = false;
    this.lastFloorPos = null;
    this.player.spawnAt(this.world.spawn.x * 64, this.world.spawn.y * 64);
    this.camera.snapTo(this.player.body.x, this.player.body.y);
    this.state.energy = this.state.maxEnergy;
    this.state.keys.clear();
    this.state.setPolarity('neutral');
    this.state.effects = {};
    this.checkpoint = this.captureCheckpoint(this.player.body.x, this.player.body.y);
    this.initialSnapshot = this.checkpoint;
    this.appState = APP.PREVIEW;
    this.ui.hideAllOverlays();
    this.ui.updateHudLevel(levelName(lv));
    this.audio.unlock();
    this.audio.stopGameplaySounds();
    // Ohne MP3-Angabe wählt AudioManager zufällig einen Level-Track; der
    // Chiptune-Fallback bleibt trotzdem das Lied des jeweiligen Levels.
    this.audio.playMusic(lv.music, levelFallbackSong(this.levelIndex));
    this.input.clear();
  }

  finishLevelPreview() {
    this.input.clear();
    this.appState = APP.PLAYING;
    this.audio.startRoll();
    const intro = levelIntro(this.world.level);
    if (intro) this.ui.toast(intro);
  }

  restartLevel() {
    if (!this.world.level || this.appState === APP.EDITOR || this.appState === APP.PREVIEW) return;
    if (this.fromEditor && this.editor) { this.returnToEditor(); return; }
    this.cancelLevelLoad();
    // Beim Neustart werden die Schlüssel gelöscht. Deshalb müssen auch
    // Sammelobjekte, Türen, Brücken und zerbrochene Stege zurückgesetzt werden.
    this.world.setLevel(this.world.level);
    this.state = GameState.deserialize({
      ...this.initialSnapshot.stateSnap, lives: this.state.lives,
      deaths: this.state.deaths + 1, playTime: this.state.playTime,
    });
    this.beginLevelPlay();
    this.state.energy = this.state.maxEnergy;
  }

  // Einmalige Hinweistexte, wenn die Kugel einen Magneten, ein
  // Polaritätsschloss oder eine Kiste zum ersten Mal nahe kommt
  // (Mechanik-Erklärung)
  checkHints(dt) {
    if (this.appState !== APP.PLAYING || !this.world.level) return;
    this._hintTimer = (this._hintTimer || 0) - dt;
    if (this._hintTimer > 0) return;
    this._hintTimer = 0.4;
    const p = this.player.body;
    for (const o of this.world.objects.objects) {
      if (o.type === 'bomb' && o.dyn.placed && !o.dyn.spent && !this.hintedSeen.has('charge')) {
        if (Math.hypot(p.x - o.dyn.x, p.y - o.dyn.y) > 5 * 64) continue;
        this.hintedSeen.add('charge');
        this.ui.toast(t('hint.charge'));
      } else if (o.type === 'magnet' && o.dyn.active) {
        const mx = (o.spec.x + 0.5) * 64, my = (o.spec.y + 0.5) * 64;
        if (Math.hypot(p.x - mx, p.y - my) > o.dyn.range) continue;
        const hint = `magnet:${o.dyn.mode}`;
        if (this.hintedSeen.has(hint)) continue;
        this.hintedSeen.add(hint);
        this.ui.toast(o.dyn.mode === 'field'
          ? t('hint.magnetField', { key: this.input.isTouch ? t('hint.polKey') : 'Q' })
          : o.dyn.mode === 'pull'
            ? t('hint.magnetPull')
            : t('hint.magnetPush'));
      } else if (o.type === 'polLock') {
        const lx = (o.spec.x + (o.spec.w || 1) / 2) * 64, ly = (o.spec.y + 0.5) * 64;
        if (Math.hypot(p.x - lx, p.y - ly) > 3 * 64) continue;
        const hint = o.spec.sustained ? 'hint.sustainedLock' : 'hint.polLock';
        if (this.hintedSeen.has(hint)) continue;
        this.hintedSeen.add(hint);
        this.ui.toast(t(hint, {
          sign: o.dyn.require === 'pos' ? '+' : '−',
          key: this.input.isTouch ? t('hint.polKey') : 'Q',
        }));
      } else if (o.type === 'crate') {
        // Schub-Erklärung: ohne Hinweis wirkt die Kiste oft „unbeweglich",
        // weil man sie nur anstupsst statt in Kontakt zu bleiben
        if (Math.hypot(p.x - o.dyn.x, p.y - o.dyn.y) > 2.5 * 64) continue;
        if (this.hintedSeen.has(o.id)) continue;
        this.hintedSeen.add(o.id);
        this.ui.toast(t('hint.crate'));
      }
    }
  }

  // ---------------- Zustände / Pause ----------------

  onEscape() {
    if (this.appState === APP.PLAYING) this.pause();
    else if (this.appState === APP.PAUSED) this.resume();
    else if (this.appState === APP.MAP) this.toggleMap();
    else if (this.appState === APP.EDITOR && this.editor) this.editor.exitRequest?.();
  }

  pause() {
    if (this.appState !== APP.PLAYING) return;
    this.appState = APP.PAUSED;
    this.input.clear();
    this.confirmPressed = false;
    this.audio.stopGameplaySounds();
    this.audio.pauseMusic();
    this.ui.showPause();
  }

  resume(requestLock = true) {
    if (this.appState !== APP.PAUSED) return;
    this.appState = APP.PLAYING;
    this.input.clear();
    this.ui.hideAllOverlays();
    this.audio.startRoll();
    this.audio.resumeMusic();
    if (requestLock) this.input.requestPointerLock();
  }

  toggleMap() {
    if (this.appState === APP.PLAYING) {
      this.appState = APP.MAP;
      this.input.clear();
      this.audio.stopGameplaySounds();
      this.ui.showMap(this);
    } else if (this.appState === APP.MAP) {
      this.appState = APP.PLAYING;
      this.input.clear();
      this.ui.hideAllOverlays();
      this.audio.startRoll();
      this.input.requestPointerLock();
    }
  }

  onLockChange(locked) {
    if (locked) {
      this._suppressPauseOnce = false;
      this.input.clear();
      if (this.appState === APP.PAUSED) {
        this.resume(false);
      } else if (this.appState === APP.MAP) {
        // explizites Wiedereinfangen (z.B. Klick ins Feld)
        this.appState = APP.PLAYING;
        this.ui.hideAllOverlays();
        this.audio.startRoll();
      }
    } else if (this.appState === APP.PLAYING) {
      // Lock-Verlust kam aus einem Menü (z.B. Dev-Menü F2): kein
      // Pause-Screen, das Menü ist bereits der Zustand.
      if (this._suppressPauseOnce) { this._suppressPauseOnce = false; return; }
      this.pause();
    }
  }

  changeZoom(delta) {
    const c = this.cfg.camera;
    this.camera.zoom = Math.min(Math.max(this.camera.zoom + delta, c.minZoom), c.maxZoom);
    this.saveManager.setSetting('zoom', this.camera.zoom);
  }

  // ---------------- Spielablauf ----------------

  loop(now) {
    // Gesamte Schleife ist gegen Fehler abgesichert: Egal was schiefgeht,
    // requestAnimationFrame wird weitergeplant – das Spiel kann so nicht
    // mehr einfrieren (sonst wäre der Frame-Kettenabriss der Normalfall).
    try {
      let frameDt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      if (frameDt > this.cfg.physics.maxAccumulator) frameDt = this.cfg.physics.maxAccumulator;
      this.time += frameDt;
      this._fps = this._fps ? this._fps * 0.95 + (1 / Math.max(frameDt, 1e-4)) * 0.05 : 60;

      let previewProgress = 0;
      if (this.appState === APP.PREVIEW) {
        this.previewStartedAt ??= now;
        const elapsed = (now - this.previewStartedAt) / 1000;
        const zoomSeconds = this.renderer.reducedMotion.matches ? 0 : LEVEL_ZOOM_SECONDS;
        if (elapsed >= LEVEL_OVERVIEW_SECONDS + zoomSeconds) this.finishLevelPreview();
        else if (elapsed > LEVEL_OVERVIEW_SECONDS) {
          previewProgress = (elapsed - LEVEL_OVERVIEW_SECONDS) / zoomSeconds;
        }
      } else if (this.appState === APP.PLAYING) {
        const scaled = frameDt * this.timeScale;
        this.accumulator += scaled;
        const dt = this.cfg.physics.fixedDt;
        let steps = 0;
        const t0 = performance.now();
        while (this.appState === APP.PLAYING && this.accumulator >= dt && steps < 30) {
          try {
            this.fixedStep(dt);
          } catch (e) {
            // Ein Fehler im Schritt darf die Schleife nie dauerhaft töten.
            this._stepErrorCount = (this._stepErrorCount || 0) + 1;
            if (this._stepErrorCount <= 10) console.error('Fehler im Physik-/Spielstep:', e);
            this.accumulator = 0;
            this.reportGameError(t('error.gameplay'));
            break;
          }
          this.accumulator -= dt;
          steps++;
        }
        this.physicsMs = this.physicsMs * 0.9 + (performance.now() - t0) * 0.1;
        this.state.playTime += scaled;
      }

      // Renderer: Spiel oder Editor (im Menü ohne geladenes Level nichts zeichnen)
      if (this.appState === APP.EDITOR && this.editor) {
        this.editor.render(this.time);
      } else if (this.world.level) {
        const alpha = this.appState === APP.PLAYING
          ? this.accumulator / this.cfg.physics.fixedDt : 1;
        this.player.polarityView = this.state.polarity;
        this.player.shieldView = !!this.state.effects.schutzschild;
        const cam = this.camera;
        const { pixelWidth, pixelHeight } = this.world;
        const { viewW, viewH } = this.renderer;
        if (this.appState === APP.PREVIEW) cam.snapTo(this.player.body.x, this.player.body.y);
        cam.update(this.appState === APP.PLAYING ? frameDt * this.timeScale : 0,
          this.player.body.x, this.player.body.y, pixelWidth, pixelHeight, viewW, viewH, this.cfg.camera);
        const view = this.appState === APP.PREVIEW
          ? cam.overview(previewProgress, pixelWidth, pixelHeight, viewW, viewH) : cam;
        this.renderer.render(this, alpha, view);
      }

      if (this.appState === APP.PLAYING || this.appState === APP.LEVELDONE) {
        this.effects.update(frameDt * this.timeScale);
      }
      this.checkHints(frameDt);
      this.ui.updateHud(this);
    } catch (e) {
      this._loopErrorCount = (this._loopErrorCount || 0) + 1;
      if (this._loopErrorCount <= 10) console.error('Fehler in der Spiel-Schleife:', e);
      this.reportGameError(t('error.render'));
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  // Spiel-Interne Fehler einmalig visible melden (Toast), Konsole führt aus.
  reportGameError(msg) {
    if (this._gameErrorShown) return;
    this._gameErrorShown = true;
    try { this.ui.toast(msg + t('app.consoleHint')); } catch { /* UI kann selbst gestört sein */ }
  }

  fixedStep(dt) {
    const p = this.player;
    const st = this.state;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this._impactCooldown > 0) this._impactCooldown -= dt;
    if (this._damageFeedbackCooldown > 0) this._damageFeedbackCooldown -= dt;

    // Zustandswechsel behandeln
    if (p.state === STATE.RESPAWN) { this.loseLife(); return; }
    if (p.state === STATE.FINISHED) { this.onLevelFinished(); return; }
    if (st.tickPolarity(dt) && this.appState === APP.PLAYING) this.polarityFeedback();
    if (p.state === STATE.FALLING && !this._fallSound) {
      this._fallSound = true;
      this.audio.play('fall');
      this.effects.clearTrail();
      this.effects.portal(p.body.x, p.body.y, '#af98ff', true);
    }
    if (p.state !== STATE.FALLING) this._fallSound = false;

    const objects = this.world.objects;
    const inTube = objects.tubes.some((o) => o.dyn.active);
    const { x: startX, y: startY } = p.body;
    const cfg = this.stepPhysicsCfg();
    // 1) Mausbewegung genau einmal als Impuls
    const { dx, dy } = this.input.consumeMouseDelta(this.cfg.physics.mouseSensitivity);
    const hasMouse = dx !== 0 || dy !== 0;
    if (hasMouse && !inTube) {
      p.body.applyImpulse(dx * this.cfg.physics.impulseScale,
                          dy * this.cfg.physics.impulseScale, cfg);
    }

    // 2) Tastatur/Neigung + externe Kräfte (Ventilatoren, Magnete, Förderbänder)
    const { ax, ay } = this.input.getMovementAxis(dt);
    let extAx = ax * this.cfg.physics.keyboardAccel;
    let extAy = ay * this.cfg.physics.keyboardAccel;
    const forces = objects.getForces(
      p.body.x, p.body.y, st.polarity, !!st.effects.magnetstabilisator);
    extAx += forces.ax; extAy += forces.ay;

    // 3) Physikschritt (Haftreifen wirkt auf Eis)
    const iceOverride = st.effects.haftreifen
      ? Math.max(this.cfg.materials.ice.friction, 0.5) : null;
    if (!inTube) p.step(dt, this.world, hasMouse || ax !== 0 || ay !== 0, extAx, extAy, iceOverride, cfg);

    // 4) Weltobjekte (Aufnehmen, Gefahren, Schalter, Shop, Kisten …)
    objects.update(dt, {
      world: this.world, player: p, game: this,
      trade: this.takeConfirm(),
    });
    if (st !== this.state || this.appState === APP.GAMEOVER) return;

    // 5) Kisten/Kugeln schieben + Rammpänzerung
    const impact = inTube ? -1 : objects.resolveBodies(p.body, cfg, !!st.effects.rammpanzerung);
    const wallImpact = inTube ? -1 : p.lastImpact;
    if (st.effects.rammpanzerung && Math.max(wallImpact, impact) > 250) {
      this.tryBreakDestructible(p.body.x, p.body.y);
    }

    // 6) Aufprall: Funken am Kontaktpunkt, passender Klang je nach Oberfläche.
    const strength = Math.max(wallImpact, impact);
    if (strength > 90 && this._impactCooldown <= 0) {
      this._impactCooldown = .065;
      const wall = wallImpact >= impact;
      const contact = wall ? p.wallContact : p.body;
      this.soundAt(wall ? 'wall' : 'crate', contact.x, contact.y, strength);
      this.effects.burst(contact.x, contact.y, wall ? '#9ee8ff' : '#ffc584',
        Math.min(20, 3 + Math.floor(strength / 35)), 60 + strength * .44, .41, wall ? contact : null);
      if (strength > 330) this.effects.ring(contact.x, contact.y, '#d7efff', 22);
    }

    // 7) Rollgeräusch und Brummen bei wirksamer Magnetkraft aktualisieren
    const onIce = this.world.materialAt(p.body.x, p.body.y) === this.cfg.materials.ice;
    const rolling = p.state === STATE.ROLLING && !inTube;
    this.audio.updateRoll(p.body.speed, onIce, rolling);
    this.audio.updateMagnet(rolling && this.appState === APP.PLAYING ? forces.magnetStrength : 0);
    const boosted = !!st.effects.turbomodul;
    const trailColor = st.polarity === 'pos' ? '#ff9e7b' : st.polarity === 'neg' ? '#7eaaff'
      : boosted ? '#cdaaff' : onIce ? '#ddf7ff' : '#75deff';
    this.effects.track(rolling ? p.body : null, dt, trailColor, boosted);

    // 8) erfundene Bereiche für Karte + letzte sicherer Bodenpunkt (Rettung)
    this.markExplored(p.body.x, p.body.y);
    if (this.world.isFloorAt(p.body.x, p.body.y)) {
      this.lastFloorPos = { x: p.body.x, y: p.body.y };
    }

    st.tickEffects(dt);
    // Nach der ersten tatsächlichen Bewegung zählt auch ein späterer Stillstand.
    if (this.appState === APP.PLAYING &&
        (this.levelTime > 0 || p.body.x !== startX || p.body.y !== startY)) this.levelTime += dt;
  }

  stepPhysicsCfg() {
    const cfg = this.cfg.physics;
    return this.state.effects.turbomodul ? { ...cfg, maxSpeed: cfg.maxSpeed * 1.6 } : cfg;
  }

  soundAt(name, x, y, strength = 0) {
    const { x: px, y: py } = this.player.body;
    const distance = Math.hypot(x - px, y - py);
    const volume = Math.max(0, 1 - distance / 1050);
    this.audio.play(name, strength, (x - px) / 340, volume);
  }

  portalAt(x, y, arrival = false) {
    this.effects.portal(x, y, arrival ? '#a4f5ff' : '#b5a2ff', !arrival);
    this.effects.clearTrail();
    this.soundAt(arrival ? 'arrival' : 'teleport', x, y);
  }

  takeConfirm() {
    const v = this.confirmPressed;
    this.confirmPressed = false;
    return v;
  }

  confirmTrade() {
    if (this.appState === APP.PLAYING) this.confirmPressed = true;
  }

  markExplored(px, py) {
    const tx = Math.floor(px / 64), ty = Math.floor(py / 64);
    if (this.exploredTile?.x === tx && this.exploredTile.y === ty) return;
    this.exploredTile = { x: tx, y: ty };
    for (let y = ty - 2; y <= ty + 2; y++)
      for (let x = tx - 2; x <= tx + 2; x++)
        this.explored.add(x + ',' + y);
  }

  // ---------------- Gefahren / Leben ----------------

  hazardHit(amount, continuous = false) {
    if (this.dev.invuln || this.state.effects.schutzschild) return;
    if (!continuous) {
      if (this.invulnTimer > 0) return;
      this.invulnTimer = this.cfg.energy.invulnTime;
    }
    const dead = this.state.damage(amount);
    if (!continuous || this._damageFeedbackCooldown <= 0) {
      this._damageFeedbackCooldown = .38;
      this.audio.play('damage');
      this.ui.flashDamage();
    }
    if (dead) this.loseLife();
  }

  loseLife() {
    const st = this.state;
    st.deaths++;
    if (st.difficulty !== 'entspannt') st.lives--;
    if (st.lives <= 0) { this.onGameOver(); return; }
    this.respawn();
  }

  respawn() {
    const cp = this.checkpoint || this.initialSnapshot;
    this.restoreCheckpointWorld(cp);
    if (cp.stateSnap) {
      const restored = GameState.deserialize(JSON.parse(JSON.stringify(cp.stateSnap)));
      // Fortschritt wie Leben/Tode behält der laufende Spielzustand
      restored.lives = this.state.lives;
      restored.deaths = this.state.deaths;
      restored.difficulty = this.state.difficulty;
      restored.playTime = this.state.playTime;
      this.state = restored;
    }
    this.state.energy = this.state.maxEnergy;
    this.state.effects = {};
    this.state.setPolarity('neutral');
    this.player.spawnAt(cp.x, cp.y);
    this.lastFloorPos = null;
    this.audio.updateMagnet(0);
    this.camera.snapTo(cp.x, cp.y);
    this.invulnTimer = 1.0;
    this.portalAt(cp.x, cp.y, true);
  }

  captureCheckpoint(x, y) {
    return {
      x, y,
      objSnap: this.world.objects.snapshot(),
      stateSnap: this.state.serialize(),
      bombs: this.world.objects.snapshotBombs(),
      placedTiles: [...this.world.placedTiles],
    };
  }

  restoreCheckpointWorld(cp) {
    this.world.placedTiles = new Set(cp.placedTiles || []);
    this.world.objects.restore(cp.objSnap, cp.bombs);
  }

  setCheckpoint(obj) {
    this.checkpoint = this.captureCheckpoint((obj.spec.x + 0.5) * 64, (obj.spec.y + 0.5) * 64);
    this.audio.play('energy');
    this.effects.ring(this.player.body.x, this.player.body.y, '#7fe8a0', 80);
    this.ui.toast(t('toast.checkpoint'));
    this.saveGame();
  }

  onGameOver() {
    this.appState = APP.GAMEOVER;
    this.audio.play('gameover');
    this.audio.stopGameplaySounds();
    this.input.clear();
    this.ui.showGameOver(this);
  }

  onLevelFinished() {
    // Idempotent über den App-Zustand: falls ein früherer Versuch
    // mitten drin abgebrochen war (z.B. Fehler beim Speichern), wird
    // der Abschluss beim nächsten Schritt einfach erneut ausgelöst.
    if (this.appState === APP.LEVELDONE) return;
    this.appState = APP.LEVELDONE;
    try {
      this.audio.play('levelclear');
      this.audio.stopGameplaySounds();
    } catch (e) { console.error('Audio-Fehler beim Levelabschluss:', e); }
    this.input.clear();
    const lv = this.world.level;
    const { x, y } = this.player.body;
    this.effects.portal(x, y, '#a4ffca');
    this.effects.burst(x, y, '#a4ffca', 28, 235, .85);
    this.effects.ring(x, y, '#d6ffed', 76);
    this.state.score += this.cfg.score.levelBonus;
    let isBest = false;
    // Fortschritt sichern + nächstes Level freischalten – darf den
    // Abschluss-Screen nie verhindern (z.B. voller LocalStorage).
    try {
      if (!this.testMode) isBest = this.saveManager.setBestTime(lv.id, this.levelTime);
      if (!this.fromEditor) {
        const unlocked = Math.max(this.unlockedCount(), this.levelIndex + 2);
        this.saveManager.data.unlocked = Math.min(unlocked, LEVEL_FILES.length);
        this.saveGame(true);
      }
    } catch (e) { console.error('Fortschritt konnte nicht gespeichert werden:', e); }
    this.ui.showLevelDone(this, isBest);
  }

  // ---------------- Sammelobjekte / Shop ----------------

  pickupKey(color) {
    this.state.addKey(color);
    this.state.score += this.cfg.score.key;
    this.audio.play('key');
    const { x, y } = this.player.body;
    this.effects.burst(x, y, ({ red: '#ff9c9b', blue: '#93ceff', green: '#abffc2' })[color] || '#e0edff', 12, 118, .45);
    this.ui.toast(t('toast.keyTaken', { color: t(`color.${color}`, null, color) }));
  }
  useKey(color) {
    this.state.useKey(color);
  }
  pickupChip(value) {
    this.state.chips += value;
    this.state.score += value;
    this.audio.play('chip');
    const { x, y } = this.player.body;
    this.effects.burst(x, y, '#ffd88f', 7, 105, .38);
  }
  pickupEnergy(amount) {
    this.state.addEnergy(amount);
    this.audio.play('energy');
    const { x, y } = this.player.body;
    this.effects.ring(x, y, '#a4ffca', 48);
  }

  buyItem(item, price, shopObj) {
    this.state.chips -= price;
    this.state.addItem(item);
    this.audio.play('buy');
    this.effects.ring(this.player.body.x, this.player.body.y, '#ffd27f', 60);
    this.ui.toast(t('toast.itemBought', { item: t(this.cfg.items[item].labelKey) }));
  }

  // Energie-Tausch mit Bestätigung (E), wenn Währung fehlt
  tryEnergyTrade(shopObj, item) {
    const cost = this.cfg.shop.energyTradeCost;
    if (this.state.energy > cost) {
      this.state.energy -= cost;
      this.state.addItem(item);
      this.audio.play('buy');
      this.ui.toast(t('toast.tradeBought', { cost }));
      return true;
    }
    return false;
  }

  // ---------------- Gegenstände verwenden ----------------

  cycleItem(dir) {
    if (this.appState === APP.PREVIEW) return;
    this.state.cycleItem(dir);
    this.audio.play('item');
  }
  selectItem(i) {
    if (this.appState !== APP.PREVIEW && i < this.state.inventory.length) this.state.selected = i;
  }

  cyclePolarity() {
    if (this.appState !== APP.PLAYING) return;
    this.state.cyclePolarity(this.cfg.polarity.duration);
    this.polarityFeedback();
  }

  polarityFeedback() {
    const p = this.state.polarity;
    this.audio.play('polarity', p === 'pos' ? 1 : p === 'neg' ? -1 : 0);
    const { x, y } = this.player.body;
    const color = p === 'pos' ? '#ff9e7b' : p === 'neg' ? '#7eaaff' : '#bbc8da';
    this.effects.ring(x, y, color, 48);
    if (p !== 'neutral') this.effects.portal(x, y, color, p === 'neg');
  }

  useSelectedItem() {
    if (this.appState !== APP.PLAYING) return;
    const st = this.state;
    const item = st.selectedItem();
    if (!item) return;
    const def = this.cfg.items[item];

    // Rettungssystem nur während des Falles
    if (this.player.state === STATE.FALLING) {
      if (item === 'rettungssystem') { this.rescue(); return; }
      return;
    }

    if (def.passive) { this.ui.toast(t('toast.scannerPassive')); return; }

    if (item === 'brueckenmodul') {
      const b = this.player.body;
      const sp = b.speed || 1;
      const tx = Math.floor((b.x + (b.vx / sp) * 30) / 64);
      const ty = Math.floor((b.y + (b.vy / sp) * 30) / 64);
      if (this.world.canPlaceBridge(tx, ty)) {
        this.world.placeBridge(tx, ty);
        st.removeItem(item);
        this.audio.play('item');
        this.effects.ring(tx * 64 + 32, ty * 64 + 32, '#9fe8ff', 50);
      } else {
        this.ui.toast(t('toast.noBridgeSpot'));
      }
      return;
    }

    if (item === 'sprengladung') {
      this.world.objects.placeBomb(this.player.body.x, this.player.body.y);
      st.removeItem(item);
      this.ui.toast(t('toast.bombPlaced'));
      return;
    }

    // zeitlich begrenzte Fähigkeiten
    if (def.duration) {
      st.activateEffect(item, def.duration);
      st.removeItem(item);
      this.audio.play('item');
      this.ui.toast(t('toast.itemActive', { item: t(def.labelKey) }));
    }
  }

  rescue() {
    const pos = this.lastFloorPos || { x: this.checkpoint.x, y: this.checkpoint.y };
    this.state.removeItem('rettungssystem');
    this.player.state = STATE.ROLLING;
    this.player.body.x = pos.x; this.player.body.y = pos.y;
    this.player.body.prevX = pos.x; this.player.body.prevY = pos.y;
    this.player.body.vx = 0; this.player.body.vy = 0;
    this.audio.play('rescue');
    this.effects.ring(pos.x, pos.y, '#7fe8a0', 70);
    this.effects.portal(pos.x, pos.y, '#a4ffca');
    this.ui.toast(t('toast.rescue'));
  }

  explode(x, y, radius) {
    this.audio.play('explosion');
    this.effects.burst(x, y, '#ffb060', 40, 320, 0.8);
    this.effects.ring(x, y, '#ffd27f', radius);
    // zerbrechliche/beschädigte Wände im Umkreis entfernen
    for (const o of this.world.objects.objects) {
      if (o.type !== 'destructible' || o.dyn.destroyed) continue;
      const r = o.dyn.rect;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (Math.hypot(cx - x, cy - y) <= radius + 32) this.destroyDestructible(o);
    }
  }

  tryBreakDestructible(x, y) {
    for (const o of this.world.objects.objects) {
      if (o.type !== 'destructible' || o.dyn.destroyed) continue;
      const r = o.dyn.rect;
      if (x >= r.x - 30 && x <= r.x + r.w + 30 && y >= r.y - 30 && y <= r.y + r.h + 30) {
        this.destroyDestructible(o);
        break;
      }
    }
  }

  destroyDestructible(o) {
    o.dyn.destroyed = true;
    const r = o.dyn.rect;
    this.effects.burst(r.x + r.w / 2, r.y + r.h / 2, '#c8b89a', 24, 240, 0.7);
    this.audio.play('break');
  }

  // ---------------- Speichern / Laden ----------------

  saveGame(completed = false) {
    if (this.fromEditor) return;
    this.saveManager.data.game = {
      levelIndex: this.levelIndex,
      levelFile: LEVEL_FILES[this.levelIndex],
      layoutVersion: this.world.level.campaign?.layoutVersion,
      state: this.state.serialize(),
      checkpoint: this.checkpoint,
      initialState: this.initialSnapshot.stateSnap,
      completed,
      explored: [...this.explored],
      levelTime: this.levelTime,
    };
    this.saveManager.save();
  }

  savedLevelIndex() {
    const saved = this.saveManager.data.game;
    const index = saved?.levelFile ? LEVEL_FILES.indexOf(saved.levelFile) : saved?.levelIndex;
    if (!Number.isInteger(index) || !LEVEL_FILES[index]) return -1;
    return saved.completed ? (LEVEL_FILES[index + 1] ? index + 1 : -1) : index;
  }

  hasSave() { return this.savedLevelIndex() >= 0; }

  async resumeSave() {
    const g = this.saveManager.data.game;
    const index = this.savedLevelIndex();
    if (index < 0) return;
    return this.loadLevel(index, () => { this.state = GameState.deserialize(g.state); }, (level) => {
      // Alte Koordinaten und Objektzustände passen nicht zu neuen Raumplänen.
      if (g.completed || g.layoutVersion !== level.campaign?.layoutVersion) return;
      const cp = g.checkpoint || this.initialSnapshot;
      if (cp.x < 0 || cp.y < 0 || cp.x >= this.world.pixelWidth || cp.y >= this.world.pixelHeight) return;
      this.checkpoint = cp;
      this.restoreCheckpointWorld(cp);
      if (g.initialState) this.initialSnapshot.stateSnap = g.initialState;
      this.state = GameState.deserialize({
        ...cp.stateSnap, lives: g.state.lives, deaths: g.state.deaths, playTime: g.state.playTime,
      });
      this.player.spawnAt(cp.x, cp.y);
      this.camera.snapTo(cp.x, cp.y);
      this.explored = new Set(g.explored || []);
      this.levelTime = g.levelTime || 0;
    });
  }

  exportSave() {
    const data = JSON.stringify(this.saveManager.data, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = t('settings.exportFile');
    a.click();
    URL.revokeObjectURL(a.href);
  }

  importSave(file) {
    return file.text().then((txt) => {
      this.saveManager.import(JSON.parse(txt));
      this.cancelLevelLoad();
      this.applySavedSettings();
    });
  }

  // ---------------- Entwicklermodus ----------------

  devGiveAll() {
    for (const key of Object.keys(this.cfg.items)) this.state.addItem(key, 3);
    this.testMode = true;
    this.ui.toast(t('toast.devAllItems'));
  }
  devRefill() { this.state.energy = this.state.maxEnergy; this.testMode = true; }
  devTeleportGoal() {
    if (this.world.goal) {
      this.player.body.x = this.world.goal.x * 64;
      this.player.body.y = this.world.goal.y * 64;
      this.testMode = true;
    }
  }
  devStep() {
    if (this.appState === APP.PREVIEW) return;
    if (this.appState === APP.PLAYING) this.pause();
    this.fixedStep(this.cfg.physics.fixedDt);
    this.renderer.invalidateFrame();
  }
  toggleSlowmo() {
    this.dev.slowmo = !this.dev.slowmo;
    this.timeScale = this.dev.slowmo ? 0.3 : 1;
    if (this.dev.slowmo) this.testMode = true;
  }
  toggleInvuln() { this.dev.invuln = !this.dev.invuln; if (this.dev.invuln) this.testMode = true; }

  // Spracheinstellung übernehmen: speichern, sofort anwenden und statische
  // DOM-Texte sowie das <html lang> aktualisieren.
  setLanguage(preference) {
    this.saveManager.setSetting('language', preference);
    setLanguagePreference(preference);
    applyStaticI18n(document);
  }

  // ---------------- Editor ----------------

  openEditor() {
    this.cancelLevelLoad();
    if (!this.editor) {
      // dynamischer Import, damit das Spiel ohne Editor startet
      import('./Editor.js').then((m) => {
        this.editor ??= new m.Editor(this);
        this.enterEditor();
      }).catch((e) => console.error('Editor konnte nicht geladen werden:', e));
    } else {
      this.enterEditor();
    }
  }

  enterEditor() {
    this.cancelLevelLoad();
    this.appState = APP.EDITOR;
    this.renderer.invalidateFrame();
    this.audio.stopGameplaySounds();
    this.audio.stopMusic();
    this.input.clear();
    this.ui.releaseMouse();      // Maus freigeben (falls gefangen)
    this.ui.hideAllOverlays();   // z.B. Hauptmenü schließen
    this.editor.enter();
  }

  testFromEditor(levelData) {
    this.editor.hide();
    this.editorPlayBackup = { state: this.state, testMode: this.testMode };
    this.fromEditor = true;
    this.testMode = true;
    this.state = new GameState(this.state.difficulty);
    this.loadLevelData(levelData).then(() => {
      this.input.requestPointerLock();
    }).catch((e) => {
      this.returnToEditor();
      this.ui.toast(t('toast.testPlayFailed', { message: e.message }));
    });
  }

  returnToEditor() {
    this.fromEditor = false;
    this.state = this.editorPlayBackup.state;
    this.testMode = this.editorPlayBackup.testMode;
    this.editorPlayBackup = null;
    this.enterEditor();
  }
}
