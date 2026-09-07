import {clamp} from "../utils/geometry.js";

export function hitsObstacle(obstacles, x, y, mapWidth = 960) {
  if (x < 21 || x > mapWidth - 21 || y < 25 || y > 595) return true;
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
  const nextX = clamp(character.x + dx, 21, mapWidth - 21);
  const nextY = clamp(character.y + dy, 25, 595);

  if (
    ignoreObstacles ||
    !hitsObstacle(obstacles, nextX, character.y, mapWidth)
  ) {
    character.x = nextX;
  }
  if (
    ignoreObstacles ||
    !hitsObstacle(obstacles, character.x, nextY, mapWidth)
  ) {
    character.y = nextY;
  }
}

export function updatePlayerPosition(
  keys,
  playerPosition,
  playerSpeed,
  options,
) {
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= playerSpeed;
  if (keys.has("arrowright") || keys.has("d")) dx += playerSpeed;
  if (keys.has("arrowup") || keys.has("w")) dy -= playerSpeed;
  if (keys.has("arrowdown") || keys.has("s")) dy += playerSpeed;
  moveCharacter(playerPosition, dx, dy, options);
}

export function dashPlayer(playerPosition, direction, options) {
  if (!direction) return;
  const moveX = direction.x * 18;
  const moveY = direction.y * 18;
  moveCharacter(playerPosition, moveX, moveY, {
    ...options,
    ignoreObstacles: false,
  });
}
