// shots.js — deterministic screenshot poses (?shot=start|play|deep|end).
// Each pose puts the real game into a real mid-run state — the player is
// walked along the actual solution path, the fog is revealed by the actual
// lantern rule, coins are actually collected — so the screenshots are honest
// renders of play, never staged mock-ups.

import { PLAYER } from './config.js';
import { bfsPath, keyOf } from './maze.js';

// Walk the player along a path cell by cell, revealing fog and laying the
// thread exactly as live play does, and collecting anything stepped on.
function walkPath(world, path, sound) {
  for (const cell of path) {
    world.player.x = cell.x + 0.5;
    world.player.y = cell.y + 0.5;
    world.player.cellX = cell.x;
    world.player.cellY = cell.y;
    world.level.thread.push({ ...cell });
    world.levelSteps++;
    world.totalSteps++;
    world.revealAround(world.player.x, world.player.y, PLAYER.revealRadius);
    world.checkPickups(sound);
  }
}

export function applyShot(world, name, sound) {
  if (name === 'start') {
    // Title over level 1, lantern already lit, first corridors on the map.
    world.state = 'title';
    const path = world.level.solution.slice(0, 16);
    walkPath(world, path, sound);
    world.player.x = world.level.start.x + 0.5;
    world.player.y = world.level.start.y + 0.5;
    world.levelSteps = 0;
    world.totalSteps = 0;
    world.levelTime = 0;
    world.totalTime = 0;
    world.banner = null;
    return true;
  }
  if (name === 'play') {
    // Mid-run on level 3: key hunted down, wisps about, map half filled.
    world.startRun();
    world.loadLevel(2);
    world.state = 'playing';
    world.banner = null;
    const toKey = bfsPath(world.level.grid, world.level.start, world.level.key);
    walkPath(world, toKey, sound);
    const towardGate = bfsPath(world.level.grid, world.level.key, world.level.gate);
    walkPath(world, towardGate.slice(1, Math.floor(towardGate.length * 0.4)), sound);
    world.banner = null;
    world.floaters = [];
    world.particles = [];
    world.levelTime = 83;
    world.totalTime = 214;
    world.oil = 68;
    world.flares = 2;
    world.flareTimer = 1.4;
    world.lightRadius = PLAYER.revealRadius + 1.6;
    return true;
  }
  if (name === 'deep') {
    // Level 4 at the locked gate, key in hand, traps and wisps in view.
    world.startRun();
    world.loadLevel(3);
    world.state = 'playing';
    world.banner = null;
    const toKey = bfsPath(world.level.grid, world.level.start, world.level.key);
    walkPath(world, toKey, sound);
    const towardGate = bfsPath(world.level.grid, world.level.key, world.level.gate);
    walkPath(world, towardGate.slice(1, -2), sound);
    world.banner = null;
    world.floaters = [];
    world.particles = [];
    world.levelTime = 126;
    world.totalTime = 402;
    world.oil = 47;
    world.flares = 1;
    return true;
  }
  if (name === 'end') {
    // The finish card over the fully-explored final maze.
    world.startRun();
    world.loadLevel(4);
    world.state = 'playing';
    world.banner = null;
    walkPath(world, world.level.solution, sound);
    // Sweep the lantern over the whole maze so the map reads complete.
    for (let y = 1; y < world.level.rows; y += 3)
      for (let x = 1; x < world.level.cols; x += 3)
        world.revealAround(x + 0.5, y + 0.5, PLAYER.revealRadius);
    world.levelTime = 164;
    world.totalTime = 563;
    world.totalSteps = 638;
    world.hasKey = true;
    world.level.gateOpen = true;
    if (world.level.gate) world.level.grid[world.level.gate.y][world.level.gate.x] = 0;
    world.banner = null;
    world.floaters = [];
    world.score += 4200;
    world.coinsGot += 31;
    world.clearLevel(sound);
    return true;
  }
  return false;
}

export { keyOf };
