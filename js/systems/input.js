import {MOVE_KEYS} from "../core/constants.js";

export function bindInput({
  enableAudio,
  getActiveCodeTask,
  keys,
  onCodeTask,
  onEnter,
  onShoot,
  onTask,
}) {
  addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const activeTask = getActiveCodeTask();
    if (MOVE_KEYS.includes(key) || key === "e" || key === " " || activeTask) {
      event.preventDefault();
      enableAudio();
    }
    if (activeTask) {
      if (key === activeTask.dataset.code) onCodeTask(activeTask);
      return;
    }
    if (key === "enter") return onEnter();
    if (key === " " && !event.repeat) return onShoot();
    if (MOVE_KEYS.includes(key)) keys.add(key);
    if (key === "e" && !event.repeat) onTask();
  });
  addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
}
