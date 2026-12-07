// Keyboard and mouse, read once per frame. Keys are tracked by code so the
// layout does not matter; mouse clicks pass toward the clicked point.

export const KEY_UP = ['KeyW', 'ArrowUp'];
export const KEY_DOWN = ['KeyS', 'ArrowDown'];
export const KEY_LEFT = ['KeyA', 'ArrowLeft'];
export const KEY_RIGHT = ['KeyD', 'ArrowRight'];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.onKeyDown = (event) => {
      if (event.repeat) return;
      this.down.add(event.code);
      this.pressed.add(event.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    };
    this.onKeyUp = (event) => {
      this.down.delete(event.code);
    };
    this.onMouseMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
    };
    this.onMouseDown = (event) => {
      this.onMouseMove(event);
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    };
    this.onBlur = () => {
      this.down.clear();
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
  }

  /** Was `code` pressed since the last frame (edge-triggered)? */
  hit(code) {
    return this.pressed.has(code);
  }

  /** Is any of `codes` held down right now? */
  held(codes) {
    for (const code of codes) if (this.down.has(code)) return true;
    return false;
  }

  /** Movement direction from WASD/arrows, normalised, or null when idle. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held(KEY_LEFT)) x -= 1;
    if (this.held(KEY_RIGHT)) x += 1;
    if (this.held(KEY_UP)) y -= 1;
    if (this.held(KEY_DOWN)) y += 1;
    if (x === 0 && y === 0) return null;
    const len = Math.sqrt(x * x + y * y);
    return { x: x / len, y: y / len };
  }

  sprinting() {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  shootPressed() {
    return this.hit('Space') || this.hit('KeyZ');
  }

  passPressed() {
    return this.hit('KeyX') || this.hit('KeyK');
  }

  pausePressed() {
    return this.hit('KeyP');
  }

  confirmPressed() {
    return this.hit('Enter');
  }

  /** Consume the click: returns the clicked point once, then clears it. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  /** Clear edge-triggered presses at the end of a frame. */
  endFrame() {
    this.pressed.clear();
  }
}
