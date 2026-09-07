import {
  enemyElements,
  enemySpeech,
  game,
  gwen,
  mapName,
  nextMapButton,
  obstacleArea,
  player,
  projectileArea,
  restartButton,
  statusText,
  taskArea,
  world,
} from "../core/dom.js";
import {MOVE_KEYS, PLAYER_SPAWN, PLAYER_SPEED} from "../core/constants.js";
import {distanceBetween} from "../utils/geometry.js";
import {
  enableAudio,
  hasAudioStarted,
  playDefeatSound,
  playTone,
} from "../systems/audio.js";
import {drawScene} from "../systems/renderer.js";
import {
  dashPlayer,
  moveCharacter,
  updatePlayerPosition,
} from "../systems/player.js";
import {maps} from "../data/maps.js";
import {
  createEnemies,
  createObstacles,
  createTasks,
  resetMapAreas,
  setupMapAppearance,
} from "../systems/map.js";
import {
  damageSuperBoss as applyBossDamage,
  isPlayerCaught,
  resetPlayerAfterHit,
  shootEnemy,
  shootPlayer as firePlayerProjectile,
  updateCombat,
} from "../systems/combat.js";
import {updateEmergencyAlert, updateEnemySpeech} from "../systems/feedback.js";
import {
  superBossAlive as hasSuperBoss,
  updateEnemies as advanceEnemies,
} from "../systems/enemies.js";
import {bindInput} from "../systems/input.js";
import {
  advanceLightTask,
  advanceRepairTask,
  advanceTapTask,
  beginCodeTask,
  findNearbyTask,
} from "../systems/tasks.js";

const PLAYABLE_MAP_COUNT = 1;

const state = {
  input: {
    keys: new Set(),
  },
  player: {
    position: {x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y},
    speed: PLAYER_SPEED,
    footprints: [],
    shotCooldownUntil: 0,
    slowShotsUsed: 0,
  },
  map: {
    index: 0,
    width: 960,
  },
  tasks: [],
  obstacles: [],
  enemies: [],
  projectiles: [],
  ui: {
    tasksLeft: 0,
    gameWon: false,
    activeCodeTask: null,
    activeLetter: null,
  },
  flags: {
    lives: 2,
    gameOver: false,
    invulnerableUntil: 0,
  },
};

function draw() {
  drawScene({
    enemies: state.enemies,
    enemySpeech,
    game,
    gwen,
    mapWidth: state.map.width,
    player,
    playerPosition: state.player.position,
    projectiles: state.projectiles,
    world,
  });
}

function loadMap(index) {
  const safeIndex = Math.min(Math.max(index, 0), PLAYABLE_MAP_COUNT - 1);
  const map = maps[safeIndex];
  state.map.index = safeIndex;
  state.map.width = map.width;
  setupMapAppearance(safeIndex, map, {mapName, world});
  resetMapAreas({obstacleArea, projectileArea, taskArea});
  state.projectiles = [];
  state.obstacles = createObstacles(map.obstacles, obstacleArea);
  state.tasks = createTasks(map.tasks, taskArea);
  state.enemies = createEnemies(map.enemies, enemyElements);
  resetLevelState(index, map);
  draw();
}

function resetLevelState(index, map) {
  state.ui.tasksLeft = state.tasks.length;
  state.ui.gameWon = false;
  state.ui.activeCodeTask = null;
  state.flags.lives = 2;
  state.flags.gameOver = false;
  state.flags.invulnerableUntil = 0;
  state.player.position.x = PLAYER_SPAWN.x;
  state.player.position.y = PLAYER_SPAWN.y;
  state.player.slowShotsUsed = 0;
  state.input.keys.clear();
  gwen.style.display = index === 4 ? "block" : "none";
  game.classList.remove("alert-active", "vision-blur");
  enemySpeech.classList.remove("show");
  nextMapButton.hidden = true;
  restartButton.hidden = true;
  statusText.textContent = `${map.name}. Nhiệm vụ còn lại: ${state.ui.tasksLeft}.`;
}

function move(character, dx, dy, ignoreObstacles = false) {
  moveCharacter(character, dx, dy, {
    ignoreObstacles,
    mapWidth: state.map.width,
    obstacles: state.obstacles,
  });
}

function updatePlayerFootprints() {
  if (state.flags.gameOver || state.ui.gameWon) return;

  const lastFootprint = state.player.footprints.at(-1);
  const movedDistance =
    lastFootprint &&
    Math.hypot(
      state.player.position.x - lastFootprint.x,
      state.player.position.y - lastFootprint.y,
    );

  if (!lastFootprint || movedDistance >= 30) {
    state.player.footprints.push({
      x: state.player.position.x,
      y: state.player.position.y,
      ttl: 2200,
    });
  }

  state.player.footprints = state.player.footprints.filter((trace) => {
    trace.ttl -= 32;
    return trace.ttl > 0;
  });

  if (state.player.footprints.length > 18) {
    state.player.footprints.shift();
  }
}

function updatePlayer() {
  if (state.flags.gameOver || state.ui.gameWon) return;
  updatePlayerPosition(
    state.input.keys,
    state.player.position,
    state.player.speed,
    {
      mapWidth: state.map.width,
      obstacles: state.obstacles,
    },
  );
  updatePlayerFootprints();
}

function dash() {
  if (state.flags.gameOver || state.ui.gameWon) return;

  let direction = {x: 0, y: 0};
  const hasMoveInput =
    state.input.keys.has("arrowleft") ||
    state.input.keys.has("arrowright") ||
    state.input.keys.has("arrowup") ||
    state.input.keys.has("arrowdown") ||
    state.input.keys.has("a") ||
    state.input.keys.has("d") ||
    state.input.keys.has("w") ||
    state.input.keys.has("s");

  if (hasMoveInput) {
    const moveX =
      (state.input.keys.has("arrowright") || state.input.keys.has("d")
        ? 1
        : 0) -
      (state.input.keys.has("arrowleft") || state.input.keys.has("a") ? 1 : 0);
    const moveY =
      (state.input.keys.has("arrowdown") || state.input.keys.has("s") ? 1 : 0) -
      (state.input.keys.has("arrowup") || state.input.keys.has("w") ? 1 : 0);
    const length = Math.hypot(moveX, moveY) || 1;
    direction = {x: moveX / length, y: moveY / length};
  } else {
    const nearestEnemy = state.enemies.find((bot) => !bot.dead);
    if (!nearestEnemy) return;
    const dx = nearestEnemy.x - state.player.position.x;
    const dy = nearestEnemy.y - state.player.position.y;
    const length = Math.hypot(dx, dy) || 1;
    direction = {x: dx / length, y: dy / length};
  }

  dashPlayer(state.player.position, direction, {
    mapWidth: state.map.width,
    obstacles: state.obstacles,
  });
  playTone(420, 700, 0.08, 0.05);
}

function shoot(bot, kind = "orb") {
  shootEnemy(
    bot,
    state.player.position,
    projectileArea,
    state.projectiles,
    playTone,
    kind,
  );
}

function superBossAlive() {
  return hasSuperBoss(state.enemies);
}

function shootPlayer() {
  const now = performance.now();
  if (now < state.player.shotCooldownUntil) return false;

  const nearestEnemy = state.enemies.find((bot) => !bot.dead);
  const aimTarget =
    nearestEnemy && distanceBetween(nearestEnemy, state.player.position) < 230
      ? nearestEnemy
      : null;

  const fired = firePlayerProjectile({
    mapIndex: state.map.index,
    gameWon: state.ui.gameWon,
    enemies: state.enemies,
    playerPosition: state.player.position,
    projectileArea,
    projectiles: state.projectiles,
    playTone,
    aimTarget,
  });

  if (fired) {
    state.player.shotCooldownUntil = now + 650;
  }

  return fired;
}

function damageSuperBoss(boss) {
  applyBossDamage(boss, {
    tasksLeft: state.ui.tasksLeft,
    playTone,
    finishLevel,
    statusText,
  });
}

function updateEnemies() {
  if (state.flags.gameOver || state.ui.gameWon) return;
  advanceEnemies({
    completed: state.tasks.length - state.ui.tasksLeft,
    enemies: state.enemies,
    mapIndex: state.map.index,
    footprints: state.player.footprints,
    move,
    now: performance.now(),
    playerPosition: state.player.position,
    shoot,
    obstacles: state.obstacles,
    mapWidth: state.map.width,
  });
}

function updateProjectiles() {
  if (state.flags.gameOver) return;
  state.projectiles = updateCombat(state.projectiles, {
    enemies: state.enemies,
    mapWidth: state.map.width,
    playerPosition: state.player.position,
    onBossHit: damageSuperBoss,
    onEnemyHit: (bot) => {
      const now = performance.now();

      if (bot.hitSlowUntil && now < bot.hitSlowUntil) {
        statusText.textContent =
          "Bot đang trong trạng thái làm chậm, không cộng dồn nữa.";
        return;
      }

      const slowShotsUsed = state.player.slowShotsUsed ?? 0;
      if (slowShotsUsed >= 2) {
        statusText.textContent = "Bạn đã hết 2 cú làm chậm trong trận này.";
        return;
      }

      const nextStacks = (bot.hitStacks ?? 0) + 1;
      bot.hitStacks = nextStacks;

      if (slowShotsUsed === 0) {
        bot.hitSlowUntil = now + 5000;
        state.player.slowShotsUsed += 1;
        statusText.textContent = "Cú làm chậm đầu tiên đã kích hoạt!";
        return;
      }

      if (nextStacks >= 2) {
        bot.hitStacks = 0;
        bot.hitSlowUntil = now + 5000;
        state.player.slowShotsUsed += 1;
        statusText.textContent = "Cú làm chậm thứ 2 đã kích hoạt sau 2 stack!";
        return;
      }

      statusText.textContent =
        "Đã ghi 1 stack. Cần 1 stack nữa để mở cú làm chậm thứ 2.";
    },
    onPlayerHit: () => hitPlayer("Bạn bị đạn bắn trúng!"),
  });
}

function hitPlayer(message) {
  if (state.ui.gameWon || state.flags.gameOver) return;
  if (performance.now() < state.flags.invulnerableUntil) return;

  state.flags.lives -= 1;
  state.flags.invulnerableUntil = performance.now() + 1200;

  state.projectiles = resetPlayerAfterHit(message, {
    gameWon: state.ui.gameWon,
    playerPosition: state.player.position,
    projectileArea,
    tasksLeft: state.ui.tasksLeft,
    playTone,
    statusText,
  });

  if (state.flags.lives <= 0) {
    state.flags.gameOver = true;
    playDefeatSound();
    statusText.textContent =
      "Bạn đã hết lượt! Âm thanh rùng rợn báo hiệu thất bại. Nhấn Restart để chơi lại.";
    restartButton.hidden = false;
    state.input.keys.clear();
    return;
  }

  statusText.textContent = `${message} Bạn còn ${state.flags.lives} lượt. Nhiệm vụ còn lại: ${state.ui.tasksLeft}.`;
}

function checkCaught() {
  if (
    !state.flags.gameOver &&
    !state.ui.gameWon &&
    isPlayerCaught(state.enemies, state.player.position)
  )
    hitPlayer("Bot đã bắt được bạn!");
}

function doNearbyTask() {
  if (state.flags.gameOver || state.ui.gameWon) return;
  const task = findNearbyTask(state.tasks, state.player.position);
  if (!task) {
    statusText.textContent = "Hãy đứng gần máy màu vàng rồi nhấn E.";
    return;
  }

  if (task.dataset.type === "repair") {
    if (!advanceRepairTask(task)) {
      statusText.textContent = "Tiếp tục nhấn E để sửa máy!";
      playTone(300, 440, 0.08, 0.035);
      return;
    }
  }

  if (task.dataset.type === "tap") {
    if (!advanceTapTask(task)) {
      statusText.textContent = "Nhấn E liên tục để kích hoạt chốt bấm!";
      playTone(260, 500, 0.08, 0.03);
      return;
    }
  }

  if (task.dataset.type === "light") {
    if (!advanceLightTask(task)) {
      statusText.textContent = "Nhấn E để khởi động nguồn dự phòng!";
      playTone(520, 700, 0.07, 0.03);
      return;
    }
  }

  if (task.dataset.type === "code") {
    state.ui.activeCodeTask = task;
    beginCodeTask(task);
    statusText.textContent = "Giải mã: nhấn đúng phím đang hiện trên máy!";
    return;
  }

  completeTask(task);
}

function completeTask(task) {
  if (state.flags.gameOver) return;
  state.ui.activeCodeTask = null;
  task.classList.add("done");
  task.textContent = "Đã xong";
  state.ui.tasksLeft -= 1;
  const completed = state.tasks.length - state.ui.tasksLeft;
  state.enemies.forEach((bot) => {
    bot.element.classList.add(`angry-${Math.min(3, completed)}`);
    bot.searchIntensity = Math.min(3, (bot.searchIntensity ?? 0) + 1);
    bot.loseSightRange =
      (bot.detectionRange ?? 280) + 170 + (bot.searchIntensity ?? 0) * 60;
    bot.searchRadius = 90 + (bot.searchIntensity ?? 0) * 32;
  });
  playTone(440, 680, 0.16, 0.05);
  if (state.ui.tasksLeft > 0) {
    statusText.textContent = `Hoàn thành! Bot nhanh hơn. Còn lại: ${state.ui.tasksLeft}.`;
    return;
  }
  if (superBossAlive()) {
    statusText.textContent =
      "Đã sửa xong! Dùng Space bắn super boss để giải cứu Gwen.";
    return;
  }
  finishLevel();
}

function finishLevel() {
  if (state.ui.gameWon) return;
  state.ui.gameWon = true;
  state.enemies
    .filter((bot) => !bot.dead)
    .forEach((bot) => bot.element.classList.add("exploding"));
  enemySpeech.textContent = "KHÔNGGG!";
  enemySpeech.classList.add("show");
  playTone(180, 35, 0.65, 0.16);
  if (PLAYABLE_MAP_COUNT > 1 && state.map.index < PLAYABLE_MAP_COUNT - 1) {
    statusText.textContent = `Bạn thắng ${maps[state.map.index].name}! Nhấn Enter hoặc nút để sang map khó hơn.`;
    nextMapButton.hidden = false;
  } else {
    gwen.style.display = "block";
    statusText.textContent = "Gwen đã được giải cứu! Bạn đã hoàn thành Map 1.";
    restartButton.hidden = false;
  }
}

function updateGame() {
  updatePlayer();
  updateEnemies();
  updateProjectiles();
  checkCaught();
  updateEnemySpeech({
    gameWon: state.ui.gameWon,
    enemies: state.enemies,
    playerPosition: state.player.position,
    enemySpeech,
    playTone,
  });
  updateEmergencyAlert({
    game,
    tasks: state.tasks,
    playerPosition: state.player.position,
    hasAudioStarted,
    playTone,
  });
}

function renderGame() {
  draw();
}

function gameLoop() {
  updateGame();
  renderGame();
  requestAnimationFrame(gameLoop);
}

function shouldPreventDefault(key) {
  return MOVE_KEYS.includes(key) || key === "e" || state.ui.activeCodeTask;
}

function handleCodeTaskInput(key) {
  if (!state.ui.activeCodeTask) return false;
  if (key === state.ui.activeCodeTask.dataset.code)
    completeTask(state.ui.activeCodeTask);
  return true;
}

function processInput(key, isRepeat) {
  if (state.flags.gameOver) return;
  if (
    key === "enter" &&
    state.ui.gameWon &&
    PLAYABLE_MAP_COUNT > 1 &&
    state.map.index < PLAYABLE_MAP_COUNT - 1
  ) {
    loadMap(state.map.index + 1);
    return;
  }
  if (key === "shift" && !isRepeat) {
    dash();
    return;
  }
  if (MOVE_KEYS.includes(key)) state.input.keys.add(key);
  if (key === "e" && !isRepeat) doNearbyTask();
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (shouldPreventDefault(key)) {
    event.preventDefault();
    enableAudio();
  }
  if (handleCodeTaskInput(key)) return;
  processInput(key, event.repeat);
}

function handleKeyUp(event) {
  state.input.keys.delete(event.key.toLowerCase());
}

bindInput({
  enableAudio,
  getActiveCodeTask: () => state.ui.activeCodeTask,
  keys: state.input.keys,
  onCodeTask: completeTask,
  onDash: dash,
  onEnter: () => {
    if (
      state.ui.gameWon &&
      PLAYABLE_MAP_COUNT > 1 &&
      state.map.index < PLAYABLE_MAP_COUNT - 1
    )
      loadMap(state.map.index + 1);
  },
  onTask: doNearbyTask,
});
nextMapButton.addEventListener("click", () => {
  if (PLAYABLE_MAP_COUNT > 1) loadMap(state.map.index + 1);
});
restartButton.addEventListener("click", () => loadMap(0));
loadMap(0);
gameLoop();
