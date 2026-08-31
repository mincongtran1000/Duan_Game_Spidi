import {positionElement} from "../utils/geometry.js";

export function setupMapAppearance(index, map, {mapName, world}) {
  document.body.className = index >= 2 ? "map-3-active" : "";
  world.style.width = `${map.width}px`;
  world.className = `map-${index + 1}`;
  mapName.textContent = map.name;
}

export function resetMapAreas({obstacleArea, projectileArea, taskArea}) {
  taskArea.replaceChildren();
  obstacleArea.replaceChildren();
  projectileArea.replaceChildren();
}

export function createObstacles(obstacleData, obstacleArea) {
  return obstacleData.map(([x, y, width, height]) => {
    const obstacle = {x, y, width, height};
    const box = document.createElement("div");
    box.className = "obstacle";
    Object.assign(box.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    obstacleArea.append(box);
    return obstacle;
  });
}

const TASK_ICONS = {
  tap: "✦",
  repair: "🔧",
  code: "⌨",
  light: "⚡",
};

export function createTasks(taskData, taskArea) {
  return taskData.map(([x, y, label, type]) => {
    const task = document.createElement("button");
    task.className = `task ${type}`;
    task.textContent = label;
    task.dataset.type = type;
    task.dataset.progress = "0";
    task.dataset.icon = TASK_ICONS[type] || "✦";
    positionElement(task, x, y);
    taskArea.append(task);
    return task;
  });
}

export function createEnemies(enemyData, enemyElements) {
  const enemies = enemyData.map((data, number) => {
    const element = enemyElements[number];
    element.style.display = "block";
    element.className = `${data.type} ${data.boss || ""}`.trim();
    if (data.variant) element.classList.add(data.variant);
    return {...data, element, nextShot: performance.now() + 1400};
  });
  enemyElements.slice(enemies.length).forEach((element) => {
    element.style.display = "none";
    element.className = "";
  });
  return enemies;
}
