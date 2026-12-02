// PEARL PLUNGE — game tuning, all in one place.
// One rule in ten seconds: dive deep, grab pearls, surface before your air
// runs out. Pearls only count when you surface alive — die deep and the
// unbanked pearls are gone. Every number here is a design decision the
// world and renderer share.

export const FIELD = { width: 1280, height: 720 };
export const WATERLINE_Y = 70; // the surface; above it is sky, below is the dive
export const SEABED_Y = 690;
export const STEP = 1 / 60;

// Depth in metres: 0 at the surface, ~77 at the seabed.
export function depthAt(y) {
  return Math.max(0, Math.floor((y - WATERLINE_Y) / 8));
}

// Three depth zones. Deeper zones pay more, drain air faster, hide more sharks.
export const ZONES = [
  { name: 'SHALLOWS', from: 0, to: 15, multiplier: 1, airDrain: 2.0, tint: '#2e7f8f' },
  { name: 'TWILIGHT', from: 15, to: 35, multiplier: 2, airDrain: 3.2, tint: '#1d4e6e' },
  { name: 'THE TRENCH', from: 35, to: 99, multiplier: 3, airDrain: 4.6, tint: '#0a2038' },
];

export function zoneAt(depth) {
  for (const z of ZONES) if (depth < z.to) return z;
  return ZONES[ZONES.length - 1];
}

export const DIVER = {
  radius: 26,
  accel: 1500, // px per second squared toward the held direction
  maxSpeed: 265,
  dashSpeed: 560,
  dashTime: 0.16,
  dashCooldown: 1.2,
  dashAirCost: 2,
  buoyancy: 26, // gentle upward pull when no key is held
  startX: 640,
  startY: 120,
};

export const AIR = {
  max: 100,
  surfaceRefill: 100, // instant refill the moment you break the surface
  lowWarning: 25, // below this the screen pulses red and the heart beats
};

export const PEARL = {
  radius: 11,
  goldRadius: 14,
  baseValue: 10,
  goldMultiplier: 5,
  goldChance: 0.08,
  spawnEvery: 0.85, // seconds between spawns
  maxAlive: 14,
  sinkSpeed: 12, // pearls drift down slowly; they never leave the water
};

// Combo pays for risk: chain pearls without surfacing and each one is worth
// more. Surfacing banks the pearls and resets the chain.
export function comboMultiplier(combo) {
  if (combo >= 10) return 4;
  if (combo >= 6) return 3;
  if (combo >= 3) return 2;
  return 1;
}

export const SHARK = {
  length: 110,
  hitRadius: 44,
  baseSpeed: 82,
  speedPerDive: 9,
  lungeRange: 210, // closer than this and the shark turns on you
  lungeSpeed: 1.45, // times its patrol speed, for 0.7 s
  lungeCooldown: 4.0,
};

export const JELLY = {
  radius: 22,
  hitRadius: 40,
  stunSeconds: 0.8,
  airPenalty: 15, // a sting vents this much air
  driftSpeed: 18,
};

// One sunken chest per dive, resting on the seabed. Opening it pays big —
// into the UNBANKED pile, so you still have to survive the trip back up.
export const CHEST = {
  width: 64,
  height: 44,
  baseValue: 750,
};

// Each dive is a wave with a NAMED condition — a real rule change, not a
// label — so every dive plays differently and the menu shows the campaign.
export const DIVES = [
  { name: 'CALM WATER', sharks: 1, jellies: 2, current: 0.15, goldChance: 0.08, hint: 'Learn the water. Pearls pay x1 up top, x3 in the Trench.' },
  { name: 'SHARK PATROL', sharks: 2, jellies: 2, current: 0.25, goldChance: 0.08, sharkSpeed: 1.25, hint: 'A second shark joins the patrol — and both swim faster.' },
  { name: 'GOLD TIDE', sharks: 2, jellies: 3, current: 0.30, goldChance: 0.25, hint: 'One pearl in four is gold — worth five times a white one.' },
  { name: 'DARK CURRENT', sharks: 3, jellies: 3, current: 0.60, goldChance: 0.10, darkness: 0.35, hint: 'The current doubles. The water darkens. Hold your line.' },
  { name: 'THE TRENCH', sharks: 3, jellies: 4, current: 0.45, goldChance: 0.15, airDrain: 1.2, chestValue: 2, hint: 'Trench sharks hunt half again as fast. The chest pays double.' },
];

export function diveCondition(dive) {
  const i = Math.min(dive - 1, DIVES.length - 1);
  const base = DIVES[i];
  // Beyond dive 5 the campaign keeps escalating: one more shark every two
  // dives, patrol speed up 8% a dive.
  const extra = dive > DIVES.length ? Math.floor((dive - DIVES.length) / 2) : 0;
  const speedScale = dive > DIVES.length ? 1 + 0.08 * (dive - DIVES.length) : 1;
  return {
    ...base,
    sharks: Math.min(5, base.sharks + extra),
    sharkSpeed: (base.sharkSpeed || 1) * speedScale,
  };
}

export const SHARK_NAMES = ['Grey', 'Mako', 'Reef', 'Hammer', 'Tiger', 'Blue'];
export const LIVES = 3;

export const COLORS = {
  skyTop: '#bfe8f2',
  skyBottom: '#7fc4d8',
  waterTop: '#2e8fa8',
  waterMid: '#155a78',
  waterDeep: '#071e33',
  sand: '#c9a86a',
  sandDark: '#8a6f42',
  coral: '#ff7f6e',
  coral2: '#ffb347',
  weed: '#2f8f5b',
  weedDark: '#1f6b42',
  pearl: '#f4f8ff',
  pearlCore: '#ffffff',
  gold: '#ffd94a',
  goldCore: '#fff3b0',
  shark: '#7d94a8',
  sharkBelly: '#dfe9ef',
  sharkEye: '#ff4d3d',
  jelly: '#ff9ad5',
  jellyCore: '#ffd6ef',
  diverSuit: '#ff7a1a',
  diverSuitDark: '#c85a10',
  diverHelmet: '#e8f4f8',
  diverGlass: '#9fd8e8',
  hudPanel: 'rgba(3, 16, 28, 0.66)',
  hudText: '#f4f8ff',
  hudDim: '#9dc4d4',
  danger: '#ff5a3c',
  good: '#7fe08a',
  airFull: '#54e0a0',
  airLow: '#ff5a3c',
};
