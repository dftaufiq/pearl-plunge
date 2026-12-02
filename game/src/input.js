// PEARL PLUNGE — keyboard and mouse input. No DOM is touched at import
// time, so the world can be tested in Node; attach() wires the listeners.

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, inside: false };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    const rect = e.target.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
    mouse.inside = true;
  }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', (e) => { onMouseMove(e); mouse.down = true; });
    window.addEventListener('mouseup', () => { mouse.down = false; });
    canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  }

  // The swim direction this frame: arrows/WASD, else toward the held mouse.
  function swimDirection() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len, active: true };
    }
    return { x: 0, y: 0, active: false };
  }

  function dashHeld() {
    return keys.has('Space');
  }

  function wasPressed(code) {
    return pressed.has(code);
  }

  function endFrame() {
    pressed.clear();
  }

  return { keys, pressed, mouse, attach, swimDirection, dashHeld, wasPressed, endFrame };
}
