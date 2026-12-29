import { CONFIG, GAME_STATES } from "../config.js";
import { Player } from "../entities/player.js";
import { ForestEnvironment } from "../world/forestEnvironment.js";

/**
 * Main single-screen forest scene.
 * Preserves Phase 1-2 features and renders the playable Phase 3 Forest Ranger.
 */
export class InitialScene {
  constructor(assets) {
    this.assets = assets;
    this.environment = new ForestEnvironment(assets);

    // Ambient drifting embers
    this.embers = Array.from({ length: 42 }, (_, i) => this._createEmber(i));

    // Playable Forest Ranger spawned in the central clearing
    this.player = new Player(assets, CONFIG.WIDTH * 0.5, 490);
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
    this.player.spawn(CONFIG.WIDTH * 0.5, 490);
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

    // Update playable Forest Ranger when actively playing
    if (state === GAME_STATES.PLAYING) {
      this.player.update(dt, input, this.environment);
    }
  }

  render(ctx, elapsed, { state, fps, input, showDebug }) {
    // 1. Detailed single-screen natural background, path, far tree line, and grass tufts
    this.environment.renderBackground(ctx, elapsed);

    // 2. Depth-sorted forest props (trees, bushes, rocks) + Forest Ranger
    const showPlayer =
      state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;
    const sortedProps = this.environment.getSortedProps();
    let playerDrawn = false;

    for (const prop of sortedProps) {
      if (showPlayer && !playerDrawn && this.player.y < prop.y) {
        this.player.render(ctx, elapsed);
        playerDrawn = true;
      }
      this.environment.renderProp(ctx, prop);
    }

    if (showPlayer && !playerDrawn) {
      this.player.render(ctx, elapsed);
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

  _renderDebugOverlay(ctx, { fps, state, input, propCount }) {
    const x = 16;
    const y = CONFIG.HEIGHT - 144;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 9, 0.78)";
    ctx.strokeStyle = "rgba(255, 140, 56, 0.4)";
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, 290, 128);
    ctx.strokeRect(x, y, 290, 128);

    ctx.fillStyle = "#ffd166";
    ctx.font = '600 13px "Consolas", monospace';
    ctx.textAlign = "left";
    ctx.fillText(`DEBUG [F3]`, x + 12, y + 22);

    ctx.fillStyle = "#f3efe6";
    ctx.font = '12px "Consolas", monospace';
    ctx.fillText(`FPS:     ${fps}`, x + 12, y + 44);
    ctx.fillText(`State:   ${state}`, x + 12, y + 62);
    ctx.fillText(`Pointer: ${input.pointer.x}, ${input.pointer.y}`, x + 12, y + 80);
    ctx.fillText(`Ranger:  ${Math.round(this.player.x)}, ${Math.round(this.player.y)} (${this.player.facing})`, x + 12, y + 98);
    ctx.fillText(`Props:   ${propCount} | Single-Screen`, x + 12, y + 116);
    ctx.restore();
  }
}
