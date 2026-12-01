// The game's rules and state, with no drawing and no browser in it: the survivor, the
// campfire, the day-night cycle, hunger, gathering nodes, building, the night horde and the
// ember bolts that hold it back. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (sound, announcements) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import {
  BUILD, CAMPFIRE, DAY_SECONDS, ENEMY, FIELD, NIGHT_SECONDS, NODE, PICKUP, PLAYER, POOL, SPAWN,
} from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_PICKUP = 4;
export const EVENT_BUILD = 8;
export const EVENT_OVER = 16;
export const EVENT_NIGHT = 32;
export const EVENT_DAY = 64;
export const EVENT_GATHER = 128;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, angle: 0, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
    wood: 0, stone: 0, food: 0, rapid: 0, invulnerable: 0, boltTimer: 0,
    gatherProgress: 0, gatherNode: null,
  };
  const enemies = [];
  for (let i = 0; i < POOL.enemies; i += 1) {
    enemies.push({ active: false, kind: 'shambler', x: 0, y: 0, hp: 0, speed: 0, damage: 0, radius: 0, score: 0, attackCd: 0 });
  }
  const nodes = [];
  for (let i = 0; i < POOL.nodes; i += 1) {
    nodes.push({ active: false, kind: KIND_TREE, x: 0, y: 0, amount: 0, maxAmount: 0, regrow: 0 });
  }
  const walls = [];
  for (let i = 0; i < POOL.walls; i += 1) walls.push({ active: false, x: 0, y: 0, hp: 0 });
  const torches = [];
  for (let i = 0; i < POOL.torches; i += 1) torches.push({ active: false, x: 0, y: 0 });
  const bolts = [];
  for (let i = 0; i < POOL.bolts; i += 1) bolts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const pickups = [];
  for (let i = 0; i < POOL.pickups; i += 1) pickups.push({ active: false, kind: 'heart', x: 0, y: 0 });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const decor = [];
  for (let i = 0; i < 48; i += 1) decor.push({ x: 0, y: 0, kind: 0 });

  const state = {
    player, enemies, nodes, walls, torches, bolts, pickups, particles, decor,
    cycleT: 0, day: 1, isNight: false, flicker: 0,
    score: 0, kills: 0, gathered: 0, built: 0, nightsSurvived: 0, elapsed: 0,
    spawnTimer: 0, toSpawn: 0,
  };

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.6);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.life = 0.35 + random() * 0.3;
      p.maxLife = p.life;
      p.size = 2 + random() * 3;
      p.color = color;
    }
  }

  function placeNodes() {
    const kinds = [];
    for (let i = 0; i < 10; i += 1) kinds.push(KIND_TREE);
    for (let i = 0; i < 8; i += 1) kinds.push(KIND_ROCK);
    for (let i = 0; i < 8; i += 1) kinds.push(KIND_BUSH);
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const kind = kinds[i];
      const spec = kind === KIND_TREE ? NODE.tree : kind === KIND_ROCK ? NODE.rock : NODE.bush;
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries += 1) {
        x = 70 + random() * (FIELD.width - 140);
        y = 70 + random() * (FIELD.height - 140);
        if (dist2(x, y, CAMPFIRE.x, CAMPFIRE.y) > 130 * 130) break;
      }
      node.active = true;
      node.kind = kind;
      node.x = x;
      node.y = y;
      node.amount = spec.yield;
      node.maxAmount = spec.yield;
      node.regrow = 0;
    }
    for (let i = 0; i < decor.length; i += 1) {
      decor[i].x = 20 + random() * (FIELD.width - 40);
      decor[i].y = 20 + random() * (FIELD.height - 40);
      decor[i].kind = random() < 0.7 ? 0 : 1;
    }
  }

  function reset() {
    player.x = CAMPFIRE.x + 96;
    player.y = CAMPFIRE.y + 48;
    player.angle = -Math.PI / 2;
    player.hp = PLAYER.maxHp;
    player.hunger = PLAYER.maxHunger;
    player.wood = 0;
    player.stone = 0;
    player.food = 0;
    player.rapid = 0;
    player.invulnerable = 0;
    player.boltTimer = 0;
    player.gatherProgress = 0;
    player.gatherNode = null;
    for (const e of enemies) e.active = false;
    for (const w of walls) w.active = false;
    for (const t of torches) t.active = false;
    for (const b of bolts) b.active = false;
    for (const p of pickups) p.active = false;
    for (const p of particles) p.active = false;
    placeNodes();
    state.cycleT = 0;
    state.day = 1;
    state.isNight = false;
    state.flicker = 0;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.built = 0;
    state.nightsSurvived = 0;
    state.elapsed = 0;
    state.spawnTimer = 0;
    state.toSpawn = 0;
  }

  function spawnEnemy() {
    const e = free(enemies);
    if (e === null) return;
    const night = state.day;
    const roll = random();
    let kind = 'shambler';
    if (night >= 2 && roll < 0.15) kind = 'brute';
    else if (roll < 0.45) kind = 'runner';
    const spec = ENEMY[kind];
    // Step out of the dark at a field edge, far from the fire's light.
    const side = Math.floor(random() * 4);
    if (side === 0) { e.x = random() * FIELD.width; e.y = -30; }
    else if (side === 1) { e.x = random() * FIELD.width; e.y = FIELD.height + 30; }
    else if (side === 2) { e.x = -30; e.y = random() * FIELD.height; }
    else { e.x = FIELD.width + 30; e.y = random() * FIELD.height; }
    e.active = true;
    e.kind = kind;
    e.hp = spec.hp + (night - 1) * 4;
    e.speed = spec.speed;
    e.damage = spec.damage;
    e.radius = spec.radius;
    e.score = spec.score;
    e.attackCd = 0;
  }

  function dropPickup(x, y) {
    const roll = random();
    const p = free(pickups);
    if (p === null) return;
    if (roll < PICKUP.heart.chance) {
      p.active = true;
      p.kind = 'heart';
      p.x = x;
      p.y = y;
    } else if (roll < PICKUP.heart.chance + PICKUP.ember.chance) {
      p.active = true;
      p.kind = 'ember';
      p.x = x;
      p.y = y;
    }
  }

  function solidAt(x, y, radius) {
    // Trees and rocks are solid; bushes are not. Walls are solid.
    for (const n of nodes) {
      if (!n.active || n.kind === KIND_BUSH) continue;
      const spec = n.kind === KIND_TREE ? NODE.tree : NODE.rock;
      if (dist2(x, y, n.x, n.y) < (radius + spec.radius * 0.7) ** 2) return n;
    }
    for (const w of walls) {
      if (!w.active) continue;
      if (dist2(x, y, w.x, w.y) < (radius + BUILD.wall.radius) ** 2) return w;
    }
    return null;
  }

  function tryBuild(kind) {
    const px = player.x + Math.cos(player.angle) * 44;
    const py = player.y + Math.sin(player.angle) * 44;
    if (px < 30 || px > FIELD.width - 30 || py < 30 || py > FIELD.height - 30) return false;
    if (dist2(px, py, CAMPFIRE.x, CAMPFIRE.y) < 70 * 70) return false;
    if (kind === 'wall') {
      if (player.wood < BUILD.wall.wood) return false;
      for (const w of walls) if (w.active && dist2(px, py, w.x, w.y) < 44 * 44) return false;
      const w = free(walls);
      if (w === null) return false;
      player.wood -= BUILD.wall.wood;
      w.active = true;
      w.x = px;
      w.y = py;
      w.hp = BUILD.wall.hp;
    } else {
      if (player.wood < BUILD.torch.wood || player.stone < BUILD.torch.stone) return false;
      for (const t of torches) if (t.active && dist2(px, py, t.x, t.y) < 44 * 44) return false;
      const t = free(torches);
      if (t === null) return false;
      player.wood -= BUILD.torch.wood;
      player.stone -= BUILD.torch.stone;
      t.active = true;
      t.x = px;
      t.y = py;
    }
    state.built += 1;
    burst(px, py, '#c9a35a', 8, 60);
    return true;
  }

  /**
   * One fixed step. `input` carries the move vector, aim, held buttons and one-shot actions
   * (see input.js). With `harmless` set (the title screen's backdrop) the clock idles in
   * daylight, nothing spawns and nothing can hurt the player.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.flicker = 0.75 + 0.25 * Math.sin(state.elapsed * 9) * Math.sin(state.elapsed * 5.3);

    // --- the clock: day, then night, then a new day ---
    if (!harmless) {
      const wasNight = state.isNight;
      state.cycleT += dt;
      const cycle = DAY_SECONDS + NIGHT_SECONDS;
      if (state.cycleT >= cycle) {
        state.cycleT -= cycle;
        state.day += 1;
        state.nightsSurvived += 1;
        state.score += 100;
        player.hp = Math.min(PLAYER.maxHp, player.hp + 8);
        events |= EVENT_DAY;
      }
      state.isNight = state.cycleT >= DAY_SECONDS;
      if (state.isNight && !wasNight) {
        state.toSpawn = SPAWN.perNight + (state.day - 1) * 4;
        state.spawnTimer = 1.2;
        events |= EVENT_NIGHT;
      }
    }

    // --- hunger, and starving when the belly is empty ---
    if (!harmless) {
      player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
      if (player.hunger === 0) {
        player.hp -= PLAYER.starveDps * dt;
        if (player.hp <= 0) {
          player.hp = 0;
          return events | EVENT_OVER;
        }
      }
    }

    // --- move, blocked by trees, rocks and walls ---
    const mx = input.mx || 0;
    const my = input.my || 0;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      const nx = player.x + (mx / len) * PLAYER.speed * dt;
      const ny = player.y + (my / len) * PLAYER.speed * dt;
      const r = PLAYER.radius;
      if (nx > r && nx < FIELD.width - r && solidAt(nx, player.y, r) === null) player.x = nx;
      if (ny > r && ny < FIELD.height - r && solidAt(player.x, ny, r) === null) player.y = ny;
    }
    player.angle = Math.atan2((input.aimY || 0) - player.y, (input.aimX || 0) - player.x);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.rapid > 0) player.rapid = Math.max(0, player.rapid - dt);
    if (player.boltTimer > 0) player.boltTimer = Math.max(0, player.boltTimer - dt);

    // --- shoot an ember bolt toward the aim ---
    if (input.shoot && player.boltTimer <= 0 && !harmless) {
      const b = free(bolts);
      if (b !== null) {
        const cooldown = player.rapid > 0 ? PLAYER.boltCooldown / 2.5 : PLAYER.boltCooldown;
        player.boltTimer = cooldown;
        b.active = true;
        b.x = player.x + Math.cos(player.angle) * (PLAYER.radius + 6);
        b.y = player.y + Math.sin(player.angle) * (PLAYER.radius + 6);
        b.vx = Math.cos(player.angle) * PLAYER.boltSpeed;
        b.vy = Math.sin(player.angle) * PLAYER.boltSpeed;
        b.life = PLAYER.boltRange / PLAYER.boltSpeed;
        burst(b.x, b.y, '#ffb02e', 2, 30);
      }
    }

    // --- gather: hold E beside a tree, rock or berry bush ---
    if (input.gather && !harmless) {
      let best = null;
      let bestD = NODE.gatherRange * NODE.gatherRange;
      for (const n of nodes) {
        if (!n.active) continue;
        const d = dist2(player.x, player.y, n.x, n.y);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best !== null) {
        if (player.gatherNode !== best) {
          player.gatherNode = best;
          player.gatherProgress = 0;
        }
        player.gatherProgress += dt;
        if (player.gatherProgress >= NODE.gatherTime) {
          player.gatherProgress = 0;
          best.amount -= 1;
          state.gathered += 1;
          state.score += 2;
          if (best.kind === KIND_TREE) player.wood += 1;
          else if (best.kind === KIND_ROCK) player.stone += 1;
          else player.food += 1;
          burst(best.x, best.y, best.kind === KIND_TREE ? '#7a5a2e' : best.kind === KIND_ROCK ? '#9a9aa2' : '#d9394f', 6, 50);
          events |= EVENT_GATHER;
          if (best.amount <= 0) {
            best.active = false;
            best.regrow = best.kind === KIND_TREE ? NODE.tree.regrow : best.kind === KIND_ROCK ? NODE.rock.regrow : NODE.bush.regrow;
          }
        }
      } else {
        player.gatherNode = null;
        player.gatherProgress = 0;
      }
    } else {
      player.gatherNode = null;
      player.gatherProgress = 0;
    }

    // --- one-shot actions: build, eat ---
    if (input.buildWall && tryBuild('wall')) events |= EVENT_BUILD;
    if (input.buildTorch && tryBuild('torch')) events |= EVENT_BUILD;
    if (input.eat && player.food > 0 && player.hunger < PLAYER.maxHunger) {
      player.food -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 35);
      events |= EVENT_PICKUP;
    }

    // --- nodes grow back ---
    for (const n of nodes) {
      if (n.active || n.regrow <= 0) continue;
      n.regrow -= dt;
      if (n.regrow <= 0) {
        n.active = true;
        n.amount = n.maxAmount;
      }
    }

    // --- the night horde arrives ---
    if (state.isNight && !harmless) {
      let alive = 0;
      for (const e of enemies) if (e.active) alive += 1;
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.toSpawn > 0 && alive < SPAWN.maxAlive) {
        spawnEnemy();
        state.toSpawn -= 1;
        state.spawnTimer = Math.max(SPAWN.minInterval, SPAWN.interval - SPAWN.intervalPerNight * (state.day - 1));
      }
    }

    // --- bolts fly, and find their mark ---
    for (const b of bolts) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > FIELD.width || b.y < 0 || b.y > FIELD.height) {
        b.active = false;
        continue;
      }
      for (const e of enemies) {
        if (!e.active) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (e.radius + 5) ** 2) {
          b.active = false;
          e.hp -= PLAYER.boltDamage;
          burst(b.x, b.y, '#ffb02e', 5, 90);
          if (e.hp <= 0) {
            e.active = false;
            state.kills += 1;
            state.score += e.score;
            dropPickup(e.x, e.y);
            burst(e.x, e.y, '#8a9a5a', 10, 110);
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }

    // --- enemies shamble toward the survivor (or chew through a wall in the way) ---
    for (const e of enemies) {
      if (!e.active) continue;
      if (e.attackCd > 0) e.attackCd -= dt;
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      let blocked = null;
      for (const w of walls) {
        if (!w.active) continue;
        if (dist2(e.x, e.y, w.x, w.y) < (e.radius + BUILD.wall.radius) ** 2) { blocked = w; break; }
      }
      if (blocked !== null) {
        if (e.attackCd <= 0) {
          blocked.hp -= e.damage;
          e.attackCd = 0.9;
          burst(blocked.x, blocked.y, '#a9743c', 4, 60);
          if (blocked.hp <= 0) {
            blocked.active = false;
            burst(blocked.x, blocked.y, '#8a5a2e', 12, 120);
          }
        }
        continue;
      }
      e.x += (dx / d) * e.speed * dt;
      e.y += (dy / d) * e.speed * dt;
      if (d < e.radius + PLAYER.radius + 2 && !harmless) {
        if (player.invulnerable === 0 && e.attackCd <= 0) {
          player.hp -= e.damage;
          player.invulnerable = PLAYER.invulnerable;
          e.attackCd = 0.9;
          burst(player.x, player.y, '#e5484d', 8, 100);
          events |= EVENT_HIT;
          if (player.hp <= 0) {
            player.hp = 0;
            return events | EVENT_OVER;
          }
        }
        // Shove the attacker back a step so it cannot sit inside the player.
        e.x -= (dx / d) * 6;
        e.y -= (dy / d) * 6;
      }
    }

    // --- keep the horde from stacking into one pile ---
    for (let i = 0; i < enemies.length; i += 1) {
      const a = enemies[i];
      if (!a.active) continue;
      for (let j = i + 1; j < enemies.length; j += 1) {
        const b = enemies[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = a.radius + b.radius;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / 2;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }

    // --- pickups: a heart, or an ember that quickens the hand ---
    for (const p of pickups) {
      if (!p.active) continue;
      if (dist2(p.x, p.y, player.x, player.y) < 28 * 28) {
        p.active = false;
        if (p.kind === 'heart') player.hp = Math.min(PLAYER.maxHp, player.hp + PICKUP.heart.heal);
        else player.rapid = PICKUP.ember.rapidSeconds;
        events |= EVENT_PICKUP;
      }
    }

    // --- particles fade ---
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
