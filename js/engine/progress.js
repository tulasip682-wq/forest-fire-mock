const STORAGE_KEY = "emberwatch_progress_v1";
const TOTAL_LEVELS = 4;

/**
 * Persists sequential level unlocking and completion progress in localStorage.
 */
export class ProgressManager {
  constructor(storage = null) {
    this.storage =
      storage ??
      (typeof window !== "undefined" && window.localStorage
        ? window.localStorage
        : null);
    this.totalLevels = TOTAL_LEVELS;
    this.data = this._load();
  }

  _defaultData() {
    return {
      unlockedUpTo: 1,
      completed: [],
      bestScores: {},
    };
  }

  _load() {
    if (!this.storage) return this._defaultData();
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return this._defaultData();
      const parsed = JSON.parse(raw);
      const unlockedUpTo = Math.max(
        1,
        Math.min(this.totalLevels, Number(parsed.unlockedUpTo) || 1)
      );
      const completed = Array.isArray(parsed.completed)
        ? [...new Set(parsed.completed.map(Number).filter((n) => n >= 1 && n <= this.totalLevels))]
        : [];
      const bestScores =
        parsed.bestScores && typeof parsed.bestScores === "object"
          ? parsed.bestScores
          : {};
      return { unlockedUpTo, completed, bestScores };
    } catch {
      return this._defaultData();
    }
  }

  _save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or privacy mode errors
    }
  }

  isUnlocked(level) {
    return level >= 1 && level <= this.data.unlockedUpTo;
  }

  isCompleted(level) {
    return this.data.completed.includes(level);
  }

  getUnlockedUpTo() {
    return this.data.unlockedUpTo;
  }

  getCompletedLevels() {
    return [...this.data.completed].sort((a, b) => a - b);
  }

  getTotalBestScore() {
    return Object.values(this.data.bestScores || {}).reduce(
      (sum, val) => sum + (Number(val) || 0),
      0
    );
  }

  allLevelsCompleted() {
    return this.data.completed.length >= this.totalLevels;
  }

  completeLevel(level, score = 0) {
    if (level < 1 || level > this.totalLevels) return false;
    let changed = false;

    if (!this.data.completed.includes(level)) {
      this.data.completed.push(level);
      changed = true;
    }

    const prevBest = Number(this.data.bestScores[level] || 0);
    if (score > prevBest) {
      this.data.bestScores[level] = score;
      changed = true;
    }

    const nextUnlock = Math.min(this.totalLevels, level + 1);
    if (nextUnlock > this.data.unlockedUpTo) {
      this.data.unlockedUpTo = nextUnlock;
      changed = true;
    }

    if (changed) this._save();
    return changed;
  }

  reset() {
    this.data = this._defaultData();
    this._save();
  }
}
