/**
 * Asset manager supporting external image/audio loading as well as
 * procedurally generated offscreen canvas sprites for zero-dependency startup.
 */
export class AssetManager {
  constructor() {
    this.images = new Map();
    this.audio = new Map();
    this.sprites = new Map();
  }

  /**
   * Loads a manifest of assets and reports normalized progress (0..1).
   */
  async loadAll(manifest = {}, onProgress = () => {}) {
    const imageEntries = Object.entries(manifest.images ?? {});
    const audioEntries = Object.entries(manifest.audio ?? {});
    const proceduralEntries = Object.entries(manifest.procedural ?? {});

    const total = Math.max(
      imageEntries.length + audioEntries.length + proceduralEntries.length,
      1
    );
    let completed = 0;

    const advance = (label) => {
      completed += 1;
      onProgress(completed / total, label);
    };

    for (const [key, generator] of proceduralEntries) {
      const canvas = generator();
      this.sprites.set(key, canvas);
      advance(`Generated ${key}`);
      // Brief yield so loading bar updates smoothly
      await new Promise((resolve) => setTimeout(resolve, 60));
    }

    const imagePromises = imageEntries.map(([key, src]) =>
      this.loadImage(key, src).finally(() => advance(`Loaded ${key}`))
    );

    const audioPromises = audioEntries.map(([key, src]) =>
      this.loadAudio(key, src).finally(() => advance(`Loaded ${key}`))
    );

    await Promise.all([...imagePromises, ...audioPromises]);
  }

  loadImage(key, src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }

  loadAudio(key, src) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.oncanplaythrough = () => {
        this.audio.set(key, audio);
        resolve(audio);
      };
      audio.onerror = () => reject(new Error(`Failed to load audio: ${src}`));
      audio.src = src;
    });
  }

  getImage(key) {
    return this.images.get(key) ?? null;
  }

  getSprite(key) {
    return this.sprites.get(key) ?? null;
  }

  getAudio(key) {
    return this.audio.get(key) ?? null;
  }
}

/**
 * Helper to create an offscreen procedural pine tree sprite.
 */
export function createPineTreeSprite(fillColor = "#142616", highlightColor = "#233f24") {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 140;
  const ctx = canvas.getContext("2d");

  // Trunk
  ctx.fillStyle = "#2b1c12";
  ctx.fillRect(42, 108, 12, 32);

  // Layered pine tiers
  const tiers = [
    { topY: 10, baseY: 56, halfW: 24 },
    { topY: 34, baseY: 88, halfW: 34 },
    { topY: 62, baseY: 118, halfW: 44 },
  ];

  for (const tier of tiers) {
    ctx.beginPath();
    ctx.moveTo(48, tier.topY);
    ctx.lineTo(48 - tier.halfW, tier.baseY);
    ctx.lineTo(48 + tier.halfW, tier.baseY);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Subtle right-side rim tint from distant firelight
    ctx.beginPath();
    ctx.moveTo(48, tier.topY);
    ctx.lineTo(48 + tier.halfW, tier.baseY);
    ctx.lineTo(48 + 4, tier.baseY);
    ctx.closePath();
    ctx.fillStyle = highlightColor;
    ctx.fill();
  }

  return canvas;
}

/**
 * Helper to create a soft radial ember glow sprite.
 */
export function createEmberSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, "rgba(255, 224, 120, 1)");
  grad.addColorStop(0.35, "rgba(255, 132, 38, 0.85)");
  grad.addColorStop(1, "rgba(255, 80, 10, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);

  return canvas;
}

/**
 * Helper to create a layered forest bush sprite.
 */
export function createBushSprite(darkColor = "#16301b", lightColor = "#284d2a") {
  const canvas = document.createElement("canvas");
  canvas.width = 76;
  canvas.height = 52;
  const ctx = canvas.getContext("2d");

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(38, 44, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base leafy blobs
  const blobs = [
    { x: 20, y: 31, r: 14, color: darkColor },
    { x: 54, y: 31, r: 14, color: darkColor },
    { x: 37, y: 24, r: 18, color: darkColor },
    { x: 27, y: 24, r: 12, color: lightColor },
    { x: 46, y: 22, r: 13, color: lightColor },
    { x: 38, y: 18, r: 10, color: "#335e33" },
  ];

  for (const b of blobs) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/**
 * Helper to create a faceted forest rock sprite.
 */
export function createRockSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = 68;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");

  // Shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  ctx.beginPath();
  ctx.ellipse(34, 40, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main rock body
  ctx.fillStyle = "#484d4b";
  ctx.beginPath();
  ctx.moveTo(10, 38);
  ctx.lineTo(14, 18);
  ctx.lineTo(31, 9);
  ctx.lineTo(52, 16);
  ctx.lineTo(59, 36);
  ctx.lineTo(44, 42);
  ctx.closePath();
  ctx.fill();

  // Highlight facet (warmed slightly by distant horizon fire)
  ctx.fillStyle = "#6c726f";
  ctx.beginPath();
  ctx.moveTo(31, 9);
  ctx.lineTo(52, 16);
  ctx.lineTo(44, 28);
  ctx.lineTo(28, 22);
  ctx.closePath();
  ctx.fill();

  // Dark left facet
  ctx.fillStyle = "#343836";
  ctx.beginPath();
  ctx.moveTo(10, 38);
  ctx.lineTo(14, 18);
  ctx.lineTo(28, 22);
  ctx.lineTo(24, 40);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

/**
 * Helper to create a small grass tuft sprite.
 */
export function createGrassTuftSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = 28;
  canvas.height = 24;
  const ctx = canvas.getContext("2d");

  const blades = [
    { x: 14, h: 18, lean: -6, color: "#2b4d27" },
    { x: 14, h: 20, lean: -1, color: "#3b6533" },
    { x: 14, h: 17, lean: 5, color: "#2f532a" },
    { x: 10, h: 13, lean: -4, color: "#234020" },
    { x: 18, h: 13, lean: 4, color: "#32582c" },
  ];

  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";

  for (const blade of blades) {
    ctx.strokeStyle = blade.color;
    ctx.beginPath();
    ctx.moveTo(blade.x, 22);
    ctx.quadraticCurveTo(blade.x + blade.lean * 0.5, 22 - blade.h * 0.6, blade.x + blade.lean, 22 - blade.h);
    ctx.stroke();
  }

  return canvas;
}

/**
 * Helper to create a procedural Forest Ranger character sprite.
 * Supports facing: "down" | "up" | "side" (side is mirrored horizontally for left/right).
 */
export function createRangerSprite(facing = "down") {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");

  const cx = 32;

  // Boots
  ctx.fillStyle = "#2b1d14";
  if (facing === "side") {
    ctx.fillRect(cx - 8, 63, 14, 9);
    ctx.fillRect(cx - 2, 63, 12, 9);
  } else {
    ctx.fillRect(cx - 11, 63, 9, 9);
    ctx.fillRect(cx + 2, 63, 9, 9);
  }

  // Trousers
  ctx.fillStyle = "#3a4534";
  if (facing === "side") {
    ctx.fillRect(cx - 7, 50, 14, 15);
  } else {
    ctx.fillRect(cx - 10, 50, 8, 15);
    ctx.fillRect(cx + 2, 50, 8, 15);
  }

  // Backpack (behind torso for side/down, visible center for up)
  ctx.fillStyle = "#5c3d22";
  if (facing === "up") {
    ctx.beginPath();
    ctx.roundRect(cx - 12, 31, 24, 21, 5);
    ctx.fill();
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(cx - 9, 34, 18, 6);
  } else if (facing === "side") {
    ctx.beginPath();
    ctx.roundRect(cx - 16, 32, 11, 18, 4);
    ctx.fill();
  } else {
    ctx.fillRect(cx - 14, 33, 6, 15);
    ctx.fillRect(cx + 8, 33, 6, 15);
  }

  // Ranger jacket / torso
  ctx.fillStyle = "#c95f24";
  ctx.beginPath();
  ctx.roundRect(cx - 12, 31, 24, 22, 6);
  ctx.fill();

  // Jacket reflective safety stripe
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(cx - 11, 41, 22, 3);

  // Head
  ctx.fillStyle = "#e0b38d";
  ctx.beginPath();
  ctx.arc(cx, 23, 10, 0, Math.PI * 2);
  ctx.fill();

  // Eyes / facial detail
  if (facing === "down") {
    ctx.fillStyle = "#1d1a16";
    ctx.fillRect(cx - 4, 22, 2.5, 3);
    ctx.fillRect(cx + 2, 22, 2.5, 3);
  } else if (facing === "side") {
    ctx.fillStyle = "#1d1a16";
    ctx.fillRect(cx + 4, 22, 2.5, 3);
  }

  // Wide-brim ranger hat
  ctx.fillStyle = "#4d3824";
  ctx.beginPath();
  ctx.ellipse(cx, 17, 17, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#61472e";
  ctx.beginPath();
  ctx.roundRect(cx - 9, 8, 18, 10, 4);
  ctx.fill();

  // Hat band
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(cx - 9, 14, 18, 2.5);

  return canvas;
}
