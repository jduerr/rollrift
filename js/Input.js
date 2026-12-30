// Eingabeverarbeitung: relative Mausbewegung via Pointer Lock, Tastatur-Fallback,
// Mausrad-Zoom, Tastenkürzel. Mausimpulse werden zwischen den Physikschritten
// gesammelt und genau einmal verbraucht (framerateunabhängig).

export class Input {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks; // { onPause, onTogglePhysics, onRestart, onZoom }
    this.keys = new Set();
    this.mouseDX = 0;    // gesammelte relative Mausdx (in Pixeln)
    this.mouseDY = 0;
    this.pointerLocked = false;
    this.dragging = false;
    this.enabled = true;

    this._bind();
  }

  _bind() {
    const c = this.canvas;

    c.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.dragging = true;
        if (!this.pointerLocked && this.cb.requestPointerLock) this.cb.requestPointerLock();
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
      // Extremwerte (Manchmal liefern Browser Sprünge) abfangen
      if (Math.abs(mx) > 300 || Math.abs(my) > 300) return;
      this.mouseDX += mx;
      this.mouseDY += my;
    });

    // Kontextmenü nur innerhalb des Spielfelds unterdrücken
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.cb.onZoom) this.cb.onZoom(e.deltaY < 0 ? 0.1 : -0.1);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      // Fokus auf Bedienelementen (Slider etc.) nicht auswerten
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA') {
        if (e.code !== 'F3' && e.code !== 'Escape') return;
      }
      this.keys.add(e.code);
      if (e.code === 'F3') { e.preventDefault(); if (this.cb.onTogglePhysics) this.cb.onTogglePhysics(); }
      if (e.code === 'KeyR') { if (this.cb.onRestart) this.cb.onRestart(); }
      if (e.code === 'Escape') { if (this.cb.onEscape) this.cb.onEscape(); }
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

  clear() {
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.keys.clear();
    this.dragging = false;
  }

  requestPointerLock() {
    try { this.canvas.requestPointerLock(); } catch { /* Browser verweigert: Fallback bleibt */ }
  }
}