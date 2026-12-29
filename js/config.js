export const CONFIG = {
  // Logical internal resolution (CSS scales responsively while keeping crisp aspect ratio)
  WIDTH: 1280,
  HEIGHT: 720,

  // Loop timing
  MAX_DT: 0.05, // Clamp frame delta to 50ms to prevent tunneling on tab switch

  // Single-screen camera-free playable area boundaries
  PLAY_BOUNDS: {
    left: 28,
    right: 1252,
    top: 230, // Below sky/horizon ridge line
    bottom: 696,
  },

  // Color palette for forest atmosphere & environment
  PALETTE: {
    skyTop: "#121b1f",
    skyMid: "#222b26",
    skyHorizon: "#4f3222",
    ridgeFar: "#1a231e",
    ridgeMid: "#141f18",
    groundBase: "#1e2e1d",
    groundLight: "#2a4126",
    groundShadow: "#111b11",
    pathBase: "#5a4633",
    pathLight: "#6f5740",
    pathEdge: "#3b2f23",
    treeFar: "#142117",
    treeMid: "#192b1b",
    treeNear: "#0f1c11",
    bushDark: "#16301b",
    bushLight: "#284d2a",
    rockDark: "#3e4240",
    rockMid: "#5b615e",
    rockLight: "#7c827e",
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
  VICTORY: "VICTORY",
  CAMPAIGN_COMPLETE: "CAMPAIGN_COMPLETE",
});
