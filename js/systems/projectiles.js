import {distanceBetween} from "../utils/geometry.js";

export function createProjectile(area, list, origin, target, speed, owner) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.hypot(dx, dy) || 1;
  const element = document.createElement("div");
  element.className = `projectile${owner === "player" ? " player-projectile" : ""}`;
  area.append(element);
  list.push({
    x: origin.x, y: origin.y, dx: dx / length * speed,
    dy: dy / length * speed, owner, element,
  });
}

export function advanceProjectiles(list, context) {
  const {enemies, mapWidth, playerPosition, onBossHit, onPlayerHit} = context;
  return list.filter((bullet) => {
    bullet.x += bullet.dx;
    bullet.y += bullet.dy;
    const boss = enemies.find((bot) => bot.boss === "super-boss" && !bot.dead);
    if (bullet.owner === "player" && boss && distanceBetween(boss, bullet) < 55) {
      bullet.element.remove(); onBossHit(boss); return false;
    }
    if (bullet.owner !== "player" && distanceBetween(playerPosition, bullet) < 30) {
      bullet.element.remove(); onPlayerHit(); return false;
    }
    if (bullet.x < 0 || bullet.x > mapWidth || bullet.y < 0 || bullet.y > 620) {
      bullet.element.remove(); return false;
    }
    return true;
  });
}
