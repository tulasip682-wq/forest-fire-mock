/**
 * Centralized keyboard, pointer, and touch input handler.
 * Supports held keys, one-shot "just pressed" edge triggers, and canvas-space pointer coordinates.
 */
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    this.pointer = {
      x: 0,
      y: 0,
      isDown: false,
      justPressed: false,
      justReleased: false,
    };

    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundKeyUp = this._onKeyUp.bind(this);
    this._boundPointerMove = this._onPointerMove.bind(this);
    this._boundPointerDown = this._onPointerDown.bind(this);
    this._boundPointerUp = this._onPointerUp.bind(this);
    this._boundBlur = this._onBlur.bind(this);

    this.attach();
  }

  attach() {
    window.addEventListener("keydown", this._boundKeyDown, { passive: false });
    window.addEventListener("keyup", this._boundKeyUp);
    window.addEventListener("blur", this._boundBlur);

    this.canvas.addEventListener("pointermove", this._boundPointerMove);
    this.canvas.addEventListener("pointerdown", this._boundPointerDown);
    window.addEventListener("pointerup", this._boundPointerUp);
  }

  detach() {
    window.removeEventListener("keydown", this._boundKeyDown);
    window.removeEventListener("keyup", this._boundKeyUp);
    window.removeEventListener("blur", this._boundBlur);

    this.canvas.removeEventListener("pointermove", this._boundPointerMove);
    this.canvas.removeEventListener("pointerdown", this._boundPointerDown);
    window.removeEventListener("pointerup", this._boundPointerUp);
  }

  isDown(code) {
    return this.keysDown.has(code);
  }

  wasPressed(code) {
    return this.keysPressed.has(code);
  }

  wasReleased(code) {
    return this.keysReleased.has(code);
  }

  /**
   * Returns a normalized 2D movement vector from WASD / Arrow keys.
   */
  getMovementVector() {
    let x = 0;
    let y = 0;

    if (this.isDown("KeyA") || this.isDown("ArrowLeft")) x -= 1;
    if (this.isDown("KeyD") || this.isDown("ArrowRight")) x += 1;
    if (this.isDown("KeyW") || this.isDown("ArrowUp")) y -= 1;
    if (this.isDown("KeyS") || this.isDown("ArrowDown")) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }

    return { x, y };
  }

  /**
   * Must be called once at the end of each update tick to clear edge triggers.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
  }

  _onKeyDown(event) {
    const code = event.code;
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "F3"].includes(code)
    ) {
      event.preventDefault();
    }

    if (!this.keysDown.has(code)) {
      this.keysPressed.add(code);
    }
    this.keysDown.add(code);
  }

  _onKeyUp(event) {
    const code = event.code;
    this.keysDown.delete(code);
    this.keysReleased.add(code);
  }

  _updatePointerCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / Math.max(rect.width, 1);
    const scaleY = this.canvas.height / Math.max(rect.height, 1);

    this.pointer.x = Math.round((event.clientX - rect.left) * scaleX);
    this.pointer.y = Math.round((event.clientY - rect.top) * scaleY);
  }

  _onPointerMove(event) {
    this._updatePointerCoords(event);
  }

  _onPointerDown(event) {
    this._updatePointerCoords(event);
    if (!this.pointer.isDown) {
      this.pointer.justPressed = true;
    }
    this.pointer.isDown = true;
  }

  _onPointerUp(event) {
    this._updatePointerCoords(event);
    if (this.pointer.isDown) {
      this.pointer.justReleased = true;
    }
    this.pointer.isDown = false;
  }

  _onBlur() {
    this.keysDown.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.isDown = false;
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
  }
}
