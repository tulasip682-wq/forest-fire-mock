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
