// Eingabeverarbeitung: relative Mausbewegung via Pointer Lock, Tastatur-Fallback,
// Gegenstandsauswahl, Polarität, Karte, Zoom-Tasten. Mausimpulse werden zwischen
// den Physikschritten gesammelt und genau einmal verbraucht (framerateunabhängig).
import { TiltControl } from './TiltControl.js';

export class Input {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks; // siehe bind()
    this.keys = new Set();
    this.mouseDX = 0;    // gesammelte relative Mausdx (in Pixeln)
    this.mouseDY = 0;
    this.pointerLocked = false;
    this.dragging = false;
    this.touchPointer = null;
    this.coarsePointer = window.matchMedia('(pointer: coarse)');
    this.tilt = new TiltControl(window);

    this._bind();
  }

  get isTouch() {
    return this.pointerType ? this.pointerType !== 'mouse' : this.coarsePointer.matches;
  }

  _bind() {
    const c = this.canvas;

    window.addEventListener('pointerdown', (e) => { this.pointerType = e.pointerType; }, true);
    this._bindTouch();

    c.addEventListener('mousedown', (e) => {
      if (this.isTouch) return;
      if (e.button === 0) {
        // Linke Maustaste: wenn gefangen -> Gegenstand verwenden, sonst Maus fangen
        if (this.pointerLocked) {
          if (this.cb.onUseItem) this.cb.onUseItem();
        } else {
          this.dragging = true;
          if (this.cb.requestPointerLock) this.cb.requestPointerLock();
        }
      } else if (e.button === 2) {
        if (this.cb.onItemCycle) this.cb.onItemCycle(1); // rechte Maustaste: nächster Gegenstand
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.dragging = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === c;
      if (!this.pointerLocked) this.clear(); // keine alten Impulse nach Pause
      if (this.cb.onLockChange) this.cb.onLockChange(this.pointerLocked);
    });

    document.addEventListener('mousemove', (e) => {
      // Ohne Pointer Lock (Fallback): nur bei gedrückter Taste ziehen.
      if (!this.pointerLocked && !this.dragging) return;
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      // Extremwerte (Browser-Sprünge) abfangen
      if (Math.abs(mx) > 300 || Math.abs(my) > 300) return;
      this.mouseDX += mx;
      this.mouseDY += my;
    });

    // Kontextmenü nur innerhalb des Spielfelds unterdrücken
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    // Mausrad: Gegenstände durchschalten (Zoom via +/-)
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.cb.onItemCycle) this.cb.onItemCycle(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      // Fokus auf Bedienelementen (Slider etc.) nicht auswerten
      const tag = document.activeElement && document.activeElement.tagName;
      const onControl = tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (onControl && !['F2', 'F3', 'Escape'].includes(e.code)) return;

      this.keys.add(e.code);
      switch (e.code) {
        case 'F2': e.preventDefault(); if (this.cb.onDev) this.cb.onDev(); break;
        case 'F3': e.preventDefault(); if (this.cb.onTogglePhysics) this.cb.onTogglePhysics(); break;
        case 'KeyR': if (this.cb.onRestart) this.cb.onRestart(); break;
        case 'KeyM': if (this.cb.onMap) this.cb.onMap(); break;
        case 'KeyQ': if (this.cb.onPolarity) this.cb.onPolarity(); break;
        case 'KeyP': if (this.cb.onEscape) this.cb.onEscape(); break;
        case 'Escape': if (this.cb.onEscape) this.cb.onEscape(); break;
        case 'Equal': case 'NumpadAdd': if (this.cb.onZoom) this.cb.onZoom(0.1); break;
        case 'Minus': case 'NumpadSubtract': if (this.cb.onZoom) this.cb.onZoom(-0.1); break;
        default:
          if (/^Digit[1-9]$/.test(e.code) && this.cb.onSelectItem) {
            this.cb.onSelectItem(parseInt(e.code.slice(5), 10) - 1);
          }
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    // Fokusverlust -> automatisch pausieren
    window.addEventListener('blur', () => {
      this.clear();
      if (this.cb.onBlur) this.cb.onBlur();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.clear(); if (this.cb.onBlur) this.cb.onBlur(); }
    });
  }

  _bindTouch() {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !this.cb.canControl?.() || this.touchPointer) return;
      e.preventDefault();
      this.touchPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const pointer = this.touchPointer;
      if (pointer?.id !== e.pointerId) return;
      this.mouseDX += e.clientX - pointer.x;
      this.mouseDY += e.clientY - pointer.y;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    });
    const finish = (event) => {
      if (this.touchPointer?.id === event.pointerId) this.touchPointer = null;
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('lostpointercapture', finish);
  }

  // Sammelt Mausdelta seit dem letzten Physikschritt ein und setzt es zurück.
  consumeMouseDelta(sensitivity) {
    const dx = this.mouseDX * sensitivity;
    const dy = this.mouseDY * sensitivity;
    this.mouseDX = 0;
    this.mouseDY = 0;
    return { dx, dy };
  }

  // Tastatur-Achse (-1..1) als Alternativsteuerung
  getKeyboardAxis() {
    let ax = 0, ay = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ay -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ay += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ax -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ax += 1;
    if (ax && ay) { const k = Math.SQRT1_2; ax *= k; ay *= k; }
    return { ax, ay };
  }

  getMovementAxis(dt) {
    const keyboard = this.getKeyboardAxis();
    if (keyboard.ax || keyboard.ay || !this.isTouch || this.touchPointer) return keyboard;
    return this.tilt.movement(dt);
  }

  clear() {
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.keys.clear();
    this.dragging = false;
    const pointer = this.touchPointer;
    this.touchPointer = null;
    if (pointer && this.canvas.hasPointerCapture(pointer.id)) this.canvas.releasePointerCapture(pointer.id);
    this.tilt.calibrate();
  }

  requestPointerLock() {
    if (this.isTouch) return;
    // requestPointerLock gibt in modernen Browsern ein Promise zurück,
    // das asynchron rejecten kann (z.B. Lock kurz zuvor durch ESC
    // beendet) – sonst "Uncaught (in promise)" in der Konsole.
    try {
      const p = this.canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => { /* Fallback bleibt */ });
    } catch { /* Browser verweigert: Fallback bleibt */ }
  }
}
