import { GAME_STATES } from "../config.js";

/**
 * Lightweight finite state manager for game flow transitions.
 */
export class GameStateManager {
  constructor(initialState = GAME_STATES.BOOT) {
    this.current = initialState;
    this.previous = null;
    this.listeners = new Set();
  }

  getState() {
    return this.current;
  }

  is(state) {
    return this.current === state;
  }

  setState(nextState, meta = {}) {
    if (this.current === nextState) return false;
    this.previous = this.current;
    this.current = nextState;

    for (const listener of this.listeners) {
      listener(this.current, this.previous, meta);
    }
    return true;
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
