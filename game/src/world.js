// PEARL PLUNGE — the game world: state, physics, spawning, collisions,
// scoring. Pure logic: no DOM, no canvas, no audio here, so a Node test can
// import this file and play the game with an autopilot. The renderer only
// reads this state; main.js wires input, sound and the loop around it.

import {
  AIR, CHEST, COLORS, DIVER, DIVES, JELLY, LIVES, PEARL, SEABED_Y,
  SHARK, SHARK_NAMES, WATERLINE_Y, ZONES, comboMultiplier, depthAt,
  diveCondition, zoneAt,
} from './config.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function createWorld(seed) {
  const rng = makeRandom(seed || 1);
  const world = {
    seed: seed || 1,
    rng,
    screen: SCREEN_TITLE,
    time: 0,
    score: 0, // banked pearls only — the number that counts
    best: 0,
    lives: LIVES,
    dive: 1,
    air: AIR.max,
    unbanked: 0, // pearls carried right now; lost if you die before surfacing
    combo: 0,
    maxCombo: 0,
    maxDepth: 0,
    pearlsBankedTotal: 0,
    diveBanked: 0, // score banked during this dive
    divePearls: 0, // pearls collected during this dive
    diveMaxDepth: 0, // deepest point of this dive (advancing needs a real dive)
    condition: diveCondition(1),
    diver: {
      x: DIVER.startX, y: DIVER.startY, vx: 0, vy: 0,
      facing: 1, dashTime: 0, dashCooldown: 0,
      invuln: 0, stun: 0, bubbleTimer: 0,
    },
    pearls: [],
    sharks: [],
    jellies: [],
    chest: null,
    particles: [],
    floaters: [],
    banner: null,
    pearlTimer: 0,
    diveHistory: [],
    deaths: [],
    paused: false,
    wasUnderwater: false,
    heartbeatTimer: 0,
  };
  resetDive(world);
  return world;
}

export function showBanner(world, title, sub, seconds) {
  world.banner = { title, sub: sub || '', until: world.time + (seconds || 3) };
}

export function startGame(world) {
  world.screen = SCREEN_PLAY;
  world.score = 0;
  world.lives = LIVES;
  world.dive = 1;
  world.unbanked = 0;
  world.combo = 0;
  world.maxCombo = 0;
  world.maxDepth = 0;
  world.pearlsBankedTotal = 0;
  world.diveHistory = [];
  world.deaths = [];
  resetDive(world);
  showBanner(world, 'DIVE 1 — CALM WATER', 'Dive deep. Bank pearls. Surface alive.', 3.5);
}

// Set up one dive: fresh entities for its named condition, diver at the
// surface with a full tank, one sunken chest on the seabed. keepPosition
// keeps the diver where they surfaced (a banked dive flows into the next);
// a death respawns them at the centre of the surface.
export function resetDive(world, keepPosition) {
  const c = diveCondition(world.dive);
  world.condition = c;
  world.pearls.length = 0;
  world.sharks.length = 0;
  world.jellies.length = 0;
  world.particles.length = 0;
  world.floaters.length = 0;
  world.pearlTimer = 0.4;
  world.diveBanked = 0;
  world.divePearls = 0;
  world.diveMaxDepth = 0;
  world.air = AIR.max;
  const d = world.diver;
  if (!keepPosition) {
    d.x = DIVER.startX;
    d.y = DIVER.startY;
  }
  d.vx = 0;
  d.vy = 0;
  d.facing = 1;
  d.dashTime = 0;
  d.dashCooldown = 0;
  d.invuln = Math.max(d.invuln, 2); // grace window at the start of every dive
  d.stun = 0;
  world.chest = {
    x: world.rng.range(220, 1060),
    y: SEABED_Y - 26,
    opened: false,
    bob: 0,
  };
  for (let i = 0; i < c.sharks; i++) spawnShark(world, i);
  for (let i = 0; i < c.jellies; i++) spawnJelly(world, i);
  // Seed the water with a few pearls so the first seconds already pay.
  for (let i = 0; i < 5; i++) spawnPearl(world, true);
}

function spawnShark(world, index) {
  const c = world.condition;
  const dir = world.rng.chance(0.5) ? 1 : -1;
  world.sharks.push({
    x: dir === 1 ? world.rng.range(60, 300) : world.rng.range(980, 1220),
    y: world.rng.range(260, 620),
    baseY: 0,
    dir,
    speed: (SHARK.baseSpeed + SHARK.speedPerDive * (world.dive - 1)) * (c.sharkSpeed || 1),
    name: SHARK_NAMES[(world.dive + index) % SHARK_NAMES.length],
    lunge: 0,
    lungeCooldown: world.rng.range(1, 3),
    bob: world.rng.range(0, Math.PI * 2),
  });
  const s = world.sharks[world.sharks.length - 1];
  s.baseY = s.y;
}

function spawnJelly(world, index) {
  world.jellies.push({
    x: world.rng.range(120, 1160),
    y: world.rng.range(160, 620),
    phase: world.rng.range(0, Math.PI * 2),
    radius: JELLY.radius,
  });
}

function spawnPearl(world, initial) {
  if (world.pearls.length >= PEARL.maxAlive) return;
  const c = world.condition;
  // Bias the spawn deep: the good pearls are the risky ones.
  const y = 120 + Math.pow(world.rng.next(), 0.7) * 540;
  const depth = depthAt(y);
  const gold = world.rng.chance(c.goldChance || PEARL.goldChance);
  world.pearls.push({
    x: world.rng.range(60, 1220),
    y,
    vy: PEARL.sinkSpeed,
    radius: gold ? PEARL.goldRadius : PEARL.radius,
    gold,
    zone: zoneAt(depth),
    bob: world.rng.range(0, Math.PI * 2),
    born: world.time,
    initial: !!initial,
  });
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffffff', life: 1.4, age: 0 });
}

function burst(world, x, y, color, count) {
  for (let i = 0; i < (count || 10); i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const sp = world.rng.range(40, 180);
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: world.rng.range(0.3, 0.8), age: 0, color, size: world.rng.range(2, 5),
    });
  }
}

function bubble(world, x, y) {
  world.particles.push({
    x, y, vx: world.rng.range(-8, 8), vy: world.rng.range(-70, -40),
    life: world.rng.range(0.8, 1.6), age: 0, color: 'rgba(190, 230, 245, 0.7)',
    size: world.rng.range(2, 5), bubble: true,
  });
}

function pearlValue(world, pearl) {
  const zoneMult = pearl.zone.multiplier;
  const goldMult = pearl.gold ? PEARL.goldMultiplier : 1;
  return PEARL.baseValue * zoneMult * goldMult * comboMultiplier(world.combo);
}

function collectPearl(world, pearl, sfx) {
  const value = pearlValue(world, pearl);
  world.unbanked += value;
  world.combo += 1;
  world.maxCombo = Math.max(world.maxCombo, world.combo);
  world.divePearls += 1;
  const label = pearl.gold ? `GOLD +${value}` : `+${value}`;
  addFloater(world, pearl.x, pearl.y - 18, label, pearl.gold ? COLORS.gold : '#ffffff');
  burst(world, pearl.x, pearl.y, pearl.gold ? COLORS.gold : COLORS.pearl, pearl.gold ? 16 : 8);
  if (sfx) {
    if (pearl.gold) sfx.playGold();
    else sfx.playPearl(world.combo);
  }
}

function openChest(world, sfx) {
  const chest = world.chest;
  if (!chest || chest.opened) return;
  chest.opened = true;
  const value = CHEST.baseValue * world.dive * (world.condition.chestValue || 1);
  world.unbanked += value;
  world.air = Math.min(AIR.max, world.air + 30);
  addFloater(world, chest.x, chest.y - 40, `SUNKEN CHEST +${value}`, COLORS.gold);
  burst(world, chest.x, chest.y - 10, COLORS.gold, 26);
  if (sfx) sfx.playChest();
}

function closeDive(world) {
  world.diveHistory.push({
    dive: world.dive,
    condition: world.condition.name,
    pearls: world.divePearls,
    banked: world.diveBanked,
    maxDepth: world.diveMaxDepth,
  });
}

function bankPearls(world, sfx) {
  if (world.unbanked <= 0) return;
  const amount = world.unbanked;
  world.score += amount;
  world.diveBanked += amount;
  world.pearlsBankedTotal += world.divePearls;
  addFloater(world, world.diver.x, WATERLINE_Y + 46, `BANKED +${amount}`, COLORS.good);
  world.unbanked = 0;
  world.combo = 0;
  if (sfx) sfx.playBank();
  // Surfacing from a real dive — a haul of 100+ AND a depth of 20 m or more
  // — closes the dive and opens the next one with a new named condition.
  // A shallow dip that banks almost nothing stays on the same dive, so the
  // campaign only escalates when the player actually goes deep.
  if (amount >= 100 && world.diveMaxDepth >= 20) {
    closeDive(world);
    world.dive += 1;
    resetDive(world, true);
    showBanner(world, `DIVE ${world.dive} — ${world.condition.name}`, world.condition.hint, 3.5);
  }
}

// A death ends the dive: the unbanked pearls sink with you.
function loseLife(world, reason, sfx) {
  world.lives -= 1;
  world.deaths.push({ dive: world.dive, reason, depth: depthAt(world.diver.y) });
  closeDive(world);
  world.unbanked = 0;
  world.combo = 0;
  burst(world, world.diver.x, world.diver.y, COLORS.danger, 30);
  if (sfx) sfx.playSting();
  if (world.lives <= 0) {
    world.screen = SCREEN_OVER;
    world.banner = null;
    return;
  }
  world.dive += 1;
  world.diver.invuln = 3;
  resetDive(world);
  showBanner(world, `DIVE ${world.dive} — ${world.condition.name}`, world.condition.hint, 3.5);
}

function stepDiver(world, input, dt, sfx) {
  const d = world.diver;
  if (d.stun > 0) d.stun -= dt;
  if (d.invuln > 0) d.invuln -= dt;
  if (d.dashCooldown > 0) d.dashCooldown -= dt;

  const dir = input.swimDirection();
  const mouse = input.mouse;
  let mx = 0;
  let my = 0;
  let active = dir.active;
  if (active) {
    mx = dir.x;
    my = dir.y;
  } else if (mouse.down && mouse.inside) {
    const dx = mouse.x - d.x;
    const dy = mouse.y - d.y;
    const len = Math.hypot(dx, dy);
    if (len > 24) {
      mx = dx / len;
      my = dy / len;
      active = true;
    }
  }

  if (d.stun <= 0 && active) {
    d.vx += mx * DIVER.accel * dt;
    d.vy += my * DIVER.accel * dt;
  }
  // Buoyancy: an idle diver drifts gently back toward the light.
  if (!active && d.y > WATERLINE_Y + 10) d.vy -= DIVER.buoyancy * dt;
  // The current pushes sideways, harder the deeper you are.
  const current = world.condition.current || 0;
  const depthPull = Math.min(1, Math.max(0, (d.y - WATERLINE_Y) / 500));
  d.vx += current * 120 * depthPull * Math.sin(world.time * 0.5 + d.y * 0.012) * dt;

  if (d.stun <= 0 && input.dashHeld() && d.dashCooldown <= 0 && (active || Math.abs(d.vx) > 20)) {
    const dx = active ? mx : Math.sign(d.vx) || 1;
    const dy = active ? my : 0;
    const len = Math.hypot(dx, dy) || 1;
    d.vx = (dx / len) * DIVER.dashSpeed;
    d.vy = (dy / len) * DIVER.dashSpeed;
    d.dashTime = DIVER.dashTime;
    d.dashCooldown = DIVER.dashCooldown;
    world.air = Math.max(0, world.air - DIVER.dashAirCost);
    burst(world, d.x, d.y, 'rgba(190, 230, 245, 0.8)', 8);
  }
  if (d.dashTime > 0) d.dashTime -= dt;

  // Drag, then clamp speed.
  const drag = Math.max(0, 1 - 2.4 * dt);
  d.vx *= drag;
  d.vy *= drag;
  const speed = Math.hypot(d.vx, d.vy);
  const cap = d.dashTime > 0 ? DIVER.dashSpeed : DIVER.maxSpeed;
  if (speed > cap) {
    d.vx = (d.vx / speed) * cap;
    d.vy = (d.vy / speed) * cap;
  }
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.x = Math.max(30, Math.min(1250, d.x));
  d.y = Math.max(WATERLINE_Y - 6, Math.min(SEABED_Y - 24, d.y));
  if (Math.abs(d.vx) > 12) d.facing = d.vx > 0 ? 1 : -1;

  // Diver bubbles while moving underwater.
  d.bubbleTimer -= dt;
  if (d.bubbleTimer <= 0 && d.y > WATERLINE_Y + 20 && speed > 40) {
    bubble(world, d.x - d.facing * 8, d.y - 18);
    d.bubbleTimer = 0.28;
  }

  // Surface: refill the tank, bank the pearls, catch a breath.
  const atSurface = d.y <= WATERLINE_Y + 8;
  if (atSurface) {
    if (world.wasUnderwater) {
      if (sfx) sfx.playSplash();
      burst(world, d.x, WATERLINE_Y, 'rgba(255,255,255,0.8)', 10);
    }
    world.air = AIR.max;
    bankPearls(world, sfx);
  }
  world.wasUnderwater = !atSurface;

  // Air drains faster the deeper you are.
  if (!atSurface) {
    const zone = zoneAt(depthAt(d.y));
    const drain = zone.airDrain * (world.condition.airDrain || 1);
    world.air -= drain * dt;
    if (world.air <= 0) {
      world.air = 0;
      loseLife(world, 'drowned', sfx);
    }
  }

  // New max depth pays a little into the unbanked pile: depth is risk too.
  const depth = depthAt(d.y);
  world.diveMaxDepth = Math.max(world.diveMaxDepth, depth);
  if (depth > world.maxDepth) {
    const gained = (depth - world.maxDepth) * 5;
    world.maxDepth = depth;
    world.unbanked += gained;
    if (depth % 10 === 0) {
      addFloater(world, d.x, d.y - 40, `NEW MAX DEPTH ${depth}m`, COLORS.hudDim);
    }
  }
}

function stepPearls(world, dt) {
  world.pearlTimer -= dt;
  if (world.pearlTimer <= 0) {
    spawnPearl(world, false);
    world.pearlTimer = PEARL.spawnEvery;
  }
  for (const p of world.pearls) {
    p.y += p.vy * dt;
    p.bob += dt * 2;
    if (p.y > SEABED_Y - 14) p.y = SEABED_Y - 14;
  }
  const d = world.diver;
  for (let i = world.pearls.length - 1; i >= 0; i--) {
    const p = world.pearls[i];
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    if (dx * dx + dy * dy < (p.radius + DIVER.radius) * (p.radius + DIVER.radius)) {
      world.pearls.splice(i, 1);
      return { collected: p };
    }
  }
  return null;
}

function stepSharks(world, dt, sfx) {
  const d = world.diver;
  for (const s of world.sharks) {
    s.bob += dt * 2;
    if (s.lungeCooldown > 0) s.lungeCooldown -= dt;
    const dx = d.x - s.x;
    const dy = d.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (s.lunge > 0) {
      s.lunge -= dt;
      s.x += (dx / (dist || 1)) * s.speed * SHARK.lungeSpeed * dt;
      s.y += (dy / (dist || 1)) * s.speed * SHARK.lungeSpeed * dt * 0.7;
      s.dir = dx >= 0 ? 1 : -1;
    } else {
      if (dist < SHARK.lungeRange && d.y > WATERLINE_Y + 10 && s.lungeCooldown <= 0 && d.invuln <= 0) {
        s.lunge = 0.7;
        s.lungeCooldown = SHARK.lungeCooldown;
      }
      s.x += s.dir * s.speed * dt;
      s.y = s.baseY + Math.sin(s.bob) * 14;
      if (s.x < 70) { s.x = 70; s.dir = 1; }
      if (s.x > 1210) { s.x = 1210; s.dir = -1; }
    }
    // A touch costs a life — and the unbanked pearls with it.
    if (d.invuln <= 0 && world.screen === SCREEN_PLAY) {
      const hx = s.x - d.x;
      const hy = s.y - d.y;
      if (hx * hx + hy * hy < SHARK.hitRadius * SHARK.hitRadius) {
        loseLife(world, `shark ${s.name}`, sfx);
        return;
      }
    }
  }
}

function stepJellies(world, dt, sfx) {
  const d = world.diver;
  for (const j of world.jellies) {
    j.phase += dt * 1.6;
    j.y -= JELLY.driftSpeed * dt;
    j.x += Math.sin(j.phase) * 22 * dt;
    if (j.y < WATERLINE_Y + 24) j.y = SEABED_Y - 40;
    if (d.invuln <= 0 && d.stun <= 0 && world.screen === SCREEN_PLAY) {
      const dx = j.x - d.x;
      const dy = j.y - d.y;
      if (dx * dx + dy * dy < JELLY.hitRadius * JELLY.hitRadius) {
        d.stun = JELLY.stunSeconds;
        world.air = Math.max(0, world.air - JELLY.airPenalty);
        world.combo = 0;
        burst(world, d.x, d.y, COLORS.jelly, 14);
        if (sfx) sfx.playZap();
        if (world.air <= 0) loseLife(world, 'stung dry', sfx);
      }
    }
  }
}

function stepParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.bubble) p.vy -= 30 * dt;
    else p.vy += 60 * dt;
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.age += dt;
    f.y -= 34 * dt;
    if (f.age >= f.life) world.floaters.splice(i, 1);
  }
}

export function stepWorld(world, input, dt, sfx) {
  if (world.screen !== SCREEN_PLAY || world.paused) return;
  world.time += dt;
  stepDiver(world, input, dt, sfx);
  if (world.screen !== SCREEN_PLAY) return; // drowning ends the dive here
  const hit = stepPearls(world, dt);
  if (hit) collectPearl(world, hit.collected, sfx);
  stepSharks(world, dt, sfx);
  if (world.screen !== SCREEN_PLAY) return; // a shark ends the dive here
  stepJellies(world, dt, sfx);
  if (world.screen !== SCREEN_PLAY) return;
  // The chest waits on the seabed, one per dive.
  const chest = world.chest;
  if (chest && !chest.opened) {
    const d = world.diver;
    const dx = chest.x - d.x;
    const dy = chest.y - d.y;
    if (dx * dx + dy * dy < 58 * 58) openChest(world, sfx);
  }
  stepParticles(world, dt);
  if (world.banner && world.time > world.banner.until) world.banner = null;
}
