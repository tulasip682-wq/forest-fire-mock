import { CONFIG } from "../config.js";

/**
 * requestAnimationFrame loop with clamped delta time and smoothed FPS reporting.
 */
export class GameLoop {
  constructor({ update, render }) {
    this.update = update;
    this.render = render;

    this.rafId = null;
    this.running = false;
    this.lastTime = 0;

    this.fps = 60;
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.elapsed = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tick(now) {
    if (!this.running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);

    this.elapsed += dt;
    this.frameCount += 1;
    this.fpsTimer += rawDt;

    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    this.update(dt, this.elapsed);
    this.render(dt, this.elapsed);

    this.rafId = requestAnimationFrame(this._tick);
  }
}
