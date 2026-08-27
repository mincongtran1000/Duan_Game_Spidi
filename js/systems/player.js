import {clamp} from "../utils/geometry.js";

export function hitsObstacle(obstacles, x, y) {
  return obstacles.some(
    (box) =>
      x + 21 > box.x &&
      x - 21 < box.x + box.width &&
      y + 25 > box.y &&
      y - 25 < box.y + box.height,
  );
}

export function moveCharacter(character, dx, dy, options) {
  const {ignoreObstacles, mapWidth, obstacles} = options;
  const x = clamp(character.x + dx, 21, mapWidth - 21);
  const y = clamp(character.y + dy, 25, 595);
  if (ignoreObstacles || !hitsObstacle(obstacles, x, character.y)) character.x = x;
  if (ignoreObstacles || !hitsObstacle(obstacles, character.x, y)) character.y = y;
}

export function updatePlayerPosition(keys, playerPosition, playerSpeed, options) {
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= playerSpeed;
  if (keys.has("arrowright") || keys.has("d")) dx += playerSpeed;
  if (keys.has("arrowup") || keys.has("w")) dy -= playerSpeed;
  if (keys.has("arrowdown") || keys.has("s")) dy += playerSpeed;
  moveCharacter(playerPosition, dx, dy, options);
}
