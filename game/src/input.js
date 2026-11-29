// Keyboard input for two players on one keyboard. Each player has a mapping
// from actions to key codes (see config.js CONTROLS); the game reads the
// held set every step and asks for fresh presses (edges) when a move starts.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_BACK = 'back';
export const ACTION_CPU = 'cpu';
export const ACTION_MUTE = 'mute';

/**
 * Create the input state. `canvas` gets the listeners; keys are tracked by
 * their `code` so the layout works on any keyboard.
 */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let pointerDown = false;
  let pointerX = 0;
  let pointerY = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    // The game must own its keys: arrows and space scroll the page otherwise.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onBlur() {
    held.clear();
  }
  function onPointerDown(event) {
    pointerDown = true;
    const rect = canvas.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) * (canvas.width / rect.width);
    pointerY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onPointerUp() {
    pointerDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  function isHeld(code) {
    return held.has(code);
  }
  function wasPressed(code) {
    return pressed.has(code);
  }
  /** Clear the edge set; call once per rendered frame, after the game reads it. */
  function endFrame() {
    pressed.clear();
  }

  return { isHeld, wasPressed, endFrame, get pointerDown() { return pointerDown; }, get pointerX() { return pointerX; }, get pointerY() { return pointerY; } };
}

/**
 * Read one player's actions from the shared input state. `mapping` is one side
 * of config.js CONTROLS; `facing` is +1 when the fighter looks right, -1 when
 * left. Moving away from the opponent is the block (hold back), and moving
 * toward is advance; up jumps, down crouches and also blocks low.
 */
export function readPlayer(input, mapping, facing) {
  const back = facing === 1 ? mapping.left : mapping.right;
  const forward = facing === 1 ? mapping.right : mapping.left;
  return {
    back: input.isHeld(back),
    forward: input.isHeld(forward),
    jump: input.wasPressed(mapping.jump),
    down: input.isHeld(mapping.block),
    jab: input.wasPressed(mapping.jab),
    heavy: input.wasPressed(mapping.heavy),
    kick: input.wasPressed(mapping.kick),
    special: input.wasPressed(mapping.special),
  };
}

/** The shared menu keys: Enter/Space confirm, P pause, R restart, Esc back, C CPU, M mute. */
export function readMenu(input) {
  return {
    confirm: input.wasPressed('Enter') || input.wasPressed('Space') || input.pointerDown,
    pause: input.wasPressed('KeyP'),
    restart: input.wasPressed('KeyR'),
    back: input.wasPressed('Escape'),
    cpu: input.wasPressed('KeyC'),
    mute: input.wasPressed('KeyM'),
  };
}
