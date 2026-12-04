// Keyboard and pointer input. Held keys give a steering vector; one-shot
// presses (start or restart, pause) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never
// counted twice. Holding the mouse button steers the ship toward the
// pointer, so the game plays with keyboard or mouse alike.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const UP_KEYS = new Set(['ArrowUp', 'KeyW']);
const DOWN_KEYS = new Set(['ArrowDown', 'KeyS']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let held = { left: false, right: false, up: false, down: false };
  let queued = 0;
  let pointer = null;

  function isGameKey(code) {
    return (
      LEFT_KEYS.has(code) || RIGHT_KEYS.has(code) || UP_KEYS.has(code) ||
      DOWN_KEYS.has(code) || CONFIRM_KEYS.has(code) || PAUSE_KEYS.has(code)
    );
  }

  window.addEventListener('keydown', (event) => {
    if (!isGameKey(event.code)) return;
    if (LEFT_KEYS.has(event.code)) held.left = true;
    else if (RIGHT_KEYS.has(event.code)) held.right = true;
    else if (UP_KEYS.has(event.code)) held.up = true;
    else if (DOWN_KEYS.has(event.code)) held.down = true;
    else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_PAUSE;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) held.left = false;
    else if (RIGHT_KEYS.has(event.code)) held.right = false;
    else if (UP_KEYS.has(event.code)) held.up = false;
    else if (DOWN_KEYS.has(event.code)) held.down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    held = { left: false, right: false, up: false, down: false };
    pointer = null;
  });

  target.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    queued |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (pointer !== null) pointer = { x: event.clientX, y: event.clientY };
  });
  const releasePointer = () => { pointer = null; };
  target.addEventListener('pointerup', releasePointer);
  target.addEventListener('pointercancel', releasePointer);

  return {
    // The steering vector from the keys this frame, in -1..1 on each axis.
    vector() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    // The pointer's client position while the mouse button is held, else null.
    pointerClient() {
      return pointer;
    },
    // The one-shot presses since the last call, as ACTION_* flags.
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
  };
}
