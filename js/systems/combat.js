import {distanceBetween} from "../utils/geometry.js";
import {advanceProjectiles, createProjectile} from "./projectiles.js";

export function shootEnemy(
  bot,
  playerPosition,
  projectileArea,
  projectiles,
  playTone,
  kind = "orb",
) {
  const speed = kind === "laser" ? 6.1 : 5.2;
  createProjectile(
    projectileArea,
    projectiles,
    bot,
    playerPosition,
    speed,
    "enemy",
    kind,
  );
  playTone(
    kind === "laser" ? 180 : 280,
    kind === "laser" ? 70 : 120,
    0.12,
    kind === "laser" ? 0.06 : 0.045,
  );
}

export function shootPlayer({
  mapIndex,
  gameWon,
  enemies,
  playerPosition,
  projectileArea,
  projectiles,
  playTone,
  aimTarget,
}) {
  if (gameWon) return false;

  const boss = enemies.find((bot) => bot.boss === "super-boss" && !bot.dead);
  const target =
    aimTarget ?? boss ?? enemies.find((bot) => !bot.dead) ?? playerPosition;

  if (!target || (mapIndex !== 4 && !aimTarget)) return false;

  createProjectile(
    projectileArea,
    projectiles,
    playerPosition,
    target,
    aimTarget ? 7.6 : 7,
    "player",
    aimTarget ? "laser" : "orb",
  );
  playTone(650, 300, 0.08, 0.04);
  return true;
}

export function damageSuperBoss(
  boss,
  {tasksLeft, playTone, finishLevel, statusText},
) {
  boss.hp -= 1;
  playTone(110, 55, 0.16, 0.1);
  if (boss.hp > 0) {
    statusText.textContent = `Super boss còn ${boss.hp} máu. Tiếp tục bắn bằng Space!`;
    return;
  }
  boss.dead = true;
  boss.element.classList.add("exploding");
  statusText.textContent = tasksLeft
    ? "Super boss đã bị hạ! Hoàn thành các nhiệm vụ còn lại để cứu Gwen."
    : "Super boss đã bị hạ! Gwen đã được giải cứu!";
  if (tasksLeft === 0) finishLevel();
}

export function updateCombat(projectiles, context) {
  return advanceProjectiles(projectiles, context);
}

export function resetPlayerAfterHit(
  message,
  {gameWon, playerPosition, projectileArea, tasksLeft, playTone, statusText},
) {
  if (gameWon) return [];
  playerPosition.x = 75;
  playerPosition.y = 550;
  statusText.textContent = `${message} Nhiệm vụ còn lại: ${tasksLeft}.`;
  projectileArea.replaceChildren();
  playTone(150, 60, 0.2, 0.09);
  return [];
}

export function isPlayerCaught(enemies, playerPosition) {
  return enemies.some(
    (bot) => !bot.dead && distanceBetween(playerPosition, bot) < 40,
  );
}
