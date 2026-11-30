// Ember Hollow: Last Lantern — inventory + the 8 recipes.
// Every craft spends wood, the same wood that feeds the lantern: light is the budget.
function Inventory() {
  this.wood = 0; this.stone = 0; this.berries = 0; this.fiber = 0;
}
Inventory.prototype.add = function (kind, n) { this[kind] = (this[kind] || 0) + n; };
Inventory.prototype.canPay = function (cost) {
  for (const k in cost) if ((this[k] || 0) < cost[k]) return false;
  return true;
};
Inventory.prototype.pay = function (cost) {
  if (!this.canPay(cost)) return false;
  for (const k in cost) this[k] -= cost[k];
  return true;
};

const RECIPES = [
  { id: 1, key: 'Digit1', name: 'Campfire', icon: '🔥', cost: { wood: 4, stone: 2 },
    desc: 'Safe light, cooks stew, heals nearby, repels Gloomlings' },
  { id: 2, key: 'Digit2', name: 'Torch', icon: '🕯️', cost: { wood: 2, fiber: 1 },
    desc: '+40% lantern light for 30s, scares one Gloomling' },
  { id: 3, key: 'Digit3', name: 'Lean-to Shelter', short: 'Shelter', icon: '⛺', cost: { wood: 5, fiber: 3 },
    desc: 'Sleep through the night inside it (hold E at night): +25 health' },
  { id: 4, key: 'Digit4', name: 'Berry Stew', icon: '🍲', cost: { berries: 3 },
    desc: '+45 hunger, +10 health — needs a campfire nearby', needsFire: true },
  { id: 5, key: 'Digit5', name: 'Spike Trap', icon: '🪤', cost: { wood: 3, stone: 2 },
    desc: 'Placed trap: repels one Gloomling on touch' },
  { id: 6, key: 'Digit6', name: 'Bandage', icon: '🩹', cost: { fiber: 2, berries: 1 },
    desc: '+30 health, right now' },
  { id: 7, key: 'Digit7', name: 'Stone Axe', icon: '🪓', cost: { wood: 3, stone: 2 },
    desc: 'Permanent: gather 2× faster' },
  { id: 8, key: 'Digit8', name: 'Bright Ember', short: 'Ember', icon: '✨', cost: { wood: 4, fiber: 2 },
    desc: 'Permanent: +15% lantern radius (max 2)' },
];

// Crafting state that lives on the game: placed structures, not inventory.
function Crafting() {
  this.campfire = null;   // {x, y}
  this.shelter = null;    // {x, y}
  this.shelterFrame = false; // unfinished shelter (pose only)
  this.traps = [];        // [{x, y}]
  this.axeOwned = false;
  this.emberUpgrades = 0;
}
Crafting.prototype.tryCraft = function (id, game) {
  // game: {inv, player, world, audio, floats, counts, craftedFlags...}
  const r = RECIPES[id - 1];
  if (!r) return { ok: false, why: 'no recipe' };
  if (r.id === 7 && this.axeOwned) return { ok: false, why: 'Stone Axe already owned' };
  if (r.id === 8 && this.emberUpgrades >= CONFIG.EMBER_BONUS_MAX) return { ok: false, why: 'Bright Ember maxed' };
  if (r.id === 5 && this.traps.length >= CONFIG.TRAP_MAX) return { ok: false, why: 'Too many traps' };
  if (r.needsFire) {
    if (!this.campfire) return { ok: false, why: 'Berry Stew needs a campfire nearby' };
    const dx = game.player.x - this.campfire.x, dy = game.player.y - this.campfire.y;
    if (dx * dx + dy * dy > CONFIG.STEW_RANGE * CONFIG.STEW_RANGE) return { ok: false, why: 'Berry Stew needs a campfire nearby' };
  }
  if (!game.inv.canPay(r.cost)) return { ok: false, why: 'Not enough resources' };
  game.inv.pay(r.cost);
  const p = game.player;
  if (r.id === 1) {
    // One campfire at a time: building a second moves it.
    this.campfire = { x: p.x + p.faceX * 46, y: p.y + p.faceY * 46 };
  } else if (r.id === 2) {
    p.torchT = CONFIG.TORCH_LEN;
    // Scare the nearest Gloomling inside the light.
    game.scareNearestGloomling();
  } else if (r.id === 3) {
    this.shelter = { x: p.x + p.faceX * 60, y: p.y + p.faceY * 60 };
    this.shelterFrame = false;
  } else if (r.id === 4) {
    p.hunger = Math.min(100, p.hunger + CONFIG.STEW_HUNGER);
    p.hp = Math.min(100, p.hp + CONFIG.STEW_HEAL);
    if (game.audio) game.audio.bubble();
  } else if (r.id === 5) {
    this.traps.push({ x: p.x + p.faceX * 40, y: p.y + p.faceY * 40 });
  } else if (r.id === 6) {
    p.hp = Math.min(100, p.hp + CONFIG.BANDAGE_HEAL);
  } else if (r.id === 7) {
    this.axeOwned = true; p.axe = true;
  } else if (r.id === 8) {
    this.emberUpgrades++; p.emberBonus = this.emberUpgrades;
  }
  game.counts.crafted++;
  if (game.audio) game.audio.chime();
  game.addFloat(p.x, p.y - 30, r.name + '!', '#ffd97a');
  return { ok: true, recipe: r };
};
