// Keyboard + mouse (pointer lock) + touch controls.
export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.pressed = new Set();
    this.mdx = 0; this.mdy = 0;
    this.locked = false;
    this.touch = { active: false, mx: 0, my: 0, lookId: null, moveId: null, ox: 0, oy: 0, lx: 0, ly: 0 };
    this.virtual = new Set();
    this.sens = 1;
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
    // with pointer lock: free look; without (sandboxed frames may refuse it): drag to look
    this.enabled = false;
    addEventListener('mousemove', (e) => {
      if (this.locked || (this.enabled && (e.buttons & 1))) { this.mdx += e.movementX; this.mdy += e.movementY; }
    });
    // clicks count only on the game view (not on HUD buttons, notifications or the phone)
    addEventListener('mousedown', (e) => { if (this.locked && e.target === el) this.pressed.add('Mouse' + e.button); });
    // touch: left half = move stick, right half = look
    el.addEventListener('touchstart', (e) => {
      this.touch.active = true;
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && this.touch.moveId == null) { this.touch.moveId = t.identifier; this.touch.ox = t.clientX; this.touch.oy = t.clientY; this.touch.mx = 0; this.touch.my = 0; }
        else if (this.touch.lookId == null) { this.touch.lookId = t.identifier; this.touch.lx = t.clientX; this.touch.ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) { this.touch.mx = Math.max(-1, Math.min(1, (t.clientX - this.touch.ox) / 60)); this.touch.my = Math.max(-1, Math.min(1, (t.clientY - this.touch.oy) / 60)); }
        if (t.identifier === this.touch.lookId) { this.mdx += (t.clientX - this.touch.lx) * 2.2; this.mdy += (t.clientY - this.touch.ly) * 2.2; this.touch.lx = t.clientX; this.touch.ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === this.touch.moveId) { this.touch.moveId = null; this.touch.mx = this.touch.my = 0; } if (t.identifier === this.touch.lookId) this.touch.lookId = null; } };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  down(...codes) { return codes.some((c) => this.keys.has(c) || this.virtual.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  press(code) { this.pressed.add(code); }
  axis() {
    let x = 0, y = 0;
    if (this.down('KeyW', 'ArrowUp')) y += 1;
    if (this.down('KeyS', 'ArrowDown')) y -= 1;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.touch.moveId != null) { x += this.touch.mx; y -= this.touch.my; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return [x, y];
  }
  look() { const d = [this.mdx * this.sens, this.mdy * this.sens]; this.mdx = this.mdy = 0; return d; }
  endFrame() { this.pressed.clear(); }
  lock() { try { const p = this.el.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refused in sandbox */ } }
  unlock() { try { document.exitPointerLock?.(); } catch (e) {} }
}
