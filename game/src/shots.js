// Deterministic screenshot scenes (?shot=cover|menu|critical|over&seed=N).
// Each one stages the real world — same entities, same renderer, same HUD —
// at a composed moment, so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { DIVER, WATERLINE_Y, diveCondition } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, showBanner } from './world.js';

function placePearl(world, x, y, gold) {
  world.pearls.push({
    x, y, vy: 12,
    radius: gold ? 14 : 11,
    gold: !!gold,
    zone: { multiplier: y > 350 ? 3 : y > 190 ? 2 : 1 },
    bob: 0.5,
    born: 0,
    initial: true,
  });
}

function placeShark(world, x, y, name, dir) {
  world.sharks.push({
    x, y, baseY: y,
    dir: dir || -1,
    speed: 110,
    name,
    lunge: 0,
    lungeCooldown: 3,
    bob: 0.4,
  });
}

function placeJelly(world, x, y) {
  world.jellies.push({ x, y, phase: 0.8, radius: 22 });
}

// The cover: dive 3, Twilight zone, mid-action. The diver grabs a gold pearl
// centre-frame, a named shark closes in from the right, a jellyfish drifts
// left, the chest glints on the seabed, HUD complete, combo x4. One frame
// tells the whole game: dive deep, grab pearls, surface before the air runs out.
function stageCover(world) {
  world.screen = SCREEN_PLAY;
  world.score = 2480;
  world.best = 15200;
  world.lives = 3;
  world.dive = 3;
  world.condition = diveCondition(3);
  world.air = 62;
  world.unbanked = 340;
  world.combo = 7;
  world.maxCombo = 9;
  world.maxDepth = 28;
  world.diver.x = 600;
  world.diver.y = 330;
  world.diver.vx = 120;
  world.diver.vy = 40;
  world.diver.facing = 1;
  placePearl(world, 700, 260, true);
  placePearl(world, 520, 210, false);
  placePearl(world, 820, 330, false);
  placePearl(world, 440, 380, false);
  placePearl(world, 900, 200, false);
  placePearl(world, 300, 280, false);
  placePearl(world, 760, 430, false);
  placePearl(world, 1020, 380, true);
  placePearl(world, 640, 490, false);
  placePearl(world, 380, 520, true);
  placeShark(world, 1010, 330, 'Mako', -1);
  placeShark(world, 240, 470, 'Grey', 1);
  placeJelly(world, 300, 420);
  placeJelly(world, 1080, 220);
  showBanner(world, 'DIVE 3 — GOLD TIDE', 'One pearl in four is gold — worth five times a white one.', 999);
  return { screen: SCREEN_PLAY, best: 15200 };
}

// The menu: the title screen over calm water, diver at the surface, pearls
// glinting below, the zone map and the rules in full.
function stageMenu(world) {
  world.screen = SCREEN_TITLE;
  world.best = 15200;
  world.score = 0;
  world.diver.x = 1150;
  world.diver.y = 230;
  placePearl(world, 420, 300, false);
  placePearl(world, 560, 420, true);
  placePearl(world, 760, 360, false);
  placeShark(world, 150, 540, 'Reef', 1);
  placeJelly(world, 1080, 380);
  return { screen: SCREEN_TITLE, best: 15200 };
}

// The critical moment: one life left, air in the red, a shark lunging behind
// the diver as they race for the surface carrying 890 unbanked pearls —
// the reason for the next death is visible on screen.
function stageCritical(world) {
  world.screen = SCREEN_PLAY;
  world.score = 12480;
  world.best = 15200;
  world.lives = 1;
  world.dive = 5;
  world.condition = diveCondition(5);
  world.air = 14;
  world.unbanked = 890;
  world.combo = 12;
  world.maxCombo = 14;
  world.maxDepth = 41;
  world.diver.x = 540;
  world.diver.y = 280;
  world.diver.vx = 180;
  world.diver.vy = -220;
  world.diver.facing = 1;
  placePearl(world, 480, 380, false);
  placePearl(world, 660, 340, true);
  placePearl(world, 760, 430, false);
  placePearl(world, 420, 470, false);
  placePearl(world, 900, 480, false);
  placeShark(world, 800, 320, 'Tiger', -1);
  placeShark(world, 360, 340, 'Mako', 1);
  placeJelly(world, 950, 280);
  showBanner(world, 'LOW AIR — SURFACE NOW', '890 pearls unbanked. The shark is right behind you.', 999);
  return { screen: SCREEN_PLAY, best: 15200 };
}

// Game over: the tide takes the diver on dive 6 with a final score, a best,
// a max depth and the dive log — the screen criterion 1 demands.
function stageOver(world) {
  world.screen = SCREEN_OVER;
  world.score = 12480;
  world.best = 15200;
  world.lives = 0;
  world.dive = 6;
  world.condition = diveCondition(5);
  world.maxDepth = 41;
  world.maxCombo = 14;
  world.pearlsBankedTotal = 87;
  world.diver.x = 200;
  world.diver.y = 480;
  world.diveHistory = [
    { dive: 1, condition: 'CALM WATER', pearls: 14, banked: 1180 },
    { dive: 2, condition: 'SHARK PATROL', pearls: 19, banked: 2240 },
    { dive: 3, condition: 'GOLD TIDE', pearls: 24, banked: 2790 },
    { dive: 4, condition: 'DARK CURRENT', pearls: 17, banked: 3010 },
    { dive: 5, condition: 'THE TRENCH', pearls: 13, banked: 3260 },
  ];
  placePearl(world, 900, 300, false);
  placePearl(world, 1020, 420, true);
  placeShark(world, 980, 380, 'Hammer', -1);
  return { screen: SCREEN_OVER, best: 15200 };
}

export function stageShot(name, world) {
  world.pearls.length = 0;
  world.sharks.length = 0;
  world.jellies.length = 0;
  world.particles.length = 0;
  world.floaters.length = 0;
  world.banner = null;
  if (name === 'menu') return stageMenu(world);
  if (name === 'critical') return stageCritical(world);
  if (name === 'over') return stageOver(world);
  return stageCover(world);
}
