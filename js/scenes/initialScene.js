import { CONFIG, GAME_STATES } from "../config.js";
import { Player } from "../entities/player.js";
import { EvacuationSystem } from "../systems/evacuationSystem.js";
import { FireSystem } from "../systems/fireSystem.js";
import { HazardSystem } from "../systems/hazardSystem.js";
import { ScoreSystem } from "../systems/scoreSystem.js";
import { ForestEnvironment } from "../world/forestEnvironment.js";

/**
 * Main single-screen forest scene.
 * Integrates forest environment, ranger, wildfire spread, evacuation routes, and hazards.
 */
export class InitialScene {
  constructor(assets) {
    this.assets = assets;
    this.environment = new ForestEnvironment(assets);
    this.evacuation = new EvacuationSystem();
    const isProtected = (x, y) => this.evacuation.isProtected(x, y);
    this.fireSystem = new FireSystem(CONFIG.PLAY_BOUNDS, 44, isProtected);
    this.hazards = new HazardSystem(CONFIG.PLAY_BOUNDS, isProtected);

    // Ambient drifting embers
    this.embers = Array.from({ length: 42 }, (_, i) => this._createEmber(i));

    // Playable Forest Ranger spawned in the central clearing safe zone
    this.player = new Player(assets, CONFIG.WIDTH * 0.5, 490);

    // Level & countdown timer (Level 2: 60s, Level 3: 75s, Level 4: 48s)
    this.scoreSystem = new ScoreSystem();
    this.level = 1;
    this.timeLimit = null;
    this.timeRemaining = null;
  }

  loadLevel(level = 1) {
    this.level = level;
    this.timeLimit = level === 4 ? 48 : level === 3 ? 75 : level === 2 ? 60 : null;
    this.timeRemaining = this.timeLimit;
    this.evacuation.configureLevel(level);
    this.fireSystem.reset(level);
    this.hazards.reset(level);
    this.scoreSystem.reset(level);
    this.environment.resetVegetation();
    this.player.spawn(CONFIG.WIDTH * 0.5, 490);
    if (level === 4) {
      // Level 4 challenge: limited starting health
      this.player.health = 65;
    }
  }

  _createEmber(seedOffset = 0) {
    return {
      x: ((seedOffset * 73) % CONFIG.WIDTH) + Math.random() * 40,
      y: Math.random() * CONFIG.HEIGHT,
      vx: -18 - Math.random() * 28,
      vy: -22 - Math.random() * 38,
      size: 6 + Math.random() * 14,
      alpha: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    };
  }

  resetMarker() {
    this.loadLevel(this.level);
  }

  update(dt, elapsed, input, state) {
    // Animate ambient embers in all non-paused states
    if (state !== GAME_STATES.PAUSED) {
      for (const ember of this.embers) {
        ember.x += (ember.vx + Math.sin(elapsed * 1.4 + ember.phase) * 14) * dt;
        ember.y += ember.vy * dt;

        if (ember.y < -24 || ember.x < -24) {
          ember.x = Math.random() * (CONFIG.WIDTH + 180);
          ember.y = CONFIG.HEIGHT + 16 + Math.random() * 40;
        }
      }
    }

    // Update playable Forest Ranger, wildfire spread, burning vegetation, hazards & safe routes
    if (state === GAME_STATES.PLAYING) {
      this.player.update(dt, input, this.environment, this.fireSystem, this.hazards);
      this.fireSystem.update(dt);
      this.fireSystem.updateVegetation(dt, this.environment.props);
      this.scoreSystem.update(dt, this.player, this.hazards);
      const heatOverwhelmed = this.hazards.update(dt, this.player, this.fireSystem);
      const isProtected =
        this.evacuation.isProtected(this.player.x, this.player.y) ||
        this.scoreSystem.hasActiveShelter();
      const healthDepleted = this.player.updateSurvival(dt, this.hazards, isProtected);
      this.evacuation.update(this.fireSystem, this.hazards);

      if (this.timeRemaining !== null) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this.scoreSystem.calculateFinalScore({
            survived: false,
            health: this.player.health,
            timeRemaining: 0,
            totalTimeLimit: this.timeLimit,
          });
          return GAME_STATES.GAME_OVER;
        }
      }

      if (heatOverwhelmed || healthDepleted) {
        this.scoreSystem.calculateFinalScore({
          survived: false,
          health: this.player.health,
          timeRemaining: this.timeRemaining,
          totalTimeLimit: this.timeLimit,
        });
        return GAME_STATES.GAME_OVER;
      }
      if (this.evacuation.hasReachedExit(this.player.x, this.player.y, this.player.radius)) {
        this.scoreSystem.calculateFinalScore({
          survived: true,
          health: this.player.health,
          timeRemaining: this.timeRemaining,
          totalTimeLimit: this.timeLimit,
        });
        return GAME_STATES.VICTORY;
      }
    }
    return null;
  }

  render(ctx, elapsed, { state, fps, input, showDebug }) {
    // 1. Detailed single-screen natural background, path, far tree line, and grass tufts
    this.environment.renderBackground(ctx, elapsed);

    const showPlayer =
      state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;

    // 2. Expanding fire heat zones, scorched ground marks, safe routes & protected zones
    if (showPlayer) {
      this.fireSystem.renderFireZones(ctx, elapsed);
    }
    this.fireSystem.renderScorchMarks(ctx);
    this.evacuation.render(ctx, elapsed);
    if (showPlayer) {
      this.scoreSystem.renderItems(ctx, elapsed);
    }

    // 3. Depth-sorted forest props (trees, bushes, rocks) + Forest Ranger
    const sortedProps = this.environment.getSortedProps();
    let playerDrawn = false;

    for (const prop of sortedProps) {
      if (showPlayer && !playerDrawn && this.player.y < prop.y) {
        this.player.render(ctx, elapsed);
        playerDrawn = true;
      }
      this.environment.renderProp(ctx, prop, elapsed);
    }

    if (showPlayer && !playerDrawn) {
      this.player.render(ctx, elapsed);
    }

    // Active temporary fire-resistant shelter bubble around the ranger
    if (showPlayer && this.scoreSystem.hasActiveShelter()) {
      ctx.save();
      const pulse = 1 + Math.sin(elapsed * 7) * 0.06;
      ctx.strokeStyle = "rgba(255, 209, 102, 0.85)";
      ctx.fillStyle = "rgba(255, 209, 102, 0.14)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y - 20, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffe69e";
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(`SHELTER ${this.scoreSystem.shelterTimer.toFixed(1)}s`, this.player.x, this.player.y - 58);
      ctx.restore();
    }

    // 4. Active spreading wildfire flames, smoke plumes, falling branches & barriers
    if (showPlayer) {
      this.fireSystem.renderFlames(ctx, elapsed);
      this.fireSystem.renderSmoke(ctx);
      this.hazards.renderWorldHazards(ctx, elapsed);
      this.hazards.renderWarnings(ctx, elapsed);
      this._renderSurvivalHUD(ctx);
      this._renderLevelTimer(ctx);
      this._renderLevel1Guide(ctx, elapsed);
    }

    // 3. Ambient ember particles
    const emberSprite = this.assets.getSprite("ember");
    if (emberSprite) {
      for (const ember of this.embers) {
        ctx.save();
        ctx.globalAlpha = ember.alpha * (0.7 + Math.sin(elapsed * 5 + ember.phase) * 0.3);
        ctx.drawImage(
          emberSprite,
          ember.x - ember.size / 2,
          ember.y - ember.size / 2,
          ember.size,
          ember.size
        );
        ctx.restore();
      }
    }

    // 4. Optional debug overlay & screen boundary guide (toggle with F3)
    if (showDebug) {
      this.environment.renderBoundsDebug(ctx);
      this._renderDebugOverlay(ctx, {
        fps,
        state,
        input,
        propCount: sortedProps.length,
      });
    }
  }

  _renderMarker(ctx, elapsed) {
    const { x, y, radius } = this.marker;
    const halo = radius + 12 + Math.sin(elapsed * 4) * 3;

    // Lantern glow
    const grad = ctx.createRadialGradient(x, y, 2, x, y, halo * 2.2);
    grad.addColorStop(0, "rgba(255, 224, 140, 0.45)");
    grad.addColorStop(1, "rgba(255, 160, 60, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, halo * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(x, y + radius + 3, radius * 0.9, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Marker body
    ctx.fillStyle = "#f3efe6";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ff8c38";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "rgba(243, 239, 230, 0.85)";
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Scout (Phase 2 Test)", x, y - radius - 12);
  }

  _renderSurvivalHUD(ctx) {
    const x = 18;
    const y = 58;
    const w = 194;
    const fireDanger = Math.min(
      100,
      Math.round(Math.max(this.hazards.playerHeat * 100, this.fireSystem.activeCount * 2.2))
    );
    const dangerLabel =
      fireDanger >= 75 ? "CRITICAL" : fireDanger >= 45 ? "HIGH" : fireDanger >= 20 ? "MOD" : "LOW";
    const dangerColor =
      fireDanger >= 75 ? "#ff4229" : fireDanger >= 45 ? "#ff8c38" : fireDanger >= 20 ? "#f2c14e" : "#4cd97b";

    const bars = [
      { label: "HEALTH", value: this.player.health, max: this.player.maxHealth, color: "#4cd97b", text: `${Math.round(this.player.health)}%` },
      { label: "STAMINA", value: this.player.stamina, max: this.player.maxStamina, color: "#f2c14e", text: `${Math.round(this.player.stamina)}%` },
      { label: "SMOKE", value: this.player.smokeExposure, max: this.player.maxSmoke, color: "#9aa5a0", text: `${Math.round(this.player.smokeExposure)}%` },
      { label: "FIRE DANGER", value: fireDanger, max: 100, color: dangerColor, text: dangerLabel },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(10, 15, 12, 0.78)";
    ctx.strokeStyle = fireDanger >= 75 ? "rgba(255, 66, 41, 0.65)" : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 10, w + 20, 136, 12);
    ctx.fill();
    ctx.stroke();

    // Header showing current level
    ctx.fillStyle = "#ff9b38";
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(`LEVEL ${this.level}`, x, y + 4);

    ctx.fillStyle = dangerColor;
    ctx.textAlign = "right";
    ctx.fillText(fireDanger >= 45 ? "APPROACHING FIRE" : "STATUS OK", x + w, y + 4);

    bars.forEach((bar, i) => {
      const by = y + 18 + i * 26;
      const pct = Math.max(0, Math.min(1, bar.value / bar.max));

      ctx.fillStyle = "#d9e0d7";
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(bar.label, x, by + 6);

      ctx.fillStyle = "#e8ece6";
      ctx.textAlign = "right";
      ctx.fillText(bar.text, x + w, by + 6);

      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(x, by + 10, w, 7);

      ctx.fillStyle = bar.label === "SMOKE" && pct > 0.7 ? "#ff6448" : bar.color;
      ctx.fillRect(x, by + 10, w * pct, 7);
    });
    ctx.restore();
  }

  _renderLevelTimer(ctx) {
    const hasTimer = this.timeRemaining !== null;
    const secs = hasTimer ? Math.ceil(this.timeRemaining) : 0;
    const urgent = hasTimer && secs <= 15;
    const px = CONFIG.WIDTH - 178;
    const py = 58;

    ctx.save();
    ctx.fillStyle = urgent ? "rgba(92, 18, 12, 0.85)" : "rgba(10, 16, 12, 0.78)";
    ctx.strokeStyle = urgent ? "#ff5238" : "rgba(255, 184, 76, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px, py, 160, 74, 12);
    ctx.fill();
    ctx.stroke();

    // Countdown readout
    ctx.fillStyle = "#b6c0b2";
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("TIMER", px + 12, py + 18);

    ctx.fillStyle = urgent ? "#ffd166" : "#f3efe6";
    ctx.font = '700 18px "Consolas", monospace';
    ctx.textAlign = "right";
    ctx.fillText(hasTimer ? `${secs}s` : "OPEN", px + 148, py + 21);

    // Live score readout
    ctx.fillStyle = "#b6c0b2";
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("SCORE", px + 12, py + 44);

    ctx.fillStyle = "#6ff2ad";
    ctx.font = '700 18px "Consolas", monospace';
    ctx.textAlign = "right";
    ctx.fillText(`${this.scoreSystem.liveScore}`, px + 148, py + 46);

    // Rescued resources & supplies summary
    ctx.fillStyle = "#d8ddd6";
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(
      `RES: ${this.scoreSystem.resourcesRescued}  •  SUP: ${this.scoreSystem.suppliesCollected}`,
      px + 80,
      py + 64
    );
    ctx.restore();
  }

  _renderLevel1Guide(ctx, elapsed) {
    const exit = this.evacuation.exit;
    const dist = Math.hypot(exit.x - this.player.x, exit.y - this.player.y);

    // Subtle directional chevron above the ranger pointing toward the evacuation exit
    if (dist > 140) {
      const angle = Math.atan2(exit.y - this.player.y, exit.x - this.player.x);
      const ax = this.player.x + Math.cos(angle) * 42;
      const ay = this.player.y - 24 + Math.sin(angle) * 32;
      const pulse = 0.7 + Math.sin(elapsed * 5) * 0.3;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#5ce098";
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distance label near ranger pointing to EVAC EXIT
      ctx.save();
      ctx.fillStyle = "#8bf5b8";
      ctx.font = '700 10px "Consolas", monospace';
      ctx.textAlign = "center";
      ctx.fillText(`EVAC ${Math.round(dist)}px`, this.player.x, this.player.y - 46);
      ctx.restore();
    }

    // Bottom-center objective / tutorial prompt
    const prompt =
      this.level === 4
        ? "LEVEL 4 FIRESTORM: Limited health (65%) • Narrow passages • Reach EXIT fast!"
        : this.level === 3
        ? "LEVEL 3: Adapt to shifting obstacles, falling trees & changing wind!"
        : this.level === 2
        ? "LEVEL 2: Multiple fires closing in — reach EVAC EXIT before time runs out!"
        : !this.player.isMoving && Math.hypot(this.player.x - 640, this.player.y - 490) < 12
        ? "LEVEL 1: Move with WASD / Arrows  •  Hold Shift to Sprint"
        : "Follow the green safe path to EVAC EXIT  •  Avoid red heat & smoke";

    ctx.save();
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(prompt).width;
    const bx = (CONFIG.WIDTH - textW) * 0.5 - 16;
    const by = CONFIG.HEIGHT - 44;

    ctx.fillStyle = "rgba(10, 16, 12, 0.74)";
    ctx.strokeStyle = "rgba(92, 224, 152, 0.38)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, textW + 32, 30, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#eafff2";
    ctx.textAlign = "center";
    ctx.fillText(prompt, CONFIG.WIDTH * 0.5, by + 19);
    ctx.restore();
  }

  _renderDebugOverlay(ctx, { fps, state, input, propCount }) {
    const x = 16;
    const y = CONFIG.HEIGHT - 144;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 9, 0.78)";
    ctx.strokeStyle = "rgba(255, 140, 56, 0.4)";
    ctx.lineWidth = 1;
    ctx.fillRect(x, y - 18, 290, 146);
    ctx.strokeRect(x, y - 18, 290, 146);

    ctx.fillStyle = "#ffd166";
    ctx.font = '600 13px "Consolas", monospace';
    ctx.textAlign = "left";
    ctx.fillText(`DEBUG [F3]`, x + 12, y + 4);

    ctx.fillStyle = "#f3efe6";
    ctx.font = '12px "Consolas", monospace';
    ctx.fillText(`FPS:     ${fps}`, x + 12, y + 26);
    ctx.fillText(`State:   ${state}`, x + 12, y + 44);
    ctx.fillText(`Pointer: ${input.pointer.x}, ${input.pointer.y}`, x + 12, y + 62);
    ctx.fillText(`Ranger:  ${Math.round(this.player.x)}, ${Math.round(this.player.y)} (${this.player.facing})`, x + 12, y + 80);
    ctx.fillText(`Props:   ${propCount} | Single-Screen`, x + 12, y + 98);
    ctx.fillText(`Fire:    ${this.fireSystem.activeCount} active / ${this.fireSystem.burningTreesCount} veg / ${this.fireSystem.scorchedCount} ash`, x + 12, y + 116);
    ctx.restore();
  }
}
