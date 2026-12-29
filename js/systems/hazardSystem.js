import { CONFIG } from "../config.js";

/**
 * Manages secondary wildfire hazards:
 * - Spreading low-lying smoke clouds (slow movement & reduce visibility)
 * - Falling burning branches with ground telegraph warnings
 * - Temporary fire barriers created by fallen branches
 * - Heat exposure meter with visual danger warnings
 */
export class HazardSystem {
  constructor(bounds = CONFIG.PLAY_BOUNDS, isProtectedFn = () => false) {
    this.bounds = bounds;
    this.isProtectedFn = isProtectedFn;

    this.smokeClouds = [];
    this.fallingBranches = [];
    this.barriers = [];

    this.branchSpawnTimer = 0;
    this.branchInterval = 6.5; // Level 1: fewer, more predictable falling branches

    this.playerHeat = 0; // 0..1 instantaneous danger level
    this.heatExposure = 0; // 0..100 accumulated heat (100 => GAME_OVER)
    this.inSmoke = false;

    this.reset(1);
  }

  reset(level = 1) {
    this.level = level;
    this.branchInterval = level === 4 ? 1.8 : level === 3 ? 2.4 : level === 2 ? 3.6 : 6.5;
    this.smokeClouds =
      level === 4
        ? [
            this._createSmokeCloud(1120, 300, 125),
            this._createSmokeCloud(960, 480, 130),
            this._createSmokeCloud(780, 350, 118),
            this._createSmokeCloud(640, 595, 112),
            this._createSmokeCloud(460, 320, 108),
            this._createSmokeCloud(320, 490, 96),
          ]
        : level === 3
        ? [
            this._createSmokeCloud(1100, 310, 110),
            this._createSmokeCloud(920, 500, 120),
            this._createSmokeCloud(740, 360, 100),
            this._createSmokeCloud(560, 590, 96),
            this._createSmokeCloud(410, 330, 88),
          ]
        : level === 2
        ? [
            this._createSmokeCloud(1090, 320, 105),
            this._createSmokeCloud(960, 520, 118),
            this._createSmokeCloud(780, 390, 92),
            this._createSmokeCloud(620, 580, 88),
          ]
        : [
            this._createSmokeCloud(1080, 340, 95),
            this._createSmokeCloud(980, 520, 110),
          ];
    this.fallingBranches = [];
    this.barriers = [];
    this.branchSpawnTimer = level === 4 ? 0.6 : level === 3 ? 0.9 : level === 2 ? 1.2 : 1.8;
    this.playerHeat = 0;
    this.heatExposure = 0;
    this.inSmoke = false;

    // Level 3 & 4: shifting boulder/log obstacles that slide across forest lanes
    this.shiftingObstacles =
      level === 4
        ? [
            { x: 510, y: 340, minY: 270, maxY: 465, vy: 76, radius: 24, label: "SHIFTING LOG" },
            { x: 350, y: 510, minY: 360, maxY: 620, vy: -70, radius: 24, label: "ROLLING ROCK" },
            { x: 215, y: 390, minY: 280, maxY: 560, vy: 64, radius: 22, label: "SHIFTING LOG" },
          ]
        : level === 3
        ? [
            { x: 480, y: 340, minY: 280, maxY: 455, vy: 58, radius: 22, label: "SHIFTING LOG" },
            { x: 300, y: 510, minY: 365, maxY: 615, vy: -52, radius: 22, label: "ROLLING ROCK" },
          ]
        : [];
  }

  _createSmokeCloud(x, y, radius) {
    return {
      x,
      y,
      radius,
      maxRadius: radius + 45,
      vx: -18 - Math.random() * 14,
      vy: (Math.random() - 0.5) * 6,
      alpha: 0.22,
    };
  }

  /**
   * Returns true if (x, y) is blocked by a temporary fire barrier or shifting obstacle.
   */
  isBlockedByBarrier(x, y, radius = 14) {
    for (const b of this.barriers) {
      if (Math.hypot(x - b.x, y - b.y) < b.radius + radius) {
        return true;
      }
    }
    for (const obs of this.shiftingObstacles || []) {
      if (Math.hypot(x - obs.x, y - obs.y) < obs.radius + radius) {
        return true;
      }
    }
    return false;
  }

  /**
   * Returns movement speed multiplier (slows slightly in thick smoke).
   */
  getSpeedMultiplier() {
    return this.inSmoke ? 0.74 : 1.0;
  }

  update(dt, player, fireSystem) {
    // 1. Update spreading smoke clouds
    for (const cloud of this.smokeClouds) {
      cloud.x += cloud.vx * dt;
      cloud.y += cloud.vy * dt;
      if (cloud.radius < cloud.maxRadius) {
        cloud.radius += dt * 2.4;
      }
      if (cloud.x < this.bounds.left - cloud.radius) {
        cloud.x = this.bounds.right + cloud.radius * 0.6;
        cloud.y = this.bounds.top + 60 + Math.random() * (this.bounds.bottom - this.bounds.top - 120);
        cloud.radius = 75 + Math.random() * 30;
      }
    }

    // 2. Spawn falling burning branches periodically outside protected zones
    this.branchSpawnTimer -= dt;
    if (this.branchSpawnTimer <= 0 && this.fallingBranches.length < 3) {
      this.branchSpawnTimer = this.branchInterval + Math.random() * 2.5;
      this._spawnFallingBranch();
    }

    // 3. Update falling branches & convert impacts into temporary fire barriers
    for (let i = this.fallingBranches.length - 1; i >= 0; i -= 1) {
      const br = this.fallingBranches[i];
      br.timer += dt;
      if (br.timer >= br.fallDuration) {
        this.barriers.push({
          x: br.targetX,
          y: br.targetY,
          radius: 26,
          life: 0,
          maxLife: 11 + Math.random() * 4,
          seed: Math.random() * Math.PI * 2,
        });
        fireSystem.igniteAt(br.targetX, br.targetY, 0.75);
        this.fallingBranches.splice(i, 1);
      }
    }

    // 4. Update temporary fire barriers & Level 3 shifting obstacles
    for (let i = this.barriers.length - 1; i >= 0; i -= 1) {
      const b = this.barriers[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.barriers.splice(i, 1);
      }
    }

    for (const obs of this.shiftingObstacles || []) {
      obs.y += obs.vy * dt;
      if (obs.y <= obs.minY || obs.y >= obs.maxY) {
        obs.y = Math.max(obs.minY, Math.min(obs.maxY, obs.y));
        obs.vy *= -1;
      }
    }

    // 5. Evaluate player proximity to heat zones & smoke clouds
    this.inSmoke = this.smokeClouds.some(
      (c) => Math.hypot(player.x - c.x, player.y - c.y) < c.radius * 0.85
    );

    let maxHeat = fireSystem.getHeatAt(player.x, player.y);

    // Check nearby fire cells around the player for proximity warning
    const sampleOffsets = [
      [48, 0],
      [-48, 0],
      [0, 48],
      [0, -48],
    ];
    for (const [ox, oy] of sampleOffsets) {
      const h = fireSystem.getHeatAt(player.x + ox, player.y + oy) * 0.65;
      if (h > maxHeat) maxHeat = h;
    }

    for (const b of this.barriers) {
      const dist = Math.hypot(player.x - b.x, player.y - b.y);
      if (dist < 85) {
        const h = (1 - dist / 85) * 0.9;
        if (h > maxHeat) maxHeat = h;
      }
    }

    // Protected zones cool the player down rapidly
    if (this.isProtectedFn(player.x, player.y)) {
      this.playerHeat = Math.max(0, this.playerHeat - dt * 2.5);
      this.heatExposure = Math.max(0, this.heatExposure - dt * 22);
      return false;
    }

    this.playerHeat = maxHeat;
    if (maxHeat > 0.35) {
      this.heatExposure = Math.min(100, this.heatExposure + maxHeat * dt * 24);
    } else if (this.inSmoke) {
      this.heatExposure = Math.min(100, this.heatExposure + dt * 5);
    } else {
      this.heatExposure = Math.max(0, this.heatExposure - dt * 10);
    }

    return this.heatExposure >= 100;
  }

  _spawnFallingBranch() {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const tx = this.bounds.left + 120 + Math.random() * (this.bounds.right - this.bounds.left - 240);
      const ty = this.bounds.top + 60 + Math.random() * (this.bounds.bottom - this.bounds.top - 120);
      if (!this.isProtectedFn(tx, ty)) {
        this.fallingBranches.push({
          targetX: tx,
          targetY: ty,
          timer: 0,
          fallDuration: 1.55,
        });
        return;
      }
    }
  }

  renderWorldHazards(ctx, elapsed) {
    ctx.save();

    // 1. Temporary fire barriers (burning fallen log walls)
    for (const b of this.barriers) {
      const fade = b.life > b.maxLife - 2 ? (b.maxLife - b.life) / 2 : 1;
      ctx.globalAlpha = fade;

      // Ground heat ring
      const glow = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.radius * 2);
      glow.addColorStop(0, "rgba(255, 118, 28, 0.42)");
      glow.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 2, 0, Math.PI * 2);
      ctx.fill();

      // Charred fallen log bar
      ctx.fillStyle = "#2b1911";
      ctx.beginPath();
      ctx.roundRect(b.x - 24, b.y - 7, 48, 14, 5);
      ctx.fill();

      // Flickering flame ridge
      const flick = Math.sin(elapsed * 12 + b.seed) * 4;
      ctx.fillStyle = "#ff6a1a";
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 10 + flick * 0.3, 20, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 8, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    // 2. Falling burning branches with warning telegraph rings
    for (const br of this.fallingBranches) {
      const t = br.timer / br.fallDuration;
      const pulse = 0.75 + Math.sin(elapsed * 18) * 0.25;

      // Target warning ring on ground
      ctx.strokeStyle = `rgba(255, 92, 36, ${0.4 + 0.55 * t})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(br.targetX, br.targetY, 28 * (1 - t * 0.35), 18 * (1 - t * 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();

      // Warning "!" marker
      ctx.fillStyle = `rgba(255, 220, 110, ${pulse})`;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("!", br.targetX, br.targetY + 5);

      // Falling flaming branch streaking from sky
      const fallY = br.targetY - (1 - t) * 320;
      const fallX = br.targetX + (1 - t) * 45;
      ctx.strokeStyle = "#ff8c28";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fallX - 10, fallY - 10);
      ctx.lineTo(fallX + 12, fallY + 8);
      ctx.stroke();

      ctx.fillStyle = "#ffe082";
      ctx.beginPath();
      ctx.arc(fallX + 4, fallY, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Level 3 shifting obstacles (rolling rocks / sliding fallen logs)
    for (const obs of this.shiftingObstacles || []) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y + obs.radius * 0.65, obs.radius * 1.1, obs.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#534234";
      ctx.strokeStyle = "#d99b4e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 224, 160, 0.85)";
      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("SHIFTING", obs.x, obs.y + 3);
      ctx.restore();
    }

    // 4. Spreading smoke clouds
    for (const cloud of this.smokeClouds) {
      const grad = ctx.createRadialGradient(
        cloud.x,
        cloud.y,
        cloud.radius * 0.15,
        cloud.x,
        cloud.y,
        cloud.radius
      );
      grad.addColorStop(0, "rgba(42, 38, 36, 0.32)");
      grad.addColorStop(1, "rgba(42, 38, 36, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Renders screen-edge heat vignette & warning banner when player approaches danger.
   */
  renderWarnings(ctx, elapsed) {
    const danger = Math.max(this.playerHeat, this.heatExposure / 100);
    if (danger > 0.15) {
      ctx.save();
      const pulse = 0.85 + Math.sin(elapsed * 8) * 0.15;
      const alpha = Math.min(0.42, danger * 0.42) * pulse;
      const grad = ctx.createRadialGradient(
        CONFIG.WIDTH * 0.5,
        CONFIG.HEIGHT * 0.5,
        CONFIG.HEIGHT * 0.28,
        CONFIG.WIDTH * 0.5,
        CONFIG.HEIGHT * 0.5,
        CONFIG.WIDTH * 0.62
      );
      grad.addColorStop(0, "rgba(255, 64, 16, 0)");
      grad.addColorStop(1, `rgba(220, 48, 12, ${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      ctx.restore();
    }

    // Heat exposure bar (top-center)
    if (this.heatExposure > 2 || this.playerHeat > 0.25 || this.inSmoke) {
      const barW = 220;
      const barH = 10;
      const bx = (CONFIG.WIDTH - barW) * 0.5;
      const by = 22;

      ctx.save();
      ctx.fillStyle = "rgba(12, 16, 13, 0.78)";
      ctx.strokeStyle = "rgba(255, 140, 56, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - 6, by - 6, barW + 12, barH + 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(bx, by, barW, barH);

      const pct = Math.min(1, this.heatExposure / 100);
      ctx.fillStyle = pct > 0.7 ? "#ff4229" : "#ff9b38";
      ctx.fillRect(bx, by, barW * pct, barH);

      const label =
        this.playerHeat > 0.35
          ? "WARNING: EXTREME HEAT"
          : this.inSmoke
          ? "THICK SMOKE — SLOWED"
          : "COOLING DOWN";

      ctx.fillStyle = this.playerHeat > 0.35 ? "#ffd166" : "#d8ddd6";
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(label, CONFIG.WIDTH * 0.5, by + 23);
      ctx.restore();
    }
  }
}
