// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD and the panels. It uses only a small part
// of the canvas API (fillRect, paths, arcs, fillText, setTransform) so the same code also
// runs under the Node rasterizer that takes the screenshots.

import { BUILD, CAMPFIRE, DAY_SECONDS, FIELD, FONT, NIGHT_SECONDS, NODE, PALETTE, PLAYER } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 140, line: 34, bottom: 76 };

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

/** 0 in full daylight, 1 in the deep of night, easing through dusk and dawn. */
export function nightness(state) {
  if (state.isNight) return 1;
  if (state.day > 1 && state.cycleT < 5) return 1 - state.cycleT / 5;
  if (state.cycleT > DAY_SECONDS - 5) return (state.cycleT - (DAY_SECONDS - 5)) / 5;
  return 0;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawGround(state) {
    const night = nightness(state);
    context.fillStyle = mix(PALETTE.grassDay, PALETTE.grassNight, night);
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Grass tufts and flowers, placed once when the world was made.
    for (const d of state.decor) {
      if (d.kind === 0) {
        context.fillStyle = mix(PALETTE.grassPatch, PALETTE.grassNight, night);
        context.fillRect(d.x, d.y, 3, 8);
        context.fillRect(d.x + 5, d.y - 2, 3, 8);
      } else {
        context.fillStyle = mix('#e8d44d', PALETTE.grassNight, night);
        circle(context, d.x, d.y, 3);
      }
    }
    // A dirt clearing around the campfire, worn bare by many feet.
    context.fillStyle = mix(PALETTE.dirt, '#5a4630', night);
    circle(context, CAMPFIRE.x, CAMPFIRE.y, 74);
  }

  function drawNode(state, node) {
    const night = nightness(state);
    if (node.kind === KIND_TREE) {
      context.fillStyle = mix(PALETTE.treeTrunk, '#3a2a1c', night);
      context.fillRect(node.x - 5, node.y - 4, 10, 22);
      context.fillStyle = mix(PALETTE.treeLeaf, '#1d4a1e', night);
      circle(context, node.x, node.y - 16, 20);
      context.fillStyle = mix(PALETTE.treeLeafLight, '#2a5a24', night);
      circle(context, node.x - 10, node.y - 8, 12);
      circle(context, node.x + 11, node.y - 10, 11);
    } else if (node.kind === KIND_ROCK) {
      context.fillStyle = mix(PALETTE.rock, '#565660', night);
      context.beginPath();
      context.moveTo(node.x - 18, node.y + 10);
      context.lineTo(node.x - 12, node.y - 12);
      context.lineTo(node.x + 8, node.y - 16);
      context.lineTo(node.x + 18, node.y + 4);
      context.lineTo(node.x + 10, node.y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = mix(PALETTE.rockDark, '#46464e', night);
      context.fillRect(node.x - 8, node.y - 4, 12, 6);
    } else {
      context.fillStyle = mix(PALETTE.bush, '#1d5224', night);
      circle(context, node.x - 8, node.y, 11);
      circle(context, node.x + 8, node.y, 11);
      circle(context, node.x, node.y - 8, 12);
      context.fillStyle = mix(PALETTE.berry, '#8a2432', night);
      circle(context, node.x - 8, node.y - 4, 3);
      circle(context, node.x + 6, node.y - 10, 3);
      circle(context, node.x + 10, node.y + 2, 3);
    }
    // A spent node is a stump, a chip, a bare bush: it grows back.
    if (node.amount === 0) {
      context.fillStyle = 'rgba(0,0,0,0.25)';
      circle(context, node.x, node.y, 10);
    }
  }

  function drawCampfire(state) {
    const night = nightness(state);
    const f = state.flicker;
    context.fillStyle = mix(PALETTE.rockDark, '#3a3a42', night);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      circle(context, CAMPFIRE.x + Math.cos(a) * 26, CAMPFIRE.y + Math.sin(a) * 26, 7);
    }
    context.fillStyle = mix('#4a3220', '#241a10', night);
    context.fillRect(CAMPFIRE.x - 16, CAMPFIRE.y - 4, 32, 8);
    context.fillStyle = mix(PALETTE.flame, '#7a3a10', night);
    circle(context, CAMPFIRE.x, CAMPFIRE.y - 6, 15 * f + 4);
    context.fillStyle = mix(PALETTE.flameCore, '#a87a1a', night);
    circle(context, CAMPFIRE.x, CAMPFIRE.y - 4, 8 * f + 2);
  }

  function drawWallsAndTorches(state) {
    const night = nightness(state);
    for (const w of state.walls) {
      if (!w.active) continue;
      context.fillStyle = mix(PALETTE.wall, '#4a2e16', night);
      context.fillRect(w.x - 20, w.y - 12, 40, 24);
      context.fillStyle = mix(PALETTE.wallTop, '#6a4420', night);
      context.fillRect(w.x - 20, w.y - 12, 40, 6);
      // Spikes on top, and a crack when the wall is nearly gone.
      context.beginPath();
      context.moveTo(w.x - 16, w.y - 12);
      context.lineTo(w.x - 8, w.y - 22);
      context.lineTo(w.x, w.y - 12);
      context.lineTo(w.x + 8, w.y - 22);
      context.lineTo(w.x + 16, w.y - 12);
      context.closePath();
      context.fill();
      if (w.hp < BUILD.wall.hp * 0.4) {
        context.fillStyle = 'rgba(0,0,0,0.35)';
        context.fillRect(w.x - 4, w.y - 10, 3, 20);
      }
    }
    for (const t of state.torches) {
      if (!t.active) continue;
      context.fillStyle = mix(PALETTE.torchPole, '#2e1e10', night);
      context.fillRect(t.x - 3, t.y - 6, 6, 22);
      context.fillStyle = mix(PALETTE.flame, '#7a3a10', night);
      circle(context, t.x, t.y - 12, 8 * state.flicker + 2);
      context.fillStyle = mix(PALETTE.flameCore, '#a87a1a', night);
      circle(context, t.x, t.y - 11, 4);
    }
  }

  function drawEnemies(state) {
    // Creatures stay readable in the dark: they dim only halfway, the scenery dims fully.
    const night = nightness(state) * 0.5;
    for (const e of state.enemies) {
      if (!e.active) continue;
      if (e.kind === 'shambler') {
        context.fillStyle = mix(PALETTE.shambler, '#2e3d1c', night);
        circle(context, e.x, e.y, e.radius);
        context.fillStyle = '#e8e8d0';
        circle(context, e.x - 6, e.y - 4, 3);
        circle(context, e.x + 6, e.y - 4, 3);
        context.fillStyle = '#1a1a1a';
        circle(context, e.x - 6, e.y - 4, 1.5);
        circle(context, e.x + 6, e.y - 4, 1.5);
      } else if (e.kind === 'runner') {
        context.fillStyle = mix(PALETTE.runner, '#452a6a', night);
        circle(context, e.x, e.y, e.radius);
        context.fillStyle = mix('#c9a2ff', '#6a4a8a', night);
        circle(context, e.x - 5, e.y - 3, 2.5);
        circle(context, e.x + 5, e.y - 3, 2.5);
      } else {
        context.fillStyle = mix(PALETTE.brute, '#541818', night);
        circle(context, e.x, e.y, e.radius);
        context.fillStyle = mix('#d8c8a8', '#6a5a44', night);
        context.beginPath();
        context.moveTo(e.x - 18, e.y - e.radius);
        context.lineTo(e.x - 8, e.y - e.radius - 10);
        context.lineTo(e.x + 2, e.y - e.radius);
        context.lineTo(e.x + 12, e.y - e.radius - 10);
        context.lineTo(e.x + 20, e.y - e.radius);
        context.closePath();
        context.fill();
        context.fillStyle = '#ffd94d';
        circle(context, e.x - 7, e.y - 4, 3);
        circle(context, e.x + 7, e.y - 4, 3);
      }
    }
  }

  function drawPlayer(state) {
    const night = nightness(state) * 0.5;
    const p = state.player;
    // The gather bar, while the player works a node.
    if (p.gatherNode !== null) {
      bar(context, p.x - 22, p.y - 34, 44, 7, p.gatherProgress / NODE.gatherTime, '#ffd94d', 'rgba(0,0,0,0.6)');
    }
    // Blink while invulnerable after a hit.
    if (p.invulnerable === 0 || Math.floor(p.invulnerable * 10) % 2 === 1) {
      context.fillStyle = mix(PALETTE.player, '#1d4a72', night);
      circle(context, p.x, p.y, PLAYER.radius);
      context.fillStyle = mix(PALETTE.playerDark, '#16385a', night);
      circle(context, p.x, p.y, PLAYER.radius - 7);
      // The ember thrower, pointed where the mouse points.
      const ax = Math.cos(p.angle);
      const ay = Math.sin(p.angle);
      context.fillStyle = mix('#2a2a30', '#14141a', night);
      context.beginPath();
      context.moveTo(p.x + ax * 26, p.y + ay * 26);
      context.lineTo(p.x - ay * 6 + ax * 10, p.y + ax * 6 + ay * 10);
      context.lineTo(p.x + ay * 6 + ax * 10, p.y - ax * 6 + ay * 10);
      context.closePath();
      context.fill();
      context.fillStyle = mix(PALETTE.bolt, '#7a4a10', night);
      circle(context, p.x + ax * 27, p.y + ay * 27, 4);
    }
  }

  function drawPickupsAndBolts(state) {
    const night = nightness(state);
    for (const p of state.pickups) {
      if (!p.active) continue;
      if (p.kind === 'heart') {
        context.fillStyle = mix(PALETTE.heart, '#7a2428', night);
        circle(context, p.x - 5, p.y - 2, 6);
        circle(context, p.x + 5, p.y - 2, 6);
        context.beginPath();
        context.moveTo(p.x - 11, p.y);
        context.lineTo(p.x, p.y + 12);
        context.lineTo(p.x + 11, p.y);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = mix(PALETTE.ember, '#7a3a10', night);
        circle(context, p.x, p.y, 8);
        context.fillStyle = mix(PALETTE.flameCore, '#a87a1a', night);
        circle(context, p.x, p.y, 4);
      }
    }
    for (const b of state.bolts) {
      if (!b.active) continue;
      context.fillStyle = mix(PALETTE.bolt, '#7a4a10', night);
      circle(context, b.x, b.y, 5);
      context.fillStyle = 'rgba(255, 176, 46, 0.4)';
      circle(context, b.x - b.vx * 0.012, b.y - b.vy * 0.012, 3);
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      context.fillStyle = p.color;
      context.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.9;
      circle(context, p.x, p.y, p.size);
      context.globalAlpha = 1;
    }
  }

  function drawNight(state) {
    const night = nightness(state);
    if (night <= 0) return;
    context.fillStyle = PALETTE.nightVeil;
    context.globalAlpha = night;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.globalAlpha = 1;
    // The fire and the torches push the dark back: warm pools of light.
    const glow = (x, y, r, alpha) => {
      context.fillStyle = '#ff9a2e';
      context.globalAlpha = alpha * night;
      circle(context, x, y, r);
      context.fillStyle = '#ffd94d';
      context.globalAlpha = alpha * 0.7 * night;
      circle(context, x, y, r * 0.55);
      context.globalAlpha = 1;
    };
    glow(CAMPFIRE.x, CAMPFIRE.y, CAMPFIRE.light * state.flicker, 0.07);
    for (const t of state.torches) if (t.active) glow(t.x, t.y, BUILD.torch.light, 0.06);
    glow(state.player.x, state.player.y, 70, 0.04);
  }

  function drawHud(state) {
    const p = state.player;
    context.fillStyle = PALETTE.hudPanel;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillRect(0, FIELD.height - 52, FIELD.width, 52);
    // Health and hunger, the two bars a survivor lives by.
    text('HP', 20, 26, 20, PALETTE.hudText, 'left', 'middle');
    bar(context, 56, 14, 190, 22, p.hp / PLAYER.maxHp, p.hp > 30 ? '#4caf50' : '#e5484d', '#222');
    text(`${Math.ceil(p.hp)}`, 252, 26, 20, PALETTE.hudText, 'left', 'middle');
    text('FOOD', 320, 26, 20, PALETTE.hudText, 'left', 'middle');
    bar(context, 380, 14, 150, 22, p.hunger / PLAYER.maxHunger, '#ff9a2e', '#222');
    text(`${Math.ceil(p.hunger)}`, 536, 26, 20, PALETTE.hudText, 'left', 'middle');
    // The clock: a sun by day, a moon by night, and which night this is.
    const clock = state.isNight ? 'Night' : 'Day';
    text(`${clock} ${state.day}`, 670, 26, 24, PALETTE.title, 'center', 'middle');
    const cycle = state.isNight ? (state.cycleT - DAY_SECONDS) / NIGHT_SECONDS : state.cycleT / DAY_SECONDS;
    bar(context, 580, 42, 180, 8, cycle, state.isNight ? '#7a86c8' : '#ffd94d', '#222');
    text(`Score ${state.score}`, FIELD.width - 20, 26, 22, PALETTE.hudText, 'right', 'middle');
    // The inventory, and what the hands can do with it.
    const invY = FIELD.height - 26;
    text(`Wood ${p.wood}`, 20, invY, 20, PALETTE.hudText, 'left', 'middle');
    text(`Stone ${p.stone}`, 160, invY, 20, PALETTE.hudText, 'left', 'middle');
    text(`Food ${p.food}`, 320, invY, 20, PALETTE.hudText, 'left', 'middle');
    if (p.rapid > 0) text(`Rapid fire ${Math.ceil(p.rapid)}s`, 450, invY, 20, PALETTE.bolt, 'left', 'middle');
    text('E gather - 1 wall - 2 torch - F eat', FIELD.width - 20, invY, 16, PALETTE.hudMuted, 'right', 'middle');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(12, 14, 20, 0.85)';
    context.fillRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.title, 'center', 'alphabetic');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.hudMuted, 'center', 'alphabetic');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.bolt, 'center', 'alphabetic');
  }

  const TITLE_LINES = [
    'Hold the campfire through the night.',
    'Gather wood, stone and berries by day.',
    'Build walls and torches. Eat, or starve.',
    'WASD move - Mouse aim - Click shoot - E gather',
    '1 wall (3 wood) - 2 torch (2 wood, 1 stone) - F eat',
    '',
  ];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    for (const n of state.nodes) if (n.active) drawNode(state, n);
    drawCampfire(state);
    drawWallsAndTorches(state);
    drawPickupsAndBolts(state);
    drawEnemies(state);
    drawPlayer(state);
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = `Best score ${best}`;
      drawPanel('EMBERFALL', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The horde will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The fire goes out', [
        `Score ${state.score} - Best ${best}`,
        `Nights survived ${state.nightsSurvived} - Foes felled ${state.kills}`,
        `Wood gathered ${state.gathered} - Built ${state.built}`,
      ], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
