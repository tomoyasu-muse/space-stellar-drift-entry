// Stellar Drift — keyboard and mouse input. Keys are tracked as a live set
// so holding thrust works; clicks are converted to world coordinates by the
// game (the camera lives there) and delivered as a nav-target request.
export function createInput() {
  return {
    keys: new Set(), // currently held actions
    pressed: new Set(), // edge-triggered actions, consumed once per frame
    click: null, // { x, y } in screen pixels, consumed by the game
    hover: { x: 0, y: 0 },
    anyKey: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'brake',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  KeyE: 'scan',
  KeyF: 'mine',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
  Escape: 'pause',
};

export function attachInput(input, canvas) {
  const onDown = (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (action === 'brake' || action === 'up' || action === 'down' || action === 'left' || action === 'right') e.preventDefault();
    input.keys.add(action);
    if (!e.repeat) input.pressed.add(action);
    input.anyKey = true;
  };
  const onUp = (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  };
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    input.anyKey = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.hover = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });
  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
  };
}

// One-frame edge trigger: true only on the frame the key went down.
export function pressed(input, action) {
  return input.keys.has(action);
}

// Consume a queued key-down edge (true once per physical press, even for
// a tap shorter than one frame). Call once per action per frame.
export function takePressed(input, action) {
  if (!input.pressed.has(action)) return false;
  input.pressed.delete(action);
  return true;
}

export function takeClick(input) {
  const c = input.click;
  input.click = null;
  return c;
}
