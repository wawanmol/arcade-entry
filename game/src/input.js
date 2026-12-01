// Glowtide input: keyboard and mouse feed one shared state. The game loop
// reads edges (wasPressed) once per frame, then calls endFrame().

export const input = {
  down: new Set(),
  pressed: new Set(),
  mouseX: 480,
  mouseY: 320,
  mouseInside: false,
  clicked: false,
  usingMouse: false,
};

export function bindInput(canvas) {
  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.down.add(e.code);
    input.usingMouse = false;
  });
  window.addEventListener("keyup", (e) => input.down.delete(e.code));
  window.addEventListener("blur", () => {
    input.down.clear();
    input.pressed.clear();
  });

  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 960;
    input.mouseY = ((e.clientY - r.top) / r.height) * 640;
    input.mouseInside = true;
    input.usingMouse = true;
  });
  canvas.addEventListener("mouseleave", () => {
    input.mouseInside = false;
  });
  canvas.addEventListener("mousedown", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 960;
    input.mouseY = ((e.clientY - r.top) / r.height) * 640;
    input.clicked = true;
    input.usingMouse = true;
  });
}

export function isDown(code) {
  return input.down.has(code);
}

export function wasPressed(code) {
  return input.pressed.has(code);
}

export function consumeClick() {
  const c = input.clicked;
  input.clicked = false;
  return c;
}

export function endFrame() {
  input.pressed.clear();
  input.clicked = false;
}
