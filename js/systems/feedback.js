import {distanceBetween, getTaskCenter} from "../utils/geometry.js";
import {getEnemySpeech} from "./enemies.js";

let lastWarningAt = 0;
let lastAlarmAt = 0;

export function updateEnemySpeech({
  gameWon,
  enemies,
  playerPosition,
  enemySpeech,
  playTone,
}) {
  if (gameWon || !enemies.length) return;
  const message = getEnemySpeech(enemies, playerPosition);
  if (!message) {
    enemySpeech.classList.remove("show");
    return;
  }
  if (Date.now() - lastWarningAt < 2800) return;
  enemySpeech.textContent = message;
  enemySpeech.classList.add("show");
  lastWarningAt = Date.now();
  playTone(130, 85, 0.18, 0.035);
}

export function updateEmergencyAlert({
  game,
  tasks,
  playerPosition,
  hasAudioStarted,
  playTone,
}) {
  const lightTask = tasks.find(
    (task) => task.dataset.type === "light" && !task.classList.contains("done"),
  );
  if (!lightTask) {
    game.classList.remove("alert-active", "vision-blur");
    return;
  }

  const closeToLight =
    distanceBetween(playerPosition, getTaskCenter(lightTask)) < 170;
  game.classList.toggle("alert-active", closeToLight);
  game.classList.toggle("vision-blur", closeToLight);

  if (closeToLight && Date.now() - lastAlarmAt > 900) {
    lastAlarmAt = Date.now();
    if (hasAudioStarted()) playTone(820, 420, 0.18, 0.055);
  }
}
