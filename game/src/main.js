// PEARL PLUNGE — the loop: input, world step, render, sound, screens.
// The entry point the page loads. ?shot=cover|menu|critical|over stages a
// deterministic screenshot scene; otherwise the game plays normally.

import { createWorld, startGame, stepWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import {
  isMuted, playBubble, playHeartbeat, toggleMute, unlockAudio,
} from './audio.js';
import { stageShot } from './shots.js';
import { AIR } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const shotName = params.get('shot');
const world = createWorld(seed);
const input = createInput();
input.attach(canvas);

// Best score survives between visits on this machine.
try {
  const saved = Number(window.localStorage.getItem('pearl-plunge-best') || '0');
  if (Number.isFinite(saved)) world.best = saved;
} catch {
  // Private mode or no storage: best simply starts at 0.
}

const sfx = {
  playPearl: (combo) => import('./audio.js').then((m) => m.playPearl(combo)),
  playGold: () => import('./audio.js').then((m) => m.playGold()),
  playSting: () => import('./audio.js').then((m) => m.playSting()),
  playZap: () => import('./audio.js').then((m) => m.playZap()),
  playBank: () => import('./audio.js').then((m) => m.playBank()),
  playChest: () => import('./audio.js').then((m) => m.playChest()),
  playSplash: () => import('./audio.js').then((m) => m.playSplash()),
};

function saveBest() {
  if (world.score > world.best) {
    world.best = world.score;
    try {
      window.localStorage.setItem('pearl-plunge-best', String(world.best));
    } catch {
      // Best stays in memory only.
    }
  }
}

let shotMode = false;
if (shotName) {
  shotMode = true;
  stageShot(shotName, world);
}

let last = performance.now();
let bubbleTimer = 0;
let heartbeatTimer = 0;

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  world.time += dt;

  unlockAudio();

  if (input.wasPressed('KeyM')) toggleMute();
  if (input.wasPressed('KeyP') && world.screen === SCREEN_PLAY) {
    world.paused = !world.paused;
  }
  if (input.wasPressed('Enter')) {
    if (world.screen === SCREEN_TITLE) startGame(world);
    else if (world.screen === SCREEN_OVER) {
      saveBest();
      startGame(world);
    }
  }
  if (input.wasPressed('KeyR') && world.screen === SCREEN_PLAY) {
    saveBest();
    startGame(world);
  }

  if (world.screen === SCREEN_TITLE) {
    // Ambient water behind the title: sharks patrol, pearls bob.
    for (const s of world.sharks) {
      s.x += s.dir * s.speed * 0.4 * dt;
      if (s.x < 70) { s.x = 70; s.dir = 1; }
      if (s.x > 1210) { s.x = 1210; s.dir = -1; }
      s.bob += dt;
    }
    for (const p of world.pearls) p.bob += dt * 2;
  } else if (world.screen === SCREEN_PLAY && !world.paused) {
    stepWorld(world, input, dt, sfx);
    // Swimming bubbles + low-air heartbeat.
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) {
      const speed = Math.hypot(world.diver.vx, world.diver.vy);
      if (speed > 60 && world.diver.y > 80) playBubble();
      bubbleTimer = 0.4;
    }
    if (world.air < AIR.lowWarning && world.air > 0) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        playHeartbeat();
        heartbeatTimer = 0.9;
      }
    }
  }

  if (world.screen === SCREEN_OVER) saveBest();

  drawWorld(ctx, world);
  input.endFrame();
  if (!shotMode) requestAnimationFrame(frame);
}

// In shot mode the scene is staged once and rendered once: the screenshot
// is a still of the real game at a composed moment.
if (shotMode) {
  world.time += 0.001;
  drawWorld(ctx, world);
  document.title = `PEARL PLUNGE — shot ${shotName}`;
} else {
  requestAnimationFrame(frame);
}

// Mute state is shown in the page title for the player.
window.addEventListener('keydown', () => {
  document.title = isMuted()
    ? 'PEARL PLUNGE — muted'
    : 'PEARL PLUNGE — Dive Deep, Surface Rich';
});
