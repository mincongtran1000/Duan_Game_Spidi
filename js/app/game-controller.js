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
import {distanceBetween, getTaskCenter} from "../utils/geometry.js";
import {enableAudio, hasAudioStarted, playTone} from "../systems/audio.js";
import {drawScene} from "../systems/renderer.js";
import {moveCharacter, updatePlayerPosition} from "../systems/player.js";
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
import {
  superBossAlive as hasSuperBoss,
  updateEnemies as advanceEnemies,
} from "../systems/enemies.js";
import {bindInput} from "../systems/input.js";
import {
  advanceRepairTask,
  beginCodeTask,
  findNearbyTask,
} from "../systems/tasks.js";

const keys = new Set();

const playerPosition = {x: 75, y: 550};
const playerSpeed = PLAYER_SPEED;
let mapIndex = 0;
let mapWidth = 960;
let tasks = [];
let obstacles = [];
let enemies = [];
let projectiles = [];
let tasksLeft = 0;
let gameWon = false;
let lastWarningAt = 0;
let lastAlarmAt = 0;
let activeCodeTask = null;
let activeLetter = null;
let lives = 2;
let gameOver = false;
let invulnerableUntil = 0;

function draw() {
  drawScene({
    enemies,
    enemySpeech,
    game,
    gwen,
    mapWidth,
    player,
    playerPosition,
    projectiles,
    world,
  });
}

function loadMap(index) {
  const map = maps[index];
  mapIndex = index;
  mapWidth = map.width;
  setupMapAppearance(index, map, {mapName, world});
  resetMapAreas({obstacleArea, projectileArea, taskArea});
  projectiles = [];
  obstacles = createObstacles(map.obstacles, obstacleArea);
  tasks = createTasks(map.tasks, taskArea);
  enemies = createEnemies(map.enemies, enemyElements);
  resetLevelState(index, map);
  draw();
}

function resetLevelState(index, map) {
  tasksLeft = tasks.length;
  gameWon = false;
  activeCodeTask = null;
  playerPosition.x = PLAYER_SPAWN.x;
  playerPosition.y = PLAYER_SPAWN.y;
  gwen.style.display = index === 4 ? "block" : "none";
  game.classList.remove("alert-active", "vision-blur");
  enemySpeech.classList.remove("show");
  nextMapButton.hidden = true;
  restartButton.hidden = true;
  statusText.textContent = `${map.name}. Nhiá»‡m vá»¥ cÃ²n láº¡i: ${tasksLeft}.`;
}

function move(character, dx, dy, ignoreObstacles = false) {
  moveCharacter(character, dx, dy, {ignoreObstacles, mapWidth, obstacles});
}

function updatePlayer() {
  updatePlayerPosition(keys, playerPosition, playerSpeed, {
    mapWidth,
    obstacles,
  });
}

function shoot(bot) {
  shootEnemy(bot, playerPosition, projectileArea, projectiles, playTone);
}

function superBossAlive() {
  return hasSuperBoss(enemies);
}

function shootPlayer() {
  firePlayerProjectile({
    mapIndex,
    gameWon,
    enemies,
    playerPosition,
    projectileArea,
    projectiles,
    playTone,
  });
}

function damageSuperBoss(boss) {
  applyBossDamage(boss, {tasksLeft, playTone, finishLevel, statusText});
}

function updateEnemies() {
  if (gameWon) return;
  advanceEnemies({
    completed: tasks.length - tasksLeft,
    enemies,
    move,
    now: performance.now(),
    playerPosition,
    shoot,
  });
}

function updateProjectiles() {
  projectiles = updateCombat(projectiles, {
    enemies,
    mapWidth,
    playerPosition,
    onBossHit: damageSuperBoss,
    onPlayerHit: () => hitPlayer("Bạn bị đạn bắn trúng!"),
  });
}

function hitPlayer(message) {
  projectiles = resetPlayerAfterHit(message, {
    gameWon,
    playerPosition,
    projectileArea,
    tasksLeft,
    playTone,
    statusText,
  });
}

function checkCaught() {
  if (!gameWon && isPlayerCaught(enemies, playerPosition))
    hitPlayer("Bot Ä‘Ã£ báº¯t Ä‘Æ°á»£c báº¡n!");
}

function updateEnemySpeech() {
  if (gameWon || !enemies.length) return;
  const bot = enemies[0];
  if (distanceBetween(playerPosition, bot) >= 170) {
    enemySpeech.classList.remove("show");
    return;
  }
  if (Date.now() - lastWarningAt < 2800) return;
  const lines =
    bot.type === "gunner"
      ? ["Äá»©ng yÃªn!", "Ngáº¯m báº¯n!", "TrÃºng rá»“i nhÃ©!"]
      : [
          "Äá»«ng cháº¡y!",
          "Ta tháº¥y ngÆ°Æ¡i!",
          "KhÃ´ng thoÃ¡t Ä‘Æ°á»£c Ä‘Ã¢u!",
        ];
  enemySpeech.textContent = lines[Math.floor(Math.random() * lines.length)];
  enemySpeech.classList.add("show");
  lastWarningAt = Date.now();
  playTone(130, 85, 0.18, 0.035);
}

function updateEmergencyAlert() {
  const lightTask = tasks.find(
    (task) => task.dataset.type === "light" && !task.classList.contains("done"),
  );
  if (!lightTask) {
    game.classList.remove("alert-active", "vision-blur");
    return;
  }

  const closeToLight =
    distanceBetween(playerPosition, getTaskCenter(lightTask)) < 170;
  game.classList.toggle("alert-active", closeToLight);
  game.classList.toggle("vision-blur", closeToLight);

  if (closeToLight && Date.now() - lastAlarmAt > 900) {
    lastAlarmAt = Date.now();
    if (hasAudioStarted()) playTone(820, 420, 0.18, 0.055);
  }
}

function doNearbyTask() {
  if (gameWon) return;
  const task = findNearbyTask(tasks, playerPosition);
  if (!task) {
    statusText.textContent =
      "HÃ£y Ä‘á»©ng gáº§n mÃ¡y mÃ u vÃ ng rá»“i nháº¥n E.";
    return;
  }

  if (task.dataset.type === "repair") {
    if (!advanceRepairTask(task)) {
      statusText.textContent = "Tiáº¿p tá»¥c nháº¥n E Ä‘á»ƒ sá»­a mÃ¡y!";
      playTone(300, 440, 0.08, 0.035);
      return;
    }
  }

  if (task.dataset.type === "code") {
    activeCodeTask = task;
    beginCodeTask(task);
    statusText.textContent =
      "Giáº£i mÃ£: nháº¥n Ä‘Ãºng phÃ­m Ä‘ang hiá»‡n trÃªn mÃ¡y!";
    return;
  }

  completeTask(task);
}

function completeTask(task) {
  activeCodeTask = null;
  task.classList.add("done");
  task.textContent = "ÄÃ£ xong";
  tasksLeft -= 1;
  const completed = tasks.length - tasksLeft;
  enemies.forEach((bot) =>
    bot.element.classList.add(`angry-${Math.min(3, completed)}`),
  );
  playTone(440, 680, 0.16, 0.05);
  if (tasksLeft > 0) {
    statusText.textContent = `HoÃ n thÃ nh! Bot nhanh hÆ¡n. CÃ²n láº¡i: ${tasksLeft}.`;
    return;
  }
  if (superBossAlive()) {
    statusText.textContent =
      "ÄÃ£ sá»­a xong! DÃ¹ng Space báº¯n super boss Ä‘á»ƒ giáº£i cá»©u Gwen.";
    return;
  }
  finishLevel();
}

function finishLevel() {
  if (gameWon) return;
  gameWon = true;
  enemies
    .filter((bot) => !bot.dead)
    .forEach((bot) => bot.element.classList.add("exploding"));
  enemySpeech.textContent = "KHÃ”NGGG!";
  enemySpeech.classList.add("show");
  playTone(180, 35, 0.65, 0.16);
  if (mapIndex < maps.length - 1) {
    statusText.textContent = `Báº¡n tháº¯ng ${maps[mapIndex].name}! Nháº¥n Enter hoáº·c nÃºt Ä‘á»ƒ sang map khÃ³ hÆ¡n.`;
    nextMapButton.hidden = false;
  } else {
    gwen.style.display = "block";
    statusText.textContent =
      "Gwen Ä‘Ã£ Ä‘Æ°á»£c giáº£i cá»©u! Báº¡n Ä‘Ã£ hoÃ n thÃ nh cáº£ 5 map.";
    restartButton.hidden = false;
  }
}

function update() {
  updatePlayer();
  updateEnemies();
  updateProjectiles();
  checkCaught();
  updateEnemySpeech();
  updateEmergencyAlert();
  draw();
  requestAnimationFrame(update);
}

function shouldPreventDefault(key) {
  return (
    MOVE_KEYS.includes(key) || key === "e" || key === " " || activeCodeTask
  );
}

function handleCodeTaskInput(key) {
  if (!activeCodeTask) return false;
  if (key === activeCodeTask.dataset.code) completeTask(activeCodeTask);
  return true;
}

function handleGameAction(key, isRepeat) {
  if (key === "enter" && gameWon && mapIndex < maps.length - 1) {
    loadMap(mapIndex + 1);
    return;
  }
  if (key === " " && !isRepeat) {
    shootPlayer();
    return;
  }
  if (MOVE_KEYS.includes(key)) keys.add(key);
  if (key === "e" && !isRepeat) doNearbyTask();
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (shouldPreventDefault(key)) {
    event.preventDefault();
    enableAudio();
  }
  if (handleCodeTaskInput(key)) return;
  handleGameAction(key, event.repeat);
}

function handleKeyUp(event) {
  keys.delete(event.key.toLowerCase());
}

bindInput({
  enableAudio,
  getActiveCodeTask: () => activeCodeTask,
  keys,
  onCodeTask: completeTask,
  onEnter: () => {
    if (gameWon && mapIndex < maps.length - 1) loadMap(mapIndex + 1);
  },
  onShoot: shootPlayer,
  onTask: doNearbyTask,
});
nextMapButton.addEventListener("click", () => loadMap(mapIndex + 1));
restartButton.addEventListener("click", () => loadMap(0));
loadMap(0);
update();
