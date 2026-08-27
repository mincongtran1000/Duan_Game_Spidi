export function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function positionElement(element, x, y) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

export function getTaskCenter(task) {
  return {
    x: Number.parseInt(task.style.left, 10) + 52,
    y: Number.parseInt(task.style.top, 10) + 33,
  };
}
