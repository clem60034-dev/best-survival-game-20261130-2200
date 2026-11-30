// Ember Hollow: Last Lantern — posed scenes for screenshots.
// Each pose sets REAL game state (time, inventory, structures, threats) so
// the screenshot is a true render of the game's own code, never a composite.
// NOTE: dusk/dawn last only 2 s and the driver waits 1.5 s after the pose,
// so those poses start at tInPhase 0; dawn is posed as day 2 (dawn after
// night 2 — posing it as day 3 would roll into day 4 and the win screen).
function applyPose(game, name) {
  const p = game.player, w = game.world;
  game.state = 'playing';
  game.input.clearQueues();
  game.gloomlings.length = 0;
  game.moths.length = 0;
  game.particles.length = 0;
  game.floats.length = 0;
  game.poseChop = null;
  game.shelterFramePos = null;
  game.renderer.frameDX = 0; game.renderer.frameDY = 0;
  // Poses run back-to-back in one page (driver): reset per-pose state.
  p.torchT = 0; p.axe = false; p.emberBonus = 0;
  game.crafting.traps.length = 0; game.crafting.axeOwned = false; game.crafting.emberUpgrades = 0;
  for (let i = 0; i < w.nodes.length; i++) w.nodes[i].hits = 0; // no stray ✕ marks
  if (name === 'night') {
    // COVER: night, campfire lit, lantern glow, Gloomlings at the light edge.
    w.day = 2; w.phase = 'night'; w.tInPhase = 8; w.rain = false; w.fogLevel = 0;
    p.x = w.clearing.x; p.y = w.clearing.y;
    p.hp = 78; p.hunger = 64; p.ember = 62;
    game.inv.wood = 6; game.inv.stone = 4; game.inv.berries = 5; game.inv.fiber = 3;
    game.crafting.campfire = { x: p.x + 90, y: p.y - 40 };
    game.crafting.shelter = { x: p.x - 60, y: p.y + 110 };
    game.crafting.shelterFrame = false;
    game.counts.gathered = 24; game.counts.crafted = 3; game.counts.repelled = 2;
    game.moths.push(new Glowmoth(p.x - 190, p.y - 120));
    const g1 = new Gloomling(p.x + 230, p.y - 80, 2);
    const g2 = new Gloomling(p.x - 240, p.y + 60, 2);
    const g3 = new Gloomling(p.x + 150, p.y + 110, 2); // big, close — sells the danger
    g3.big = true;
    game.gloomlings.push(g1, g2, g3);
    game.addFloat(p.x, p.y - 40, '+2 Wood', '#9fe08a', true);
    game.renderer.showMessage('Night 2 — stay in the light!', 3);
  } else if (name === 'day') {
    // Bright day: chopping a tree near the clearing, shelter half-built nearby.
    w.day = 1; w.phase = 'day'; w.tInPhase = 10; w.rain = false; w.fogLevel = 0;
    p.hp = 100; p.hunger = 88; p.ember = 91;
    game.inv.wood = 3; game.inv.stone = 2; game.inv.berries = 2; game.inv.fiber = 1;
    game.counts.gathered = 7; game.counts.crafted = 0; game.counts.repelled = 0;
    const trees = w.liveNodes().filter(function (n) { return n.kind === 'tree'; });
    let tree = trees[0], bestD = 1e18;
    for (let i = 0; i < trees.length; i++) {
      const dx = trees[i].x - 1000, dy = trees[i].y - 650;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; tree = trees[i]; }
    }
    if (tree) {
      // Stand well clear of the trunk so the tree reads past the lantern glow.
      p.x = tree.x - 92; p.y = tree.y + 10;
      p.faceX = 1; p.faceY = 0;
      tree.hits = 1;
      game.addFloat(tree.x, tree.y - 26, '+2 Wood', '#9fe08a', true);
      p.gatherTarget = tree;
      game.poseChop = tree;
    }
    game.crafting.shelterFrame = true; // unfinished lean-to by the clearing
    game.crafting.campfire = null;
    game.crafting.shelter = null;
    if (tree) game.shelterFramePos = { x: tree.x + 75, y: tree.y + 55 }; // frame beside the worker
    game.renderer.showMessage('Day 1 — gather wood & stone!', 3);
  } else if (name === 'build') {
    // Dusk at the pond: torch lit, campfire just built, Glowmoth near, rain.
    // Framed with the player left-of-center so the sheet reads differently.
    w.day = 2; w.phase = 'dusk'; w.tInPhase = 0; w.rain = true; w.fogLevel = 0.1;
    game.renderer.frameDX = 213;
    p.x = 1700; p.y = 1000;
    p.hp = 86; p.hunger = 52; p.ember = 74;
    p.torchT = 25; // torch lit: visibly wider light
    game.inv.wood = 9; game.inv.stone = 6; game.inv.berries = 4; game.inv.fiber = 5;
    game.crafting.campfire = { x: p.x + 80, y: p.y - 30 };
    game.crafting.shelter = null;
    game.crafting.shelterFrame = false;
    game.crafting.traps.push({ x: p.x - 60, y: p.y + 60 }); // placed spike trap, on land by the fire
    game.counts.gathered = 31; game.counts.crafted = 4; game.counts.repelled = 1;
    game.moths.push(new Glowmoth(p.x - 150, p.y - 90));
    game.addFloat(p.x + 80, p.y - 70, 'Campfire!', '#ffd97a', true);
    game.renderer.showMessage('Dusk — craft before dark! Rain on day 2.', 3);
  } else if (name === 'dawn') {
    // Foggy dawn in the deep woods (not the clearing): shelter + campfire +
    // stew, fireflies fading. Framed with the player right-of-center.
    // NOTE: day stays 2 (dawn after night 2) — the banner carries no day
    // number, so it cannot contradict the DAY counter.
    w.day = 2; w.phase = 'dawn'; w.tInPhase = 0; w.rain = false; w.fogLevel = 0.7;
    game.renderer.frameDX = -213;
    p.x = 950; p.y = 600;
    p.hp = 92; p.hunger = 70; p.ember = 58;
    game.inv.wood = 5; game.inv.stone = 3; game.inv.berries = 6; game.inv.fiber = 4;
    game.crafting.campfire = { x: p.x + 90, y: p.y - 40 };
    game.crafting.shelter = { x: p.x - 150, y: p.y + 70 };
    game.crafting.shelterFrame = false;
    game.counts.gathered = 42; game.counts.crafted = 6; game.counts.repelled = 5;
    game.moths.push(new Glowmoth(p.x + 200, p.y + 100));
    // Fireflies clustered where the camera looks, so the misty dawn reads.
    game.world.fireflies = [
      { x: p.x - 260, y: p.y - 160, p: 0.5, s: 1 },
      { x: p.x - 120, y: p.y - 220, p: 2.0, s: 1 },
      { x: p.x + 60, y: p.y - 190, p: 3.5, s: 1 },
      { x: p.x + 260, y: p.y - 60, p: 1.0, s: 1 },
      { x: p.x - 300, y: p.y + 120, p: 4.5, s: 1 },
      { x: p.x + 300, y: p.y + 180, p: 5.5, s: 1 },
    ];
    game.addFloat(p.x + 90, p.y - 70, 'Berry Stew +45', '#9fe08a', true);
    game.renderer.showMessage('Dawn — you survived the night!', 3);
  }
  game.score = game.scoreNow();
  game.best = game.score; // posed scenes are not a fresh run: Best must match Score
  game.renderer.updateCamera(p, false);
  game.renderer.draw(game);
}
