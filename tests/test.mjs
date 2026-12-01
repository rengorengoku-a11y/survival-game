import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRandom } from '../game/src/random.js';
import { createWorld, EVENT_DAY, EVENT_GATHER, EVENT_KILL, EVENT_NIGHT, EVENT_OVER, KIND_TREE } from '../game/src/world.js';
import { DAY_SECONDS, NIGHT_SECONDS, STEP } from '../game/src/config.js';

function idleInput() {
  return { mx: 0, my: 0, aimX: 640, aimY: 360, shoot: false, gather: false, buildWall: false, buildTorch: false, eat: false };
}

function stepFor(world, seconds, input) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) events |= world.step(STEP, input ?? idleInput(), false);
  return events;
}

test('day turns to night, and night brings a horde', () => {
  const world = createWorld(createRandom(7));
  const events = stepFor(world, DAY_SECONDS + 2);
  assert.equal(world.state.isNight, true);
  assert.ok(events & EVENT_NIGHT);
  const before = world.state.enemies.filter((e) => e.active).length;
  stepFor(world, 10);
  const after = world.state.enemies.filter((e) => e.active).length;
  assert.ok(after > before, `expected more enemies after 10s of night, ${before} -> ${after}`);
});

test('dawn follows night and counts a survived night', () => {
  const world = createWorld(createRandom(7));
  const events = stepFor(world, DAY_SECONDS + NIGHT_SECONDS + 1);
  assert.equal(world.state.isNight, false);
  assert.equal(world.state.day, 2);
  assert.equal(world.state.nightsSurvived, 1);
  assert.ok(events & EVENT_DAY);
});

test('hunger drains and eating restores it', () => {
  const world = createWorld(createRandom(7));
  const before = world.state.player.hunger;
  stepFor(world, 10);
  assert.ok(world.state.player.hunger < before);
  world.state.player.food = 2;
  world.state.player.hunger = 40;
  const events = world.step(STEP, { ...idleInput(), eat: true }, false);
  assert.equal(world.state.player.food, 1);
  assert.ok(Math.abs(world.state.player.hunger - 75) < 0.01, `hunger is ${world.state.player.hunger}`);
  assert.ok(events);
});

test('gathering a tree yields wood', () => {
  const world = createWorld(createRandom(7));
  const tree = world.state.nodes.find((n) => n.kind === KIND_TREE && n.active);
  assert.ok(tree);
  world.state.player.x = tree.x + 30;
  world.state.player.y = tree.y;
  const events = stepFor(world, 2, { ...idleInput(), gather: true });
  assert.ok(world.state.player.wood >= 1, `wood is ${world.state.player.wood}`);
  assert.ok(events & EVENT_GATHER);
});

test('building a wall spends wood and blocks the horde', () => {
  const world = createWorld(createRandom(7));
  const p = world.state.player;
  p.wood = 3;
  const events = world.step(STEP, { ...idleInput(), aimX: p.x + 100, aimY: p.y, buildWall: true }, false);
  assert.equal(p.wood, 0);
  assert.equal(world.state.walls.filter((w) => w.active).length, 1);
  assert.ok(events);
  // A wall with no wood left cannot be built twice.
  const again = world.step(STEP, { ...idleInput(), buildWall: true }, false);
  assert.equal(world.state.walls.filter((w) => w.active).length, 1);
  assert.ok(!(again & 8));
});

test('an ember bolt can fell a shambler', () => {
  const world = createWorld(createRandom(7));
  const p = world.state.player;
  const e = world.state.enemies[0];
  e.active = true;
  e.kind = 'shambler';
  e.hp = 12;
  e.speed = 0;
  e.damage = 0;
  e.radius = 17;
  e.score = 10;
  e.x = p.x + 100;
  e.y = p.y;
  const events = stepFor(world, 2, { ...idleInput(), aimX: e.x, aimY: e.y, shoot: true });
  assert.equal(e.active, false);
  assert.equal(world.state.kills, 1);
  assert.ok(events & EVENT_KILL);
});

test('the fire goes out when health reaches zero', () => {
  const world = createWorld(createRandom(7));
  const p = world.state.player;
  p.hp = 1;
  p.hunger = 100;
  const e = world.state.enemies[0];
  e.active = true;
  e.kind = 'brute';
  e.hp = 95;
  e.speed = 0;
  e.damage = 16;
  e.radius = 24;
  e.score = 30;
  e.x = p.x + 5;
  e.y = p.y;
  const events = world.step(STEP, idleInput(), false);
  assert.equal(p.hp, 0);
  assert.ok(events & EVENT_OVER);
});

test('the same seed and the same hands give the same game', () => {
  function play() {
    const world = createWorld(createRandom(7));
    stepFor(world, 30, { ...idleInput(), mx: 1, gather: true });
    return { score: world.state.score, x: world.state.player.x, y: world.state.player.y, wood: world.state.player.wood };
  }
  assert.deepEqual(play(), play());
});
