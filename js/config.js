export const CONFIG = {
  // Logical internal resolution (CSS scales responsively while keeping crisp aspect ratio)
  WIDTH: 1280,
  HEIGHT: 720,

  // Loop timing
  MAX_DT: 0.05, // Clamp frame delta to 50ms to prevent tunneling on tab switch

  // Color palette for Phase 1 forest atmosphere
  PALETTE: {
    skyTop: "#121b1f",
    skyMid: "#222b26",
    skyHorizon: "#4f3222",
    groundBase: "#1e2e1d",
    groundLight: "#283d25",
    treeFar: "#142117",
    treeMid: "#192b1b",
    treeNear: "#0f1c11",
    emberGlow: "#ff8c38",
    emberCore: "#ffd166",
    smoke: "rgba(210, 195, 180, 0.09)",
    hudText: "#f3efe6",
    hudMuted: "#b6c0b2",
  },
};

export const GAME_STATES = Object.freeze({
  BOOT: "BOOT",
  LOADING: "LOADING",
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
});
