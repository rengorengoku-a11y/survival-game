// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over. The mouse aims and the
// click looses an ember bolt; WASD moves, E gathers, 1 and 2 build, F eats.
//
// ?seed=N fixes the world. ?shot=start|play|build|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_DAY, EVENT_GATHER, EVENT_HIT, EVENT_KILL, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_BUILD_TORCH, ACTION_BUILD_WALL, ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, hold the fire by night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The fire goes out. Score ${world.state.score}. Best ${best}.`);
  }

  /** The mouse aims in screen pixels; the world wants field coordinates. */
  function aimField() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    const aim = input.aim();
    return { x: (aim.x - ox) / scale, y: (aim.y - oy) / scale };
  }

  /** One frame's worth of one-shot presses, taken once and shared by the screen and the step. */
  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, aimX: 640, aimY: 360, shoot: false, gather: false, buildWall: false, buildTorch: false, eat: false }, true);
      return;
    }
    const move = input.move();
    const aim = aimField();
    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      aimX: aim.x,
      aimY: aim.y,
      shoot: input.shoot() || false,
      gather: input.gather(),
      buildWall: Boolean(actions & ACTION_BUILD_WALL),
      buildTorch: Boolean(actions & ACTION_BUILD_TORCH),
      eat: Boolean(actions & ACTION_EAT),
    }, false);
    if (events & EVENT_OVER) endGame();
    else {
      if (events & EVENT_HIT) announce(`Hit. ${Math.ceil(world.state.player.hp)} health left.`);
      if (events & EVENT_KILL) sound.kill();
      if (events & EVENT_PICKUP) sound.pickup();
      if (events & EVENT_GATHER) sound.gather();
      if (events & EVENT_BUILD) sound.build();
      if (events & EVENT_NIGHT) {
        sound.night();
        announce(`Night ${world.state.day}. Hold the fire.`);
      }
      if (events & EVENT_DAY) {
        sound.dawn();
        announce(`Day ${world.state.day}. Gather and build.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the horde feed unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
