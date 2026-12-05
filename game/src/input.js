// input.js — keyboard and mouse for the flight deck: held keys for thrust,
// edge-triggered presses for one-shot actions, the pointer for steering and
// the wheel for chart zoom.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    pointerX: 0, pointerY: 0, pointerDown: false,
    wheelDelta: 0,
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!input.keys.has(event.code)) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    input.pointerX = event.clientX;
    input.pointerY = event.clientY;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.pointerX = event.clientX;
    input.pointerY = event.clientY;
    input.pointerDown = true;
  });
  window.addEventListener('pointerup', () => { input.pointerDown = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheelDelta += event.deltaY;
  }, { passive: false });

  // wasPressed reports a fresh key press once, then consumes it.
  input.wasPressed = (code) => {
    if (!input.pressed.has(code)) return false;
    input.pressed.delete(code);
    return true;
  };
  input.endFrame = () => {
    input.pressed.clear();
    input.wheelDelta = 0;
  };
  return input;
}
