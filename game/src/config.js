// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// Emberfall: hold the campfire through the night. Gather by day, build by day, fight by night.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day-night cycle: 60 s of daylight, then 45 s of night. */
export const DAY_SECONDS = 60;
export const NIGHT_SECONDS = 45;

export const PLAYER = {
  radius: 16,
  speed: 240,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger lost per second; an empty belly starts eating health. */
  hungerDrain: 0.45,
  starveDps: 3,
  /** Seconds of mercy after a hit before the next one can land. */
  invulnerable: 0.8,
  /** How fast an ember bolt flies, and how often one may be loosed. */
  boltSpeed: 540,
  boltCooldown: 0.24,
  boltDamage: 12,
  boltRange: 520,
};

export const ENEMY = {
  shambler: { hp: 30, speed: 55, damage: 8, radius: 17, score: 10 },
  runner: { hp: 16, speed: 118, damage: 5, radius: 13, score: 15 },
  brute: { hp: 95, speed: 38, damage: 16, radius: 24, score: 30 },
};

/** Enemies trickle in through the night; the count grows with each night survived. */
export const SPAWN = {
  interval: 1.8,
  intervalPerNight: 0.18,
  minInterval: 0.8,
  /** How many of the night's horde may be alive at once. */
  maxAlive: 14,
  perNight: 12,
};

export const NODE = {
  /** A tree gives this much wood before it is spent, then grows back after a while. */
  tree: { yield: 3, regrow: 25, radius: 22 },
  rock: { yield: 2, regrow: 30, radius: 20 },
  bush: { yield: 2, regrow: 20, radius: 18 },
  /** Seconds of chopping, mining or picking before the node pays out. */
  gatherTime: 0.7,
  /** How close the player must stand to work a node. */
  gatherRange: 64,
};

/** Building: a spike wall to hold the horde back, a torch to push the dark back. */
export const BUILD = {
  wall: { wood: 3, hp: 70, radius: 20 },
  torch: { wood: 2, stone: 1, radius: 14, light: 170 },
};

export const PICKUP = {
  heart: { heal: 25, chance: 0.22 },
  ember: { rapidSeconds: 6, chance: 0.16 },
};

export const CAMPFIRE = { x: FIELD.width / 2, y: FIELD.height / 2, light: 210 };

/** Pool sizes: everything is allocated once, at boot, and reused. */
export const POOL = { enemies: 48, bolts: 64, pickups: 24, particles: 160, walls: 40, torches: 24, nodes: 26 };

export const PALETTE = {
  backdrop: '#0d0f14',
  grassDay: '#5d8a4a',
  grassNight: '#2c4630',
  grassPatch: '#527a41',
  dirt: '#8a6f4d',
  sky: '#1b1f2a',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2a7a33',
  berry: '#d9394f',
  wall: '#8a5a2e',
  wallTop: '#a9743c',
  torchPole: '#5a3d22',
  flame: '#ff9a2e',
  flameCore: '#ffd94d',
  player: '#3f8fd2',
  playerDark: '#2a6aa8',
  shambler: '#5a7a3a',
  runner: '#8a4fd2',
  brute: '#a83232',
  bolt: '#ffb02e',
  heart: '#e5484d',
  ember: '#ff7a1a',
  hudPanel: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b8ac93',
  nightVeil: 'rgba(8, 10, 28, 0.55)',
  title: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
