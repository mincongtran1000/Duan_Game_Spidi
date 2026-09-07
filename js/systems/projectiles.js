import {distanceBetween} from "../utils/geometry.js";

export function createProjectile(
  area,
  list,
  origin,
  target,
  speed,
  owner,
  kind = "orb",
) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.hypot(dx, dy) || 1;
  const element = document.createElement("div");
  const isPlayer = owner === "player";
  element.className = `projectile${isPlayer ? " player-projectile" : ""}`;
  if (kind === "laser") {
    element.classList.add("laser");
    element.style.width = "18px";
    element.style.height = "18px";
    element.style.borderRadius = "5px";
    element.style.background = "#ff5454";
    element.style.boxShadow = "0 0 18px #ff3b3b";
  }
  area.append(element);
  const dirX = (dx / length) * speed;
  const dirY = (dy / length) * speed;
  list.push({
    x: origin.x,
    y: origin.y,
    dx: dirX,
    dy: dirY,
    owner,
    kind,
    element,
    speed,
    drag: owner === "player" ? 0 : 0.015,
  });
}

export function advanceProjectiles(list, context) {
  const {
    enemies,
    mapWidth,
    playerPosition,
    onBossHit,
    onEnemyHit,
    onPlayerHit,
  } = context;
  return list.filter((bullet) => {
    if (bullet.owner !== "player") {
      const currentSpeed = Math.hypot(bullet.dx, bullet.dy) || 1;
      const nextSpeed = Math.max(0.9, currentSpeed * (1 - bullet.drag));
      const scale = nextSpeed / currentSpeed;
      bullet.dx *= scale;
      bullet.dy *= scale;
    }

    bullet.x += bullet.dx;
    bullet.y += bullet.dy;

    const boss = enemies.find((bot) => bot.boss === "super-boss" && !bot.dead);
    if (
      bullet.owner === "player" &&
      boss &&
      distanceBetween(boss, bullet) < 55
    ) {
      bullet.element.remove();
      onBossHit(boss);
      return false;
    }

    const targetEnemy =
      bullet.owner === "player"
        ? enemies.find((bot) => !bot.dead && distanceBetween(bot, bullet) < 30)
        : null;

    if (bullet.owner === "player" && targetEnemy) {
      bullet.element.remove();
      if (onEnemyHit) onEnemyHit(targetEnemy);
      return false;
    }

    const hitRadius = bullet.kind === "laser" ? 36 : 30;
    if (
      bullet.owner !== "player" &&
      distanceBetween(playerPosition, bullet) < hitRadius
    ) {
      bullet.element.remove();
      onPlayerHit();
      return false;
    }
    if (bullet.x < 0 || bullet.x > mapWidth || bullet.y < 0 || bullet.y > 620) {
      bullet.element.remove();
      return false;
    }
    return true;
  });
}
