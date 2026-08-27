import {distanceBetween} from "../utils/geometry.js";

export function superBossAlive(enemies) {
  return enemies.some((bot) => bot.boss === "super-boss" && !bot.dead);
}

export function updateEnemies(context) {
  const {completed, enemies, move, now, playerPosition, shoot} = context;
  enemies.forEach((bot) => {
    if (bot.dead) return;
    const dx = playerPosition.x - bot.x;
    const dy = playerPosition.y - bot.y;
    const length = Math.hypot(dx, dy) || 1;
    const speed = bot.speed + completed * 0.35;
    move(bot, dx / length * speed, dy / length * speed, bot.boss === "mini-boss");
    if (bot.type === "gunner" && now >= bot.nextShot) {
      shoot(bot);
      bot.nextShot = now + Math.max(750, 1700 - completed * 180);
    }
  });
}

export function isPlayerCaught(enemies, playerPosition) {
  return enemies.some((bot) => !bot.dead && distanceBetween(playerPosition, bot) < 40);
}

export function getEnemySpeech(enemies, playerPosition) {
  const bot = enemies[0];
  if (!bot || distanceBetween(playerPosition, bot) >= 170) return null;
  const lines = bot.type === "gunner"
    ? ["Đứng yên!", "Ngắm bắn!", "Trúng rồi nhé!"]
    : ["Đừng chạy!", "Ta thấy ngươi!", "Không thoát được đâu!"];
  return lines[Math.floor(Math.random() * lines.length)];
}
