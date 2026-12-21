// Keyboard + mouse + touch input. Scoop is hold-F, drop is Space,
// emergency dump is B — three different keys for the three ballast
// decisions, so the choice is always deliberate.

export function createInputState() {
  return {
    pitchUp: false, pitchDown: false, turnLeft: false, turnRight: false,
    throttleUp: false, throttleDown: false,
    scoopHeld: false, dropPressed: false, dumpPressed: false,
    land: false, takeOff: false, pausePressed: false, restartPressed: false,
    tankKey: null, anyKey: false,
  };
}

export function attachKeyboardInput(input, onFirstGesture) {
  const down = new Set();
  const apply = () => {
    input.pitchUp = down.has('arrowup') || down.has('w');
    input.pitchDown = down.has('arrowdown') || down.has('s');
    input.turnLeft = down.has('arrowleft') || down.has('a');
    input.turnRight = down.has('arrowright') || down.has('d');
    input.throttleUp = down.has('shift');
    input.throttleDown = down.has('control');
    input.scoopHeld = down.has('f');
    input.land = down.has('l');
    input.takeOff = down.has('l') || down.has('shift');
  };
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (!down.has(key)) {
      if (key === ' ') input.dropPressed = true;
      if (key === 'b') input.dumpPressed = true;
      if (key === 'p') input.pausePressed = true;
      if (key === 'r') input.restartPressed = true;
      if (['1', '2', '3', '4'].includes(key)) input.tankKey = Number(key) - 1;
    }
    down.add(key); input.anyKey = true; apply(); onFirstGesture();
  });
  window.addEventListener('keyup', (e) => { down.delete(e.key.toLowerCase()); apply(); });
  return input;
}

export function attachPointerInput(canvas, input, onFirstGesture) {
  let pointerDown = false;
  canvas.addEventListener('pointerdown', (e) => {
    pointerDown = true; onFirstGesture();
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (y > 0.82) input.scoopHeld = true;                    // bottom band = scoop
    else if (x < 0.33) input.turnLeft = true;
    else if (x > 0.67) input.turnRight = true;
    else if (y < 0.4) input.pitchUp = true;
    else input.pitchDown = true;
  });
  const release = () => {
    if (!pointerDown) return; pointerDown = false;
    input.turnLeft = input.turnRight = input.pitchUp = input.pitchDown = input.scoopHeld = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('dblclick', () => { input.dropPressed = true; });
}
