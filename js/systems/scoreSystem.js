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
    this.waterCollected = 0;
    this.equipmentCollected = 0;
    this.wildlifeRescued = 0;
    this.hiddenFound = 0;
    this.shelterTimer = 0;
    this.elapsedTime = 0;
    this.liveScore = 0;
    this.lastReport = null;

    // Strategically placed resources, water supplies, shelters, emergency equipment,
    // plus optional wildlife rescue points and hidden supply caches.
    const layout = [
      { type: "resource", label: "RESOURCE", x: 510, y: 385, collected: false },
      { type: "supply", label: "SUPPLY", x: 430, y: 555, collected: false },
      { type: "water", label: "WATER", x: 555, y: 515, collected: false },
      { type: "resource", label: "RESOURCE", x: 265, y: 375, collected: false },
      { type: "wildlife", label: "WILDLIFE", x: 350, y: 320, collected: false },
      { type: "hidden", label: "HIDDEN", x: 585, y: 635, collected: false },
    ];

    if (level >= 2) {
      layout.push({ type: "shelter", label: "SHELTER", x: 390, y: 425, collected: false });
      layout.push({ type: "equipment", label: "EQUIP", x: 345, y: 515, collected: false });
      layout.push({ type: "wildlife", label: "WILDLIFE", x: 455, y: 625, collected: false });
    }
    if (level >= 3) {
      layout.push({ type: "resource", label: "RESOURCE", x: 215, y: 565, collected: false });
      layout.push({ type: "water", label: "WATER", x: 300, y: 335, collected: false });
      layout.push({ type: "hidden", label: "HIDDEN", x: 180, y: 295, collected: false });
    }
    if (level >= 4) {
      layout.push({ type: "shelter", label: "SHELTER", x: 255, y: 455, collected: false });
      layout.push({ type: "equipment", label: "EQUIP", x: 490, y: 605, collected: false });
      layout.push({ type: "wildlife", label: "WILDLIFE", x: 175, y: 525, collected: false });
    }

    this.items = layout;
  }

  hasActiveShelter() {
    return this.shelterTimer > 0;
  }

  update(dt, player, hazardSystem = null) {
    this.elapsedTime += dt;
    if (this.shelterTimer > 0) {
      this.shelterTimer = Math.max(0, this.shelterTimer - dt);
    }

    for (const item of this.items) {
      if (item.collected) continue;
      if (Math.hypot(player.x - item.x, player.y - item.y) <= player.radius + 18) {
        item.collected = true;
        if (item.type === "resource") {
          this.resourcesRescued += 1;
          this.liveScore += 250;
        } else if (item.type === "supply") {
          this.suppliesCollected += 1;
          this.liveScore += 150;
          player.health = Math.min(player.maxHealth, player.health + 18);
          player.smokeExposure = Math.max(0, player.smokeExposure - 15);
        } else if (item.type === "water") {
          this.waterCollected += 1;
          this.liveScore += 120;
          player.stamina = Math.min(player.maxStamina, player.stamina + 35);
          player.smokeExposure = Math.max(0, player.smokeExposure - 30);
        } else if (item.type === "shelter") {
          this.suppliesCollected += 1;
          this.liveScore += 180;
          this.shelterTimer = 6.5;
        } else if (item.type === "equipment") {
          this.equipmentCollected += 1;
          this.liveScore += 200;
          player.health = Math.min(player.maxHealth, player.health + 30);
          if (hazardSystem) {
            hazardSystem.heatExposure = Math.max(0, hazardSystem.heatExposure - 40);
          }
        } else if (item.type === "wildlife") {
          this.wildlifeRescued += 1;
          this.liveScore += 350;
        } else if (item.type === "hidden") {
          this.hiddenFound += 1;
          this.liveScore += 300;
          player.health = Math.min(player.maxHealth, player.health + 20);
          player.stamina = Math.min(player.maxStamina, player.stamina + 25);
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
    const supplyPoints =
      this.suppliesCollected * 150 +
      this.waterCollected * 120 +
      this.equipmentCollected * 200 +
      this.wildlifeRescued * 350 +
      this.hiddenFound * 300;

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
      const styleMap = {
        resource: { glow: "rgba(92, 224, 152, 0.55)", bg: "#1f5e3e", border: "#6ff2ad", glyph: "R" },
        supply: { glow: "rgba(96, 198, 255, 0.55)", bg: "#1c4e73", border: "#7cd0ff", glyph: "+" },
        water: { glow: "rgba(64, 212, 255, 0.6)", bg: "#0e5a70", border: "#6be4ff", glyph: "W" },
        shelter: { glow: "rgba(255, 209, 102, 0.58)", bg: "#664a17", border: "#ffd166", glyph: "S" },
        equipment: { glow: "rgba(255, 148, 72, 0.58)", bg: "#6b3216", border: "#ff9b52", glyph: "E" },
        wildlife: { glow: "rgba(116, 240, 198, 0.62)", bg: "#175e56", border: "#74f0c6", glyph: "F" },
        hidden: { glow: "rgba(198, 160, 255, 0.38)", bg: "#3b2c59", border: "#c6a0ff", glyph: "?" },
      };
      const st = styleMap[item.type] || styleMap.resource;

      // Soft glow
      const glow = ctx.createRadialGradient(item.x, item.y + bob, 2, item.x, item.y + bob, 22);
      glow.addColorStop(0, st.glow);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(item.x, item.y + bob, 22, 0, Math.PI * 2);
      ctx.fill();

      // Badge icon
      ctx.fillStyle = st.bg;
      ctx.strokeStyle = st.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(item.x - 10, item.y - 10 + bob, 20, 20, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f3efe6";
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(st.glyph, item.x, item.y + 4 + bob);
    }
    ctx.restore();
  }
}
