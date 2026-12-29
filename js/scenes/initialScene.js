import { CONFIG, GAME_STATES } from "../config.js";

/**
 * Initial atmospheric forest scene rendered on the canvas.
 * Validates asset rendering, game loop delta timing, input handling, and state transitions.
 */
export class InitialScene {
  constructor(assets) {
    this.assets = assets;

    // Static layered forest layout (far -> mid -> near)
    this.trees = this._generateTreeLayers();

    // Ambient drifting embers
    this.embers = Array.from({ length: 42 }, (_, i) => this._createEmber(i));

    // Simple controllable marker in PLAYING state to verify input handling
    this.marker = {
      x: CONFIG.WIDTH * 0.5,
      y: CONFIG.HEIGHT * 0.72,
      speed: 260,
      radius: 14,
    };
  }

  _generateTreeLayers() {
    const layers = [
      { spriteKey: "pineFar", count: 16, yBase: 410, scaleMin: 0.7, scaleMax: 0.95 },
      { spriteKey: "pineMid", count: 14, yBase: 470, scaleMin: 0.95, scaleMax: 1.2 },
      { spriteKey: "pineNear", count: 10, yBase: 560, scaleMin: 1.25, scaleMax: 1.65 },
    ];

    const trees = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (const layer of layers) {
      for (let i = 0; i < layer.count; i += 1) {
        const spacing = CONFIG.WIDTH / layer.count;
        const x = i * spacing + (rand() - 0.5) * spacing * 0.8;
        const scale = layer.scaleMin + rand() * (layer.scaleMax - layer.scaleMin);
        const y = layer.yBase + (rand() - 0.5) * 38;
        trees.push({
          spriteKey: layer.spriteKey,
          x,
          y,
          scale,
        });
      }
    }

    return trees;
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
    this.marker.x = CONFIG.WIDTH * 0.5;
    this.marker.y = CONFIG.HEIGHT * 0.72;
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

    // Move the scout marker when actively playing
    if (state === GAME_STATES.PLAYING) {
      const move = input.getMovementVector();
      this.marker.x += move.x * this.marker.speed * dt;
      this.marker.y += move.y * this.marker.speed * dt;

      // Clamp inside the lower playable forest clearing
      const pad = this.marker.radius + 16;
      this.marker.x = Math.max(pad, Math.min(CONFIG.WIDTH - pad, this.marker.x));
      this.marker.y = Math.max(CONFIG.HEIGHT * 0.52, Math.min(CONFIG.HEIGHT - pad, this.marker.y));
    }
  }

  render(ctx, elapsed, { state, fps, input, showDebug }) {
    const w = CONFIG.WIDTH;
    const h = CONFIG.HEIGHT;
    const p = CONFIG.PALETTE;

    // 1. Sky gradient with subtle distant wildfire glow on the horizon
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    skyGrad.addColorStop(0, p.skyTop);
    skyGrad.addColorStop(0.58, p.skyMid);
    skyGrad.addColorStop(1, p.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Pulsing horizon fire glow
    const pulse = 0.9 + Math.sin(elapsed * 2.1) * 0.1;
    const glowGrad = ctx.createRadialGradient(
      w * 0.78,
      h * 0.52,
      20,
      w * 0.78,
      h * 0.52,
      460 * pulse
    );
    glowGrad.addColorStop(0, "rgba(255, 130, 42, 0.36)");
    glowGrad.addColorStop(0.45, "rgba(210, 74, 24, 0.16)");
    glowGrad.addColorStop(1, "rgba(210, 74, 24, 0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, w, h);

    // 3. Soft drifting smoke band
    ctx.fillStyle = p.smoke;
    for (let i = 0; i < 4; i += 1) {
      const drift = ((elapsed * (16 + i * 5) + i * 320) % (w + 420)) - 210;
      ctx.beginPath();
      ctx.ellipse(w - drift, h * (0.28 + i * 0.06), 210, 48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Forest floor gradient
    const groundGrad = ctx.createLinearGradient(0, h * 0.5, 0, h);
    groundGrad.addColorStop(0, p.groundBase);
    groundGrad.addColorStop(1, "#121b12");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, h * 0.5, w, h * 0.5);

    // 5. Layered pine tree silhouettes from cached procedural sprites
    for (const tree of this.trees) {
      const sprite = this.assets.getSprite(tree.spriteKey);
      if (!sprite) continue;
      const drawW = sprite.width * tree.scale;
      const drawH = sprite.height * tree.scale;
      ctx.drawImage(sprite, tree.x - drawW / 2, tree.y - drawH, drawW, drawH);
    }

    // 6. Controllable ranger placeholder marker in PLAYING / PAUSED states
    if (state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED) {
      this._renderMarker(ctx, elapsed);
    }

    // 7. Ambient ember particles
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

    // 8. Optional debug overlay (toggle with F3)
    if (showDebug) {
      this._renderDebugOverlay(ctx, { fps, state, input });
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
    ctx.fillText("Scout (Phase 1 Test)", x, y - radius - 12);
  }

  _renderDebugOverlay(ctx, { fps, state, input }) {
    const x = 16;
    const y = CONFIG.HEIGHT - 126;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 9, 0.78)";
    ctx.strokeStyle = "rgba(255, 140, 56, 0.4)";
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, 280, 110);
    ctx.strokeRect(x, y, 280, 110);

    ctx.fillStyle = "#ffd166";
    ctx.font = '600 13px "Consolas", monospace';
    ctx.textAlign = "left";
    ctx.fillText(`DEBUG [F3]`, x + 12, y + 22);

    ctx.fillStyle = "#f3efe6";
    ctx.font = '12px "Consolas", monospace';
    ctx.fillText(`FPS:     ${fps}`, x + 12, y + 44);
    ctx.fillText(`State:   ${state}`, x + 12, y + 62);
    ctx.fillText(`Pointer: ${input.pointer.x}, ${input.pointer.y}`, x + 12, y + 80);
    ctx.fillText(`Marker:  ${Math.round(this.marker.x)}, ${Math.round(this.marker.y)}`, x + 12, y + 98);
    ctx.restore();
  }
}
