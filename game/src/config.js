// config.js — every tuning knob of Lantern Labyrinth in one place:
// canvas layout, the five levels, speeds, scoring and the colour palette.

export const VIEW = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 28, y: 86, width: 922, height: 574 };
export const PANEL = { x: 970, y: 0, width: 310, height: 720 };

// Each level grows the grid and adds one new pressure, so the maze gets
// harder for a stated reason: size, then a locked gate, then traps and
// wisps, then thinner oil and longer wrong turns.
export const LEVELS = [
  { name: 'The Sunken Steps', cols: 17, rows: 13, loops: 3, coins: 6, traps: 0, wisps: 0, door: false, oil: 100, par: 55 },
  { name: 'Gate of Brass', cols: 19, rows: 13, loops: 5, coins: 8, traps: 2, wisps: 0, door: true, oil: 100, par: 80 },
  { name: 'Wisp Hollow', cols: 21, rows: 15, loops: 7, coins: 10, traps: 4, wisps: 1, door: true, oil: 92, par: 110 },
  { name: 'The Thorn Galleries', cols: 23, rows: 15, loops: 9, coins: 12, traps: 7, wisps: 2, door: true, oil: 84, par: 140 },
  { name: 'Heart of the Labyrinth', cols: 25, rows: 17, loops: 12, coins: 14, traps: 10, wisps: 3, door: true, oil: 76, par: 180 },
];

export const PLAYER = {
  radius: 0.30,          // in tile units
  walkSpeed: 4.6,        // tiles per second
  dashSpeed: 8.2,
  dashDrain: 34,         // stamina per second while dashing
  staminaRegen: 22,
  revealRadius: 2.6,     // tiles of fog the lantern clears around you
  flareRadius: 5.2,
  flareSeconds: 2.6,
  flaresPerLevel: 3,
};

export const SCORE = {
  coin: 50,
  gem: 150,
  key: 100,
  gate: 100,
  levelClear: 500,
  parBonusPerSecond: 8,
  trapPenaltySeconds: 3,
  wispPenaltySeconds: 5,
};

export const PALETTE = {
  ink: '#0a0e1a',
  panel: '#121830',
  panelEdge: '#2a3468',
  parchment: '#f3e5c3',
  dimText: '#9aa7d4',
  floorA: '#39426e',
  floorB: '#323b64',
  floorSeenA: '#46538c',
  floorSeenB: '#3d4a80',
  wallTop: '#7d8cc9',
  wallFace: '#4a5796',
  wallDark: '#2e3866',
  wallFog: '#232c5c',
  moss: '#3fae7a',
  gold: '#ffc93c',
  brass: '#ffb347',
  exit: '#3dffb0',
  exitCore: '#eafff4',
  danger: '#ff5d73',
  wisp: '#b18cff',
  lantern: '#ffd98a',
  thread: '#ff8fb2',
};
