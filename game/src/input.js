// Ember Hollow: Last Lantern — keyboard + mouse input, one job: track state.
// Listens on window for keydown/keyup by e.code and on the canvas for mouse.
function Input(canvas) {
  this.keys = {};
  this.mouseX = 0; this.mouseY = 0; this.mouseDown = false;
  this.clickQueue = [];   // {x, y} canvas coords, consumed once
  this.keyQueue = [];     // e.code strings pressed since last poll, consumed once
  const self = this;
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    self.keys[e.code] = true;
    self.keyQueue.push(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
  window.addEventListener('blur', function () { self.keys = {}; });
  canvas.addEventListener('mousedown', function (e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    self.mouseX = x; self.mouseY = y; self.mouseDown = true;
    self.clickQueue.push({ x: x, y: y });
  });
  window.addEventListener('mouseup', function () { self.mouseDown = false; });
  canvas.addEventListener('mousemove', function (e) {
    const r = canvas.getBoundingClientRect();
    self.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    self.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
}
Input.prototype.down = function (code) { return !!this.keys[code]; };
Input.prototype.pressed = function (code) {
  const i = this.keyQueue.indexOf(code);
  if (i >= 0) { this.keyQueue.splice(i, 1); return true; }
  return false;
};
Input.prototype.consumeClick = function () { return this.clickQueue.shift() || null; };
Input.prototype.clearQueues = function () { this.keyQueue.length = 0; this.clickQueue.length = 0; };
Input.prototype.moveVec = function () {
  let x = 0, y = 0;
  if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
  if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
  if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
  if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
  if (x && y) { x *= 0.7071; y *= 0.7071; }
  return { x: x, y: y };
};
