// Keyboard and pointer input. Held keys steer the gardener between plots; one-shot presses
// (use a tool, end the day, pause, buy a seed, sell the basket) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and never counted twice.
// Clicking a plot moves the cursor there and uses the tool; clicking the toolbar picks a tool.

export const ACTION_USE = 1;
export const ACTION_END_DAY = 2;
export const ACTION_PAUSE = 4;
export const ACTION_BUY = 8;
export const ACTION_SELL = 16;
export const ACTION_CYCLE_CROP = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const USE = new Set(['Space']);
const END_DAY = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const BUY = new Set(['KeyB']);
const SELL = new Set(['KeyM']);
const CYCLE = new Set(['KeyQ', 'Tab']);

export function createInput(canvas, onPlotClick, onToolbarClick) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let toolKey = -1;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (USE.has(event.code)) { if (!event.repeat) actions |= ACTION_USE; }
    else if (END_DAY.has(event.code)) { if (!event.repeat) actions |= ACTION_END_DAY; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (BUY.has(event.code)) { if (!event.repeat) actions |= ACTION_BUY; }
    else if (SELL.has(event.code)) { if (!event.repeat) actions |= ACTION_SELL; }
    else if (CYCLE.has(event.code)) { if (!event.repeat) actions |= ACTION_CYCLE_CROP; }
    else if (/^Digit[1-5]$/.test(event.code)) { toolKey = Number(event.code.slice(5)) - 1; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false; down = false; left = false; right = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (1280 / rect.width);
    const y = (event.clientY - rect.top) * (720 / rect.height);
    if (y >= 636 && y <= 692) { onToolbarClick(x, y); return; }
    onPlotClick(x, y);
  });

  return {
    /** -1, 0 or 1 on each axis, from the held keys. */
    direction() {
      return {
        row: (down ? 1 : 0) - (up ? 1 : 0),
        col: (right ? 1 : 0) - (left ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A 1-5 tool key pressed since the last call, or -1. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken;
    },
  };
}
