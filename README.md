# moonkick

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Yirinhana/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Yirinhana/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Moonkick — the Lunar Cup. 3v3 football on a crater pitch under a black sky, with Earth watching from above. The ball hangs in long, slow arcs in one-sixth gravity and kicks up moon dust; sprinting burns oxygen. One 90-second half, a scoreboard, a clock, and a trophy at the end.

## The run

- **One idea, one picture:** no grass anywhere — a grey crater pitch, glowing chalk lines, moonwhite astronauts against molten-orange ones, Earth in the sky. The screenshots are the game.
- **Low gravity is the mechanic:** shots float and drop late, so keepers are a step behind; the ball's shadow tells you where it will land.
- **Oxygen is the resource:** sprinting drains it, easing off refills it. A gassed striker walks home.
- **A match that ends:** 90 seconds on the clock, kick-off after every goal, full-time whistle, final score, shot counts and a best player, then a rematch with R.
- **Sound:** everything is synthesised live with WebAudio — no audio files, no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — the game is plain static files, no build step, no network request, no library.

- **WASD / arrows** — move · **Shift** — sprint (uses oxygen) · **Space / click** — shoot toward the mouse
- **P** — pause · **M** — mute · **R** — rematch after full time

## Layout

- `game/index.html` — the page
- `game/src/config.js` — every tuning number, the pitch, the teams, the match
- `game/src/rng.js` — seeded randomness (deterministic screenshot runs)
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/input.js` — keyboard + mouse, in world coordinates
- `game/src/world.js` — the lunar plain: stars, craters, dust
- `game/src/ball.js` — the ball: low-gravity arcs, bounce, goal-line rules
- `game/src/player.js` — the astronauts: movement, sprint/oxygen, AI
- `game/src/game.js` — phases, control, kicks, goals, the clock, full time
- `game/src/render.js` — all canvas drawing and the HUD
- `game/src/shots.js` — staged screenshot runs (fixed scenes, seeded)
- `game/src/main.js` — fixed-timestep bootstrap
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` and writes `dossier.json`
