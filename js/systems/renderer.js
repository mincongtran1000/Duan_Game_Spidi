import {clamp, positionElement} from "../utils/geometry.js";

export function drawScene({
  enemies,
  enemySpeech,
  game,
  gwen,
  mapWidth,
  player,
  playerPosition,
  projectiles,
  world,
}) {
  const cameraX = clamp(
    playerPosition.x - game.clientWidth / 2,
    0,
    mapWidth - game.clientWidth,
  );
  world.style.transform = `translateX(${-cameraX}px)`;
  positionElement(player, playerPosition.x, playerPosition.y);
  positionElement(gwen, 1190, 510);

  enemies.forEach((bot) => positionElement(bot.element, bot.x, bot.y));
  const talker = enemies[0];
  if (talker) positionElement(enemySpeech, talker.x, talker.y - 28);

  projectiles.forEach((bullet) =>
    positionElement(bullet.element, bullet.x, bullet.y),
  );
}
