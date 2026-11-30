# Ember Hollow — Last Lantern

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/clem60034-dev/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/clem60034-dev/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A complete survival game for the [best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200) on make.fun.

**You are Ash, a lantern-bearer in a dark forest hollow. Your lantern ember burns down, always. Darkness breeds Gloomlings. Gather by day, build a campfire before night, and keep the light alive — survive 3 nights to become the Dawnkeeper.**

## The loop

- **Day (28 s, bright, safe):** chop trees (wood), mine rocks (stone), pick berries (food), pull fiber grass. Hold **E** near a node.
- **Night (24 s, dark, dangerous):** Gloomlings spawn at the dark edge and hunt you. Your lantern radius and your campfire are the only safe ground — they will not enter the light.
- **Meters:** Health, Hunger, Ember (lantern fuel). Ember drains always, faster at night, faster still while sprinting and in rain. Death by health 0, hunger 0, or ember 0 in darkness (cold).
- **Tradeoff:** wood is lantern fuel *and* building material *and* torch fuel — every craft spends future light. Feed wood to the lantern with **Q**.

## Crafting (keys 1–8, or click the craft bar)

1. **Campfire** (4 wood + 2 stone) — big safe light, cooks stew, heals nearby, repels Gloomlings
2. **Torch** (2 wood + 1 fiber) — +40% lantern light for 30 s, scares one Gloomling
3. **Lean-to Shelter** (5 wood + 3 fiber) — hold E inside it at night to sleep through the night: +25 health
4. **Berry Stew** (3 berries, campfire nearby) — +45 hunger, +10 health
5. **Spike Trap** (3 wood + 2 stone) — placed, repels one Gloomling on touch
6. **Bandage** (2 fiber + 1 berry) — +30 health
7. **Stone Axe** (3 wood + 2 stone) — permanent: gather 2× faster
8. **Bright Ember** (4 wood + 2 fiber) — permanent: +15% lantern radius (max 2)

## Threats, weather, progression

- **Gloomlings** (2 on night 1, 4 on night 2, 6 on night 3, faster each day) — one hit −12 health + knockback. Swing the lantern (click) to repel them.
- **Stoneback Gloomling** (night 3 brute) — slow, takes 2 swings, ignores the torch scare.
- **Glowmoths** — passive amber moths at dusk; walk through one for +8 ember.
- **Weather:** rain on day 2 (dimmer light, ember drains +25%), dense fog on night 3 (lantern −25% unless a torch is lit), fireflies at dusk, fog at dawn.
- **Progression:** day counter, score = days × 100 + crafts × 25 + repelled × 10. Survive night 3 → Dawnkeeper win screen. Death → game-over screen with cause, a run timeline, and one tip tied to how you died.

## Controls

WASD / arrows move · Shift sprint · E gather / sleep · Click swings the lantern · Q feeds wood to the lantern · 1–8 craft · P pause · M mute · R restart on end screens

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Vanilla canvas + procedural WebAudio only. No external assets, no network requests, no storage. `?seed=` sets the world seed; `?pose=day|dusk|night|build|dawn` loads a posed scene (used for the screenshots, which are real renders of the game).

## Files

- `game/src/config.js` — all tuning numbers
- `game/src/audio.js` — WebAudio synth (pickup, chop, chime, hiss, thud, night drone, dawn chord)
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — seeded world gen, day/night clock, weather
- `game/src/entities.js` — Player, Gloomling, Glowmoth
- `game/src/crafting.js` — inventory + the 8 recipes
- `game/src/render.js` — terrain, creatures, light/dark, HUD, screens
- `game/src/main.js` — state machine, fixed-step loop, FPS meter, `window.__ember` hooks
- `game/src/shots.js` — posed scenes for screenshots
