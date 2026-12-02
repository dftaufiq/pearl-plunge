// PEARL PLUNGE — all sound is synthesized with WebAudio. No audio files,
// no network, nothing to load. Every call is guarded: in a headless run
// with no AudioContext the game still plays silently.

let ctx = null;
let master = null;
let muted = false;

function ensureAudio() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio() {
  if (ensureAudio() && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, volume, slideTo) {
  if (muted || !ensureAudio()) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(volume || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  } catch {
    // Sound is garnish; a failure never breaks the game.
  }
}

// A soft bubble blip while swimming (throttled by the caller).
export function playBubble() {
  tone(320 + Math.random() * 240, 0.12, 'sine', 0.06, 640);
}

// Pearl chime: the pitch climbs with the combo, so a long chain sounds rich.
export function playPearl(combo) {
  const base = 660 * Math.pow(1.059, Math.min(combo, 12));
  tone(base, 0.22, 'sine', 0.22);
  tone(base * 1.5, 0.3, 'sine', 0.12);
}

// Golden pearl: a brighter, longer ring.
export function playGold() {
  tone(880, 0.35, 'triangle', 0.25);
  tone(1320, 0.45, 'sine', 0.15);
}

// Shark sting: a low sawtooth drop.
export function playSting() {
  tone(220, 0.5, 'sawtooth', 0.25, 55);
}

// Jellyfish sting: a short electric buzz.
export function playZap() {
  tone(1400, 0.18, 'square', 0.12, 300);
}

// Banking at the surface: a rising three-note arpeggio.
export function playBank() {
  tone(523, 0.14, 'sine', 0.2);
  setTimeout(() => tone(659, 0.14, 'sine', 0.2), 90);
  setTimeout(() => tone(784, 0.25, 'sine', 0.22), 180);
}

// Chest opening: a deep thunk plus a sparkle.
export function playChest() {
  tone(180, 0.3, 'triangle', 0.3, 90);
  setTimeout(() => tone(1046, 0.4, 'sine', 0.15), 120);
}

// Low-air heartbeat: two low thumps.
export function playHeartbeat() {
  tone(70, 0.12, 'sine', 0.3);
  setTimeout(() => tone(60, 0.14, 'sine', 0.28), 160);
}

// Splash when the diver breaks the surface.
export function playSplash() {
  tone(500, 0.25, 'sine', 0.12, 120);
}
