// maze.js — procedural maze generation and solving.
// Recursive backtracker carves the corridors, then a few extra walls are
// braided open so wrong turns loop back instead of always dead-ending.
// Breadth-first search proves solvability and places the key, gate, coins,
// traps and wisps where they change the route rather than decorate it.

import { makeRng } from './random.js';

export const TILE = { WALL: 1, FLOOR: 0, GATE: 2 };
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const keyOf = (x, y) => x + ',' + y;

export function generateMaze(cols, rows, loops, rng) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(TILE.WALL));
  const stack = [[1, 1]];
  grid[1][1] = TILE.FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, cx + dx, cy + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === TILE.WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = rng.pick(options);
    grid[wy][wx] = TILE.FLOOR;
    grid[ny][nx] = TILE.FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through interior walls that join two corridors.
  let opened = 0, guard = 0;
  while (opened < loops && guard++ < loops * 60) {
    const x = rng.int(1, cols - 2), y = rng.int(1, rows - 2);
    if (grid[y][x] !== TILE.WALL) continue;
    const horizontal = grid[y][x - 1] === TILE.FLOOR && grid[y][x + 1] === TILE.FLOOR;
    const vertical = grid[y - 1][x] === TILE.FLOOR && grid[y + 1][x] === TILE.FLOOR;
    if (horizontal !== vertical) { grid[y][x] = TILE.FLOOR; opened++; }
  }
  return grid;
}

export function bfsPath(grid, start, goal, blocked = new Set()) {
  const cols = grid[0].length, rows = grid.length;
  const prev = new Map([[keyOf(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) {
      const path = [];
      let node = cur;
      while (node) { path.push(node); node = prev.get(keyOf(node.x, node.y)); }
      return path.reverse();
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === TILE.WALL || blocked.has(keyOf(nx, ny))) continue;
      if (prev.has(keyOf(nx, ny))) continue;
      prev.set(keyOf(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function bfsDistances(grid, start, blocked = new Set()) {
  const cols = grid[0].length, rows = grid.length;
  const dist = new Map([[keyOf(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(keyOf(cur.x, cur.y));
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === TILE.WALL || blocked.has(keyOf(nx, ny))) continue;
      if (dist.has(keyOf(nx, ny))) continue;
      dist.set(keyOf(nx, ny), d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === TILE.FLOOR) cells.push({ x, y });
  return cells;
}

function deadEnds(grid) {
  return floorCells(grid).filter(({ x, y }) =>
    DIRS.filter(([dx, dy]) => grid[y + dy] && grid[y + dy][x + dx] === TILE.FLOOR).length === 1);
}

// Builds one level: start top-left, exit at the farthest reachable cell,
// the gate on the solution path near the exit and the key in a dead end
// that is reachable without opening the gate — so the level is always
// solvable, but never by walking straight at the exit.
export function buildLevel(spec, levelIndex, seed) {
  const rng = makeRng(seed * 100003 + levelIndex * 7919 + 17);
  const grid = generateMaze(spec.cols, spec.rows, spec.loops, rng);
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(grid, start);
  let exit = start, best = -1;
  for (const cell of floorCells(grid)) {
    const d = dist.get(keyOf(cell.x, cell.y)) ?? 0;
    if (d > best) { best = d; exit = cell; }
  }
  const solution = bfsPath(grid, start, exit);
  let gate = null, key = null;
  if (spec.door && solution.length > 12) {
    // The gate must truly cut the exit off (braided loops let you walk
    // around a merely on-path cell), so search every corridor cell for an
    // articulation point: blocking it disconnects the exit, the far side
    // is a small exit chamber, and a dead end on the near side hides the key.
    const onSol = new Set(solution.map((c) => keyOf(c.x, c.y)));
    gate = { ...solution[Math.floor(solution.length * 0.72)] };
    const blocked = new Set([keyOf(gate.x, gate.y)]);
    // Seal every bypass: while a gate-free route to the exit exists, wall
    // off one of its off-solution cells. The solution itself stays intact,
    // so the level remains solvable once the gate opens.
    for (let guard = 0; guard < 200; guard++) {
      const bypass = bfsPath(grid, start, exit, blocked);
      if (!bypass) break;
      const sealable = bypass.filter((c) => !onSol.has(keyOf(c.x, c.y)));
      if (!sealable.length) break;
      const cell = sealable[Math.floor(sealable.length / 2)];
      grid[cell.y][cell.x] = TILE.WALL;
    }
    const reach = bfsDistances(grid, start, blocked);
    const hiding = deadEnds(grid)
      .filter((c) => reach.has(keyOf(c.x, c.y)) && !(c.x === start.x && c.y === start.y))
      .sort((a, b) => (reach.get(keyOf(b.x, b.y)) - reach.get(keyOf(a.x, a.y))));
    if (hiding.length) key = { ...hiding[0] };
    else {
      // No dead end on the near side: hide the key at its farthest cell.
      let far = null, farD = -1;
      for (const [k, d] of reach) {
        if (d > farD && k !== keyOf(start.x, start.y)) { farD = d; far = k; }
      }
      if (far) { const [x, y] = far.split(',').map(Number); key = { x, y }; }
    }
    if (gate && key) grid[gate.y][gate.x] = TILE.GATE;
    else { gate = null; key = null; }
  }
  const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  if (key) taken.add(keyOf(key.x, key.y));
  if (gate) taken.add(keyOf(gate.x, gate.y));
  const onSolution = new Set(solution.map((c) => keyOf(c.x, c.y)));
  const ends = rng.shuffle(deadEnds(grid).filter((c) => !taken.has(keyOf(c.x, c.y))));
  const coins = [];
  for (const cell of ends) {
    if (coins.length >= spec.coins) break;
    coins.push({ ...cell, gem: coins.length === 0, taken: false });
    taken.add(keyOf(cell.x, cell.y));
  }
  const rest = rng.shuffle(floorCells(grid).filter((c) => !taken.has(keyOf(c.x, c.y))));
  for (const cell of rest) {
    if (coins.length >= spec.coins) break;
    coins.push({ ...cell, gem: false, taken: false });
    taken.add(keyOf(cell.x, cell.y));
  }
  // Traps sit on or beside the solution so careless speed costs time,
  // but never on the only tile you must cross twice in a row.
  const traps = [];
  const trapSpots = rng.shuffle(solution.filter((c, i) =>
    i > 5 && i < solution.length - 3 && !taken.has(keyOf(c.x, c.y))));
  for (const cell of trapSpots) {
    if (traps.length >= spec.traps) break;
    if (traps.some((t) => Math.abs(t.x - cell.x) + Math.abs(t.y - cell.y) < 4)) continue;
    traps.push({ ...cell, armed: true, cool: 0 });
    taken.add(keyOf(cell.x, cell.y));
  }
  // Wisps patrol a short corridor stretch far from the start.
  const wisps = [];
  const wispSpots = rng.shuffle(floorCells(grid).filter((c) =>
    (dist.get(keyOf(c.x, c.y)) ?? 0) > solution.length * 0.45 && !taken.has(keyOf(c.x, c.y))));
  for (const cell of wispSpots) {
    if (wisps.length >= spec.wisps) break;
    if (wisps.some((w) => Math.abs(w.x - cell.x) + Math.abs(w.y - cell.y) < 7)) continue;
    wisps.push({ x: cell.x + 0.5, y: cell.y + 0.5, home: { ...cell }, target: null, speed: 1.15 + levelIndex * 0.12, phase: rng.range(0, 6) });
    taken.add(keyOf(cell.x, cell.y));
  }
  return {
    spec, grid, cols: spec.cols, rows: spec.rows, start, exit, gate, key,
    gateOpen: !gate, coins, traps, wisps, solution,
    explored: new Set(), thread: [], markers: [],
  };
}

export function isSolid(level, x, y) {
  if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) return true;
  const tile = level.grid[y][x];
  return tile === TILE.WALL || (tile === TILE.GATE && !level.gateOpen);
}
