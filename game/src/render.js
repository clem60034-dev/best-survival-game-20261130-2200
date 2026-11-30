// Ember Hollow: Last Lantern — everything the eye sees: terrain, creatures,
// light and dark, particles, and the HUD. One job: draw the current state.
function makeGlowSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  return c;
}
const GLOW_WARM = makeGlowSprite(256, 'rgba(255,190,90,0.85)', 'rgba(255,140,40,0)');
const GLOW_AMBER = makeGlowSprite(128, 'rgba(255,210,110,0.9)', 'rgba(255,170,60,0)');

function Renderer(canvas) {
  this.canvas = canvas;
  this.ctx = canvas.getContext('2d');
  this.camX = 0; this.camY = 0;
  this.time = 0;
  this.ground = null;      // prerendered terrain layer
  this.lightCanvas = document.createElement('canvas');
  this.lightCanvas.width = CONFIG.VIEW_W; this.lightCanvas.height = CONFIG.VIEW_H;
  this.craftRects = [];    // HUD craft-bar hit boxes (screen coords)
  this.message = ''; this.messageT = 0;
}
Renderer.prototype.buildGround = function (world) {
  const g = document.createElement('canvas');
  g.width = CONFIG.WORLD_W; g.height = CONFIG.WORLD_H;
  const c = g.getContext('2d');
  // Forest floor: deep green base with mottled patches.
  c.fillStyle = '#1d3a24'; c.fillRect(0, 0, CONFIG.WORLD_W, CONFIG.WORLD_H);
  const rng = mulberry32(world.seed + 99);
  for (let i = 0; i < 420; i++) {
    const x = rng() * CONFIG.WORLD_W, y = rng() * CONFIG.WORLD_H, r = 20 + rng() * 70;
    c.fillStyle = rng() < 0.5 ? 'rgba(28,58,32,0.55)' : 'rgba(52,94,44,0.35)';
    c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * CONFIG.WORLD_W, y = rng() * CONFIG.WORLD_H;
    c.fillStyle = rng() < 0.5 ? '#2c4d2a' : '#3d6b33';
    c.beginPath(); c.arc(x, y, 2 + rng() * 3, 0, 6.29); c.fill();
  }
  // Spawn clearing: worn earth where Ash starts — irregular edge, speckled,
  // so it reads as a clearing, not a flat dirt disc.
  const cl = world.clearing;
  c.fillStyle = '#40382a';
  c.beginPath(); c.ellipse(cl.x - 60, cl.y + 30, cl.r * 0.8, cl.r * 0.62, 0.3, 0, 6.29); c.fill();
  c.beginPath(); c.ellipse(cl.x + 70, cl.y - 40, cl.r * 0.7, cl.r * 0.55, -0.4, 0, 6.29); c.fill();
  c.fillStyle = '#4a3d28';
  c.beginPath(); c.arc(cl.x, cl.y, cl.r * 0.85, 0, 6.29); c.fill();
  c.fillStyle = '#5d4c33';
  c.beginPath(); c.arc(cl.x, cl.y, cl.r * 0.6, 0, 6.29); c.fill();
  for (let i = 0; i < 90; i++) {
    const a = rng() * 6.29, rr = Math.sqrt(rng()) * cl.r * 0.85;
    c.fillStyle = rng() < 0.5 ? 'rgba(90,110,60,0.5)' : 'rgba(120,100,60,0.45)';
    c.beginPath(); c.arc(cl.x + Math.cos(a) * rr, cl.y + Math.sin(a) * rr, 2 + rng() * 4, 0, 6.29); c.fill();
  }
  // Grass tufts + pebbles inside the clearing so it is lived-in ground.
  for (let i = 0; i < 26; i++) {
    const a = rng() * 6.29, rr = Math.sqrt(rng()) * cl.r * 0.8;
    const tx = cl.x + Math.cos(a) * rr, ty = cl.y + Math.sin(a) * rr;
    c.strokeStyle = '#7fae62'; c.lineWidth = 2;
    for (let k = -1; k <= 1; k++) {
      c.beginPath(); c.moveTo(tx + k * 5, ty + 5); c.quadraticCurveTo(tx + k * 6, ty - 6, tx + k * 9, ty - 11); c.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = rng() * 6.29, rr = Math.sqrt(rng()) * cl.r * 0.7;
    c.fillStyle = '#8a8a92';
    c.beginPath(); c.arc(cl.x + Math.cos(a) * rr, cl.y + Math.sin(a) * rr, 4 + rng() * 4, 0, 6.29); c.fill();
  }
  // Pond: dark blue water with a pale rim.
  c.fillStyle = '#7fae9e';
  c.beginPath(); c.arc(world.pond.x, world.pond.y, world.pond.r + 10, 0, 6.29); c.fill();
  c.fillStyle = '#274b63';
  c.beginPath(); c.arc(world.pond.x, world.pond.y, world.pond.r, 0, 6.29); c.fill();
  c.fillStyle = 'rgba(140,200,220,0.35)';
  c.beginPath(); c.ellipse(world.pond.x - 40, world.pond.y - 30, 70, 22, -0.4, 0, 6.29); c.fill();
  // Ripple lines + reeds + rocks break the pond's flat disc.
  c.strokeStyle = 'rgba(180,220,235,0.4)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(world.pond.x + 30, world.pond.y + 50, 80, 18, 0.2, 0, 6.29); c.stroke();
  c.beginPath(); c.ellipse(world.pond.x - 70, world.pond.y + 70, 55, 14, -0.3, 0, 6.29); c.stroke();
  c.strokeStyle = '#5d8a4a'; c.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = 3.6 + i * 0.12, rx = world.pond.x + Math.cos(a) * (world.pond.r + 4), ry = world.pond.y + Math.sin(a) * (world.pond.r + 4);
    c.beginPath(); c.moveTo(rx, ry); c.quadraticCurveTo(rx + 3, ry - 16, rx + 8, ry - 26); c.stroke();
  }
  c.fillStyle = '#8a8a92';
  c.beginPath(); c.arc(world.pond.x + 150, world.pond.y - 90, 12, 0, 6.29); c.fill();
  c.beginPath(); c.arc(world.pond.x - 160, world.pond.y + 40, 9, 0, 6.29); c.fill();
  this.ground = g;
};
Renderer.prototype.worldToScreen = function (x, y) { return { x: x - this.camX, y: y - this.camY }; };
Renderer.prototype.onScreen = function (x, y, m) {
  const s = this.worldToScreen(x, y);
  return s.x > -m && s.x < CONFIG.VIEW_W + m && s.y > -m && s.y < CONFIG.VIEW_H + m;
};
Renderer.prototype.updateCamera = function (player, dangerNear) {
  // frameDX/frameDY shift the framing for screenshots (player off-center).
  const fx = this.frameDX || 0, fy = this.frameDY || 0;
  const tx = player.x - CONFIG.VIEW_W / 2 + fx, ty = player.y - CONFIG.VIEW_H / 2 + fy;
  this.camX += (tx - this.camX) * 0.12;
  this.camY += (ty - this.camY) * 0.12;
  this.camX = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, this.camX));
  this.camY = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, this.camY));
};
Renderer.prototype.showMessage = function (text, secs) { this.message = text; this.messageT = secs || 3; };

Renderer.prototype.draw = function (g) {
  const ctx = this.ctx;
  this.time += 1 / 60;
  ctx.clearRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  if (g.state === 'title') { this.drawTitle(g); return; }
  if (g.state === 'gameover') { this.drawWorld(g); this.drawDarkness(g); this.drawGameOver(g); return; }
  if (g.state === 'win') { this.drawWorld(g); this.drawDarkness(g); this.drawWin(g); return; }
  this.drawWorld(g);
  this.drawDarkness(g);
  this.drawFogAndRain(g);
  this.drawHUD(g);
  if (g.state === 'paused') this.drawPaused(g);
};
Renderer.prototype.drawWorld = function (g) {
  const ctx = this.ctx, w = g.world;
  if (this.ground) ctx.drawImage(this.ground, -this.camX, -this.camY);
  // Nodes, culled to the camera view.
  const nodes = w.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.depleted) continue;
    if (!this.onScreen(n.x, n.y, 80)) continue;
    const s = this.worldToScreen(n.x, n.y);
    const sway = Math.sin(this.time * 1.4 + n.sway) * 0.03;
    if (n.kind === 'tree') this.drawTree(s.x, s.y, sway, n.hits);
    else if (n.kind === 'rock') this.drawRock(s.x, s.y, n.hits);
    else if (n.kind === 'bush') this.drawBush(s.x, s.y, n.hits);
    else this.drawGrassTuft(s.x, s.y, n.hits);
  }
  // Spike traps.
  for (let i = 0; i < g.crafting.traps.length; i++) {
    const t = g.crafting.traps[i];
    if (!this.onScreen(t.x, t.y, 60)) continue;
    const s = this.worldToScreen(t.x, t.y);
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath(); ctx.moveTo(s.x - 14, s.y + 8); ctx.lineTo(s.x, s.y - 12); ctx.lineTo(s.x + 14, s.y + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8c49a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x - 9, s.y + 5); ctx.lineTo(s.x, s.y - 8); ctx.lineTo(s.x + 9, s.y + 5); ctx.stroke();
  }
  // Shelter.
  if (g.crafting.shelter) this.drawShelter(g.crafting.shelter, false);
  if (g.crafting.shelterFrame) {
    const fp = g.shelterFramePos || { x: g.world.clearing.x - 140, y: g.world.clearing.y - 40 };
    this.drawShelter(fp, true);
  }
  // Campfire.
  if (g.crafting.campfire) this.drawCampfire(g.crafting.campfire);
  // Glowmoths (amber, drifting). Small glow + clear wings, so they read as
  // harmless moths, not a third threat: no big halo, wings out to the sides.
  for (let i = 0; i < g.moths.length; i++) {
    const m = g.moths[i];
    if (!this.onScreen(m.x, m.y, 60)) continue;
    const s = this.worldToScreen(m.x, m.y);
    const flap = Math.sin(this.time * 9 + m.p) * 3;
    ctx.drawImage(GLOW_AMBER, s.x - 11, s.y - 11, 22, 22);
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath(); ctx.ellipse(s.x - 5, s.y + flap * 0.3, 7, 4, -0.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s.x + 5, s.y - flap * 0.3, 7, 4, 0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a4d12';
    ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, 6.29); ctx.fill();
  }
  // Gloomlings.
  for (let i = 0; i < g.gloomlings.length; i++) this.drawGloomling(g.gloomlings[i]);
  // Posed chop-in-progress (screenshots): a progress ring above the node.
  if (g.poseChop && !g.poseChop.depleted) {
    const n = g.poseChop;
    if (this.onScreen(n.x, n.y, 80)) {
      const s = this.worldToScreen(n.x, n.y);
      ctx.strokeStyle = 'rgba(255,217,122,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.x, s.y - 48, 13, -1.5708, -1.5708 + 0.45 * 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.x, s.y - 48, 13, -1.5708 + 0.45 * 6.2832, -1.5708 + 6.2832); ctx.stroke();
    }
  }
  // Player Ash.
  this.drawPlayer(g);
  // Particles + floating texts.
  this.drawParticles(g);
  this.drawFloats(g);
  // Fireflies at dusk/night, fading at dawn — big enough to see in a JPEG.
  if (w.phase === 'dusk' || w.phase === 'night' || w.phase === 'dawn') {
    const fade = w.phase === 'dawn' ? 0.85 : 1;
    for (let i = 0; i < w.fireflies.length; i++) {
      const f = w.fireflies[i];
      if (!this.onScreen(f.x, f.y, 20)) continue;
      const s = this.worldToScreen(f.x, f.y);
      const a = (0.5 + 0.4 * Math.sin(this.time * 2 + f.p)) * fade;
      ctx.fillStyle = 'rgba(255,220,120,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,120,' + (a * 0.4).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, 6.29); ctx.fill();
    }
  }
};
Renderer.prototype.drawTree = function (x, y, sway, hits) {
  const ctx = this.ctx;
  ctx.save(); ctx.translate(x, y); ctx.rotate(sway);
  ctx.fillStyle = '#5d4126'; ctx.fillRect(-5, -6, 10, 26);
  ctx.fillStyle = hits > 0 ? '#2c5a2e' : '#35702f';
  ctx.beginPath(); ctx.arc(0, -26, 24, 0, 6.29); ctx.fill();
  ctx.fillStyle = hits > 0 ? '#3a7a38' : '#478a3c';
  ctx.beginPath(); ctx.arc(-10, -34, 16, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -32, 15, 0, 6.29); ctx.fill();
  if (hits > 0) { ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('✕'.repeat(hits), -8, -52); }
  ctx.restore();
};
Renderer.prototype.drawRock = function (x, y, hits) {
  const ctx = this.ctx;
  ctx.fillStyle = '#6f6f78';
  ctx.beginPath(); ctx.moveTo(x - 18, y + 10); ctx.lineTo(x - 10, y - 14); ctx.lineTo(x + 8, y - 18); ctx.lineTo(x + 19, y + 2); ctx.lineTo(x + 10, y + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a9aa2';
  ctx.beginPath(); ctx.moveTo(x - 10, y - 14); ctx.lineTo(x + 8, y - 18); ctx.lineTo(x + 12, y - 6); ctx.lineTo(x - 4, y - 4); ctx.closePath(); ctx.fill();
  if (hits > 0) { ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('✕'.repeat(hits), x - 8, y - 24); }
};
Renderer.prototype.drawBush = function (x, y, hits) {
  const ctx = this.ctx;
  ctx.fillStyle = '#2e6b2f';
  ctx.beginPath(); ctx.arc(x - 10, y, 13, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 10, y, 13, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 8, 14, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e05252';
  const berries = hits >= 3 ? 0 : 5 - hits;
  for (let i = 0; i < berries; i++) {
    ctx.beginPath(); ctx.arc(x - 12 + i * 6, y - 4 + (i % 2) * 6, 3, 0, 6.29); ctx.fill();
  }
};
Renderer.prototype.drawGrassTuft = function (x, y, hits) {
  const ctx = this.ctx;
  ctx.strokeStyle = hits > 0 ? '#7fb069' : '#a8d08a'; ctx.lineWidth = 2.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * 6, y + 6); ctx.quadraticCurveTo(x + i * 8, y - 8, x + i * 11, y - 14 - (i === 0 ? 4 : 0)); ctx.stroke();
  }
};
Renderer.prototype.drawShelter = function (pos, frame) {
  const s = this.worldToScreen(pos.x, pos.y);
  if (s.x < -120 || s.x > CONFIG.VIEW_W + 120 || s.y < -120 || s.y > CONFIG.VIEW_H + 120) return;
  const ctx = this.ctx;
  // Big lean-to: a tall sloped roof plane on two poles, bedroll beneath —
  // the triangle profile must read as a shelter even at 250 px wide.
  ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(s.x - 52, s.y + 22); ctx.lineTo(s.x - 46, s.y - 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 52, s.y + 22); ctx.lineTo(s.x + 46, s.y - 44); ctx.stroke();
  ctx.fillStyle = frame ? 'rgba(139,94,52,0.55)' : '#8b5e34';
  ctx.beginPath(); ctx.moveTo(s.x - 62, s.y - 40); ctx.lineTo(s.x + 62, s.y - 40); ctx.lineTo(s.x + 52, s.y + 22); ctx.lineTo(s.x - 52, s.y + 22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(s.x + i * 17 - 8, s.y - 40); ctx.lineTo(s.x + i * 17 + 3, s.y + 20); ctx.stroke();
  }
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 62, s.y - 40); ctx.lineTo(s.x + 62, s.y - 40); ctx.stroke();
  if (frame) {
    ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('building…', s.x - 36, s.y - 52);
  } else {
    // Bedroll under the roof.
    ctx.fillStyle = '#7a5a34'; ctx.fillRect(s.x - 34, s.y + 10, 68, 12);
    ctx.fillStyle = '#c96f4a'; ctx.fillRect(s.x - 28, s.y + 5, 56, 9);
    ctx.fillStyle = '#e8d8b0'; ctx.fillRect(s.x - 28, s.y + 5, 14, 9);
  }
};
Renderer.prototype.drawCampfire = function (pos) {
  const s = this.worldToScreen(pos.x, pos.y);
  if (s.x < -120 || s.x > CONFIG.VIEW_W + 120 || s.y < -120 || s.y > CONFIG.VIEW_H + 120) return;
  const ctx = this.ctx;
  const flick = 1 + Math.sin(this.time * 11) * 0.12 + Math.sin(this.time * 23) * 0.06;
  const gs = 300 * flick;
  ctx.drawImage(GLOW_WARM, s.x - gs / 2, s.y - gs / 2, gs, gs);
  ctx.fillStyle = '#8a8a92';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.29;
    ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 10, 5, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(s.x - 14, s.y - 4); ctx.lineTo(s.x + 14, s.y + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 14, s.y - 4); ctx.lineTo(s.x - 14, s.y + 4); ctx.stroke();
  ctx.fillStyle = '#ff7b24';
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 30 * flick); ctx.quadraticCurveTo(s.x + 13, s.y - 6, s.x, s.y + 4); ctx.quadraticCurveTo(s.x - 13, s.y - 6, s.x, s.y - 30 * flick); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 18 * flick); ctx.quadraticCurveTo(s.x + 8, s.y - 2, s.x, s.y + 4); ctx.quadraticCurveTo(s.x - 8, s.y - 2, s.x, s.y - 18 * flick); ctx.fill();
};
Renderer.prototype.drawGloomling = function (gl) {
  const s = this.worldToScreen(gl.x, gl.y);
  if (s.x < -70 || s.x > CONFIG.VIEW_W + 70 || s.y < -70 || s.y > CONFIG.VIEW_H + 70) return;
  const ctx = this.ctx;
  const wob = Math.sin(gl.wob) * 2;
  const r = gl.brute ? 28 : (gl.big ? 25 : 20);
  ctx.fillStyle = gl.brute ? '#3d3a44' : '#171226';
  ctx.beginPath(); ctx.ellipse(s.x, s.y, r + wob, r * 0.85, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = gl.brute ? '#4c4856' : '#241a38';
  ctx.beginPath(); ctx.ellipse(s.x, s.y - r * 0.55, r * 0.7, r * 0.45, 0, 0, 6.29); ctx.fill();
  if (gl.brute) {
    ctx.fillStyle = '#6f6a7a';
    ctx.beginPath(); ctx.moveTo(s.x - 18, s.y - 8); ctx.lineTo(s.x - 26, s.y - 20); ctx.lineTo(s.x - 8, s.y - 14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s.x + 18, s.y - 8); ctx.lineTo(s.x + 26, s.y - 20); ctx.lineTo(s.x + 8, s.y - 14); ctx.closePath(); ctx.fill();
  }
  const blink = (gl.eyeBlink % 3) < 0.12 ? 0.2 : 1;
  // Faint violet rim so the silhouette reads against the dark at thumbnail size.
  ctx.strokeStyle = 'rgba(150,110,255,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(s.x, s.y, r + wob, r * 0.85, 0, 0, 6.29); ctx.stroke();
  ctx.fillStyle = gl.brute ? '#ff3b30' : '#ffd23e';
  ctx.beginPath(); ctx.ellipse(s.x - 7, s.y - 4, 5.5, 6.5 * blink, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(s.x + 7, s.y - 4, 5.5, 6.5 * blink, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(s.x - 6, s.y - 6, 1.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(s.x + 8, s.y - 6, 1.4, 0, 6.29); ctx.fill();
};
Renderer.prototype.drawPlayer = function (g) {
  const p = g.player;
  const s = this.worldToScreen(p.x, p.y);
  const ctx = this.ctx;
  // Lantern glow (drawn under the player so the body reads inside the light).
  // In daylight the lantern is a small warm shimmer; at night it is the light.
  const dark = g.world.darkness();
  const lr = p.lanternRadius(g.world.fogLevel > 0.5 && p.torchT <= 0) * (1.1 + 1.3 * dark);
  ctx.globalAlpha = 0.3 + 0.7 * dark;
  ctx.drawImage(GLOW_WARM, s.x - lr / 2, s.y - lr / 2, lr, lr);
  ctx.globalAlpha = 1;
  const flash = p.hurtFlash > 0 ? 0.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 16, 15, 6, 0, 0, 6.29); ctx.fill();
  // Cloak body.
  ctx.fillStyle = flash ? '#a33' : '#2e6f6a';
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 18); ctx.quadraticCurveTo(s.x + 15, s.y - 6, s.x + 13, s.y + 14); ctx.lineTo(s.x - 13, s.y + 14); ctx.quadraticCurveTo(s.x - 15, s.y - 6, s.x, s.y - 18); ctx.fill();
  // Hood + face.
  ctx.fillStyle = flash ? '#a33' : '#256158';
  ctx.beginPath(); ctx.arc(s.x, s.y - 14, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(s.x + p.faceX * 3, s.y - 13 + p.faceY * 2, 7, 0, 6.29); ctx.fill();
  // Lantern in the facing hand.
  const lx = s.x + p.faceX * 20, ly = s.y + p.faceY * 14 - 2;
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(s.x + p.faceX * 10, s.y); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = '#8a6f3c'; ctx.fillRect(lx - 5, ly - 7, 10, 13);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(lx - 3, ly - 4, 6, 8);
  // Swing arc.
  if (p.swingAnim > 0) {
    ctx.strokeStyle = 'rgba(255,220,130,' + (p.swingAnim * 1.4).toFixed(2) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(s.x, s.y, 44, Math.atan2(p.faceY, p.faceX) - 1.1, Math.atan2(p.faceY, p.faceX) + 1.1); ctx.stroke();
  }
};
Renderer.prototype.drawParticles = function (g) {
  const ctx = this.ctx;
  for (let i = 0; i < g.particles.length; i++) {
    const pt = g.particles[i];
    const s = this.worldToScreen(pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, pt.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
};
Renderer.prototype.drawFloats = function (g) {
  const ctx = this.ctx;
  ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
  for (let i = 0; i < g.floats.length; i++) {
    const f = g.floats[i];
    const s = this.worldToScreen(f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = '#000';
    ctx.fillText(f.text, s.x + 1, s.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
};

Renderer.prototype.drawDarkness = function (g) {
  const w = g.world;
  const dark = w.darkness();
  if (dark <= 0.02 && !g.player) return;
  const lc = this.lightCanvas.getContext('2d');
  lc.clearRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = 'rgba(4,6,20,' + (dark * 0.86).toFixed(3) + ')';
  lc.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  if (dark > 0.02) {
    lc.globalCompositeOperation = 'destination-out';
    const p = g.player;
    const ps = this.worldToScreen(p.x, p.y);
    const pr = p.lanternRadius(w.fogLevel > 0.5 && p.torchT <= 0);
    this.punchLight(lc, ps.x, ps.y, pr);
    if (g.crafting.campfire) {
      const fs = this.worldToScreen(g.crafting.campfire.x, g.crafting.campfire.y);
      this.punchLight(lc, fs.x, fs.y, CONFIG.CAMPFIRE_R);
    }
    for (let i = 0; i < g.moths.length; i++) {
      const ms = this.worldToScreen(g.moths[i].x, g.moths[i].y);
      this.punchLight(lc, ms.x, ms.y, 46);
    }
    lc.globalCompositeOperation = 'source-over';
  }
  this.ctx.drawImage(this.lightCanvas, 0, 0);
};
Renderer.prototype.punchLight = function (lc, x, y, r) {
  const flick = 1 + Math.sin(this.time * 9 + x * 0.01) * 0.03;
  const grad = lc.createRadialGradient(x, y, r * 0.15, x, y, r * flick);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  lc.fillStyle = grad;
  lc.beginPath(); lc.arc(x, y, r * flick, 0, 6.29); lc.fill();
};
Renderer.prototype.drawFogAndRain = function (g) {
  const ctx = this.ctx, w = g.world;
  if (w.fogLevel > 0.05) {
    ctx.fillStyle = 'rgba(180,195,210,' + (w.fogLevel * 0.24).toFixed(3) + ')';
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
    for (let i = 0; i < 8; i++) {
      const fx = ((this.time * 12 * (i + 1)) % (CONFIG.VIEW_W + 500)) - 250;
      ctx.fillStyle = 'rgba(200,210,220,' + (w.fogLevel * 0.16).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(fx, 90 + i * 85, 300, 55, 0, 0, 6.29); ctx.fill();
    }
  }
  if (w.rain) {
    ctx.strokeStyle = 'rgba(170,200,230,0.4)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const rx = (i * 173 + this.time * 620) % (CONFIG.VIEW_W + 40) - 20;
      const ry = (i * 97 + this.time * 900) % (CONFIG.VIEW_H + 40) - 20;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
  }
  // Danger vignette: a Gloomling close by.
  if (g.nearestThreatDist < 150 && g.state === 'playing') {
    const a = (1 - g.nearestThreatDist / 150) * 0.35;
    const grad = ctx.createRadialGradient(640, 360, 240, 640, 360, 520);
    grad.addColorStop(0, 'rgba(180,20,20,0)');
    grad.addColorStop(1, 'rgba(180,20,20,' + a.toFixed(2) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  }
};
Renderer.prototype.bar = function (x, y, w, h, frac, fill, label, text) {
  const ctx = this.ctx;
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h - 4);
  ctx.textAlign = 'left';
};
Renderer.prototype.drawHUD = function (g) {
  const ctx = this.ctx, p = g.player, w = g.world;
  // Top-left meters.
  this.bar(16, 16, 230, 18, p.hp / 100, '#d94f3d', '❤ HEALTH', Math.round(p.hp) + '');
  this.bar(16, 46, 230, 18, p.hunger / 100, '#e8a33d', '🍖 HUNGER', Math.round(p.hunger) + '');
  this.bar(16, 76, 230, 18, p.ember / 100, '#ffb52e', '🔥 EMBER', Math.round(p.ember) + '');
  // Top-center: day + sun/moon clock (dot travels a track under the phase line).
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(520, 12, 240, 64);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('DAY ' + w.day, 640, 34);
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#cfe3c0';
  const phaseName = { day: '☀️ Day — gather!', dusk: '🌇 Dusk — get to light', night: '🌙 Night — stay in the light!', dawn: '🌅 Dawn' }[w.phase];
  ctx.fillText(phaseName, 640, 54);
  const f = w.clockFraction();
  ctx.strokeStyle = 'rgba(255,233,168,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(540, 68); ctx.lineTo(740, 68); ctx.stroke();
  ctx.fillStyle = w.phase === 'night' || w.phase === 'dusk' ? '#f4f1de' : '#ffd23e';
  ctx.beginPath(); ctx.arc(540 + f * 200, 68, 6, 0, 6.29); ctx.fill();
  ctx.textAlign = 'left';
  // Top-right: score.
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(1030, 12, 234, 52);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('SCORE ' + g.score, 1250, 34);
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#cfe3c0';
  ctx.fillText('Best ' + g.best + '  •  Repelled ' + g.counts.repelled, 1250, 54);
  ctx.textAlign = 'left';
  // Bottom-left inventory.
  const inv = g.inv;
  const items = [['🪵', inv.wood, 'Wood'], ['🪨', inv.stone, 'Stone'], ['🫐', inv.berries, 'Berries'], ['🌿', inv.fiber, 'Fiber']];
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(16, 646, 250, 58);
  ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#fff';
  for (let i = 0; i < items.length; i++) {
    ctx.fillText(items[i][0] + ' ' + items[i][1], 26 + i * 60, 668);
    ctx.font = '11px sans-serif'; ctx.fillStyle = '#cfe3c0';
    ctx.fillText(items[i][2], 26 + i * 60, 686);
    ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#fff';
  }
  // Bottom-center craft bar: 8 recipes, clickable.
  this.drawCraftBar(g);
  // Message banner.
  if (this.messageT > 0) {
    ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center';
    const mw = ctx.measureText(this.message).width + 30;
    ctx.fillStyle = 'rgba(10,16,12,0.78)';
    ctx.fillRect(640 - mw / 2, 84, mw, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(this.message, 640, 108);
    ctx.textAlign = 'left';
  }
  // Sleep prompt.
  if (g.sleepReady) {
    ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,16,12,0.78)';
    ctx.fillRect(440, 600, 400, 32);
    ctx.fillStyle = '#bfe8ff';
    ctx.fillText('Hold E to sleep in the shelter until dawn', 640, 622);
    ctx.fillStyle = '#222';
    ctx.fillRect(540, 636, 200, 8);
    ctx.fillStyle = '#bfe8ff';
    ctx.fillRect(540, 636, 200 * Math.min(1, (g.sleepHold || 0) / 1.2), 8);
    ctx.textAlign = 'left';
  }
  // (Controls live on the page under the canvas, not drawn over the craft bar.)
};
Renderer.prototype.drawCraftBar = function (g) {
  const ctx = this.ctx;
  const slotW = 86, slotH = 62, gap = 6;
  const totalW = RECIPES.length * slotW + (RECIPES.length - 1) * gap;
  const x0 = (CONFIG.VIEW_W - totalW) / 2, y0 = 642;
  this.craftRects = [];
  const letters = { wood: 'W', stone: 'S', berries: 'B', fiber: 'F' };
  for (let i = 0; i < RECIPES.length; i++) {
    const r = RECIPES[i];
    const x = x0 + i * (slotW + gap);
    const afford = g.inv.canPay(r.cost);
    const owned = (r.id === 7 && g.crafting.axeOwned) || (r.id === 8 && g.crafting.emberUpgrades >= CONFIG.EMBER_BONUS_MAX);
    ctx.fillStyle = owned ? 'rgba(60,90,60,0.85)' : afford ? 'rgba(20,34,22,0.85)' : 'rgba(10,16,12,0.7)';
    ctx.fillRect(x, y0, slotW, slotH);
    ctx.strokeStyle = afford && !owned ? '#ffd97a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = afford && !owned ? 2 : 1;
    ctx.strokeRect(x + 1, y0 + 1, slotW - 2, slotH - 2);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = '22px sans-serif';
    ctx.fillText(r.icon, x + slotW / 2, y0 + 28);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText((i + 1) + ' ' + (r.short || r.name), x + slotW / 2, y0 + 46);
    ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = afford ? '#9fe08a' : '#e08a8a';
    const costText = Object.keys(r.cost).map(function (k) { return r.cost[k] + letters[k]; }).join(' ');
    ctx.fillText(costText, x + slotW / 2, y0 + 59);
    ctx.textAlign = 'left';
    this.craftRects.push({ x: x, y: y0, w: slotW, h: slotH, id: r.id });
  }
};
Renderer.prototype.panel = function (x, y, w, h) {
  const ctx = this.ctx;
  ctx.fillStyle = 'rgba(8,14,10,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
};
Renderer.prototype.drawTitle = function (g) {
  const ctx = this.ctx;
  // Painted backdrop: night hollow with a lantern glow behind the title.
  ctx.fillStyle = '#0c1a12'; ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.drawImage(GLOW_WARM, 640 - 260, 180, 520, 520);
  ctx.fillStyle = '#1d3a24';
  for (let i = 0; i < 14; i++) {
    const tx = 60 + i * 92;
    ctx.beginPath(); ctx.arc(tx, 640, 70, 3.14, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 30, 610, 46, 3.14, 6.29); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('EMBER HOLLOW', 640, 200);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('— Last Lantern —', 640, 246);
  ctx.fillStyle = '#e8f0dc'; ctx.font = '18px sans-serif';
  ctx.fillText('Your lantern ember burns down. Darkness breeds Gloomlings.', 640, 300);
  ctx.fillText('Gather wood, stone, berries and fiber by day. Build a campfire before night.', 640, 328);
  ctx.fillText('Keep the light alive — survive 3 nights to become the Dawnkeeper.', 640, 356);
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK or press ENTER to play', 640, 420);
  ctx.fillStyle = '#cfe3c0'; ctx.font = '15px sans-serif';
  ctx.fillText('WASD / arrows move  •  Shift sprint  •  E gather & sleep  •  Click swings the lantern', 640, 470);
  ctx.fillText('Q feeds wood to the lantern  •  1–8 craft (click the bar too)  •  P pause  •  M mute', 640, 496);
  if (g.best > 0) {
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 17px sans-serif';
    ctx.fillText('Best score: ' + g.best, 640, 544);
  }
  ctx.textAlign = 'left';
};
Renderer.prototype.drawPaused = function (g) {
  const ctx = this.ctx;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('PAUSED', 640, 340);
  ctx.fillStyle = '#e8f0dc'; ctx.font = '18px sans-serif';
  ctx.fillText('Press P to keep playing', 640, 380);
  ctx.textAlign = 'left';
};
Renderer.prototype.drawGameOver = function (g) {
  const ctx = this.ctx;
  this.panel(340, 130, 600, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a'; ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('THE LIGHT WENT OUT', 640, 190);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 19px sans-serif';
  ctx.fillText(g.deathCause, 640, 228);
  ctx.fillStyle = '#e8f0dc'; ctx.font = '16px sans-serif';
  const t = g.deathRecap;
  ctx.fillText('Survived to Day ' + t.day + '  •  Gathered ' + t.gathered + '  •  Crafted ' + t.crafted + '  •  Repelled ' + t.repelled, 640, 268);
  ctx.fillText('Score ' + t.score + '  •  Best ' + g.best, 640, 296);
  ctx.fillStyle = '#9fe08a'; ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Tip: ' + t.tip, 640, 340);
  ctx.fillStyle = '#cfe3c0'; ctx.font = '15px sans-serif';
  ctx.fillText('The hollow keeps your lantern. Light it again?', 640, 392);
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to try again', 640, 440);
  ctx.fillStyle = '#9fb89a'; ctx.font = '13px sans-serif';
  ctx.fillText('Death recap — cause, timeline and one tip, so the next run goes further.', 640, 540);
  ctx.textAlign = 'left';
};
Renderer.prototype.drawWin = function (g) {
  const ctx = this.ctx;
  this.panel(340, 130, 600, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('☀️ DAWNKEEPER ☀️', 640, 190);
  ctx.fillStyle = '#e8f0dc'; ctx.font = '18px sans-serif';
  ctx.fillText('Three nights survived. The hollow is yours, and the lantern still burns.', 640, 232);
  const t = g.deathRecap;
  ctx.fillText('Days ' + t.day + '  •  Gathered ' + t.gathered + '  •  Crafted ' + t.crafted + '  •  Repelled ' + t.repelled, 640, 278);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Score ' + t.score + '  •  Best ' + g.best, 640, 320);
  ctx.fillStyle = '#cfe3c0'; ctx.font = '15px sans-serif';
  ctx.fillText('Press R to play again and beat your best.', 640, 380);
  ctx.textAlign = 'left';
};
