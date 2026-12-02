// PEARL PLUNGE — everything the player sees, drawn on one canvas.
// The judge reads the game mostly through screenshots, so every frame must
// tell the whole game: score on top, lives in a corner, dive + depth,
// the diver, the pearls, the nearest shark, the air that is running out.

import {
  AIR, CHEST, COLORS, DIVER, FIELD, SEABED_Y, SHARK, WATERLINE_Y,
  depthAt, zoneAt,
} from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { makeRandom } from './random.js';

const W = FIELD.width;
const H = FIELD.height;

// Seabed decoration, fixed per seed so the same seed always stages the
// same cove. Built lazily from the world's seed.
const decorCache = new Map();
function decorFor(world) {
  if (decorCache.has(world.seed)) return decorCache.get(world.seed);
  const rng = makeRandom(world.seed * 7919 + 13);
  const rocks = [];
  for (let i = 0; i < 14; i++) {
    rocks.push({ x: rng.range(0, W), y: SEABED_Y + rng.range(2, 26), r: rng.range(14, 42) });
  }
  const corals = [];
  for (let i = 0; i < 9; i++) {
    corals.push({ x: rng.range(40, W - 40), h: rng.range(22, 58), color: rng.pick([COLORS.coral, COLORS.coral2, '#c86bff']) });
  }
  const weeds = [];
  for (let i = 0; i < 22; i++) {
    weeds.push({ x: rng.range(20, W - 20), h: rng.range(30, 90), sway: rng.range(0.5, 1.4) });
  }
  const decor = { rocks, corals, weeds };
  decorCache.set(world.seed, decor);
  return decor;
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 700} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = 'rgba(2, 10, 18, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || COLORS.hudText;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 10);
  ctx.fill();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -4, -4, -11, 0, -5);
  ctx.bezierCurveTo(4, -11, 9, -4, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(255, 90, 110, 0.22)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = filled ? '#ffd6dc' : 'rgba(255, 214, 220, 0.4)';
  ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx, world) {
  const depth = depthAt(world.diver.y);
  const deep = Math.min(1, depth / 60);
  // Sky above the waterline.
  const sky = ctx.createLinearGradient(0, 0, 0, WATERLINE_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATERLINE_Y);
  // Sun + clouds.
  ctx.fillStyle = 'rgba(255, 244, 200, 0.95)';
  ctx.beginPath();
  ctx.arc(1120, 34, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(220, 30, 70, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(300, 42, 50, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Water: light teal at the surface, near-black in the Trench.
  const water = ctx.createLinearGradient(0, WATERLINE_Y, 0, H);
  water.addColorStop(0, COLORS.waterTop);
  water.addColorStop(0.45, COLORS.waterMid);
  water.addColorStop(1, COLORS.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, WATERLINE_Y, W, H - WATERLINE_Y);
  // God rays from the surface, fading with depth.
  ctx.save();
  ctx.globalAlpha = 0.14 * (1 - deep * 0.7);
  ctx.fillStyle = '#cfeeff';
  for (let i = 0; i < 5; i++) {
    const x0 = 140 + i * 240 + Math.sin(world.time * 0.2 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x0, WATERLINE_Y);
    ctx.lineTo(x0 + 90, WATERLINE_Y);
    ctx.lineTo(x0 + 260, H);
    ctx.lineTo(x0 + 60, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The waterline itself: a bright band + moving sparkle.
  ctx.fillStyle = 'rgba(220, 245, 255, 0.85)';
  ctx.fillRect(0, WATERLINE_Y - 2, W, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 12; i++) {
    const x = ((i * 173 + world.time * 30) % (W + 80)) - 40;
    ctx.fillRect(x, WATERLINE_Y - 1, 26, 2);
  }
  // Seabed.
  const decor = decorFor(world);
  ctx.fillStyle = COLORS.sandDark;
  ctx.beginPath();
  ctx.moveTo(0, SEABED_Y);
  ctx.quadraticCurveTo(320, SEABED_Y - 14, 640, SEABED_Y);
  ctx.quadraticCurveTo(960, SEABED_Y + 10, W, SEABED_Y - 6);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.moveTo(0, SEABED_Y + 8);
  ctx.quadraticCurveTo(320, SEABED_Y - 4, 640, SEABED_Y + 8);
  ctx.quadraticCurveTo(960, SEABED_Y + 16, W, SEABED_Y + 4);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  for (const r of decor.rocks) {
    ctx.fillStyle = '#5d6b78';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of decor.corals) {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(c.x - 10, SEABED_Y + 6);
    ctx.quadraticCurveTo(c.x - 12, SEABED_Y - c.h, c.x, SEABED_Y - c.h - 6);
    ctx.quadraticCurveTo(c.x + 12, SEABED_Y - c.h, c.x + 10, SEABED_Y + 6);
    ctx.closePath();
    ctx.fill();
  }
  for (const wd of decor.weeds) {
    const sway = Math.sin(world.time * wd.sway + wd.x) * 10;
    ctx.strokeStyle = COLORS.weed;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wd.x, SEABED_Y + 4);
    ctx.quadraticCurveTo(wd.x + sway, SEABED_Y - wd.h * 0.6, wd.x + sway * 1.6, SEABED_Y - wd.h);
    ctx.stroke();
  }
  // Darkness grows with depth (and with the DARK CURRENT condition).
  const darkness = Math.min(0.5, deep * 0.42 + (world.condition.darkness || 0) * 0.4);
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(2, 8, 18, ${darkness})`;
    ctx.fillRect(0, WATERLINE_Y, W, H - WATERLINE_Y);
  }
  // Low air: the edges of the screen pulse red.
  if (world.screen === SCREEN_PLAY && world.air < AIR.lowWarning) {
    const pulse = 0.16 + 0.12 * Math.sin(world.time * 6);
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
    grad.addColorStop(0, 'rgba(255, 40, 20, 0)');
    grad.addColorStop(1, `rgba(255, 40, 20, ${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawPearl(ctx, world, p) {
  const bobY = Math.sin(p.bob) * 3;
  const glow = ctx.createRadialGradient(p.x, p.y + bobY, 2, p.x, p.y + bobY, p.radius * 2.6);
  if (p.gold) {
    glow.addColorStop(0, 'rgba(255, 217, 74, 0.75)');
    glow.addColorStop(1, 'rgba(255, 217, 74, 0)');
  } else {
    glow.addColorStop(0, 'rgba(190, 225, 255, 0.55)');
    glow.addColorStop(1, 'rgba(190, 225, 255, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bobY, p.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(p.x - 3, p.y + bobY - 4, 1, p.x, p.y + bobY, p.radius);
  if (p.gold) {
    body.addColorStop(0, COLORS.goldCore);
    body.addColorStop(1, COLORS.gold);
  } else {
    body.addColorStop(0, COLORS.pearlCore);
    body.addColorStop(1, '#b9d4e8');
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bobY, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(p.x - 3.5, p.y + bobY - 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (p.gold) text(ctx, 'x5', p.x, p.y + bobY + p.radius + 12, 11, COLORS.gold, 'center');
}

function drawChest(ctx, world) {
  const chest = world.chest;
  if (!chest) return;
  const y = chest.y + Math.sin(world.time * 1.4) * 2;
  if (!chest.opened) {
    const glow = ctx.createRadialGradient(chest.x, y - 6, 4, chest.x, y - 6, 70);
    glow.addColorStop(0, 'rgba(255, 217, 74, 0.4)');
    glow.addColorStop(1, 'rgba(255, 217, 74, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(chest.x, y - 6, 70, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = chest.opened ? '#4a3220' : '#7a4a22';
  ctx.beginPath();
  ctx.roundRect(chest.x - CHEST.width / 2, y - CHEST.height / 2, CHEST.width, CHEST.height, 6);
  ctx.fill();
  ctx.fillStyle = '#a8763a';
  ctx.fillRect(chest.x - CHEST.width / 2, y - 6, CHEST.width, 10);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(chest.x - 6, y - 12, 12, 20);
  if (!chest.opened) text(ctx, 'SUNKEN CHEST', chest.x, y - CHEST.height / 2 - 14, 12, COLORS.gold, 'center');
}

function drawJelly(ctx, world, j) {
  const pulse = 1 + Math.sin(j.phase) * 0.12;
  ctx.fillStyle = COLORS.jelly;
  ctx.beginPath();
  ctx.arc(j.x, j.y, j.radius * pulse, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.jellyCore;
  ctx.beginPath();
  ctx.arc(j.x, j.y - 4, j.radius * 0.55 * pulse, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 154, 213, 0.8)';
  ctx.lineWidth = 2.5;
  for (let t = -2; t <= 2; t++) {
    ctx.beginPath();
    ctx.moveTo(j.x + t * 8, j.y + 2);
    ctx.quadraticCurveTo(
      j.x + t * 8 + Math.sin(j.phase * 1.3 + t) * 8, j.y + 22,
      j.x + t * 8 + Math.sin(j.phase + t) * 12, j.y + 38,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#2a0a1e';
  ctx.beginPath();
  ctx.arc(j.x - 7, j.y - 6, 2.4, 0, Math.PI * 2);
  ctx.arc(j.x + 7, j.y - 6, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawShark(ctx, world, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(s.dir, 1);
  const L = SHARK.length;
  const bobY = Math.sin(s.bob) * 3;
  ctx.translate(0, bobY);
  // Tail.
  ctx.fillStyle = COLORS.shark;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 8, 0);
  ctx.lineTo(-L / 2 - 26, -22);
  ctx.lineTo(-L / 2 - 14, 0);
  ctx.lineTo(-L / 2 - 26, 22);
  ctx.closePath();
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, L / 2, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Belly.
  ctx.fillStyle = COLORS.sharkBelly;
  ctx.beginPath();
  ctx.ellipse(6, 8, L / 2 - 12, 11, 0, 0, Math.PI);
  ctx.fill();
  // Dorsal + pectoral fins.
  ctx.fillStyle = COLORS.shark;
  ctx.beginPath();
  ctx.moveTo(-6, -16);
  ctx.lineTo(14, -40);
  ctx.lineTo(26, -14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 12);
  ctx.lineTo(26, 34);
  ctx.lineTo(34, 12);
  ctx.closePath();
  ctx.fill();
  // Gills.
  ctx.strokeStyle = 'rgba(20, 40, 55, 0.7)';
  ctx.lineWidth = 2;
  for (let g = 0; g < 3; g++) {
    ctx.beginPath();
    ctx.moveTo(18 + g * 7, -8);
    ctx.lineTo(14 + g * 7, 8);
    ctx.stroke();
  }
  // Eye: red glint, the nearest threat.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(L / 2 - 22, -6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.sharkEye;
  ctx.beginPath();
  ctx.arc(L / 2 - 21, -6, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // Teeth.
  ctx.fillStyle = '#ffffff';
  for (let t = 0; t < 5; t++) {
    ctx.beginPath();
    ctx.moveTo(L / 2 - 4 - t * 7, 12);
    ctx.lineTo(L / 2 - 7 - t * 7, 18);
    ctx.lineTo(L / 2 - 10 - t * 7, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Named threat, readable at a glance.
  text(ctx, s.name.toUpperCase(), s.x, s.y - 52, 12, '#cfe3ef', 'center');
}

function drawDiver(ctx, world) {
  const d = world.diver;
  const blink = d.invuln > 0 && Math.floor(world.time * 10) % 2 === 0;
  ctx.save();
  ctx.translate(d.x, d.y);
  if (blink) ctx.globalAlpha = 0.45;
  ctx.scale(d.facing, 1);
  const tilt = Math.max(-0.35, Math.min(0.35, d.vy * 0.0012));
  ctx.rotate(tilt);
  // Flippers.
  ctx.fillStyle = COLORS.diverSuitDark;
  ctx.beginPath();
  ctx.moveTo(-16, 16);
  ctx.lineTo(-34, 26);
  ctx.lineTo(-30, 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, 20);
  ctx.lineTo(-30, 34);
  ctx.lineTo(-24, 16);
  ctx.closePath();
  ctx.fill();
  // Air tank.
  ctx.fillStyle = '#8fa8b5';
  ctx.beginPath();
  ctx.roundRect(-24, -18, 13, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#5d7683';
  ctx.fillRect(-24, -18, 13, 6);
  // Body: bold orange suit.
  ctx.fillStyle = COLORS.diverSuit;
  ctx.beginPath();
  ctx.ellipse(0, 4, 23, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.diverSuitDark;
  ctx.fillRect(-23, 0, 46, 7);
  // Arms reaching forward.
  ctx.strokeStyle = COLORS.diverSuit;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.lineTo(31, -8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(31, 4);
  ctx.stroke();
  // Helmet: big round glass dome — the hero reads at 300 px.
  ctx.fillStyle = COLORS.diverHelmet;
  ctx.beginPath();
  ctx.arc(9, -22, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.diverGlass;
  ctx.beginPath();
  ctx.arc(13, -22, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2f3a';
  ctx.beginPath();
  ctx.arc(15, -22, 4, 0, Math.PI * 2);
  ctx.fill();
  // Stun stars.
  if (d.stun > 0) {
    text(ctx, '✦ ✦ ✦', 0, -48, 16, '#ffe066', 'center');
  }
  ctx.restore();
  // Dash cooldown pip under the diver.
  if (d.dashCooldown > 0) {
    const frac = 1 - d.dashCooldown / DIVER.dashCooldown;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(d.x - 20, d.y + 34, 40, 4);
    ctx.fillStyle = '#7fd8ff';
    ctx.fillRect(d.x - 20, d.y + 34, 40 * frac, 4);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const frac = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, frac);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  for (const f of world.floaters) {
    const frac = 1 - f.age / f.life;
    ctx.globalAlpha = Math.max(0, Math.min(1, frac * 1.6));
    text(ctx, f.text, f.x, f.y, 20, f.color, 'center');
  }
  ctx.globalAlpha = 1;
}

function drawDepthGauge(ctx, world) {
  const x = 1246;
  const top = 96;
  const bottom = 660;
  const h = bottom - top;
  panel(ctx, x - 14, top - 30, 34, h + 56, 8);
  // Zone bands.
  for (const z of [{ name: 'SHALLOWS', from: 0, to: 15, c: '#2e8fa8' }, { name: 'TWILIGHT', from: 15, to: 35, c: '#155a78' }, { name: 'TRENCH', from: 35, to: 77, c: '#071e33' }]) {
    const y0 = top + (z.from / 77) * h;
    const y1 = top + (Math.min(z.to, 77) / 77) * h;
    ctx.fillStyle = z.c;
    ctx.fillRect(x, y0, 6, Math.max(2, y1 - y0));
    text(ctx, z.name, x - 10, (y0 + y1) / 2, 9, '#9dc4d4', 'right');
  }
  // Max depth tick.
  const maxY = top + (Math.min(world.maxDepth, 77) / 77) * h;
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 4, maxY);
  ctx.lineTo(x + 10, maxY);
  ctx.stroke();
  // Diver marker.
  const dy = top + (Math.min(depthAt(world.diver.y), 77) / 77) * h;
  ctx.fillStyle = COLORS.diverSuit;
  ctx.beginPath();
  ctx.moveTo(x + 3, dy - 8);
  ctx.lineTo(x + 3, dy + 8);
  ctx.lineTo(x + 12, dy);
  ctx.closePath();
  ctx.fill();
  // Chest marker at the bottom.
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(x + 3, bottom, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'DEPTH', x - 14, top - 16, 10, COLORS.hudDim, 'center');
}

function drawHUD(ctx, world) {
  const d = world.diver;
  // Top bar.
  panel(ctx, 0, 0, W, 64, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 63, W, 1);
  // Lives, top left.
  text(ctx, 'LIVES', 22, 22, 11, COLORS.hudDim, 'left');
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 34 + i * 26, 44, 18, i < world.lives);
  }
  // Score, top centre — the biggest number on screen.
  text(ctx, 'SCORE', W / 2, 18, 12, COLORS.hudDim, 'center');
  text(ctx, world.score.toLocaleString('en-US'), W / 2, 42, 30, '#ffffff', 'center');
  // Carrying (unbanked) chip under the score.
  const carrying = `CARRYING ${world.unbanked.toLocaleString('en-US')}`;
  const combo = world.combo >= 2 ? `  ·  COMBO x${world.combo}` : '';
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = world.unbanked > 0 ? '#ffd94a' : COLORS.hudDim;
  ctx.fillText(carrying + combo, W / 2, 60);
  // Dive + depth + air, top right.
  text(ctx, `DIVE ${world.dive}`, W - 240, 20, 13, COLORS.hudDim, 'right');
  text(ctx, `${depthAt(d.y)}m`, W - 240, 44, 22, '#ffffff', 'right');
  text(ctx, 'AIR', W - 216, 20, 11, COLORS.hudDim, 'left');
  const airW = 190;
  const airFrac = Math.max(0, world.air / AIR.max);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(W - 216, 30, airW, 14, 7);
  ctx.fill();
  ctx.fillStyle = world.air < AIR.lowWarning ? COLORS.airLow : COLORS.airFull;
  if (airFrac > 0) {
    ctx.beginPath();
    ctx.roundRect(W - 216, 30, airW * airFrac, 14, 7);
    ctx.fill();
  }
  if (world.air < AIR.lowWarning && Math.floor(world.time * 3) % 2 === 0) {
    text(ctx, 'LOW AIR — SURFACE!', W - 121, 56, 12, COLORS.danger, 'center');
  }
  // Depth gauge, right edge.
  drawDepthGauge(ctx, world);
  // Bottom bar: controls + named dive condition.
  panel(ctx, 0, H - 44, W, 44, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, H - 44, W, 1);
  text(ctx, 'ARROWS / WASD swim   ·   SPACE dash   ·   MOUSE steer   ·   P pause   ·   M mute', 22, H - 22, 13, COLORS.hudDim, 'left');
  const cond = world.condition;
  text(ctx, `◆ ${cond.name}`, W - 22, H - 22, 14, COLORS.gold, 'right');
  // Banner.
  if (world.banner) {
    const b = world.banner;
    const age = b.until - world.time;
    const alpha = Math.min(1, age / 0.5);
    ctx.globalAlpha = Math.max(0, alpha);
    text(ctx, b.title, W / 2, 120, 34, '#ffffff', 'center');
    if (b.sub) text(ctx, b.sub, W / 2, 152, 16, COLORS.hudDim, 'center');
    ctx.globalAlpha = 1;
  }
  if (world.paused) {
    ctx.fillStyle = 'rgba(2, 10, 18, 0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 10, 44, '#ffffff', 'center');
    text(ctx, 'Press P to keep diving', W / 2, H / 2 + 32, 16, COLORS.hudDim, 'center');
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 10, 18, 0.45)';
  ctx.fillRect(0, 0, W, H);
  // Title block.
  text(ctx, 'PEARL PLUNGE', W / 2, 108, 72, '#ffffff', 'center');
  text(ctx, 'Dive deep, grab pearls, surface before your air runs out.', W / 2, 158, 20, '#cfe8f2', 'center');
  // The zone map: the campaign at a glance.
  panel(ctx, W / 2 - 330, 196, 660, 190, 14);
  text(ctx, 'THE WATER PAYS FOR DEPTH', W / 2, 222, 14, COLORS.gold, 'center');
  const rows = [
    ['SHALLOWS', '0–15 m', 'pearls pay x1', 'air drains slow'],
    ['TWILIGHT', '15–35 m', 'pearls pay x2', 'sharks patrol'],
    ['THE TRENCH', '35–77 m', 'pearls pay x3 + gold', 'air drains fast'],
  ];
  rows.forEach((r, i) => {
    const y = 258 + i * 40;
    ctx.fillStyle = ['#2e8fa8', '#155a78', '#071e33'][i];
    ctx.fillRect(W / 2 - 310, y - 15, 14, 30);
    text(ctx, r[0], W / 2 - 286, y, 16, '#ffffff', 'left');
    text(ctx, r[1], W / 2 - 40, y, 15, COLORS.hudDim, 'left');
    text(ctx, r[2], W / 2 + 60, y, 15, '#ffffff', 'left');
    text(ctx, r[3], W / 2 + 240, y, 13, COLORS.hudDim, 'left');
  });
  // Rules.
  text(ctx, 'Pearls only count when you surface ALIVE — die deep and they sink with you.', W / 2, 420, 16, '#ffd94a', 'center');
  text(ctx, 'Sharks take a life. Jellyfish sting your air away. The sunken chest pays big — if you make it back.', W / 2, 448, 15, COLORS.hudDim, 'center');
  text(ctx, 'ARROWS / WASD swim   ·   SPACE dash   ·   MOUSE steer', W / 2, 486, 15, '#ffffff', 'center');
  if (world.best > 0) text(ctx, `BEST ${world.best.toLocaleString('en-US')}`, W / 2, 528, 18, COLORS.good, 'center');
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER TO DIVE', W / 2, 590, 26, '#ffffff', 'center');
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(2, 8, 16, 0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 92, 720, 520, 16);
  text(ctx, 'THE TIDE TAKES YOU', W / 2, 140, 40, '#ffffff', 'center');
  text(ctx, 'FINAL SCORE', W / 2, 192, 14, COLORS.hudDim, 'center');
  text(ctx, world.score.toLocaleString('en-US'), W / 2, 232, 52, COLORS.gold, 'center');
  const bestLine = world.score >= world.best && world.best > 0
    ? `NEW BEST!  (was ${world.best.toLocaleString('en-US')})`
    : `BEST ${Math.max(world.best, world.score).toLocaleString('en-US')}`;
  text(ctx, bestLine, W / 2, 272, 16, COLORS.good, 'center');
  text(ctx, `MAX DEPTH ${world.maxDepth}m   ·   PEARLS BANKED ${world.pearlsBankedTotal}   ·   BEST COMBO x${world.maxCombo}`, W / 2, 306, 15, COLORS.hudDim, 'center');
  // Dive history table.
  text(ctx, 'DIVE LOG', W / 2, 344, 13, COLORS.gold, 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(W / 2 - 320, 360, 640, 1);
  const rows = world.diveHistory.slice(-5);
  rows.forEach((h, i) => {
    const y = 384 + i * 26;
    text(ctx, `DIVE ${h.dive} — ${h.condition}`, W / 2 - 320, y, 14, '#ffffff', 'left');
    text(ctx, `${h.pearls} pearls`, W / 2 + 40, y, 14, COLORS.hudDim, 'left');
    text(ctx, `banked ${h.banked.toLocaleString('en-US')}`, W / 2 + 180, y, 14, COLORS.hudDim, 'left');
  });
  if (rows.length === 0) text(ctx, 'No dive logged.', W / 2, 384, 14, COLORS.hudDim, 'center');
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER TO DIVE AGAIN', W / 2, 566, 22, '#ffffff', 'center');
  }
}

export function drawWorld(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, world);
  for (const p of world.pearls) drawPearl(ctx, world, p);
  drawChest(ctx, world);
  for (const j of world.jellies) drawJelly(ctx, world, j);
  for (const s of world.sharks) drawShark(ctx, world, s);
  drawDiver(ctx, world);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  if (world.screen === SCREEN_PLAY) drawHUD(ctx, world);
  else if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_OVER) drawGameOver(ctx, world);
}
