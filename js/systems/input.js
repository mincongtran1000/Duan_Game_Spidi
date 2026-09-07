import {MOVE_KEYS} from "../core/constants.js";

export function bindInput({
  enableAudio,
  getActiveCodeTask,
  keys,
  onCodeTask,
  onEnter,
  onDash,
  onTask,
}) {
  addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const activeTask = getActiveCodeTask();
    if (
      MOVE_KEYS.includes(key) ||
      key === "e" ||
      key === "shift" ||
      activeTask
    ) {
      event.preventDefault();
      enableAudio();
    }
    if (activeTask) {
      if (key === activeTask.dataset.code) onCodeTask(activeTask);
      return;
    }
    if (key === "enter") return onEnter();
    if (key === "shift" && !event.repeat) return onDash();
    if (MOVE_KEYS.includes(key)) keys.add(key);
    if (key === "e" && !event.repeat) onTask();
  });
  addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
}
