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
  constructor(bounds = CONFIG.PLAY_BOUNDS, cellSize = 44, isProtectedFn = () => false) {
    this.bounds = bounds;
    this.cellSize = cellSize;
    this.isProtectedFn = isProtectedFn;

    this.cols = Math.ceil((bounds.right - bounds.left) / cellSize);
    this.rows = Math.ceil((bounds.bottom - bounds.top) / cellSize);

    // Subtle breeze blowing from the eastern wildfire edge toward the clearing
    this.wind = { x: -0.4, y: 0.08 };

    this.cells = [];
    this.smokeParticles = [];
    this.smokeSpawnTimer = 0;
    this.spreadTimer = 0;
    this.spreadInterval = 2.6; // Level 1: slow, readable wildfire spread
    this.activeCount = 0;
    this.scorchedCount = 0;
    this.burningTreesCount = 0;

    this.reset(1);
  }

  reset(level = 1) {
    this.level = level;
    this.spreadInterval = level === 4 ? 1.05 : level === 3 ? 1.35 : level === 2 ? 1.65 : 2.6;
    this.wind =
      level === 4
        ? { x: -0.78, y: 0.35 }
        : level === 3
        ? { x: -0.5, y: 0.4 }
        : level === 2
        ? { x: -0.68, y: 0.14 }
        : { x: -0.4, y: 0.08 };
    this.windShiftTimer = 0;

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

    this.smokeParticles = [];
    this.smokeSpawnTimer = 0;
    this.spreadTimer = 0;
    this.activeCount = 0;
    this.scorchedCount = 0;
    this.burningTreesCount = 0;

    if (level === 4) {
      // Level 4: multiple aggressive fire fronts closing in fast
      this.igniteCell(Math.floor(this.rows * 0.15), this.cols - 2, 1.0);
      this.igniteCell(Math.floor(this.rows * 0.42), this.cols - 2, 1.0);
      this.igniteCell(Math.floor(this.rows * 0.72), this.cols - 2, 1.0);
      this.igniteCell(1, Math.floor(this.cols * 0.38), 0.95);
      this.igniteCell(1, Math.floor(this.cols * 0.62), 0.95);
      this.igniteCell(this.rows - 2, Math.floor(this.cols * 0.35), 0.95);
      this.igniteCell(this.rows - 2, Math.floor(this.cols * 0.65), 0.95);
    } else if (level === 3) {
      // Level 3: unpredictable multi-flank ignition
      this.igniteCell(Math.floor(this.rows * 0.18), this.cols - 3, 1.0);
      this.igniteCell(Math.floor(this.rows * 0.72), this.cols - 2, 0.95);
      this.igniteCell(1, Math.floor(this.cols * 0.48), 0.9);
      this.igniteCell(this.rows - 2, Math.floor(this.cols * 0.42), 0.9);
      this.igniteCell(Math.floor(this.rows * 0.45), Math.floor(this.cols * 0.72), 0.85);
    } else if (level === 2) {
      // Level 2: multiple wildfire sources closing in from several directions
      this.igniteCell(Math.floor(this.rows * 0.2), this.cols - 2, 1.0);
      this.igniteCell(Math.floor(this.rows * 0.65), this.cols - 2, 0.95);
      this.igniteCell(Math.floor(this.rows * 0.15), Math.floor(this.cols * 0.62), 0.9);
      this.igniteCell(this.rows - 2, Math.floor(this.cols * 0.58), 0.85);
    } else {
      // Level 1: slower ignition along the right edge near the horizon glow
      this.igniteCell(Math.floor(this.rows * 0.25), this.cols - 2, 1.0);
      this.igniteCell(Math.floor(this.rows * 0.55), this.cols - 2, 0.9);
    }
  }

  igniteCell(row, col, intensity = 0.85) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return false;
    const cell = this.cells[row][col];
    if (cell.state !== CELL_STATE.CLEAR) return false;

    const { x, y } = this._cellCenter(row, col);
    if (this.isProtectedFn(x, y)) return false;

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

    // Level 3 & 4: unpredictably shift wind direction & spark distant spot fires
    if (this.level >= 3) {
      const shiftInterval = this.level === 4 ? 3.2 : 4.5;
      this.windShiftTimer = (this.windShiftTimer || 0) + dt;
      if (this.windShiftTimer >= shiftInterval) {
        this.windShiftTimer = 0;
        const angle = Math.random() * Math.PI * 2;
        this.wind = {
          x: Math.cos(angle) * 0.85,
          y: Math.sin(angle) * 0.65,
        };
        // Random spot-fire jump
        const rr = Math.floor(Math.random() * this.rows);
        const rc = Math.floor(this.cols * 0.25 + Math.random() * this.cols * 0.7);
        this.igniteCell(rr, rc, 0.65);
      }
    }

    // Spread wildfire to neighbors on interval
    this.spreadTimer += dt;
    if (this.spreadTimer >= this.spreadInterval) {
      this.spreadTimer = 0;
      this._spreadStep();
    }

    // Spawn and update rising smoke particles
    this.smokeSpawnTimer += dt;
    if (this.smokeSpawnTimer >= 0.18 && this.smokeParticles.length < 90) {
      this.smokeSpawnTimer = 0;
      this._spawnSmokeFromActiveFires();
    }
    this._updateSmoke(dt);
  }

  /**
   * Dynamically ignites nearby vegetation (trees/bushes) and turns burning props charred over time.
   */
  updateVegetation(dt, props) {
    let burningTrees = 0;

    for (const prop of props) {
      if (prop.type !== "tree" && prop.type !== "bush") continue;

      if (prop.burnState === "healthy") {
        // Check if any nearby grid cell is actively burning
        const heat = this.getHeatAt(prop.x, prop.y);
        if (heat > 0.35 && Math.random() < dt * 0.85) {
          prop.burnState = "burning";
          prop.burnTimer = 0;
        }
      } else if (prop.burnState === "burning") {
        burningTrees += 1;
        prop.burnTimer += dt;

        // Spawn extra smoke above burning trees/bushes
        if (Math.random() < dt * 3.5 && this.smokeParticles.length < 110) {
          this.smokeParticles.push({
            x: prop.x + (Math.random() - 0.5) * 18,
            y: prop.y - (prop.type === "tree" ? 58 : 20) * prop.scale,
            vx: this.wind.x * 28 + (Math.random() - 0.5) * 14,
            vy: -28 - Math.random() * 22,
            radius: 10 + Math.random() * 10,
            maxRadius: 40 + Math.random() * 22,
            life: 0,
            maxLife: 2.8 + Math.random() * 1.4,
          });
        }

        // Burning trees can spark nearby ground cells
        if (Math.random() < dt * 0.22) {
          const offsetX = (Math.random() - 0.5) * 90;
          const offsetY = (Math.random() - 0.5) * 60;
          this.igniteAt(prop.x + offsetX, prop.y + offsetY, 0.55);
        }

        if (prop.burnTimer >= prop.maxBurnTime) {
          prop.burnState = "charred";
        }
      }
    }

    this.burningTreesCount = burningTrees;
  }

  _spawnSmokeFromActiveFires() {
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state !== CELL_STATE.BURNING) continue;
        if (Math.random() > 0.28) continue;

        const { x, y } = this._cellCenter(r, c);
        this.smokeParticles.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y - 10,
          vx: this.wind.x * 24 + (Math.random() - 0.5) * 12,
          vy: -24 - Math.random() * 20,
          radius: 8 + Math.random() * 8,
          maxRadius: 34 + Math.random() * 18,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.4,
        });
      }
    }
  }

  _updateSmoke(dt) {
    for (let i = this.smokeParticles.length - 1; i >= 0; i -= 1) {
      const p = this.smokeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.smokeParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.life / p.maxLife;
      p.radius = 8 + (p.maxRadius - 8) * t;
    }
  }

  /**
   * Renders soft expanding fire heat zones around burning cells.
   */
  renderFireZones(ctx, elapsed) {
    ctx.save();
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.cells[r][c];
        if (cell.state !== CELL_STATE.BURNING) continue;

        const { x, y } = this._cellCenter(r, c);
        const pulse = 0.94 + Math.sin(elapsed * 3.5 + cell.seed) * 0.06;
        const zoneRadius = this.cellSize * (1.2 + cell.intensity * 0.55) * pulse;
        const grad = ctx.createRadialGradient(x, y, 4, x, y, zoneRadius);
        grad.addColorStop(0, "rgba(255, 96, 20, 0.14)");
        grad.addColorStop(0.65, "rgba(255, 72, 16, 0.05)");
        grad.addColorStop(1, "rgba(255, 72, 16, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, zoneRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Renders rising smoke particles over the wildfire.
   */
  renderSmoke(ctx) {
    ctx.save();
    for (const p of this.smokeParticles) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * 0.28;
      ctx.fillStyle = `rgba(52, 48, 46, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
