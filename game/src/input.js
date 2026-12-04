// Keyboard and mouse: WASD or arrows fly, Space is the scan pulse (and the confirm key on
// menus), P or Escape pauses, a click sets an autopilot nav point. The game reads this every
// frame; the world never reads the DOM itself.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PULSE = 4;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  const clicks = [];

  function code(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions.bits |= ACTION_CONFIRM | ACTION_PULSE;
    if (event.code === 'KeyP' || event.code === 'Escape') actions.bits |= ACTION_PAUSE;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', (event) => {
    clicks.push({ x: event.clientX, y: event.clientY, button: event.button });
  });

  return {
    /** -1 left, 0 none, 1 right. */
    turn() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    thrust() {
      return keys.has('KeyW') || keys.has('ArrowUp');
    },
    brake() {
      return keys.has('KeyS') || keys.has('ArrowDown');
    },
    manual() {
      return this.turn() !== 0 || this.thrust() || this.brake();
    },
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
