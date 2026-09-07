import {distanceBetween} from "../utils/geometry.js";

const BOT_CLEARANCE = 10;

function collidesWithObstacle(entity, obstacle, padding = 10) {
  return (
    entity.x + 21 + padding > obstacle.x &&
    entity.x - 21 - padding < obstacle.x + obstacle.width &&
    entity.y + 25 + padding > obstacle.y &&
    entity.y - 25 - padding < obstacle.y + obstacle.height
  );
}

function segmentHitsObstacle(start, end, obstacle) {
  const points = [];
  const steps = Math.max(
    6,
    Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / 12),
  );

  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    });
  }

  return points.some(
    ({x, y}) =>
      x + 1 > obstacle.x &&
      x - 1 < obstacle.x + obstacle.width &&
      y + 1 > obstacle.y &&
      y - 1 < obstacle.y + obstacle.height,
  );
}

function hasCornerSight(start, end, obstacles) {
  const directBlock = obstacles.some((obstacle) =>
    segmentHitsObstacle(start, end, obstacle),
  );

  if (!directBlock) return true;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = (-dy / length) * 24;
  const ny = (dx / length) * 24;

  const samples = [
    {x: start.x + nx, y: start.y + ny},
    {x: end.x + nx, y: end.y + ny},
    {x: start.x - nx, y: start.y - ny},
    {x: end.x - nx, y: end.y - ny},
  ];

  return samples.some((sample, index) => {
    if (index % 2 === 1) return false;
    const second = samples[index + 1];
    return (
      second &&
      !obstacles.some((obstacle) =>
        segmentHitsObstacle(sample, second, obstacle),
      )
    );
  });
}

function getWanderTarget(bot, mapWidth) {
  bot.routeHistory ??= [];
  const lastPoint = bot.routeHistory[bot.routeHistory.length - 1];
  const currentPoint = {x: bot.x, y: bot.y};

  if (!lastPoint || Math.hypot(lastPoint.x - bot.x, lastPoint.y - bot.y) > 24) {
    bot.routeHistory.push(currentPoint);
    if (bot.routeHistory.length > 18) bot.routeHistory.shift();
  }

  const recent = bot.routeHistory.slice(-8);
  const stuckAtSpot =
    recent.length >= 5 &&
    recent.every((point) => Math.hypot(point.x - bot.x, point.y - bot.y) < 12);

  if (stuckAtSpot && bot.routeHistory.length >= 5) {
    const rewindPoint =
      bot.routeHistory[Math.max(0, bot.routeHistory.length - 5)];
    if (
      rewindPoint &&
      !(
        Math.abs(rewindPoint.x - bot.x) < 6 &&
        Math.abs(rewindPoint.y - bot.y) < 6
      )
    ) {
      return rewindPoint;
    }
  }

  bot.wanderDir ??= {x: 1, y: 0};
  const shouldTurn =
    bot.stationaryFrames >= 5 ||
    (bot.lastWanderTurnAt && performance.now() - bot.lastWanderTurnAt > 550);

  if (shouldTurn) {
    const turnBias = (Math.random() - 0.5) * 2.8;
    const angle = Math.atan2(bot.wanderDir.y, bot.wanderDir.x) + turnBias;
    const length = Math.hypot(Math.cos(angle), Math.sin(angle)) || 1;
    bot.wanderDir = {
      x: Math.cos(angle) / length,
      y: Math.sin(angle) / length,
    };
    bot.lastWanderTurnAt = performance.now();
  }

  const step = 220;
  let targetX = bot.x + bot.wanderDir.x * step;
  let targetY = bot.y + bot.wanderDir.y * step;

  if (targetX < 40 || targetX > mapWidth - 40) {
    targetX = Math.min(Math.max(targetX, 30), mapWidth - 30);
    bot.wanderDir.x *= -1;
  }
  if (targetY < 40 || targetY > 560) {
    targetY = Math.min(Math.max(targetY, 35), 595);
    bot.wanderDir.y *= -1;
  }

  return {x: targetX, y: targetY};
}

function getLostSightTarget(bot, mapWidth, stage = 0) {
  const lastKnown = bot.lastKnownPlayer ?? {x: mapWidth / 2, y: 300};
  bot.searchAngle ??= Math.atan2(lastKnown.y - bot.y, lastKnown.x - bot.x) || 0;
  bot.searchRadius ??= 120;

  const searchIntensity = bot.searchIntensity ?? 0;
  const stageBoost = 1 + stage * 0.35 + searchIntensity * 0.2;
  bot.searchAngle += 0.09 * stageBoost + (bot.speed || 1) * 0.0022;

  const sweepCenterX = mapWidth / 2 + (lastKnown.x - mapWidth / 2) * 0.18;
  const sweepCenterY = 300 + (lastKnown.y - 300) * 0.18;
  const radiusX = Math.max(150, mapWidth * 0.28 + searchIntensity * 30);
  const radiusY = 160 + stage * 28 + searchIntensity * 18;

  const targetX = sweepCenterX + Math.cos(bot.searchAngle) * radiusX;
  const targetY = sweepCenterY + Math.sin(bot.searchAngle * 1.4) * radiusY;

  return {
    x: Math.min(Math.max(targetX, 30), mapWidth - 30),
    y: Math.min(Math.max(targetY, 35), 595),
  };
}

function getSmartHunterTarget(bot, mapWidth, playerPosition) {
  const detectionRange = bot.detectionRange ?? 280;
  const loseSightRange =
    bot.loseSightRange ??
    detectionRange + 170 + (bot.searchIntensity ?? 0) * 60;
  const distanceToPlayer = Math.hypot(
    playerPosition.x - bot.x,
    playerPosition.y - bot.y,
  );

  if (distanceToPlayer <= detectionRange) {
    bot.alerted = true;
    bot.searching = false;
    bot.loseSightStage = 0;
    bot.lastKnownPlayer = {x: playerPosition.x, y: playerPosition.y};
    return playerPosition;
  }

  if (bot.alerted && distanceToPlayer >= loseSightRange) {
    bot.alerted = false;
    bot.searching = true;
    bot.lastKnownPlayer = bot.lastKnownPlayer ?? {x: bot.x, y: bot.y};
    bot.searchAngle =
      bot.searchAngle ??
      Math.atan2(bot.lastKnownPlayer.y - bot.y, bot.lastKnownPlayer.x - bot.x);
  }

  if (bot.searching && bot.lastKnownPlayer) {
    bot.loseSightStage = Math.min(3, (bot.loseSightStage ?? 0) + 1);
    const searchStage = Math.min(3, bot.loseSightStage ?? 0);
    const searchTarget = getLostSightTarget(bot, mapWidth, searchStage);
    const searchDistance = Math.hypot(
      searchTarget.x - bot.x,
      searchTarget.y - bot.y,
    );

    if (searchDistance < 18 && bot.lastKnownPlayer) {
      bot.searchAngle =
        Math.atan2(
          bot.lastKnownPlayer.y - bot.y,
          bot.lastKnownPlayer.x - bot.x,
        ) +
        (Math.random() - 0.5) * (1.6 + searchStage * 0.6);
    }

    return searchTarget;
  }

  if (bot.alerted) return playerPosition;

  bot.spawnX ??= bot.x;
  bot.spawnY ??= bot.y;

  const wanderTarget = getWanderTarget(bot, mapWidth);
  if (wanderTarget) return wanderTarget;

  const patrolPoints = [
    {x: 120, y: 90},
    {x: mapWidth - 120, y: 90},
    {x: mapWidth - 120, y: 170},
    {x: mapWidth - 120, y: 520},
    {x: 120, y: 520},
    {x: 120, y: 250},
    {x: Math.round(mapWidth / 2), y: 90},
    {x: Math.round(mapWidth / 2), y: 520},
    {x: 120, y: 420},
    {x: mapWidth - 120, y: 280},
  ];
  const patrolIndex = bot.patrolIndex ?? 0;
  const patrolTarget = patrolPoints[patrolIndex];
  if (Math.hypot(patrolTarget.x - bot.x, patrolTarget.y - bot.y) < 22) {
    bot.patrolIndex = (patrolIndex + 1) % patrolPoints.length;
  }
  return patrolPoints[bot.patrolIndex ?? 0];
}

function moveAroundObstacles(
  bot,
  dx,
  dy,
  obstacles,
  mapWidth,
  target,
  mapIndex,
) {
  const clampX = (value) => Math.min(Math.max(value, 21), mapWidth - 21);
  const clampY = (value) => Math.min(Math.max(value, 25), 595);
  const isBlocked = (x, y) =>
    obstacles.some((obstacle) =>
      collidesWithObstacle({x, y}, obstacle, BOT_CLEARANCE),
    );

  const nextX = clampX(bot.x + dx);
  const nextY = clampY(bot.y + dy);
  const canMoveX =
    Math.abs(dx) > 0.1 && nextX !== bot.x && !isBlocked(nextX, bot.y);
  const canMoveY =
    Math.abs(dy) > 0.1 && nextY !== bot.y && !isBlocked(bot.x, nextY);

  if (canMoveX) bot.x = nextX;
  if (canMoveY) bot.y = nextY;
  if (canMoveX || canMoveY) return true;

  const edgeBlockedX = nextX <= 21 || nextX >= mapWidth - 21;
  const edgeBlockedY = nextY <= 25 || nextY >= 595;
  if (edgeBlockedX && !edgeBlockedY) {
    const safeY = clampY(
      bot.y + Math.sign(dy || target.y - bot.y) * Math.max(2, Math.abs(dy)),
    );
    if (!isBlocked(bot.x, safeY)) {
      bot.y = safeY;
      return true;
    }
  }
  if (edgeBlockedY && !edgeBlockedX) {
    const safeX = clampX(
      bot.x + Math.sign(dx || target.x - bot.x) * Math.max(2, Math.abs(dx)),
    );
    if (!isBlocked(safeX, bot.y)) {
      bot.x = safeX;
      return true;
    }
  }

  const step = Math.min(7, Math.max(4, Math.hypot(dx, dy) * 0.55));
  const safeSign = (value, fallback) =>
    Math.abs(value) > 0.0001 ? Math.sign(value) : fallback;
  const preferredSide =
    Math.abs(target.x - bot.x) >= Math.abs(target.y - bot.y)
      ? safeSign(target.x - bot.x, bot.sideStepDir ?? 1)
      : safeSign(target.y - bot.y, bot.sideStepDir ?? 1);
  const side = bot.sideStepDir ?? preferredSide;
  const sideX = safeSign(target.x - bot.x, side);
  const sideY = safeSign(target.y - bot.y, side);

  const blockedObstacle = obstacles.find((obstacle) =>
    collidesWithObstacle(bot, obstacle, BOT_CLEARANCE),
  );

  const sameAxisClose =
    bot.alerted &&
    (Math.abs(target.x - bot.x) <= 6 || Math.abs(target.y - bot.y) <= 6) &&
    Math.abs(target.x - bot.x) < 16 &&
    Math.abs(target.y - bot.y) < 16;

  if (sameAxisClose) {
    const sameX = Math.abs(target.x - bot.x) <= 6;
    const sameY = Math.abs(target.y - bot.y) <= 6;
    const axisBackupCandidates = [];

    if (sameX) {
      const direction = target.x >= bot.x ? -1 : 1;
      axisBackupCandidates.push({x: clampX(bot.x + direction * 16), y: bot.y});
      axisBackupCandidates.push({x: clampX(bot.x + direction * 12), y: bot.y});
      axisBackupCandidates.push({x: bot.x, y: clampY(bot.y - 12)});
      axisBackupCandidates.push({x: bot.x, y: clampY(bot.y + 12)});
    }

    if (sameY) {
      const direction = target.y >= bot.y ? -1 : 1;
      axisBackupCandidates.push({x: bot.x, y: clampY(bot.y + direction * 16)});
      axisBackupCandidates.push({x: bot.x, y: clampY(bot.y + direction * 12)});
      axisBackupCandidates.push({x: clampX(bot.x - 12), y: bot.y});
      axisBackupCandidates.push({x: clampX(bot.x + 12), y: bot.y});
    }

    const validCandidates = axisBackupCandidates
      .filter(({x, y}) => x !== bot.x || y !== bot.y)
      .filter(({x, y}) => !isBlocked(x, y));

    if (validCandidates.length > 0) {
      const chosen = validCandidates[0];
      bot.x = chosen.x;
      bot.y = chosen.y;
      bot.sideStepDir = (Math.random() > 0.5 ? 1 : -1) * (sameX ? -1 : 1);
      return true;
    }
  }

  if (blockedObstacle) {
    const obstacleCenterX = blockedObstacle.x + blockedObstacle.width / 2;
    const obstacleCenterY = blockedObstacle.y + blockedObstacle.height / 2;
    const escapeAxis =
      Math.abs(bot.x - obstacleCenterX) >= Math.abs(bot.y - obstacleCenterY)
        ? "x"
        : "y";
    const directionX = bot.x < obstacleCenterX ? -1 : 1;
    const directionY = bot.y < obstacleCenterY ? -1 : 1;
    const playerSideX = Math.sign(
      target.x - obstacleCenterX || target.x - bot.x || 1,
    );
    const playerSideY = Math.sign(
      target.y - obstacleCenterY || target.y - bot.y || 1,
    );

    const withFlankBias = (candidate) => {
      if (!bot.alerted) return 0;
      const sideBiasX =
        Math.sign(candidate.x - obstacleCenterX || playerSideX) === playerSideX
          ? 0
          : 22;
      const sideBiasY =
        Math.sign(candidate.y - obstacleCenterY || playerSideY) === playerSideY
          ? 0
          : 22;
      return sideBiasX + sideBiasY;
    };

    const escapeCandidates = [
      escapeAxis === "x"
        ? {x: clampX(bot.x + directionX * step * 2), y: bot.y}
        : {x: bot.x, y: clampY(bot.y + directionY * step * 2)},
      escapeAxis === "x"
        ? {
            x: clampX(bot.x + directionX * step),
            y: clampY(bot.y + directionY * step),
          }
        : {
            x: clampX(bot.x + directionX * step),
            y: clampY(bot.y + directionY * step),
          },
      {x: clampX(bot.x + directionX * step), y: bot.y},
      {x: bot.x, y: clampY(bot.y + directionY * step)},
      {x: clampX(bot.x - directionX * step), y: bot.y},
      {x: bot.x, y: clampY(bot.y - directionY * step)},
    ]
      .filter(({x, y}) => x !== bot.x || y !== bot.y)
      .filter(({x, y}) => !isBlocked(x, y));

    if (escapeCandidates.length > 0) {
      const chosen = escapeCandidates
        .map((candidate) => ({
          candidate,
          score:
            Math.hypot(candidate.x - target.x, candidate.y - target.y) +
            Math.hypot(candidate.x - bot.x, candidate.y - bot.y) +
            withFlankBias(candidate),
        }))
        .sort((first, second) => first.score - second.score)[0].candidate;

      const nextX = chosen.x;
      const nextY = chosen.y;
      const escapeDirectionX =
        nextX !== bot.x ? Math.sign(nextX - bot.x) : side;
      const escapeDirectionY =
        nextY !== bot.y ? Math.sign(nextY - bot.y) : side;

      bot.x = nextX;
      bot.y = nextY;
      bot.sideStepDir =
        Math.abs(escapeDirectionX) > 0 ? escapeDirectionX : escapeDirectionY;
      return true;
    }
  }

  const fallbackMoves = [
    {x: sideX * step, y: 0},
    {x: 0, y: sideY * step},
    {x: sideX * step, y: sideY * step},
    {x: -sideX * step, y: sideY * step},
    {x: sideX * step, y: -sideY * step},
    {x: -sideX * step, y: 0},
    {x: 0, y: -sideY * step},
    {x: -sideX * step, y: -sideY * step},
  ]
    .filter((move) => move.x !== 0 || move.y !== 0)
    .map((move) => ({
      x: clampX(bot.x + move.x),
      y: clampY(bot.y + move.y),
      direction: move,
    }))
    .filter(({x, y}) => x !== bot.x || y !== bot.y)
    .filter(({x, y}) => !isBlocked(x, y))
    .sort((first, second) => {
      const firstRoute = Math.hypot(first.x - target.x, first.y - target.y);
      const secondRoute = Math.hypot(second.x - target.x, second.y - target.y);
      return firstRoute - secondRoute;
    });

  if (fallbackMoves.length > 0) {
    const moveTarget = fallbackMoves[0];
    bot.x = moveTarget.x;
    bot.y = moveTarget.y;
    bot.sideStepDir =
      Math.abs(moveTarget.direction.x) > 0
        ? Math.sign(moveTarget.direction.x)
        : side;
    return true;
  }

  const closestObstacle = obstacles
    .map((obstacle) => ({
      obstacle,
      distance: Math.hypot(
        bot.x - (obstacle.x + obstacle.width / 2),
        bot.y - (obstacle.y + obstacle.height / 2),
      ),
    }))
    .sort((first, second) => first.distance - second.distance)[0];

  if (closestObstacle) {
    const obstacleCenterX =
      closestObstacle.obstacle.x + closestObstacle.obstacle.width / 2;
    const obstacleCenterY =
      closestObstacle.obstacle.y + closestObstacle.obstacle.height / 2;
    const escapeX = bot.x - obstacleCenterX;
    const escapeY = bot.y - obstacleCenterY;
    const escapeMoves = [];

    if (Math.abs(escapeX) >= Math.abs(escapeY)) {
      escapeMoves.push({
        x: clampX(bot.x + Math.sign(escapeX || side) * step),
        y: bot.y,
      });
      escapeMoves.push({
        x: clampX(bot.x - Math.sign(escapeX || side) * step),
        y: bot.y,
      });
    }
    if (Math.abs(escapeY) > Math.abs(escapeX)) {
      escapeMoves.push({
        x: bot.x,
        y: clampY(bot.y + Math.sign(escapeY || side) * step),
      });
      escapeMoves.push({
        x: bot.x,
        y: clampY(bot.y - Math.sign(escapeY || side) * step),
      });
    }

    const escapeCandidate = escapeMoves
      .filter(({x, y}) => x !== bot.x || y !== bot.y)
      .find(({x, y}) => !isBlocked(x, y));

    if (escapeCandidate) {
      bot.x = escapeCandidate.x;
      bot.y = escapeCandidate.y;
      bot.sideStepDir =
        Math.abs(escapeCandidate.x - bot.x) > 0
          ? Math.sign(escapeCandidate.x - bot.x)
          : side;
      return true;
    }
  }

  if (Math.abs(dy) <= 0.1 && Math.abs(dx) > 0.1) {
    const slidePoints = [side, -side]
      .map((direction) => ({
        x: bot.x,
        y: clampY(bot.y + direction * step),
        direction,
      }))
      .filter(({x, y}) => y !== bot.y && !isBlocked(x, y))
      .sort((first, second) => {
        const firstRoute = Math.hypot(first.x - target.x, first.y - target.y);
        const secondRoute = Math.hypot(
          second.x - target.x,
          second.y - target.y,
        );
        return firstRoute - secondRoute || first.direction - second.direction;
      });

    if (slidePoints.length > 0) {
      bot.y = slidePoints[0].y;
      bot.sideStepDir = slidePoints[0].direction;
      return true;
    }
  }

  const directions = [
    {x: 0, y: side},
    {x: side, y: 0},
    {x: 0, y: -side},
    {x: -side, y: 0},
    {x: side, y: side},
    {x: -side, y: side},
    {x: side, y: -side},
    {x: -side, y: -side},
  ];
  const cornerCandidates = obstacles.flatMap((obstacle) => [
    {
      x: clampX(obstacle.x - 21 - BOT_CLEARANCE),
      y: clampY(obstacle.y - 25 - BOT_CLEARANCE),
      direction: 8,
      directionVector: {x: side, y: -side},
    },
    {
      x: clampX(obstacle.x + obstacle.width + 21 + BOT_CLEARANCE),
      y: clampY(obstacle.y - 25 - BOT_CLEARANCE),
      direction: 9,
      directionVector: {x: -side, y: -side},
    },
    {
      x: clampX(obstacle.x - 21 - BOT_CLEARANCE),
      y: clampY(obstacle.y + obstacle.height + 25 + BOT_CLEARANCE),
      direction: 10,
      directionVector: {x: side, y: side},
    },
    {
      x: clampX(obstacle.x + obstacle.width + 21 + BOT_CLEARANCE),
      y: clampY(obstacle.y + obstacle.height + 25 + BOT_CLEARANCE),
      direction: 11,
      directionVector: {x: -side, y: side},
    },
  ]);
  const candidates = directions
    .flatMap((direction, directionIndex) =>
      [step, step * 2, step * 3, step * 5, step * 8].map((distance) => ({
        x: clampX(bot.x + direction.x * distance),
        y: clampY(bot.y + direction.y * distance),
        direction: directionIndex,
        directionVector: direction,
      })),
    )
    .concat(cornerCandidates)
    .filter(({x, y}) => x !== bot.x || y !== bot.y)
    .filter(({x, y}) => !isBlocked(x, y))
    .sort((first, second) => {
      const firstRoute =
        Math.hypot(first.x - bot.x, first.y - bot.y) +
        Math.hypot(first.x - target.x, first.y - target.y);
      const secondRoute =
        Math.hypot(second.x - bot.x, second.y - bot.y) +
        Math.hypot(second.x - target.x, second.y - target.y);
      return firstRoute - secondRoute || first.direction - second.direction;
    });

  if (candidates.length > 0) {
    const routePoint = candidates[0];
    const routeDistance = Math.hypot(
      routePoint.x - bot.x,
      routePoint.y - bot.y,
    );
    if (routeDistance <= 0.01) {
      bot.sideStepDir = side;
      return false;
    }

    const moveDistance = Math.min(step, routeDistance);
    bot.x += ((routePoint.x - bot.x) / routeDistance) * moveDistance;
    bot.y += ((routePoint.y - bot.y) / routeDistance) * moveDistance;
    bot.sideStepDir =
      candidates[0].directionVector.x ||
      candidates[0].directionVector.y ||
      side;
    return true;
  }

  bot.sideStepDir = side;
  return false;
}

export function superBossAlive(enemies) {
  return enemies.some((bot) => bot.boss === "super-boss" && !bot.dead);
}

export function updateEnemies(context) {
  const {
    completed,
    enemies,
    mapIndex = 0,
    mapWidth = 960,
    move,
    now,
    obstacles = [],
    playerPosition,
    shoot,
  } = context;

  enemies.forEach((bot) => {
    if (bot.dead) return;

    const playerMoved =
      bot.lastPlayerX !== playerPosition.x ||
      bot.lastPlayerY !== playerPosition.y;

    bot.stationaryFrames = playerMoved ? 0 : (bot.stationaryFrames ?? 0) + 1;

    bot.lastPlayerX = playerPosition.x;
    bot.lastPlayerY = playerPosition.y;

    const targetPosition =
      bot.behavior === "smart-hunter"
        ? getSmartHunterTarget(bot, mapWidth, playerPosition)
        : playerPosition;
    const targetDx = targetPosition.x - bot.x;
    const targetDy = targetPosition.y - bot.y;
    const dx = targetDx;
    const dy = targetDy;
    const length = Math.hypot(dx, dy) || 1;
    const isBoss = bot.boss === "mini-boss" || bot.boss === "super-boss";

    const searchBoost = !isBoss && bot.stationaryFrames >= 6 ? 1.35 : 1;
    const hunterBoost =
      bot.behavior === "smart-hunter" && bot.alerted ? 1.45 : 1;
    const loseSightBoost =
      bot.searching && bot.loseSightStage ? 1 + bot.loseSightStage * 0.18 : 1;
    const rageLevel = Math.min(3, bot.searchIntensity ?? 0);

    const hitSlowRemaining =
      bot.hitSlowUntil && bot.hitSlowUntil > now
        ? Math.max(0, bot.hitSlowUntil - now)
        : 0;
    const hitSlowdown =
      hitSlowRemaining > 0 ? 0.55 + (1 - hitSlowRemaining / 5000) * 0.45 : 1;

    const trapSlowdown =
      rageLevel >= 3
        ? 1
        : (bot.trappedFrames ?? 0) >= 12
          ? 0.52
          : (bot.trappedFrames ?? 0) >= 6
            ? 0.76
            : 1;

    const speed =
      (bot.speed + 1 + completed * 0.35) *
      0.9 *
      searchBoost *
      hunterBoost *
      loseSightBoost *
      trapSlowdown *
      hitSlowdown;

    if (hitSlowRemaining <= 0) {
      bot.hitSlowUntil = null;
    }
    const stepX = (dx / length) * speed;
    const stepY = (dy / length) * speed;

    if (obstacles.length) {
      const escaped = moveAroundObstacles(
        bot,
        stepX,
        stepY,
        obstacles,
        mapWidth,
        targetPosition,
        mapIndex,
      );

      bot.trappedFrames = escaped ? 0 : (bot.trappedFrames ?? 0) + 1;

      if (!escaped) {
        bot.sideStepDir ??= Math.sign(Math.hypot(stepX, stepY)) || 1;
      }
    } else {
      bot.trappedFrames = 0;
      move(bot, stepX, stepY, bot.boss === "mini-boss");
    }

    const hasClearShot =
      bot.type !== "gunner" || hasCornerSight(bot, playerPosition, obstacles);

    if (bot.type === "gunner" && now >= bot.nextShot && hasClearShot) {
      shoot(bot);
      bot.nextShot = now + Math.max(750, 1700 - completed * 180);
    }
  });
}

export function isPlayerCaught(enemies, playerPosition) {
  return enemies.some(
    (bot) => !bot.dead && distanceBetween(playerPosition, bot) < 40,
  );
}

export function getEnemySpeech(enemies, playerPosition) {
  const bot = enemies[0];

  if (!bot || distanceBetween(playerPosition, bot) >= 170) {
    return null;
  }

  const lines =
    bot.type === "gunner"
      ? ["Đứng yên!", "Ngắm bắn!", "Trúng rồi nhé!"]
      : ["Đừng chạy!", "Ta thấy ngươi!", "Không thoát được đâu!"];

  return lines[Math.floor(Math.random() * lines.length)];
}
