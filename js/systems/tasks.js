import {distanceBetween, getTaskCenter} from "../utils/geometry.js";
import {TASK_CODE_KEYS} from "../core/constants.js";

export function findNearbyTask(tasks, playerPosition) {
  return tasks.find(
    (task) =>
      !task.classList.contains("done") &&
      distanceBetween(playerPosition, getTaskCenter(task)) < 85,
  );
}

export function advanceRepairTask(task) {
  const progress = Number(task.dataset.progress) + 1;
  task.dataset.progress = progress;
  if (progress < 3) task.textContent = `Sửa ${progress}/3`;
  return progress >= 3;
}

export function advanceTapTask(task) {
  const progress = Number(task.dataset.progress) + 1;
  task.dataset.progress = progress;
  if (progress < 3) task.textContent = `Bấm ${progress}/3`;
  return progress >= 3;
}

export function advanceLightTask(task) {
  const progress = Number(task.dataset.progress) + 1;
  task.dataset.progress = progress;
  if (progress < 2) task.textContent = `Khởi động ${progress}/2`;
  return progress >= 2;
}

export function beginCodeTask(task) {
  task.dataset.code =
    TASK_CODE_KEYS[Math.floor(Math.random() * TASK_CODE_KEYS.length)];
  task.textContent = `Nhấn ${task.dataset.code.toUpperCase()}`;
  return task;
}
