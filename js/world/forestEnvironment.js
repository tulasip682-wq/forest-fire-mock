import { CONFIG } from "../config.js";

/**
 * Single-screen, camera-free forest environment with layered background,
 * winding dirt path, grass tufts, rocks, bushes, pine trees, and screen boundaries.
 */
export class ForestEnvironment {
  constructor(assets) {
    this.assets = assets;
    this.bounds = CONFIG.PLAY_BOUNDS;

    this.grassPatches = this._generateGrassPatches();
    this.grassTufts = this._generateGrassTufts();
    this.farTrees = this._generateFarTreeLine();
    this.props = this._generatePlayfieldProps();
  }

  _seededRand(seed) {
    let s = seed;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  _generateGrassPatches() {
    const rand = this._seededRand(4201);
    const patches = [];
    for (let i = 0; i < 24; i += 1) {
      patches.push({
        x: rand() * CONFIG.WIDTH,
        y: 235 + rand() * (CONFIG.HEIGHT - 255),
        rx: 48 + rand() * 88,
        ry: 16 + rand() * 28,
        alpha: 0.16 + rand() * 0.18,
      });
    }
    return patches;
  }

  _generateGrassTufts() {
    const rand = this._seededRand(9012);
    const tufts = [];
    for (let i = 0; i < 64; i += 1) {
      const x = 24 + rand() * (CONFIG.WIDTH - 48);
      const y = 240 + rand() * (CONFIG.HEIGHT - 260);
      // Avoid placing dense tufts directly on the central dirt clearing
      if (this._isOnPath(x, y)) continue;
      tufts.push({
        x,
        y,
        scale: 0.7 + rand() * 0.65,
        phase: rand() * Math.PI * 2,
      });
    }
    return tufts;
  }

  _generateFarTreeLine() {
    const rand = this._seededRand(1337);
    const trees = [];
    const count = 22;
    for (let i = 0; i < count; i += 1) {
      const spacing = CONFIG.WIDTH / count;
      trees.push({
        spriteKey: "pineFar",
        x: i * spacing + (rand() - 0.5) * spacing * 0.7,
        y: 238 + (rand() - 0.5) * 18,
        scale: 0.62 + rand() * 0.28,
      });
    }
    return trees;
  }

  _generatePlayfieldProps() {
    const props = [];

    // Perimeter & scenic midground trees (keeps central clearing open for gameplay)
    const treeLayout = [
      { x: 92, y: 310, scale: 1.05, spriteKey: "pineMid" },
      { x: 210, y: 278, scale: 0.92, spriteKey: "pineMid" },
      { x: 1090, y: 288, scale: 0.96, spriteKey: "pineMid" },
      { x: 1188, y: 325, scale: 1.08, spriteKey: "pineMid" },

      { x: 74, y: 455, scale: 1.24, spriteKey: "pineNear" },
      { x: 185, y: 505, scale: 1.18, spriteKey: "pineNear" },
      { x: 1118, y: 495, scale: 1.2, spriteKey: "pineNear" },
      { x: 1216, y: 450, scale: 1.28, spriteKey: "pineNear" },

      { x: 350, y: 295, scale: 0.88, spriteKey: "pineMid" },
      { x: 945, y: 300, scale: 0.9, spriteKey: "pineMid" },

      { x: 86, y: 650, scale: 1.38, spriteKey: "pineNear" },
      { x: 1196, y: 655, scale: 1.35, spriteKey: "pineNear" },
    ];

    for (const t of treeLayout) {
      props.push({
        type: "tree",
        burnState: "healthy", // "healthy" | "burning" | "charred"
        burnTimer: 0,
        maxBurnTime: 18,
        ...t,
      });
    }

    // Bushes & undergrowth
    const bushLayout = [
      { x: 148, y: 365, scale: 0.95 },
      { x: 290, y: 342, scale: 0.85 },
      { x: 420, y: 312, scale: 0.78 },
      { x: 868, y: 318, scale: 0.82 },
      { x: 1020, y: 358, scale: 0.92 },
      { x: 1142, y: 382, scale: 0.9 },
      { x: 256, y: 580, scale: 1.05 },
      { x: 425, y: 642, scale: 0.92 },
      { x: 960, y: 605, scale: 1.02 },
      { x: 1085, y: 555, scale: 0.9 },
      { x: 140, y: 540, scale: 0.86 },
      { x: 785, y: 665, scale: 0.88 },
    ];

    for (const b of bushLayout) {
      props.push({
        type: "bush",
        spriteKey: "bush",
        burnState: "healthy",
        burnTimer: 0,
        maxBurnTime: 12,
        ...b,
      });
    }

    // Rocks & boulders (non-flammable)
    const rockLayout = [
      { x: 315, y: 422, scale: 0.82 },
      { x: 958, y: 410, scale: 0.9 },
      { x: 222, y: 632, scale: 1.0 },
      { x: 1052, y: 636, scale: 0.95 },
      { x: 725, y: 346, scale: 0.72 },
      { x: 495, y: 590, scale: 0.76 },
    ];

    for (const r of rockLayout) {
      props.push({ type: "rock", spriteKey: "rock", burnState: "none", ...r });
    }

    return props;
  }

  /**
   * Resets all trees and bushes back to healthy state.
   */
  resetVegetation() {
    for (const prop of this.props) {
      if (prop.type === "tree" || prop.type === "bush") {
        prop.burnState = "healthy";
        prop.burnTimer = 0;
      }
    }
  }

  /**
   * Approximate path mask so grass tufts stay off the main dirt trail.
   */
  _isOnPath(x, y) {
    const pathCenterX =
      CONFIG.WIDTH * 0.5 + Math.sin((y - 230) * 0.0085) * 115;
    const dx = Math.abs(x - pathCenterX);
    const inClearing = Math.hypot(x - CONFIG.WIDTH * 0.5, (y - 490) * 1.4) < 110;
    return dx < 54 || inClearing;
  }

  /**
   * Returns true if a circle at (x, y, radius) collides with a solid tree trunk or rock.
   */
  isBlockedByProp(x, y, radius = 14) {
    for (const prop of this.props) {
      if (prop.type === "tree") {
        // Trunk collision footprint at tree base
        const colR = 13 * prop.scale;
        const dist = Math.hypot(x - prop.x, y - (prop.y - 6));
        if (dist < colR + radius * 0.72) return true;
      } else if (prop.type === "rock") {
        const colR = 22 * prop.scale;
        const dist = Math.hypot(x - prop.x, (y - (prop.y - 10)) * 1.25);
        if (dist < colR + radius * 0.65) return true;
      }
    }
    return false;
  }

  /**
   * Clamps any entity position within the single-screen playable boundaries.
   */
  clampToBounds(x, y, radius = 0) {
    return {
      x: Math.max(this.bounds.left + radius, Math.min(this.bounds.right - radius, x)),
      y: Math.max(this.bounds.top + radius, Math.min(this.bounds.bottom - radius, y)),
    };
  }

  /**
   * Returns all Y-sorted renderables (props + optional dynamic actor callback).
   */
  getSortedProps() {
    return [...this.props].sort((a, b) => a.y - b.y);
  }

  /**
   * Draws sky, distant mountain ridges, horizon wildfire glow, smoke, and far tree line.
   */
  renderBackground(ctx, elapsed) {
    const w = CONFIG.WIDTH;
    const h = CONFIG.HEIGHT;
    const p = CONFIG.PALETTE;

    // 1. Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 260);
    skyGrad.addColorStop(0, p.skyTop);
    skyGrad.addColorStop(0.55, p.skyMid);
    skyGrad.addColorStop(1, p.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Pulsing distant fire glow on the right horizon
    const pulse = 0.92 + Math.sin(elapsed * 2.1) * 0.08;
    const glowGrad = ctx.createRadialGradient(
      w * 0.78,
      215,
      20,
      w * 0.78,
      215,
      440 * pulse
    );
    glowGrad.addColorStop(0, "rgba(255, 130, 42, 0.42)");
    glowGrad.addColorStop(0.45, "rgba(210, 74, 24, 0.16)");
    glowGrad.addColorStop(1, "rgba(210, 74, 24, 0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, w, 460);

    // 3. Distant ridge silhouette
    ctx.fillStyle = p.ridgeFar;
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.lineTo(140, 178);
    ctx.lineTo(310, 205);
    ctx.lineTo(490, 152);
    ctx.lineTo(680, 198);
    ctx.lineTo(860, 162);
    ctx.lineTo(1060, 192);
    ctx.lineTo(1280, 158);
    ctx.lineTo(1280, 260);
    ctx.lineTo(0, 260);
    ctx.closePath();
    ctx.fill();

    // 4. Midground ridge silhouette
    ctx.fillStyle = p.ridgeMid;
    ctx.beginPath();
    ctx.moveTo(0, 255);
    ctx.lineTo(180, 202);
    ctx.lineTo(390, 224);
    ctx.lineTo(610, 190);
    ctx.lineTo(830, 220);
    ctx.lineTo(1040, 194);
    ctx.lineTo(1280, 218);
    ctx.lineTo(1280, 280);
    ctx.lineTo(0, 280);
    ctx.closePath();
    ctx.fill();

    // 5. Drifting smoke ribbons
    ctx.fillStyle = p.smoke;
    for (let i = 0; i < 4; i += 1) {
      const drift = ((elapsed * (14 + i * 5) + i * 320) % (w + 420)) - 210;
      ctx.beginPath();
      ctx.ellipse(w - drift, 95 + i * 32, 220, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Ground base
    const groundGrad = ctx.createLinearGradient(0, 225, 0, h);
    groundGrad.addColorStop(0, p.groundBase);
    groundGrad.addColorStop(0.55, "#1b2b1a");
    groundGrad.addColorStop(1, p.groundShadow);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, 225, w, h - 225);

    // 7. Subtle mossy/lighter grass patches
    for (const patch of this.grassPatches) {
      ctx.save();
      ctx.globalAlpha = patch.alpha;
      ctx.fillStyle = p.groundLight;
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Winding dirt trail & central clearing
    this._renderPaths(ctx);

    // 9. Far tree line along the upper playable boundary
    for (const tree of this.farTrees) {
      this._drawSprite(ctx, tree.spriteKey, tree.x, tree.y, tree.scale);
    }

    // 10. Swaying grass tufts
    const tuftSprite = this.assets.getSprite("grassTuft");
    if (tuftSprite) {
      for (const tuft of this.grassTufts) {
        const sway = Math.sin(elapsed * 2.2 + tuft.phase) * 0.08;
        const dw = tuftSprite.width * tuft.scale;
        const dh = tuftSprite.height * tuft.scale;
        ctx.save();
        ctx.translate(tuft.x, tuft.y);
        ctx.rotate(sway);
        ctx.drawImage(tuftSprite, -dw / 2, -dh, dw, dh);
        ctx.restore();
      }
    }
  }

  _renderPaths(ctx) {
    const p = CONFIG.PALETTE;

    // Soft path border / worn earth edge
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(CONFIG.WIDTH * 0.5, 228);
    ctx.bezierCurveTo(790, 310, 490, 410, 640, 490);
    ctx.bezierCurveTo(745, 550, 565, 625, 620, CONFIG.HEIGHT + 10);

    ctx.strokeStyle = p.pathEdge;
    ctx.lineWidth = 94;
    ctx.stroke();

    ctx.strokeStyle = p.pathBase;
    ctx.lineWidth = 74;
    ctx.stroke();

    ctx.strokeStyle = p.pathLight;
    ctx.lineWidth = 42;
    ctx.globalAlpha = 0.55;
    ctx.stroke();

    // Central clearing ellipse
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.pathEdge;
    ctx.beginPath();
    ctx.ellipse(CONFIG.WIDTH * 0.5, 490, 118, 66, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.pathBase;
    ctx.beginPath();
    ctx.ellipse(CONFIG.WIDTH * 0.5, 490, 102, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.pathLight;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(CONFIG.WIDTH * 0.5, 488, 68, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Renders a single environment prop (tree, bush, or rock), including burning & charred states.
   */
  renderProp(ctx, prop, elapsed = 0) {
    if (prop.burnState === "charred") {
      ctx.save();
      ctx.filter = "brightness(0.28) grayscale(1)";
      this._drawSprite(ctx, prop.spriteKey, prop.x, prop.y, prop.scale);
      ctx.restore();
      return;
    }

    this._drawSprite(ctx, prop.spriteKey, prop.x, prop.y, prop.scale);

    if (prop.burnState === "burning") {
      const flicker = 0.85 + Math.sin(elapsed * 11 + prop.x * 0.1) * 0.15;
      const flameH = (prop.type === "tree" ? 68 : 34) * prop.scale * flicker;
      const flameW = (prop.type === "tree" ? 42 : 28) * prop.scale;
      const baseY = prop.y - (prop.type === "tree" ? 36 : 12) * prop.scale;

      ctx.save();
      // Warm tree fire glow
      const glow = ctx.createRadialGradient(
        prop.x,
        baseY - flameH * 0.35,
        6,
        prop.x,
        baseY - flameH * 0.35,
        flameH * 1.15
      );
      glow.addColorStop(0, "rgba(255, 145, 36, 0.5)");
      glow.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(prop.x, baseY - flameH * 0.35, flameH * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Outer flame on canopy
      ctx.fillStyle = "rgba(242, 86, 20, 0.85)";
      ctx.beginPath();
      ctx.moveTo(prop.x - flameW * 0.5, baseY + 6);
      ctx.quadraticCurveTo(prop.x - flameW * 0.3, baseY - flameH * 0.7, prop.x, baseY - flameH);
      ctx.quadraticCurveTo(prop.x + flameW * 0.35, baseY - flameH * 0.65, prop.x + flameW * 0.5, baseY + 6);
      ctx.closePath();
      ctx.fill();

      // Inner bright core
      ctx.fillStyle = "rgba(255, 224, 102, 0.9)";
      ctx.beginPath();
      ctx.moveTo(prop.x - flameW * 0.25, baseY + 4);
      ctx.quadraticCurveTo(prop.x, baseY - flameH * 0.68, prop.x + flameW * 0.25, baseY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawSprite(ctx, key, x, y, scale = 1) {
    const sprite = this.assets.getSprite(key);
    if (!sprite) return;
    const drawW = sprite.width * scale;
    const drawH = sprite.height * scale;
    ctx.drawImage(sprite, x - drawW / 2, y - drawH, drawW, drawH);
  }

  /**
   * Draws a subtle boundary guide when the F3 debug overlay is enabled.
   */
  renderBoundsDebug(ctx) {
    const b = this.bounds;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 209, 102, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
    ctx.restore();
  }
}
