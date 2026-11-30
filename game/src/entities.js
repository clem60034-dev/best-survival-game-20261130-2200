// Ember Hollow: Last Lantern — the actors: Ash the lantern-bearer,
// Gloomlings (shadow hunters), Glowmoths (passive ember gifts), spike traps.
function Player(x, y) {
  this.x = x; this.y = y; this.r = CONFIG.PLAYER_R;
  this.hp = 100; this.hunger = 100; this.ember = 100;
  this.faceX = 0; this.faceY = 1;
  this.swingCd = 0; this.swingAnim = 0;
  this.torchT = 0; this.axe = false; this.emberBonus = 0;
  this.stepT = 0; this.moving = false; this.sprinting = false;
  this.gatherTarget = null; this.gatherT = 0;
  this.hurtFlash = 0; this.dead = false; this.deathCause = '';
}
Player.prototype.lanternRadius = function (fogPenalty) {
  let r = CONFIG.LANTERN_R * (1 + this.emberBonus * CONFIG.EMBER_BONUS);
  if (this.torchT > 0) r *= CONFIG.TORCH_MULT;
  if (fogPenalty) r *= 0.75;
  return r;
};
Player.prototype.move = function (vx, vy, dt, sprinting) {
  const sp = sprinting ? CONFIG.PLAYER_SPRINT : CONFIG.PLAYER_SPEED;
  this.x = Math.max(24, Math.min(CONFIG.WORLD_W - 24, this.x + vx * sp * dt));
  this.y = Math.max(24, Math.min(CONFIG.WORLD_H - 24, this.y + vy * sp * dt));
  if (vx || vy) { this.faceX = vx; this.faceY = vy; this.moving = true; }
  else this.moving = false;
  this.sprinting = sprinting && this.moving;
};
Player.prototype.feedEmber = function () { return this.ember; };

function Gloomling(x, y, day) {
  this.x = x; this.y = y; this.r = 20;
  this.day = day;
  this.speed = CONFIG.GLOOM_SPEED + CONFIG.GLOOM_SPEED_PER_DAY * day;
  this.attackCd = 0;
  this.wob = Math.random() * 6.28;
  this.brute = false;      // Stoneback brute: slow, takes 2 swings, ignores torch scare
  this.swingsTaken = 0;
  this.eyeBlink = Math.random() * 2;
}
Gloomling.prototype.update = function (dt, px, py, lightR, campfire, traps, onHit) {
  this.wob += dt * 3; this.eyeBlink += dt;
  const dx = px - this.x, dy = py - this.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  // Gloomlings will not enter light: they circle the edge of the lantern/campfire.
  let tx = px, ty = py;
  const inLantern = d < lightR;
  let inFire = false;
  if (campfire) {
    const fdx = this.x - campfire.x, fdy = this.y - campfire.y;
    inFire = (fdx * fdx + fdy * fdy) < CONFIG.CAMPFIRE_R * CONFIG.CAMPFIRE_R;
  }
  if (inLantern || inFire) {
    // Skirt the light edge instead of charging in.
    const pxn = this.x + Math.cos(this.wob) * 30, pyn = this.y + Math.sin(this.wob) * 30;
    tx = pxn; ty = pyn;
  }
  const mdx = tx - this.x, mdy = ty - this.y;
  const md = Math.sqrt(mdx * mdx + mdy * mdy) || 1;
  const sp = this.brute ? this.speed * 0.55 : this.speed;
  this.x += (mdx / md) * sp * dt;
  this.y += (mdy / md) * sp * dt;
  this.x = Math.max(20, Math.min(CONFIG.WORLD_W - 20, this.x));
  this.y = Math.max(20, Math.min(CONFIG.WORLD_H - 20, this.y));
  // Spike trap: one touch repels it and consumes the trap.
  for (let i = 0; i < traps.length; i++) {
    const t = traps[i];
    const tdx = this.x - t.x, tdy = this.y - t.y;
    if (tdx * tdx + tdy * tdy < 34 * 34) { traps.splice(i, 1); return 'trapped'; }
  }
  this.attackCd -= dt;
  if (d < this.r + 18 && this.attackCd <= 0) {
    this.attackCd = CONFIG.GLOOM_ATTACK_CD;
    if (onHit) onHit(this);
    return 'hit';
  }
  return 'hunt';
}

function Glowmoth(x, y) {
  this.x = x; this.y = y; this.r = CONFIG.MOTH_R;
  this.p = Math.random() * 6.28; this.caught = false;
}
Glowmoth.prototype.update = function (dt) {
  this.p += dt * 1.2;
  this.x += Math.sin(this.p) * 18 * dt;
  this.y += Math.cos(this.p * 0.8) * 14 * dt;
  this.x = Math.max(30, Math.min(CONFIG.WORLD_W - 30, this.x));
  this.y = Math.max(30, Math.min(CONFIG.WORLD_H - 30, this.y));
};
