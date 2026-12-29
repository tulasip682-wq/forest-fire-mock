/**
 * Playable Forest Ranger character with directional facing,
 * subtle idle breathing animation, and scalable sprite rendering.
 */
export class Player {
  constructor(assets, spawnX = 640, spawnY = 490) {
    this.assets = assets;
    this.spawnX = spawnX;
    this.spawnY = spawnY;

    this.x = spawnX;
    this.y = spawnY;
    this.radius = 16; // Foot collision radius for bounds & sorting
    this.speed = 230;
    this.scale = 0.92;

    this.facing = "down"; // "down" | "up" | "left" | "right"
    this.isMoving = false;
    this.animTime = 0;
  }

  /**
   * Resets player position and facing to spawn point.
   */
  spawn(x = this.spawnX, y = this.spawnY) {
    this.x = x;
    this.y = y;
    this.facing = "down";
    this.isMoving = false;
    this.animTime = 0;
  }

  update(dt, input, environment, fireSystem = null, hazardSystem = null) {
    const move = input.getMovementVector();
    this.isMoving = move.x !== 0 || move.y !== 0;

    if (this.isMoving) {
      // Update directional facing based on dominant axis
      if (Math.abs(move.x) > Math.abs(move.y)) {
        this.facing = move.x > 0 ? "right" : "left";
      } else {
        this.facing = move.y > 0 ? "down" : "up";
      }

      const speedMult = hazardSystem ? hazardSystem.getSpeedMultiplier() : 1;
      const nextX = this.x + move.x * this.speed * speedMult * dt;
      const nextY = this.y + move.y * this.speed * speedMult * dt;
      const clamped = environment.clampToBounds(nextX, nextY, this.radius);

      // Block entry into actively burning cells and temporary fire barriers
      const isBlocked = (tx, ty) => {
        if (fireSystem && fireSystem.getHeatAt(tx, ty) > 0.35) return true;
        if (hazardSystem && hazardSystem.isBlockedByBarrier(tx, ty, this.radius)) return true;
        return false;
      };

      if (!isBlocked(clamped.x, clamped.y)) {
        this.x = clamped.x;
        this.y = clamped.y;
      } else if (!isBlocked(clamped.x, this.y)) {
        this.x = clamped.x;
      } else if (!isBlocked(this.x, clamped.y)) {
        this.y = clamped.y;
      }
    }

    this.animTime += dt;
  }

  render(ctx, elapsed) {
    // Choose directional sprite
    let spriteKey = "rangerDown";
    let flipX = false;

    if (this.facing === "up") {
      spriteKey = "rangerUp";
    } else if (this.facing === "left") {
      spriteKey = "rangerSide";
      flipX = true;
    } else if (this.facing === "right") {
      spriteKey = "rangerSide";
      flipX = false;
    }

    const sprite = this.assets.getSprite(spriteKey);
    if (!sprite) return;

    // Subtle idle breathing bob & gentle walk bounce
    const idleBob = Math.sin(elapsed * 3.1) * 1.8;
    const walkBob = this.isMoving ? Math.abs(Math.sin(this.animTime * 11)) * 4.2 : 0;
    const breathScaleY = this.isMoving ? 1 : 1 + Math.sin(elapsed * 3.1) * 0.022;
    const breathScaleX = this.isMoving ? 1 : 1 - Math.sin(elapsed * 3.1) * 0.015;

    const drawW = sprite.width * this.scale;
    const drawH = sprite.height * this.scale;

    ctx.save();

    // Soft warm lantern aura around ranger
    const halo = 44 + Math.sin(elapsed * 4.2) * 3;
    const glow = ctx.createRadialGradient(this.x, this.y - 26, 4, this.x, this.y - 26, halo);
    glow.addColorStop(0, "rgba(255, 214, 128, 0.28)");
    glow.addColorStop(1, "rgba(255, 140, 56, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(this.x, this.y - 26, halo, 0, Math.PI * 2);
    ctx.fill();

    // Grounded contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 2, 18 * this.scale, 6.5 * this.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Apply transform at feet pivot for clean scaling & facing flip
    ctx.translate(this.x, this.y - walkBob + (this.isMoving ? 0 : idleBob * 0.5));
    ctx.scale(flipX ? -breathScaleX : breathScaleX, breathScaleY);

    ctx.drawImage(sprite, -drawW / 2, -drawH + 6, drawW, drawH);

    ctx.restore();
  }
}
