/**
 * Manages protected fire-resistant safe zones, dynamic safe routes,
 * and the evacuation exit the player must reach to survive.
 */
export class EvacuationSystem {
  constructor() {
    // Protected zones where wildfire cannot ignite or spread
    this.protectedZones = [
      {
        id: "stone_refuge",
        label: "SAFE ZONE",
        x: 640,
        y: 490,
        radius: 68,
        kind: "stone",
      },
      {
        id: "creek_bend",
        label: "WATER REFUGE",
        x: 345,
        y: 535,
        radius: 56,
        kind: "water",
      },
    ];

    this.exit = { x: 92, y: 382, radius: 44, label: "EVAC EXIT" };
    this.routes = [];

    this.configureLevel(1);
  }

  configureLevel(level = 1) {
    this.level = level;
    if (level === 4) {
      // Level 4: narrow safe passages, smaller exit, high-pressure gauntlet
      this.protectedZones = [
        {
          id: "stone_refuge",
          label: "SAFE ZONE",
          x: 640,
          y: 490,
          radius: 48,
          kind: "stone",
        },
        {
          id: "creek_bend",
          label: "WATER",
          x: 345,
          y: 535,
          radius: 40,
          kind: "water",
        },
      ];
      this.exit = {
        x: 84,
        y: 300,
        radius: 34,
        label: "EXIT",
      };
      this.routes = [
        {
          id: "north",
          name: "Narrow Ridge",
          points: [
            { x: 640, y: 490 },
            { x: 565, y: 315 },
            { x: 430, y: 385 },
            { x: 295, y: 295 },
            { x: 175, y: 335 },
            { x: 84, y: 300 },
          ],
          blocked: false,
        },
        {
          id: "south",
          name: "Tight Creek Pass",
          points: [
            { x: 640, y: 490 },
            { x: 490, y: 615 },
            { x: 345, y: 535 },
            { x: 225, y: 585 },
            { x: 135, y: 420 },
            { x: 84, y: 300 },
          ],
          blocked: false,
        },
      ];
    } else if (level === 3) {
      this.protectedZones = [
        { id: "stone_refuge", label: "SAFE ZONE", x: 640, y: 490, radius: 68, kind: "stone" },
        { id: "creek_bend", label: "WATER REFUGE", x: 345, y: 535, radius: 56, kind: "water" },
      ];
      // Level 3: shifting exit & three dynamic changing pathways
      this.exit = {
        x: 92,
        y: 458,
        radius: 40,
        label: "EVAC EXIT",
      };
      this.routes = [
        {
          id: "north",
          name: "Ridge Run",
          points: [
            { x: 640, y: 490 },
            { x: 540, y: 315 },
            { x: 350, y: 310 },
            { x: 180, y: 345 },
            { x: 92, y: 458 },
          ],
          blocked: false,
        },
        {
          id: "mid",
          name: "Center Gauntlet",
          points: [
            { x: 640, y: 490 },
            { x: 465, y: 465 },
            { x: 300, y: 470 },
            { x: 185, y: 460 },
            { x: 92, y: 458 },
          ],
          blocked: false,
        },
        {
          id: "south",
          name: "Creek Bypass",
          points: [
            { x: 640, y: 490 },
            { x: 505, y: 615 },
            { x: 345, y: 535 },
            { x: 205, y: 595 },
            { x: 92, y: 458 },
          ],
          blocked: false,
        },
      ];
    } else if (level === 2) {
      // More complicated zig-zag evacuation routes for Level 2
      this.exit = {
        x: 96,
        y: 318,
        radius: 42,
        label: "EVAC EXIT",
      };
      this.routes = [
        {
          id: "north",
          name: "Upper Ridge Switchback",
          points: [
            { x: 640, y: 490 },
            { x: 560, y: 345 },
            { x: 390, y: 425 },
            { x: 255, y: 335 },
            { x: 96, y: 318 },
          ],
          blocked: false,
        },
        {
          id: "south",
          name: "Creek Detour",
          points: [
            { x: 640, y: 490 },
            { x: 500, y: 585 },
            { x: 345, y: 535 },
            { x: 230, y: 585 },
            { x: 145, y: 440 },
            { x: 96, y: 318 },
          ],
          blocked: false,
        },
      ];
    } else {
      this.exit = {
        x: 92,
        y: 382,
        radius: 44,
        label: "EVAC EXIT",
      };
      this.routes = [
        {
          id: "north",
          name: "North Trail",
          points: [
            { x: 640, y: 490 },
            { x: 520, y: 390 },
            { x: 350, y: 365 },
            { x: 190, y: 375 },
            { x: 92, y: 382 },
          ],
          blocked: false,
        },
        {
          id: "south",
          name: "South Creek Path",
          points: [
            { x: 640, y: 490 },
            { x: 490, y: 540 },
            { x: 345, y: 535 },
            { x: 205, y: 465 },
            { x: 92, y: 382 },
          ],
          blocked: false,
        },
      ];
    }
  }

  /**
   * Returns true if (x, y) is inside a protected zone or the evacuation exit.
   */
  isProtected(x, y) {
    for (const zone of this.protectedZones) {
      if (Math.hypot(x - zone.x, y - zone.y) <= zone.radius) {
        return true;
      }
    }
    return Math.hypot(x - this.exit.x, y - this.exit.y) <= this.exit.radius + 26;
  }

  /**
   * Returns true if the player has reached the evacuation exit.
   */
  hasReachedExit(x, y, playerRadius = 16) {
    return Math.hypot(x - this.exit.x, y - this.exit.y) <= this.exit.radius + playerRadius * 0.4;
  }

  /**
   * Dynamically evaluates whether each safe route is clear or blocked by wildfire or barriers.
   */
  update(fireSystem, hazardSystem = null) {
    for (const route of this.routes) {
      let blocked = false;
      for (const pt of route.points) {
        if (fireSystem.getHeatAt(pt.x, pt.y) > 0.2) {
          blocked = true;
          break;
        }
        if (hazardSystem && hazardSystem.isBlockedByBarrier(pt.x, pt.y, 12)) {
          blocked = true;
          break;
        }
      }
      route.blocked = blocked;
    }
  }

  /**
   * Renders protected safe zones, dynamic safe route guides, and the evacuation exit beacon.
   */
  render(ctx, elapsed) {
    ctx.save();

    // 1. Render dynamic safe route guides beneath characters
    for (const route of this.routes) {
      ctx.beginPath();
      route.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });

      ctx.lineWidth = route.blocked ? 3 : 4;
      ctx.setLineDash(route.blocked ? [6, 10] : [12, 10]);
      ctx.lineDashOffset = route.blocked ? 0 : -elapsed * 28;
      ctx.strokeStyle = route.blocked
        ? "rgba(255, 92, 64, 0.45)"
        : "rgba(92, 224, 152, 0.58)";
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 2. Render protected zones
    for (const zone of this.protectedZones) {
      const isWater = zone.kind === "water";
      ctx.fillStyle = isWater
        ? "rgba(56, 148, 204, 0.26)"
        : "rgba(180, 196, 178, 0.16)";
      ctx.strokeStyle = isWater
        ? "rgba(96, 198, 255, 0.72)"
        : "rgba(130, 226, 168, 0.65)";
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.ellipse(zone.x, zone.y, zone.radius, zone.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isWater ? "#9ee0ff" : "#b8f2cc";
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(zone.label, zone.x, zone.y + zone.radius * 0.72 + 14);
    }

    // 3. Render evacuation exit beacon
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
    const grad = ctx.createRadialGradient(
      this.exit.x,
      this.exit.y,
      6,
      this.exit.x,
      this.exit.y,
      this.exit.radius * 1.65 * pulse
    );
    grad.addColorStop(0, "rgba(72, 232, 140, 0.48)");
    grad.addColorStop(1, "rgba(72, 232, 140, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.exit.x, this.exit.y, this.exit.radius * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(24, 92, 56, 0.78)";
    ctx.strokeStyle = "#5ce098";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.exit.x, this.exit.y, this.exit.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#eafff2";
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(this.exit.label, this.exit.x, this.exit.y + 4);

    ctx.restore();
  }
}
