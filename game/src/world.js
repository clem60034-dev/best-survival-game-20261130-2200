// Ember Hollow: Last Lantern — the forest hollow: seeded world gen, nodes,
// day/night clock and weather. One job: know where things are and what time it is.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function World(seed) {
  this.seed = seed || 7;
  this.rng = mulberry32(this.seed);
  this.nodes = [];       // {id, kind, x, y, hits, maxHits, depleted}
  this.pond = { x: 1850, y: 1150, r: 170 };
  this.clearing = { x: 1200, y: 800, r: 210 }; // spawn clearing, campfire home
  this.day = 1;
  this.phase = 'day';    // day | dusk | night | dawn
  this.tInPhase = 0;
  this.rain = false; this.fog = false; this.fogLevel = 0;
  this.fireflies = [];
  this.nextNodeId = 1;
  this.generate();
  this.spawnFireflies();
}
World.prototype.rand = function (a, b) { return a + this.rng() * (b - a); };
World.prototype.generate = function () {
  const kinds = ['tree', 'rock', 'bush', 'grass'];
  for (let k = 0; k < kinds.length; k++) {
    const kind = kinds[k], count = CONFIG.NODE_COUNTS[kind];
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, ok = false, tries = 0;
      while (!ok && tries < 40) {
        tries++;
        x = this.rand(90, CONFIG.WORLD_W - 90);
        y = this.rand(90, CONFIG.WORLD_H - 90);
        ok = true;
        const dx = x - this.pond.x, dy = y - this.pond.y;
        if (dx * dx + dy * dy < (this.pond.r + 70) * (this.pond.r + 70)) ok = false;
        const cx = x - this.clearing.x, cy = y - this.clearing.y;
        if (cx * cx + cy * cy < 170 * 170) ok = false;
        if (ok) for (let j = 0; j < this.nodes.length; j++) {
          const n = this.nodes[j], ddx = n.x - x, ddy = n.y - y;
          if (ddx * ddx + ddy * ddy < 90 * 90) { ok = false; break; }
        }
      }
      this.nodes.push({ id: this.nextNodeId++, kind: kind, x: x, y: y, hits: 0, maxHits: CONFIG.GATHER_HITS, depleted: false, sway: this.rand(0, 6.28) });
    }
  }
};
World.prototype.spawnFireflies = function () {
  this.fireflies = [];
  for (let i = 0; i < 26; i++) {
    this.fireflies.push({ x: this.rand(100, CONFIG.WORLD_W - 100), y: this.rand(100, CONFIG.WORLD_H - 100), p: this.rand(0, 6.28), s: this.rand(0.5, 1.4) });
  }
};
World.prototype.phaseLen = function (phase) {
  if (phase === 'day') return CONFIG.DAY_LEN;
  if (phase === 'dusk') return CONFIG.DUSK_LEN;
  if (phase === 'night') return CONFIG.NIGHT_LEN;
  return CONFIG.DAWN_LEN;
};
World.prototype.isDark = function () { return this.phase === 'night' || this.phase === 'dusk'; };
World.prototype.darkness = function () {
  // 0 = full daylight, 1 = full night
  if (this.phase === 'day') return 0;
  if (this.phase === 'night') return 1;
  if (this.phase === 'dusk') return this.tInPhase / CONFIG.DUSK_LEN;
  return 1 - (this.tInPhase / CONFIG.DAWN_LEN);
};
World.prototype.update = function (dt, events) {
  this.tInPhase += dt;
  const len = this.phaseLen(this.phase);
  if (this.tInPhase >= len) {
    this.tInPhase = 0;
    if (this.phase === 'day') { this.phase = 'dusk'; }
    else if (this.phase === 'dusk') { this.phase = 'night'; if (events) events.onNight(this.day); }
    else if (this.phase === 'night') { this.phase = 'dawn'; if (events) events.onDawn(this.day); }
    else {
      this.phase = 'day'; this.day++;
      this.respawnNodes();
      if (events) events.onDay(this.day);
    }
  }
  // Weather: rain on day 2, but never at dawn (the rain front passes by
  // dawn — the dawn shot is fog + fading fireflies, not rain). Dense fog on
  // night 3, lighter fog every dawn.
  this.rain = (this.day === 2 && this.phase !== 'dawn');
  const wantFog = (this.day === 3 && this.phase === 'night') || this.phase === 'dawn';
  const target = wantFog ? (this.day === 3 && this.phase === 'night' ? 1 : 0.65) : 0;
  this.fogLevel += (target - this.fogLevel) * Math.min(1, dt * 0.8);
  this.fog = this.fogLevel > 0.05;
  for (let i = 0; i < this.fireflies.length; i++) {
    const f = this.fireflies[i];
    f.p += dt * f.s;
    f.x += Math.sin(f.p * 0.7) * 12 * dt;
    f.y += Math.cos(f.p * 0.9) * 10 * dt;
  }
};
World.prototype.respawnNodes = function () {
  // Dawn: depleted nodes come back, shuffled to new spots in the same region.
  for (let i = 0; i < this.nodes.length; i++) {
    const n = this.nodes[i];
    if (!n.depleted) continue;
    n.depleted = false; n.hits = 0;
    n.x = Math.max(90, Math.min(CONFIG.WORLD_W - 90, n.x + this.rand(-260, 260)));
    n.y = Math.max(90, Math.min(CONFIG.WORLD_H - 90, n.y + this.rand(-260, 260)));
  }
};
World.prototype.liveNodes = function () {
  const out = [];
  for (let i = 0; i < this.nodes.length; i++) if (!this.nodes[i].depleted) out.push(this.nodes[i]);
  return out;
};
World.prototype.clockFraction = function () {
  // 0..1 across the whole cycle, for the sun/moon arc in the HUD.
  const total = CONFIG.DAY_LEN + CONFIG.DUSK_LEN + CONFIG.NIGHT_LEN + CONFIG.DAWN_LEN;
  let t = this.tInPhase;
  if (this.phase === 'dusk') t += CONFIG.DAY_LEN;
  else if (this.phase === 'night') t += CONFIG.DAY_LEN + CONFIG.DUSK_LEN;
  else if (this.phase === 'dawn') t += CONFIG.DAY_LEN + CONFIG.DUSK_LEN + CONFIG.NIGHT_LEN;
  return t / total;
};
