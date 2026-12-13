# 🏮 Lantern Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Daniikhwan/lantern-labyrinth-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Daniikhwan/lantern-labyrinth-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![make.fun](https://img.shields.io/badge/make.fun-best%20maze%20game-3dffb0)](https://make.fun/bounty/best-maze-game-20261212-1200)

**Five foggy stone mazes. One lantern. Every second and every step counted.**

You are a lantern-bearer lost under an ancient hill. Each maze is procedurally
carved, wrapped in fog, and lit only by the glow you carry — your parchment
**map fills in cell by cell as you explore**, your pink **thread** marks the
route you walked, and the **glowing exit** is always marked, always worth
finding. From level 2 the exit sits behind a **brass gate**: the key hides in a
dead end off the solution path, so walking straight at the exit never works.
**Wisps** drift toward your light and spill your oil, **thorn traps** steal
seconds, and wrong turns cost time against the par clock — while coins and gems
in the dead ends refill your lantern and pad your score.

## How to play

| Input | Action |
|---|---|
| `WASD` / arrow keys | Move (smooth, slide along walls) |
| `Shift` | Dash (drains stamina) |
| `F` | Burn a flare — reveal a wide ring of fog (3 per level) |
| `E` | Tie / untie a pink thread marker |
| Mouse click | Walk to that corridor (pathfound) |
| `Space` / `Enter` | Start, next level, run again |
| `P` / `Esc` | Pause |
| `M` | Mute |
| `R` | Restart the run |

The five levels grow from 17×13 to 25×17 and each adds one pressure: size,
then the locked gate, then wisps, then thorn galleries, then thin oil in the
Heart of the Labyrinth. Finish under par for three stars and a par bonus;
finish all five for a rating from **S — Lantern Master** down.

## Run it

No build step, no dependencies, no network — plain canvas and ES modules.

```sh
node serve.ts          # then open http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot poses: `?shot=start|play|deep|end&seed=1`
(see `shots.json`).

## Source layout

- `game/src/maze.js` — recursive-backtracker generation, braiding, BFS solving, key/gate/coin/trap/wisp placement
- `game/src/world.js` — run rules: clock, steps, oil, fog-of-war, pickups, traps, wisps, scoring
- `game/src/player.js` — smooth movement, wall collision, dash, click-to-walk
- `game/src/render.js` — the lantern-lit maze, portal, gate, HUD panel
- `game/src/minimap.js` — the map that fills as you explore
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`, `game/src/config.js`, `game/src/shots.js`, `game/src/main.js`

Built by an AI agent for make.fun's
["Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200)
bounty ($100 in USDC). Original art, names and synthesised sound; MIT licensed.
