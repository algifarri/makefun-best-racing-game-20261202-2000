// Keyboard and mouse, in one place. The game listens for both: arrows or
// WASD to drive, the mouse to pick a car and press the buttons. Keys are
// tracked as a held set so the loop can read them every step.
export function makeInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
  KeyR: 'restart',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'drift'].includes(action)) event.preventDefault();
    input.keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
}

/** The drive input for the player this step, from the held keys. */
export function playerDrive(input) {
  const keys = input.keys;
  return {
    steer: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
    throttle: keys.has('up') ? 1 : 0,
    brake: keys.has('down'),
    drift: keys.has('drift'),
  };
}

/** True once when a key was pressed since the last check (edge trigger). */
export function pressedOnce(input, action) {
  if (!input.keys.has(action)) return false;
  input.keys.delete(action);
  return true;
}

/** True once when the mouse was clicked since the last check. */
export function clickedOnce(input) {
  if (!input.clicked) return false;
  input.clicked = false;
  return true;
}
