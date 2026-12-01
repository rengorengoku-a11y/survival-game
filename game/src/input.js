// Keyboard and pointer input. Held keys give a movement vector and a held action; one-shot
// presses (build, eat, start, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse aims: the canvas
// reports pointer positions in screen pixels and the caller converts them to field coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD_WALL = 4;
export const ACTION_BUILD_TORCH = 8;
export const ACTION_EAT = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);

export function createInput(target) {
  const keys = { up: false, down: false, left: false, right: false, gather: false };
  let actions = 0;
  let shoot = false;
  let aimX = 0;
  let aimY = 0;

  function mark(code, value) {
    if (UP.has(code)) keys.up = value;
    else if (DOWN.has(code)) keys.down = value;
    else if (LEFT.has(code)) keys.left = value;
    else if (RIGHT.has(code)) keys.right = value;
    else if (GATHER.has(code)) keys.gather = value;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (mark(event.code, true)) {
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      shoot = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_BUILD_WALL;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_BUILD_TORCH;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (CONFIRM.has(event.code)) shoot = false;
    mark(event.code, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.gather = false;
    shoot = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    aimX = event.clientX - rect.left;
    aimY = event.clientY - rect.top;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    aimX = event.clientX - rect.left;
    aimY = event.clientY - rect.top;
    shoot = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  target.addEventListener('pointerup', () => {
    shoot = false;
  });
  target.addEventListener('pointerleave', () => {
    shoot = false;
  });

  return {
    /** Movement vector, each component -1, 0 or 1, normalised by the caller. */
    move() {
      return { x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) };
    },
    /** Whether the gather key is held. */
    gather() {
      return keys.gather;
    },
    /** Whether the fire button (mouse or Space) is held. */
    shoot() {
      return shoot;
    },
    /** Aim point in canvas pixels; the loop converts it to field coordinates. */
    aim() {
      return { x: aimX, y: aimY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
