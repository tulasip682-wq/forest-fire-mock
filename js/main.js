import { CONFIG, GAME_STATES } from "./config.js";
import {
  AssetManager,
  createBushSprite,
  createEmberSprite,
  createGrassTuftSprite,
  createPineTreeSprite,
  createRangerSprite,
  createRockSprite,
} from "./engine/assets.js";
import { GameLoop } from "./engine/gameLoop.js";
import { InputManager } from "./engine/input.js";
import { ProgressManager } from "./engine/progress.js";
import { GameStateManager } from "./engine/state.js";
import { InitialScene } from "./scenes/initialScene.js";

// Grab DOM elements
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

canvas.width = CONFIG.WIDTH;
canvas.height = CONFIG.HEIGHT;

const screens = {
  [GAME_STATES.LOADING]: document.getElementById("loading-screen"),
  [GAME_STATES.MENU]: document.getElementById("menu-screen"),
  [GAME_STATES.PAUSED]: document.getElementById("pause-screen"),
  [GAME_STATES.GAME_OVER]: document.getElementById("gameover-screen"),
  [GAME_STATES.VICTORY]: document.getElementById("victory-screen"),
  [GAME_STATES.CAMPAIGN_COMPLETE]: document.getElementById("campaign-screen"),
};

const loadingBar = document.getElementById("loading-bar");
const loadingStatus = document.getElementById("loading-status");
const hud = document.getElementById("hud");
const hudState = document.getElementById("hud-state");

// Core systems
const assets = new AssetManager();
const input = new InputManager(canvas);
const progress = new ProgressManager();
const stateManager = new GameStateManager(GAME_STATES.BOOT);
const scene = new InitialScene(assets);

let showDebug = false;

const levelButtons = [
  { level: 1, el: document.getElementById("btn-start"), badge: document.getElementById("badge-level-1") },
  { level: 2, el: document.getElementById("btn-level2"), badge: document.getElementById("badge-level-2") },
  { level: 3, el: document.getElementById("btn-level3"), badge: document.getElementById("badge-level-3") },
  { level: 4, el: document.getElementById("btn-level4"), badge: document.getElementById("badge-level-4") },
];

function syncLevelButtons() {
  for (const item of levelButtons) {
    const unlocked = progress.isUnlocked(item.level);
    const completed = progress.isCompleted(item.level);
    item.el.disabled = !unlocked;
    item.el.classList.toggle("locked", !unlocked);
    item.el.classList.toggle("completed", completed);
    if (completed) {
      item.badge.textContent = "✓ DONE";
    } else if (unlocked) {
      item.badge.textContent = "PLAY";
    } else {
      item.badge.textContent = "🔒 LOCKED";
    }
  }
}

syncLevelButtons();

const gameoverScoreEl = document.getElementById("gameover-score");
const victoryScoreEl = document.getElementById("victory-score");
const campaignScoreEl = document.getElementById("campaign-score");

function formatScoreSummary(report) {
  if (!report) return "";
  const b = report.breakdown;
  return `Total Score: ${report.total} pts (Time +${b.survivalTimePoints} | HP +${b.healthPoints} | Evac +${b.evacuationBonus} | Res +${b.resourcePoints} | Sup +${b.supplyPoints} | Eff +${b.efficiencyBonus})`;
}

// Sync DOM screens & HUD with game state
stateManager.onChange((nextState) => {
  if (nextState === GAME_STATES.VICTORY) {
    const levelScore = scene.scoreSystem.lastReport?.total || 0;
    progress.completeLevel(scene.level, levelScore);
    syncLevelButtons();
    if (scene.level === 4 && progress.allLevelsCompleted()) {
      campaignScoreEl.textContent =
        `${formatScoreSummary(scene.scoreSystem.lastReport)} • Campaign Best Total: ${progress.getTotalBestScore()} pts`;
      stateManager.setState(GAME_STATES.CAMPAIGN_COMPLETE);
      return;
    }
    victoryScoreEl.textContent = formatScoreSummary(scene.scoreSystem.lastReport);
  } else if (nextState === GAME_STATES.GAME_OVER) {
    gameoverScoreEl.textContent = formatScoreSummary(scene.scoreSystem.lastReport);
  } else if (nextState === GAME_STATES.MENU) {
    syncLevelButtons();
  }

  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === nextState);
  });

  const inActiveRun =
    nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
  hud.classList.toggle("hidden", !inActiveRun);
  hudState.textContent = nextState;
});

// Wire UI buttons (respecting sequential unlock state)
for (const item of levelButtons) {
  item.el.addEventListener("click", () => {
    if (!progress.isUnlocked(item.level)) return;
    scene.loadLevel(item.level);
    stateManager.setState(GAME_STATES.PLAYING);
  });
}

document.getElementById("btn-resume").addEventListener("click", () => {
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-pause-restart").addEventListener("click", () => {
  scene.resetMarker();
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-menu").addEventListener("click", () => {
  stateManager.setState(GAME_STATES.MENU);
});

document.getElementById("btn-restart").addEventListener("click", () => {
  scene.resetMarker();
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-gameover-menu").addEventListener("click", () => {
  stateManager.setState(GAME_STATES.MENU);
});

document.getElementById("btn-next-level").addEventListener("click", () => {
  const next = scene.level < 4 ? scene.level + 1 : 1;
  scene.loadLevel(next);
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-victory-restart").addEventListener("click", () => {
  scene.resetMarker();
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-victory-menu").addEventListener("click", () => {
  stateManager.setState(GAME_STATES.MENU);
});

document.getElementById("btn-campaign-replay").addEventListener("click", () => {
  scene.loadLevel(1);
  stateManager.setState(GAME_STATES.PLAYING);
});

document.getElementById("btn-campaign-menu").addEventListener("click", () => {
  stateManager.setState(GAME_STATES.MENU);
});

// Create game loop
const loop = new GameLoop({
  update(dt, elapsed) {
    // Global debug toggle
    if (input.wasPressed("F3")) {
      showDebug = !showDebug;
    }

    // Pause toggle
    if (input.wasPressed("KeyP") || input.wasPressed("Escape")) {
      if (stateManager.is(GAME_STATES.PLAYING)) {
        stateManager.setState(GAME_STATES.PAUSED);
      } else if (stateManager.is(GAME_STATES.PAUSED)) {
        stateManager.setState(GAME_STATES.PLAYING);
      }
    }

    const nextState = scene.update(dt, elapsed, input, stateManager.getState());
    if (nextState) {
      stateManager.setState(nextState);
    }
    input.endFrame();
  },

  render(_dt, elapsed) {
    scene.render(ctx, elapsed, {
      state: stateManager.getState(),
      fps: loop.fps,
      input,
      showDebug,
    });
  },
});

async function bootstrap() {
  stateManager.setState(GAME_STATES.LOADING);

  await assets.loadAll(
    {
      procedural: {
        pineFar: () => createPineTreeSprite("#132016", "#1d2f1e"),
        pineMid: () => createPineTreeSprite("#17281a", "#263b22"),
        pineNear: () => createPineTreeSprite("#0d1810", "#1f2e1a"),
        bush: () => createBushSprite(),
        rock: () => createRockSprite(),
        grassTuft: () => createGrassTuftSprite(),
        rangerDown: () => createRangerSprite("down"),
        rangerUp: () => createRangerSprite("up"),
        rangerSide: () => createRangerSprite("side"),
        ember: () => createEmberSprite(),
      },
      // Add external images/audio here in later phases:
      // images: { hero: "assets/images/hero.png" },
      // audio: { crackle: "assets/audio/fire.mp3" },
    },
    (progress, label) => {
      loadingBar.style.width = `${Math.round(progress * 100)}%`;
      loadingStatus.textContent = label;
    }
  );

  // Move to menu once assets are ready
  stateManager.setState(GAME_STATES.MENU);
  loop.start();
}

bootstrap().catch((err) => {
  console.error("Failed to bootstrap Emberwatch:", err);
  loadingStatus.textContent = `Error: ${err.message}`;
});
