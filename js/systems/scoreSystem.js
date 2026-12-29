/**
 * Tracks collectible forest resources, emergency supplies, and computes
 * detailed survival/efficiency score breakdowns.
 */
export class ScoreSystem {
  constructor() {
    this.items = [];
    this.resourcesRescued = 0;
    this.suppliesCollected = 0;
    this.elapsedTime = 0;
    this.liveScore = 0;
    this.lastReport = null;

    this.reset(1);
  }

  reset(level = 1) {
    this.level = level;
    this.resourcesRescued = 0;
    this.suppliesCollected = 0;
    this.elapsedTime = 0;
    this.liveScore = 0;
    this.lastReport = null;

    // Place forest resources & emergency supplies along navigable lanes
    const layout = [
      { type: "resource", label: "RESOURCE", x: 510, y: 385, collected: false },
      { type: "supply", label: "SUPPLY", x: 430, y: 555, collected: false },
      { type: "resource", label: "RESOURCE", x: 265, y: 375, collected: false },
    ];

    if (level >= 2) {
      layout.push({ type: "supply", label: "SUPPLY", x: 345, y: 515, collected: false });
    }
    if (level >= 3) {
      layout.push({ type: "resource", label: "RESOURCE", x: 215, y: 565, collected: false });
    }

    this.items = layout;
  }

  update(dt, player) {
    this.elapsedTime += dt;

    for (const item of this.items) {
      if (item.collected) continue;
      if (Math.hypot(player.x - item.x, player.y - item.y) <= player.radius + 18) {
        item.collected = true;
        if (item.type === "resource") {
          this.resourcesRescued += 1;
          this.liveScore += 250;
        } else {
          this.suppliesCollected += 1;
          this.liveScore += 150;
          // Emergency supply reward: minor health & smoke recovery
          player.health = Math.min(player.maxHealth, player.health + 18);
          player.smokeExposure = Math.max(0, player.smokeExposure - 15);
        }
      }
    }
  }

  /**
   * Computes final score and itemised reward breakdown.
   */
  calculateFinalScore({
    survived = false,
    health = 0,
    timeRemaining = null,
    totalTimeLimit = null,
  } = {}) {
    const survivalTimePoints = Math.round(this.elapsedTime * 5);
    const healthPoints = Math.round(Math.max(0, health) * 10);
    const evacuationBonus = survived ? 500 : 0;
    const resourcePoints = this.resourcesRescued * 250;
    const supplyPoints = this.suppliesCollected * 150;

    let efficiencyBonus = 0;
    if (survived) {
      if (timeRemaining !== null && totalTimeLimit) {
        efficiencyBonus = Math.round(timeRemaining * 15);
        if (timeRemaining / totalTimeLimit >= 0.4) {
          efficiencyBonus += 300;
        }
      } else if (this.elapsedTime <= 45) {
        efficiencyBonus = 300;
      }
    }

    const total =
      survivalTimePoints +
      healthPoints +
      evacuationBonus +
      resourcePoints +
      supplyPoints +
      efficiencyBonus;

    this.lastReport = {
      total,
      breakdown: {
        survivalTimePoints,
        healthPoints,
        evacuationBonus,
        resourcePoints,
        supplyPoints,
        efficiencyBonus,
      },
      resourcesRescued: this.resourcesRescued,
      suppliesCollected: this.suppliesCollected,
    };

    return this.lastReport;
  }

  renderItems(ctx, elapsed) {
    ctx.save();
    for (const item of this.items) {
      if (item.collected) continue;
      const bob = Math.sin(elapsed * 4.2 + item.x * 0.05) * 3;
      const isResource = item.type === "resource";

      // Soft glow
      const glow = ctx.createRadialGradient(item.x, item.y + bob, 2, item.x, item.y + bob, 22);
      glow.addColorStop(0, isResource ? "rgba(92, 224, 152, 0.55)" : "rgba(96, 198, 255, 0.55)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(item.x, item.y + bob, 22, 0, Math.PI * 2);
      ctx.fill();

      // Badge icon
      ctx.fillStyle = isResource ? "#1f5e3e" : "#1c4e73";
      ctx.strokeStyle = isResource ? "#6ff2ad" : "#7cd0ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(item.x - 10, item.y - 10 + bob, 20, 20, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f3efe6";
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(isResource ? "R" : "+", item.x, item.y + 4 + bob);
    }
    ctx.restore();
  }
}
