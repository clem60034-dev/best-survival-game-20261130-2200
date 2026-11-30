// Ember Hollow: Last Lantern — every tuning number in one place.
// Day/night lengths are SHORTER than the first draft (60s/45s): a full
// day+night cycle must fit inside the 60-second bot run, so one cycle is
// 28+2+24+2 = 56s. Win = surviving night 3, i.e. dawn of day 4 (~3 min).
const CONFIG = {
  WORLD_W: 2400, WORLD_H: 1600,
  VIEW_W: 1280, VIEW_H: 720,
  PLAYER_SPEED: 230, PLAYER_SPRINT: 340, PLAYER_R: 16,
  DAY_LEN: 28, DUSK_LEN: 2, NIGHT_LEN: 24, DAWN_LEN: 2,
  HUNGER_DAY: 0.55, HUNGER_NIGHT: 0.8,
  EMBER_DAY: 0.7, EMBER_NIGHT: 1.4, EMBER_RAIN: 0.25, EMBER_SPRINT_MULT: 1.6,
  EMBER_FEED_WOOD: 18,           // +ember per wood fed to the lantern (key Q)
  LANTERN_R: 170, TORCH_MULT: 1.4, TORCH_LEN: 30, CAMPFIRE_R: 260,
  GLOOM_SPEED: 150, GLOOM_SPEED_PER_DAY: 12, GLOOM_HIT: 12,
  GLOOM_KNOCK: 120, GLOOM_ATTACK_CD: 1.2,
  SPAWN_PER_NIGHT: [0, 2, 4, 6],  // index by day: night 1 -> 2, night 2 -> 4, night 3 -> 6
  NODE_COUNTS: { tree: 26, rock: 12, bush: 14, grass: 18 },
  GATHER_TIME: 0.45, GATHER_HITS: 3,
  GATHER_YIELD: { tree: { wood: 2 }, rock: { stone: 2 }, bush: { berries: 2 }, grass: { fiber: 1 } },
  GATHER_RANGE: 70,
  SWING_RANGE: 190, SWING_CD: 0.6,
  CAMPFIRE_HEAL: 2.5,             // hp/s while standing in campfire light
  SLEEP_HEAL: 25, SLEEP_HUNGER: 10,
  STEW_HUNGER: 45, STEW_HEAL: 10, STEW_RANGE: 200,
  BANDAGE_HEAL: 30, AXE_MULT: 2, EMBER_BONUS: 0.15, EMBER_BONUS_MAX: 2,
  MOTH_EMBER: 8, MOTH_R: 26,
  TRAP_MAX: 3,
  WIN_DAY: 4,                     // dawn of day 4 = Dawnkeeper win
  SCORE_DAY: 100, SCORE_CRAFT: 25, SCORE_REPEL: 10,
};
