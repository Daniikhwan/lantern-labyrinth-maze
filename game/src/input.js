// input.js — keyboard and mouse state. Held keys drive smooth movement;
// single presses (start, pause, flare, marker, mute) are queued as actions
// the world consumes once. Clicking a corridor asks for a walk-to target.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.held = new Set();
    this.actions = [];
    this.click = null;
    this.mouse = { x: 0, y: 0, down: false };

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      if (!e.repeat) {
        if (code === 'Space' || code === 'Enter') this.actions.push('confirm');
        if (code === 'KeyP' || code === 'Escape') this.actions.push('pause');
        if (code === 'KeyM') this.actions.push('mute');
        if (code === 'KeyR') this.actions.push('restart');
        if (code === 'KeyF') this.actions.push('flare');
        if (code === 'KeyE') this.actions.push('marker');
      }
      this.held.add(code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());

    const toView = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width * view.width,
        y: (e.clientY - rect.top) / rect.height * view.height,
      };
    };
    canvas.addEventListener('pointermove', (e) => { this.mouse = { ...toView(e), down: this.mouse.down }; });
    canvas.addEventListener('pointerdown', (e) => {
      const p = toView(e);
      this.mouse = { ...p, down: true };
      this.click = p;
      this.actions.push('click');
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  axis() {
    const h = this.held;
    let x = 0, y = 0;
    if (h.has('KeyA') || h.has('ArrowLeft')) x -= 1;
    if (h.has('KeyD') || h.has('ArrowRight')) x += 1;
    if (h.has('KeyW') || h.has('ArrowUp')) y -= 1;
    if (h.has('KeyS') || h.has('ArrowDown')) y += 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get dashing() { return this.held.has('ShiftLeft') || this.held.has('ShiftRight'); }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }
}
