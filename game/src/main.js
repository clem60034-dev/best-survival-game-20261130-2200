// Ember Hollow: Last Lantern — the game itself: state machine, fixed-step
// update, render loop, FPS meter, and the window.__ember debug hooks the
// bot driver uses (state, player, nodes sorted by distance, threats, counts).
function Game(canvas) {
  this.canvas = canvas;
  this.input = new Input(canvas);
  this.audio = new AudioEngine();
  this.renderer = new Renderer(canvas);
  this.state = 'title'; // title | playing | paused | gameover | win
  this.best = 0;
  this.reset(7);
  this.fpsSamples = [];
  this.lastT = 0; this.acc = 0;
  this.errors = [];
  const self = this;
  window.addEventListener('error', function (e) { self.errors.push(String(e.message)); });
  this.bindEmber();
  this.applyUrlPose();
}
Game.prototype.reset = function (seed) {
  this.world = new World(seed);
  this.player = new Player(this.world.clearing.x, this.world.clearing.y);
  this.inv = new Inventory();
  this.crafting = new Crafting();
  this.gloomlings = [];
  this.moths = [];
  this.particles = [];
  this.floats = [];
  this.counts = { gathered: 0, crafted: 0, repelled: 0 };
  this.score = 0;
  this.deathCause = '';
  this.deathRecap = null;
  this.nearestThreatDist = 9999;
  this.sleepReady = false;
  this.sleepHold = 0;
  this.poseChop = null;
  this.renderer.frameDX = 0; this.renderer.frameDY = 0;
  this.spawnedNight = 0;
  this.rainDays = {};
  this.renderer.buildGround(this.world);
  this.spawnMoths(3);
  this.renderer.showMessage('Gather wood & stone — build a campfire before night!', 5);
};
Game.prototype.spawnMoths = function (n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, r = 120 + Math.random() * 200;
    this.moths.push(new Glowmoth(
      Math.max(40, Math.min(CONFIG.WORLD_W - 40, this.player.x + Math.cos(a) * r)),
      Math.max(40, Math.min(CONFIG.WORLD_H - 40, this.player.y + Math.sin(a) * r))));
  }
};
Game.prototype.start = function () {
  if (this.state !== 'title') return;
  this.audio.ensureStarted();
  this.state = 'playing';
  this.input.clearQueues();
};
Game.prototype.scoreNow = function () {
  return (this.world.day - 1) * CONFIG.SCORE_DAY + this.counts.crafted * CONFIG.SCORE_CRAFT + this.counts.repelled * CONFIG.SCORE_REPEL;
};
Game.prototype.addFloat = function (x, y, text, color, sticky) {
  this.floats.push({ x: x, y: y, text: text, color: color || '#fff', life: 1.2, sticky: !!sticky });
  if (this.floats.length > 24) this.floats.shift();
};
Game.prototype.burst = function (x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = (speed || 60) * (0.4 + Math.random() * 0.8);
    this.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, max: 0.6, size: 2 + Math.random() * 3, color: color });
  }
  if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
};
Game.prototype.scareNearestGloomling = function () {
  // Torch light-up scares one Gloomling inside the lantern radius.
  let bestI = -1, bestD = 1e9;
  for (let i = 0; i < this.gloomlings.length; i++) {
    const gl = this.gloomlings[i];
    const dx = gl.x - this.player.x, dy = gl.y - this.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; bestI = i; }
  }
  if (bestI >= 0) this.repelGloomling(bestI, 'torch');
};
Game.prototype.repelGloomling = function (i, how) {
  const gl = this.gloomlings[i];
  if (gl.brute) {
    gl.swingsTaken++;
    if (gl.swingsTaken < 2) { this.burst(gl.x, gl.y, '#9a9aa2', 8, 70); this.audio.thud(); return false; }
  }
  this.burst(gl.x, gl.y, '#c9b8ff', 14, 90);
  this.addFloat(gl.x, gl.y - 24, 'Repelled!', '#c9b8ff');
  this.gloomlings.splice(i, 1);
  this.counts.repelled++;
  this.audio.hiss();
  return true;
};
Game.prototype.swingLantern = function () {
  const p = this.player;
  if (p.swingCd > 0 || this.state !== 'playing') return;
  p.swingCd = CONFIG.SWING_CD; p.swingAnim = 0.35;
  this.audio.tone(520, 0.08, 'triangle', 0.08, 240);
  for (let i = this.gloomlings.length - 1; i >= 0; i--) {
    const gl = this.gloomlings[i];
    const dx = gl.x - p.x, dy = gl.y - p.y;
    if (dx * dx + dy * dy < CONFIG.SWING_RANGE * CONFIG.SWING_RANGE) this.repelGloomling(i, 'swing');
  }
};
Game.prototype.gatherHit = function (node) {
  const p = this.player;
  const mult = p.axe ? CONFIG.AXE_MULT : 1;
  const yieldMap = CONFIG.GATHER_YIELD[node.kind];
  for (const k in yieldMap) {
    const n = yieldMap[k] * mult;
    this.inv.add(k, n);
    this.counts.gathered += n;
    this.addFloat(node.x, node.y - 26, '+' + n + ' ' + k, '#9fe08a');
  }
  node.hits++;
  this.burst(node.x, node.y, node.kind === 'tree' ? '#7fb069' : node.kind === 'rock' ? '#9a9aa2' : node.kind === 'bush' ? '#e05252' : '#a8d08a', 8, 60);
  this.audio.chop();
  if (node.hits >= node.maxHits) {
    node.depleted = true;
    this.addFloat(node.x, node.y - 44, 'Depleted — returns at dawn', '#cfe3c0');
  }
};
Game.prototype.die = function (cause, tip) {
  if (this.state !== 'playing') return;
  this.state = 'gameover';
  this.deathCause = cause;
  this.score = this.scoreNow();
  this.best = Math.max(this.best, this.score);
  this.deathRecap = { day: this.world.day, gathered: this.counts.gathered, crafted: this.counts.crafted, repelled: this.counts.repelled, score: this.score, tip: tip };
  this.audio.setNightDrone(false);
  this.audio.thud();
};
Game.prototype.winGame = function () {
  if (this.state !== 'playing') return;
  this.state = 'win';
  this.score = this.scoreNow();
  this.best = Math.max(this.best, this.score);
  this.deathRecap = { day: this.world.day, gathered: this.counts.gathered, crafted: this.counts.crafted, repelled: this.counts.repelled, score: this.score, tip: 'Try a faster axe rush or a second Bright Ember next run.' };
  this.audio.setNightDrone(false);
  this.audio.dawnChord();
};
Game.prototype.sleepInShelter = function () {
  const p = this.player;
  p.hp = Math.min(100, p.hp + CONFIG.SLEEP_HEAL);
  p.hunger = Math.max(0, p.hunger - CONFIG.SLEEP_HUNGER);
  this.world.phase = 'dawn'; this.world.tInPhase = 0;
  this.gloomlings.length = 0;
  this.renderer.showMessage('You slept through the night. Dawn breaks!', 3);
  this.audio.dawnChord();
};
Game.prototype.spawnNight = function (day) {
  if (this.spawnedNight === day) return;
  this.spawnedNight = day;
  const n = CONFIG.SPAWN_PER_NIGHT[Math.min(day, 3)] || 2;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28;
    const r = 520 + Math.random() * 220;
    const gl = new Gloomling(
      Math.max(30, Math.min(CONFIG.WORLD_W - 30, this.player.x + Math.cos(a) * r)),
      Math.max(30, Math.min(CONFIG.WORLD_H - 30, this.player.y + Math.sin(a) * r)), day);
    if (day >= 3 && i === 0) { gl.brute = true; gl.r = 28; }
    this.gloomlings.push(gl);
  }
  this.audio.setNightDrone(true);
  this.renderer.showMessage('Night ' + day + ' — ' + n + ' Gloomlings hunt. Stay in the light!', 4);
  this.audio.hiss();
};
Game.prototype.update = function (dt) {
  dt = Math.min(dt, 0.05);
  const p = this.player, w = this.world;
  if (this.state !== 'playing') return;
  // --- input: movement ---
  const mv = this.input.moveVec();
  const sprint = this.input.down('ShiftLeft') || this.input.down('ShiftRight');
  p.move(mv.x, mv.y, dt, sprint && p.ember > 0);
  if (p.moving) {
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = 0.38; this.audio.step(); }
  }
  // --- meters ---
  const night = w.phase === 'night' || w.phase === 'dusk';
  p.hunger -= (night ? CONFIG.HUNGER_NIGHT : CONFIG.HUNGER_DAY) * dt;
  let emberDrain = (night ? CONFIG.EMBER_NIGHT : CONFIG.EMBER_DAY);
  if (w.rain) emberDrain += CONFIG.EMBER_RAIN;
  if (p.sprinting) emberDrain *= CONFIG.EMBER_SPRINT_MULT;
  p.ember -= emberDrain * dt;
  p.torchT = Math.max(0, p.torchT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swingAnim = Math.max(0, p.swingAnim - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3);
  // Campfire heals nearby.
  if (this.crafting.campfire) {
    const dx = p.x - this.crafting.campfire.x, dy = p.y - this.crafting.campfire.y;
    if (dx * dx + dy * dy < CONFIG.CAMPFIRE_R * CONFIG.CAMPFIRE_R) p.hp = Math.min(100, p.hp + CONFIG.CAMPFIRE_HEAL * dt);
  }
  // Ember 0 in darkness = cold drains health.
  if (p.ember <= 0) {
    p.ember = 0;
    if (night) p.hp -= 5 * dt;
  }
  if (p.hunger <= 0) { p.hunger = 0; this.die('Starved in the dark hollow', 'Eat berries or cook Berry Stew at a campfire before hunger hits zero.'); return; }
  if (p.hp <= 0) { p.hp = 0; this.die('Torn apart by Gloomlings', 'Stay inside campfire light after dark — Gloomlings will not enter it.'); return; }
  if (p.ember <= 0 && night) {
    // Warning is the hp drain above; death by cold is reported when hp hits 0.
    if (p.hp <= 0) { this.die('Froze when the ember died', 'Feed wood to the lantern (Q) before dusk — light is life.'); return; }
  }
  // --- world clock / weather ---
  const self = this;
  w.update(dt, {
    onNight: function (day) { self.spawnNight(day); },
    onDawn: function (day) {
      self.audio.setNightDrone(false);
      self.audio.dawnChord();
      self.renderer.showMessage('Dawn of day ' + (day + 1) + ' — you survived the night!', 3);
    },
    onDay: function (day) {
      if (day >= CONFIG.WIN_DAY) { self.winGame(); return; }
      self.spawnMoths(2);
      self.renderer.showMessage('Day ' + day + (day === 2 ? ' — rain is coming. Ember drains faster.' : ' — gather and build!'), 3);
    },
  });
  if (this.state !== 'playing') return;
  // --- gathering (hold E near a node) ---
  let nearest = null, nearestD = 1e9;
  const live = w.liveNodes();
  for (let i = 0; i < live.length; i++) {
    const n = live[i];
    const dx = n.x - p.x, dy = n.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < nearestD) { nearestD = d; nearest = n; }
  }
  p.gatherTarget = null;
  if (this.input.down('KeyE') && nearest && nearestD < CONFIG.GATHER_RANGE * CONFIG.GATHER_RANGE) {
    p.gatherTarget = nearest;
    p.gatherT += dt * (p.axe ? CONFIG.AXE_MULT : 1);
    if (p.gatherT >= CONFIG.GATHER_TIME) {
      p.gatherT = 0;
      this.gatherHit(nearest);
    }
  } else p.gatherT = 0;
  // --- shelter sleep (hold E, standing still, inside the shelter at night) ---
  // A hold (not a tap) so gathering near the shelter can never skip the night.
  this.sleepReady = false;
  if (this.crafting.shelter && w.phase === 'night') {
    const dx = p.x - this.crafting.shelter.x, dy = p.y - this.crafting.shelter.y;
    if (dx * dx + dy * dy < 90 * 90) {
      this.sleepReady = true;
      if (this.input.down('KeyE') && !p.moving) {
        this.sleepHold += dt;
        if (this.sleepHold >= 1.2) { this.sleepHold = 0; this.sleepInShelter(); }
      } else this.sleepHold = 0;
    } else this.sleepHold = 0;
  } else this.sleepHold = 0;
  // --- crafting keys 1-8 ---
  for (let i = 1; i <= 8; i++) {
    if (this.input.pressed('Digit' + i)) {
      const res = this.crafting.tryCraft(i, this);
      if (!res.ok) this.renderer.showMessage(res.why, 2);
    }
  }
  // --- feed wood to the lantern (Q) ---
  if (this.input.pressed('KeyQ')) {
    if (this.inv.wood >= 1 && p.ember < 100) {
      this.inv.wood--;
      p.ember = Math.min(100, p.ember + CONFIG.EMBER_FEED_WOOD);
      this.addFloat(p.x, p.y - 30, '+' + CONFIG.EMBER_FEED_WOOD + ' ember', '#ffb52e');
      this.audio.pickup();
    } else if (this.inv.wood < 1) this.renderer.showMessage('No wood to feed the lantern', 2);
  }
  // --- lantern swing (mouse click) ---
  let click;
  while ((click = this.input.consumeClick())) {
    if (this.state !== 'playing') break;
    // Craft-bar click?
    let hitBar = false;
    for (let i = 0; i < this.renderer.craftRects.length; i++) {
      const r = this.renderer.craftRects[i];
      if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) {
        const res = this.crafting.tryCraft(r.id, this);
        if (!res.ok) this.renderer.showMessage(res.why, 2);
        hitBar = true;
        break;
      }
    }
    if (!hitBar) {
      // Face the click, then swing.
      const wx = click.x + this.renderer.camX, wy = click.y + this.renderer.camY;
      const dx = wx - p.x, dy = wy - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.faceX = dx / d; p.faceY = dy / d;
      this.swingLantern();
    }
  }
  // --- pause / mute ---
  if (this.input.pressed('KeyP')) { this.state = 'paused'; this.input.clearQueues(); return; }
  if (this.input.pressed('KeyM')) { const m = this.audio.toggleMute(); this.renderer.showMessage(m ? 'Muted' : 'Sound on', 1.5); }
  // --- Gloomlings ---
  this.nearestThreatDist = 9999;
  const lightR = p.lanternRadius(w.fogLevel > 0.5 && p.torchT <= 0);
  for (let i = this.gloomlings.length - 1; i >= 0; i--) {
    const gl = this.gloomlings[i];
    const res = gl.update(dt, p.x, p.y, lightR, this.crafting.campfire, this.crafting.traps, function (g2) {
      p.hp -= CONFIG.GLOOM_HIT;
      p.hurtFlash = 0.6;
      const dx = p.x - g2.x, dy = p.y - g2.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.x = Math.max(24, Math.min(CONFIG.WORLD_W - 24, p.x + (dx / d) * CONFIG.GLOOM_KNOCK));
      p.y = Math.max(24, Math.min(CONFIG.WORLD_H - 24, p.y + (dy / d) * CONFIG.GLOOM_KNOCK));
      self.audio.thud();
      self.burst(p.x, p.y, '#d94f3d', 10, 80);
      self.addFloat(p.x, p.y - 28, '-' + CONFIG.GLOOM_HIT + ' HP', '#ff8a7a');
      if (p.hp <= 0) { p.hp = 0; self.die('Torn apart by Gloomlings', 'Stay inside campfire light after dark — Gloomlings will not enter it.'); }
    });
    if (res === 'trapped') { this.counts.repelled++; this.addFloat(gl.x, gl.y - 24, 'Trapped!', '#c9b8ff'); this.audio.thud(); }
    if (this.state !== 'playing') return;
    const dx = gl.x - p.x, dy = gl.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < this.nearestThreatDist) this.nearestThreatDist = d;
  }
  // --- Glowmoths: walk through to catch ---
  for (let i = this.moths.length - 1; i >= 0; i--) {
    const m = this.moths[i];
    m.update(dt);
    const dx = m.x - p.x, dy = m.y - p.y;
    if (dx * dx + dy * dy < (CONFIG.MOTH_R + 10) * (CONFIG.MOTH_R + 10)) {
      p.ember = Math.min(100, p.ember + CONFIG.MOTH_EMBER);
      this.addFloat(m.x, m.y - 20, '+' + CONFIG.MOTH_EMBER + ' ember', '#ffd23e');
      this.burst(m.x, m.y, '#ffd23e', 8, 50);
      this.audio.pickup();
      this.moths.splice(i, 1);
    }
  }
  // --- particles / floats ---
  for (let i = this.particles.length - 1; i >= 0; i--) {
    const pt = this.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.life <= 0) this.particles.splice(i, 1);
  }
  for (let i = this.floats.length - 1; i >= 0; i--) {
    const f = this.floats[i];
    if (f.sticky) continue; // posed floats stay put for the screenshot
    f.life -= dt; f.y -= 26 * dt;
    if (f.life <= 0) this.floats.splice(i, 1);
  }
  // Campfire smoke, occasionally.
  if (this.crafting.campfire && Math.random() < dt * 6) {
    this.particles.push({ x: this.crafting.campfire.x + (Math.random() - 0.5) * 10, y: this.crafting.campfire.y - 20, vx: 4, vy: -26, life: 1.1, max: 1.1, size: 3, color: 'rgba(200,200,200,0.5)' });
  }
  this.score = this.scoreNow();
  this.renderer.updateCamera(p, this.nearestThreatDist < 150);
  if (this.renderer.messageT > 0) this.renderer.messageT -= dt;
};
Game.prototype.handleGlobalKeys = function () {
  // Title / end screens / pause, handled outside update().
  if (this.state === 'title') {
    if (this.input.pressed('Enter') || this.input.pressed('Space')) this.start();
    let click;
    while ((click = this.input.consumeClick())) { this.start(); break; }
  } else if (this.state === 'paused') {
    if (this.input.pressed('KeyP') || this.input.pressed('Escape')) { this.state = 'playing'; this.input.clearQueues(); }
    this.input.consumeClick();
  } else if (this.state === 'gameover' || this.state === 'win') {
    if (this.input.pressed('KeyR') || this.input.pressed('Enter')) {
      const seed = (Math.random() * 1e9) | 0;
      this.reset(seed);
      this.state = 'playing';
      this.input.clearQueues();
    }
    this.input.consumeClick();
  }
};
Game.prototype.frame = function (t) {
  const dt = this.lastT ? (t - this.lastT) / 1000 : 0.016;
  this.lastT = t;
  // FPS meter: ring of the last 120 frame times.
  if (dt > 0) {
    this.fpsSamples.push(dt * 1000);
    if (this.fpsSamples.length > 120) this.fpsSamples.shift();
  }
  this.handleGlobalKeys();
  if (this.state === 'playing') this.update(dt);
  else if (this.state === 'title' || this.state === 'gameover' || this.state === 'win') {
    // Keep the world alive behind the screens: slow ambient drift.
    this.world.tInPhase += 0;
  }
  this.renderer.draw(this);
};
Game.prototype.fpsStats = function () {
  if (this.fpsSamples.length < 10) return { mean: 0, p95: 0 };
  const sorted = this.fpsSamples.slice().sort(function (a, b) { return a - b; });
  const meanMs = this.fpsSamples.reduce(function (a, b) { return a + b; }, 0) / this.fpsSamples.length;
  const p95Ms = sorted[Math.floor(sorted.length * 0.95)];
  return { mean: Math.round(1000 / meanMs), p95: Math.round(1000 / p95Ms) };
};
Game.prototype.bindEmber = function () {
  const self = this;
  const ember = {
    get state() { return self.state; },
    get time() { return { day: self.world.day, phase: self.world.phase, tInPhase: self.world.tInPhase }; },
    get player() { return { x: self.player.x, y: self.player.y, hp: self.player.hp, hunger: self.player.hunger, ember: self.player.ember }; },
    get inv() { return { wood: self.inv.wood, stone: self.inv.stone, berries: self.inv.berries, fiber: self.inv.fiber }; },
    get nodes() {
      const camX = self.renderer.camX, camY = self.renderer.camY;
      const list = self.world.liveNodes().map(function (n) {
        const dx = n.x - self.player.x, dy = n.y - self.player.y;
        return { kind: n.kind, x: n.x, y: n.y, sx: n.x - camX, sy: n.y - camY, dist: Math.sqrt(dx * dx + dy * dy) };
      });
      list.sort(function (a, b) { return a.dist - b.dist; });
      return list;
    },
    get threats() {
      const camX = self.renderer.camX, camY = self.renderer.camY;
      const list = self.gloomlings.map(function (gl) {
        const dx = gl.x - self.player.x, dy = gl.y - self.player.y;
        return { x: gl.x, y: gl.y, sx: gl.x - camX, sy: gl.y - camY, dist: Math.sqrt(dx * dx + dy * dy) };
      });
      list.sort(function (a, b) { return a.dist - b.dist; });
      return list;
    },
    get crafted() {
      return {
        campfire: !!self.crafting.campfire,
        shelter: !!self.crafting.shelter,
        campfireX: self.crafting.campfire ? self.crafting.campfire.x : 0,
        campfireY: self.crafting.campfire ? self.crafting.campfire.y : 0,
        shelterX: self.crafting.shelter ? self.crafting.shelter.x : 0,
        shelterY: self.crafting.shelter ? self.crafting.shelter.y : 0,
      };
    },
    get counts() { return { gathered: self.counts.gathered, crafted: self.counts.crafted, repelled: self.counts.repelled }; },
    get fps() { return self.fpsStats(); },
    get errors() { return self.errors; },
    start: function () { self.start(); },
    pose: function (name) { applyPose(self, name); },
  };
  window.__ember = ember;
  window.__emberPose = function (name) { applyPose(self, name); };
};
Game.prototype.applyUrlPose = function () {
  const q = new URLSearchParams(window.location.search);
  const seed = parseInt(q.get('seed') || '7', 10);
  if (!isNaN(seed)) this.reset(seed);
  const pose = q.get('pose');
  if (pose) applyPose(this, pose);
};
