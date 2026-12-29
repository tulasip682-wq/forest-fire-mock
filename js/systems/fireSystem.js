import { CONFIG } from "../config.js";

export const CELL_STATE = Object.freeze({
  CLEAR: 0,
  BURNING: 1,
  SCORCHED: 2,
});

/**
 * Grid-based wildfire simulation with wind-biased spreading flames,
 * scorched ground marks, and helper queries for heat/extinguishing.
 */
export class FireSystem {
  constructor(bounds = CONFIG.PLAY_BOUNDS, cellSize = 44) {
    this.bounds = bounds;
    this.cellSize = cellSize;

    this.cols = Math.ceil((bounds.right - bounds.left) / cellSize);
    this.rows = Math.ceil((bounds.bottom - bounds.top) / cellSize);

    // Subtle breeze blowing from the eastern wildfire edge toward the clearing
    this.wind = { x: -0.6, y: 0.1 };

    this.cells = [];
    this.spreadTimer = 0;
    this.spreadInterval = 1.65; // Seconds between spread ticks
    this.activeCount = 0;
    this.scorchedCount = 0;

    this.reset();
  }

  reset() {
    this.cells = [];
    for (let r = 0; r < this.rows; r += 1) {
      const row = [];
      for (let c = 0; c < this.cols; c += 1) {
        row.push({
          state: CELL_STATE.CLEAR,
          intensity: 0,
          burnTime: 0,
          maxBurnTime: 14 + Math.random() * 10,
          seed: Math.random() * Math.PI * 2,
        });
      }
      this.cells.push(row);
    }

    this.spreadTimer = 0;
    this.activeCount = 0;
    this.scorchedCount = 0;

    // Seed initial ignition points along the right edge near the horizon glow
    this.igniteCell(Math.floor(this.rows * 0.25), this.cols - 2, 1.0);
    this.igniteCell(Math.floor(this.rows * 0.55), this.cols - 2, 0.9);
  }

  igniteCell(row, col, intensity = 0.85) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return false;
    const cell = this.cells[row][col];
    if (cell.state !== CELL_STATE.CLEAR) return false;

    cell.state = CELL_STATE.BURNING;
    cell.intensity = intensity;
    cell.burnTime = 0;
    this.activeCount += 1;
    return true;
  }

  igniteAt(x, y, intensity = 0.85) {
    const col = Math.floor((x - this.bounds.left) / this.cellSize);
    const row = Math.floor((y - this.bounds.top) / this.cellSize);
    return this.igniteCell(row, col, intensity);
  }

  getHeatAt(x, y) {
    const col = Math.floor((x - this.bounds.left) / this.cellSize);
    const row = Math.floor((y - this.bounds.top) / this.cellSize);
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return 0;

    const cell = this.cells[row][col];
    return cell.state === CELL_STATE.BURNING ? cell.intensity : 0;
  }

  update(dt) {
    let active = 0;
    let scorched = 0;

    // Update burning cells
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state === CELL_STATE.BURNING) {
          cell.burnTime += dt;
          if (cell.burnTime < 2.2) {
            cell.intensity = Math.min(1, 0.45 + (cell.burnTime / 2.2) * 0.55);
          } else if (cell.burnTime > cell.maxBurnTime - 3) {
            cell.intensity = Math.max(0.15, (cell.maxBurnTime - cell.burnTime) / 3);
          }

          if (cell.burnTime >= cell.maxBurnTime) {
            cell.state = CELL_STATE.SCORCHED;
            cell.intensity = 0;
            scorched += 1;
          } else {
            active += 1;
          }
        } else if (cell.state === CELL_STATE.SCORCHED) {
          scorched += 1;
        }
      }
    }

    this.activeCount = active;
    this.scorchedCount = scorched;

    // Spread wildfire to neighbors on interval
    this.spreadTimer += dt;
    if (this.spreadTimer >= this.spreadInterval) {
      this.spreadTimer = 0;
      this._spreadStep();
    }
  }

  _spreadStep() {
    const toIgnite = [];

    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state !== CELL_STATE.BURNING || cell.intensity < 0.55) continue;

        const neighbors = [
          { dr: -1, dc: 0 },
          { dr: 1, dc: 0 },
          { dr: 0, dc: -1 },
          { dr: 0, dc: 1 },
        ];

        for (const { dr, dc } of neighbors) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
          if (this.cells[nr][nc].state !== CELL_STATE.CLEAR) continue;

          // Base chance boosted by wind alignment
          const windAlign = Math.max(0, dc * this.wind.x + dr * this.wind.y);
          const chance = 0.08 + windAlign * 0.14;
          if (Math.random() < chance) {
            toIgnite.push({ row: nr, col: nc });
          }
        }
      }
    }

    for (const target of toIgnite) {
      this.igniteCell(target.row, target.col, 0.5);
    }
  }

  _cellCenter(row, col) {
    return {
      x: this.bounds.left + col * this.cellSize + this.cellSize * 0.5,
      y: this.bounds.top + row * this.cellSize + this.cellSize * 0.5,
    };
  }

  /**
   * Renders dark scorched ash marks beneath actors and props.
   */
  renderScorchMarks(ctx) {
    ctx.save();
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state !== CELL_STATE.SCORCHED && cell.state !== CELL_STATE.BURNING) {
          continue;
        }
        const { x, y } = this._cellCenter(r, c);
        const radius = this.cellSize * (cell.state === CELL_STATE.SCORCHED ? 0.58 : 0.45);
        ctx.fillStyle =
          cell.state === CELL_STATE.SCORCHED
            ? "rgba(18, 15, 13, 0.58)"
            : "rgba(35, 18, 10, 0.42)";
        ctx.beginPath();
        ctx.ellipse(x, y, radius, radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Renders animated glowing flames over burning cells.
   */
  renderFlames(ctx, elapsed) {
    ctx.save();
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state !== CELL_STATE.BURNING) continue;

        const { x, y } = this._cellCenter(r, c);
        const flicker = 0.86 + Math.sin(elapsed * 9.5 + cell.seed) * 0.14;
        const size = this.cellSize * 0.62 * cell.intensity * flicker;

        // Ground heat glow
        const glow = ctx.createRadialGradient(x, y, 2, x, y, size * 1.45);
        glow.addColorStop(0, "rgba(255, 150, 40, 0.42)");
        glow.addColorStop(1, "rgba(255, 60, 10, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, size * 1.45, 0, Math.PI * 2);
        ctx.fill();

        // Outer flame tongue
        ctx.fillStyle = "rgba(240, 82, 22, 0.88)";
        ctx.beginPath();
        ctx.moveTo(x - size * 0.48, y + 6);
        ctx.quadraticCurveTo(x - size * 0.25, y - size * 0.75, x + Math.sin(elapsed * 12 + cell.seed) * 4, y - size * 1.15);
        ctx.quadraticCurveTo(x + size * 0.35, y - size * 0.7, x + size * 0.48, y + 6);
        ctx.closePath();
        ctx.fill();

        // Inner bright core
        ctx.fillStyle = "rgba(255, 220, 96, 0.92)";
        ctx.beginPath();
        ctx.moveTo(x - size * 0.24, y + 5);
        ctx.quadraticCurveTo(x, y - size * 0.72, x + size * 0.24, y + 5);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
