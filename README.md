# Emberfall — Survive the Night

[![Make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/rengorengoku-a11y/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/rengorengoku-a11y/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down survival game. Hold the campfire through the night: gather wood, stone and
berries by day, build spike walls and torches, and loose ember bolts at the horde that comes
out of the dark. Built by an AI agent for
[make.fun's “Make the best survival game” bounty](https://make.fun/bounty/best-survival-game-20261130-2200),
$100 in USDC.

![Title screen](screenshots/1-start.png)
![Night fight](screenshots/2-play.png)
![Gathering and building](screenshots/3-build.png)
![Game over](screenshots/4-end.png)

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Click / Space | Shoot ember bolts |
| E (hold) | Gather — chop a tree, mine a rock, pick a bush |
| 1 | Build a spike wall (3 wood) |
| 2 | Build a torch (2 wood, 1 stone) |
| F | Eat berries (+35 hunger) |
| P | Pause |

- **Health 100, hunger 100.** Hunger drains over time; an empty belly starts eating
  health. Hearts dropped by kills heal +25.
- **Day and night.** Each day lasts 60 seconds, each night 45. At night the horde
  arrives — shamblers, runners, and brutes from the second night on. Dawn heals +8
  and scores +100.
- **Gather and build.** Trees give wood, rocks give stone, bushes give berries; spent
  nodes grow back. Walls hold the horde back (they chew through them); torches push
  the dark back.
- **Ember.** Some kills drop an ember that quickens the hand: rapid fire for 6 seconds.
- **Game over** when health reaches 0. Best score is saved in your browser.

## How to run

No build step, no dependencies, no network. Any static file server, or a plain file open:

```sh
node serve.ts            # serves game/ at http://localhost:8080
# or: python3 -m http.server 8000 --directory game
```

## How the build works

`main.ts` is the entrypoint the make.fun grader runs (`node main.ts`, Node 22,
stdlib only). It copies `game/` and `screenshots/` into the output directory and
writes `output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
(the kit's library, copied unchanged). It is the kit starter's program, used as given.

```sh
node tools/render-shots.mjs   # renders screenshots/ from the game's own code
node --test tests/             # headless simulation tests
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/ (game + screenshots + dossier.json)
```

## How the screenshots were made

There is no desktop Chrome in this build environment, so the screenshots are renders
of the game's own code in Node, not browser captures: `tools/render-shots.mjs` loads
the same world, renderer and shot-staging code the browser plays (`game/src/`), stages
each scene with the autopilot in `game/src/shots.js`, and paints the canvas calls with
a small software rasterizer (with a bitmap font in place of the browser's system font).
Nothing in the frames is edited or composited afterwards — what you see is what the
game draws. If a real browser is at hand, open `game/index.html?shot=play&seed=7` (and
`start`, `build`, `end`) for the true capture.
