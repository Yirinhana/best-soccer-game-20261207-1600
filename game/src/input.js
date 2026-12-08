// Keyboard + mouse, reported in world coordinates. The beam aims at the
// mouse; the hull turns toward where the ship is actually moving.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed by endFrame()
    this.mouse = { x: 0, y: 0, down: false, inWorld: { x: 0, y: 0 } };
    this.canvas = canvas;
    this.camera = { x: 0, y: 0, scale: 1, ox: 0, oy: 0 };

    window.addEventListener('keydown', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(k);
        this.pressed.add(k);
      }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(k);
    });
    canvas.addEventListener('mousemove', (e) => this.updateMouse(e));
    canvas.addEventListener('mousedown', (e) => {
      this.updateMouse(e);
      this.mouse.down = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  updateMouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - rect.left;
    this.mouse.y = e.clientY - rect.top;
    this.mouse.inWorld.x = (this.mouse.x - this.camera.ox) / this.camera.scale + this.camera.x;
    this.mouse.inWorld.y = (this.mouse.y - this.camera.oy) / this.camera.scale + this.camera.y;
  }

  // Called by the renderer every frame so mouse->world stays right.
  setCamera(cam) {
    this.camera = cam;
    this.mouse.inWorld.x = (this.mouse.x - cam.ox) / cam.scale + cam.x;
    this.mouse.inWorld.y = (this.mouse.y - cam.oy) / cam.scale + cam.y;
  }

  down(key) {
    return this.keys.has(key);
  }

  wasPressed(key) {
    return this.pressed.has(key);
  }

  endFrame() {
    this.pressed.clear();
  }
}
