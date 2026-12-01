// The screenshot scenes behind ?shot=start|play|build|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. The pilot gathers by day, builds a wall and a torch, and at night falls back to the
// campfire and shoots the nearest foe; the end scene's pilot is careless, so it is caught out
// once the horde grows, as a hurried player is.

import { CAMPFIRE, DAY_SECONDS, FIELD, NIGHT_SECONDS, NODE, STEP } from './config.js';
import { EVENT_OVER, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 78;
const BUILD_SECONDS = 34;
const END_LIMIT_SECONDS = 420;

/** How far the pilot can see a foe it should shoot at. */
const SHOOT_RANGE = 420;

function nearestNode(state, kinds) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (!n.active || !kinds.includes(n.kind)) continue;
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/**
 * One step of the autopilot. `mode` is 'gather' (work the nearest node, build when able),
 * 'fight' (hold by the fire and shoot what comes) or 'careless' (wander, never shoot).
 * Returns the input the world's step() takes.
 */
function autopilot(state, mode) {
  const p = state.player;
  const input = { mx: 0, my: 0, aimX: p.x, aimY: p.y - 10, shoot: false, gather: false, buildWall: false, buildTorch: false, eat: false };
  const foe = nearestEnemy(state);
  if (foe !== null) {
    input.aimX = foe.x;
    input.aimY = foe.y;
  }
  if (mode === 'careless') {
    input.mx = Math.sin(state.elapsed * 0.7) > 0 ? 1 : -1;
    return input;
  }
  if (mode === 'fight') {
    // Fall back to the fire: it is the one place the dark does not own.
    const dx = CAMPFIRE.x - p.x;
    const dy = CAMPFIRE.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 90) {
      input.mx = dx / d;
      input.my = dy / d;
    } else if (foe !== null) {
      // Kite: keep a little distance from the nearest foe while shooting it.
      const fd = Math.hypot(foe.x - p.x, foe.y - p.y);
      if (fd < 130) {
        input.mx = (p.x - foe.x) / fd;
        input.my = (p.y - foe.y) / fd;
      }
      input.shoot = fd < SHOOT_RANGE;
    }
    if (p.food > 0 && p.hunger < 60) input.eat = true;
    return input;
  }
  // Gather mode: work the nearest tree, then rock, then bush; build when the hands are full.
  if (p.wood >= 3 && state.built === 0) {
    input.buildWall = true;
    return input;
  }
  if (p.wood >= 2 && p.stone >= 1 && state.built === 1) {
    input.buildTorch = true;
    return input;
  }
  const kinds = p.wood < 6 ? [KIND_TREE] : p.stone < 3 ? [KIND_ROCK] : [KIND_BUSH, KIND_TREE, KIND_ROCK];
  const node = nearestNode(state, kinds);
  if (node === null) return input;
  const dx = node.x - p.x;
  const dy = node.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > NODE.gatherRange - 12) {
    input.mx = dx / d;
    input.my = dy / d;
  } else {
    input.gather = true;
    input.aimX = node.x;
    input.aimY = node.y;
  }
  return input;
}

function runSteps(world, seconds, mode) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state, mode), false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/** Play the world forward, gathering while it is day and fighting once night falls. */
function runPlay(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const mode = world.state.isNight ? 'fight' : 'gather';
    const events = world.step(STEP, autopilot(world.state, mode), false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, build or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    const over = runPlay(world, PLAY_SECONDS);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'build') {
    runSteps(world, BUILD_SECONDS, 'gather');
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const over = runSteps(world, END_LIMIT_SECONDS, 'careless');
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  runSteps(world, START_SECONDS, 'gather');
  return { screen: SCREEN_TITLE, best: 0 };
}

// Keep FIELD and the night length referenced: the play scene runs past dusk into the night.
export const __shotInfo = { width: FIELD.width, cycle: DAY_SECONDS + NIGHT_SECONDS };
