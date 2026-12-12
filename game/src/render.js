// render.js — draws the whole scene on one canvas: the stone labyrinth lit
// by your lantern (fog beyond its glow), the exit portal, key, gate, coins,
// thorn traps, wisps, your pink thread, and the side panel with the timed,
// counted run — clock, steps, score, oil — plus the map that fills as you go.

import { LEVELS, MAZE_BOX, PALETTE, PANEL, VIEW } from './config.js';
import { keyOf, TILE } from './maze.js';
import { drawMinimap, roundRect } from './minimap.js';
import { tileHash } from './random.js';
import { formatTime } from './world.js';

export function mazeGeometry(level) {
  const tile = Math.floor(Math.min(MAZE_BOX.width / level.cols, MAZE_BOX.height / level.rows));
  return {
    tile,
    ox: MAZE_BOX.x + Math.floor((MAZE_BOX.width - tile * level.cols) / 2),
    oy: MAZE_BOX.y + Math.floor((MAZE_BOX.height - tile * level.rows) / 2),
  };
}

export function cellAtPoint(level, px, py) {
  const g = mazeGeometry(level);
  const x = Math.floor((px - g.ox) / g.tile);
  const y = Math.floor((py - g.oy) / g.tile);
  if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) return null;
  return { x, y };
}

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export function drawScene(ctx, world, time, muted) {
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, time);
  drawHeader(ctx, world);
  const g = mazeGeometry(world.level);
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 7;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawMaze(ctx, world, g, time);
  drawEntities(ctx, world, g, time);
  drawLanternGlow(ctx, world, g, time);
  drawParticles(ctx, world, g);
  ctx.restore();
  drawObjective(ctx, world);
  drawPanel(ctx, world, time, muted);
  if (world.banner && world.state === 'playing') drawBanner(ctx, world.banner);
  if (world.state === 'title') drawTitle(ctx, world, time);
  if (world.state === 'paused') drawOverlayCard(ctx, 'PAUSED', ['The lantern waits.', '', 'P or Esc — resume    R — restart run    M — mute']);
  if (world.state === 'levelclear') drawLevelClear(ctx, world);
  if (world.state === 'gameclear') drawGameClear(ctx, world, time);
  ctx.restore();
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createRadialGradient(490, 360, 80, 490, 360, 760);
  grad.addColorStop(0, '#18204a');
  grad.addColorStop(0.6, '#101736');
  grad.addColorStop(1, '#0a0e1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PANEL.x, VIEW.height);
  // Drifting dust motes in the dark.
  ctx.fillStyle = 'rgba(255,217,138,0.35)';
  for (let i = 0; i < 42; i++) {
    const x = (tileHash(i, 7, 3) * PANEL.x + Math.sin(time * 0.3 + i) * 9) % PANEL.x;
    const y = (tileHash(i, 11, 5) * VIEW.height + time * 6 * (0.4 + tileHash(i, 3, 9))) % VIEW.height;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawHeader(ctx, world) {
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '800 30px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('🏮 LANTERN LABYRINTH', 28, 42);
  ctx.font = '600 15px ' + FONT;
  ctx.fillStyle = PALETTE.dimText;
  const spec = LEVELS[world.levelIndex];
  ctx.fillText('Level ' + (world.levelIndex + 1) + ' of ' + LEVELS.length + ' · ' + spec.name
    + ' · par ' + formatTime(spec.par), 30, 66);
  // Level pips.
  for (let i = 0; i < LEVELS.length; i++) {
    ctx.fillStyle = i < world.levelIndex ? PALETTE.exit : i === world.levelIndex ? PALETTE.gold : '#2a3468';
    ctx.beginPath();
    ctx.arc(760 + i * 34, 36, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0e1a';
    ctx.font = '800 12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 760 + i * 34, 40);
    ctx.textAlign = 'left';
  }
}

function drawMaze(ctx, world, g, time) {
  const { level } = world;
  // Stone frame around the maze.
  ctx.fillStyle = '#0d1230';
  roundRect(ctx, g.ox - 12, g.oy - 12, level.cols * g.tile + 24, level.rows * g.tile + 24, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const px = g.ox + x * g.tile, py = g.oy + y * g.tile;
      const seen = level.explored.has(keyOf(x, y));
      const tile = level.grid[y][x];
      if (tile === TILE.WALL) drawWall(ctx, x, y, px, py, g.tile, seen);
      else drawFloor(ctx, x, y, px, py, g.tile, seen);
    }
  }

  // The pink thread of your route, drawn on the floor.
  if (level.thread.length > 1) {
    ctx.strokeStyle = 'rgba(255,143,178,0.75)';
    ctx.lineWidth = Math.max(2, g.tile * 0.09);
    ctx.lineJoin = 'round';
    ctx.setLineDash([g.tile * 0.28, g.tile * 0.18]);
    ctx.beginPath();
    level.thread.forEach((c, i) => {
      const px = g.ox + (c.x + 0.5) * g.tile, py = g.oy + (c.y + 0.5) * g.tile;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const m of level.markers) {
    const px = g.ox + (m.x + 0.5) * g.tile, py = g.oy + (m.y + 0.5) * g.tile;
    ctx.fillStyle = PALETTE.thread;
    ctx.beginPath();
    ctx.moveTo(px, py - g.tile * 0.34);
    ctx.lineTo(px + g.tile * 0.22, py);
    ctx.lineTo(px, py + g.tile * 0.34);
    ctx.lineTo(px - g.tile * 0.22, py);
    ctx.closePath();
    ctx.fill();
  }
  if (level.clickMark) {
    const px = g.ox + (level.clickMark.x + 0.5) * g.tile;
    const py = g.oy + (level.clickMark.y + 0.5) * g.tile;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, g.tile * 0.42 * (1.4 - level.clickMark.t), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFloor(ctx, x, y, px, py, tile, seen) {
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = seen
    ? (checker ? PALETTE.floorSeenA : PALETTE.floorSeenB)
    : (checker ? PALETTE.floorA : PALETTE.floorB);
  ctx.fillRect(px, py, tile, tile);
  if (seen) {
    // Flagstone seams and the odd crack of moss.
    ctx.strokeStyle = 'rgba(10,14,26,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    const h = tileHash(x, y, 21);
    if (h > 0.78) {
      ctx.fillStyle = 'rgba(63,174,122,0.5)';
      ctx.beginPath();
      ctx.ellipse(px + tile * (0.25 + h * 0.4), py + tile * 0.78, tile * 0.2, tile * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWall(ctx, x, y, px, py, tile, seen) {
  if (!seen) {
    ctx.fillStyle = PALETTE.wallFog;
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = 'rgba(125,140,201,0.38)';
    ctx.fillRect(px, py, tile, 4);
    return;
  }
  // Bevelled stone block: bright cap, shaded face, dark foot.
  ctx.fillStyle = PALETTE.wallFace;
  ctx.fillRect(px, py, tile, tile);
  ctx.fillStyle = PALETTE.wallTop;
  ctx.fillRect(px, py, tile, tile * 0.34);
  ctx.fillStyle = PALETTE.wallDark;
  ctx.fillRect(px, py + tile * 0.8, tile, tile * 0.2);
  ctx.strokeStyle = 'rgba(10,14,26,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
  const h = tileHash(x, y, 4);
  if (h > 0.72) { // mossy cap
    ctx.fillStyle = 'rgba(63,174,122,0.75)';
    ctx.beginPath();
    ctx.ellipse(px + tile * (0.2 + h * 0.5), py + tile * 0.16, tile * 0.26, tile * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (h < 0.16) { // a chiselled rune dot
    ctx.fillStyle = 'rgba(255,217,138,0.8)';
    ctx.beginPath();
    ctx.arc(px + tile / 2, py + tile * 0.56, Math.max(1.6, tile * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEntities(ctx, world, g, time) {
  const { level } = world;
  const cx = (c) => g.ox + (c.x + 0.5) * g.tile;
  const cy = (c) => g.oy + (c.y + 0.5) * g.tile;

  for (const trap of level.traps) {
    if (!level.explored.has(keyOf(trap.x, trap.y))) continue;
    const px = g.ox + trap.x * g.tile, py = g.oy + trap.y * g.tile;
    ctx.fillStyle = 'rgba(255,93,115,0.22)';
    ctx.fillRect(px + 2, py + 2, g.tile - 4, g.tile - 4);
    ctx.fillStyle = '#e8ecff';
    for (let i = 0; i < 3; i++) {
      const bx = px + g.tile * (0.22 + i * 0.28);
      ctx.beginPath();
      ctx.moveTo(bx - g.tile * 0.1, py + g.tile * 0.82);
      ctx.lineTo(bx, py + g.tile * (0.3 + Math.sin(time * 4 + i) * 0.05));
      ctx.lineTo(bx + g.tile * 0.1, py + g.tile * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (const coin of level.coins) {
    if (coin.taken || !level.explored.has(keyOf(coin.x, coin.y))) continue;
    const bob = Math.sin(time * 3.4 + coin.x * 1.7 + coin.y) * g.tile * 0.05;
    const px = cx(coin), py = cy(coin) + bob;
    if (coin.gem) {
      ctx.fillStyle = '#7df9ff';
      ctx.beginPath();
      ctx.moveTo(px, py - g.tile * 0.34);
      ctx.lineTo(px + g.tile * 0.26, py);
      ctx.lineTo(px, py + g.tile * 0.34);
      ctx.lineTo(px - g.tile * 0.26, py);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(px, py - g.tile * 0.34);
      ctx.lineTo(px + g.tile * 0.13, py - g.tile * 0.05);
      ctx.lineTo(px - g.tile * 0.13, py - g.tile * 0.05);
      ctx.closePath();
      ctx.fill();
    } else {
      const squash = Math.abs(Math.cos(time * 3 + coin.x));
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.ellipse(px, py, g.tile * 0.24 * (0.35 + squash * 0.65), g.tile * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b97e10';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.font = '800 ' + Math.round(g.tile * 0.3) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('¢', px, py + g.tile * 0.11);
      ctx.textAlign = 'left';
    }
  }

  if (level.key && !world.hasKey) drawKey(ctx, cx(level.key), cy(level.key), g.tile, time);
  if (level.gate && !level.gateOpen) drawGate(ctx, g.ox + level.gate.x * g.tile, g.oy + level.gate.y * g.tile, g.tile, world.hasKey, time);
  drawExit(ctx, cx(level.exit), cy(level.exit), g.tile, time);
  for (const wisp of level.wisps) drawWisp(ctx, g.ox + wisp.x * g.tile, g.oy + wisp.y * g.tile, g.tile, time + wisp.phase);
  drawPlayer(ctx, world, g, time);

  ctx.font = '800 15px ' + FONT;
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = '#0a0e1a';
    ctx.fillText(f.text, g.ox + f.x * g.tile + 1.5, g.oy + f.y * g.tile + 1.5);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, g.ox + f.x * g.tile, g.oy + f.y * g.tile);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawKey(ctx, px, py, tile, time) {
  const bob = Math.sin(time * 3) * tile * 0.06;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.5);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(3, tile * 0.11);
  ctx.beginPath();
  ctx.arc(-tile * 0.18, 0, tile * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(tile * 0.36, 0);
  ctx.moveTo(tile * 0.24, 0);
  ctx.lineTo(tile * 0.24, tile * 0.17);
  ctx.moveTo(tile * 0.36, 0);
  ctx.lineTo(tile * 0.36, tile * 0.22);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,179,71,0.25)';
  ctx.beginPath();
  ctx.arc(px, py + bob, tile * 0.52, 0, Math.PI * 2);
  ctx.fill();
}

function drawGate(ctx, px, py, tile, hasKey, time) {
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(px, py, tile, tile);
  ctx.fillStyle = PALETTE.brass;
  for (let i = 0; i < 4; i++) ctx.fillRect(px + tile * (0.1 + i * 0.24), py + 2, tile * 0.11, tile - 4);
  ctx.fillRect(px + 2, py + tile * 0.42, tile - 4, tile * 0.14);
  // Padlock.
  const lx = px + tile / 2, ly = py + tile / 2;
  ctx.fillStyle = hasKey ? PALETTE.exit : PALETTE.danger;
  roundRect(ctx, lx - tile * 0.17, ly - tile * 0.05, tile * 0.34, tile * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = hasKey ? PALETTE.exit : PALETTE.danger;
  ctx.lineWidth = Math.max(2.5, tile * 0.07);
  ctx.beginPath();
  ctx.arc(lx, ly - tile * 0.05, tile * 0.13, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#0a0e1a';
  ctx.beginPath();
  ctx.arc(lx, ly + tile * 0.1, tile * 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (hasKey && Math.sin(time * 6) > 0) {
    ctx.fillStyle = 'rgba(61,255,176,0.3)';
    ctx.fillRect(px, py, tile, tile);
  }
}

function drawExit(ctx, px, py, tile, time) {
  const pulse = 1 + Math.sin(time * 4.2) * 0.08;
  const halo = ctx.createRadialGradient(px, py, 2, px, py, tile * 1.5 * pulse);
  halo.addColorStop(0, 'rgba(61,255,176,0.55)');
  halo.addColorStop(1, 'rgba(61,255,176,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, tile * 1.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Portal ring with orbiting sparks.
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = Math.max(3, tile * 0.12);
  ctx.beginPath();
  ctx.ellipse(px, py, tile * 0.34 * pulse, tile * 0.46 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(61,255,176,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py, tile * 0.3 * pulse, tile * 0.42 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitCore;
  ctx.beginPath();
  ctx.ellipse(px, py, tile * 0.13, tile * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = time * 2.6 + i * (Math.PI * 2 / 5);
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(px + Math.cos(a) * tile * 0.52, py + Math.sin(a) * tile * 0.62, Math.max(2, tile * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  // EXIT label so the way out reads at a glance, even shrunk.
  ctx.font = '900 ' + Math.max(11, Math.round(tile * 0.42)) + 'px ' + FONT;
  ctx.textAlign = 'center';
  const labelY = py - tile * 0.72;
  ctx.fillStyle = 'rgba(10,14,26,0.85)';
  const w = ctx.measureText('EXIT ➜').width + 14;
  roundRect(ctx, px - w / 2, labelY - tile * 0.4, w, tile * 0.52, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('EXIT ➜', px, labelY);
  ctx.textAlign = 'left';
}

function drawWisp(ctx, px, py, tile, time) {
  const bob = Math.sin(time * 3.2) * tile * 0.09;
  const halo = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, tile * 0.85);
  halo.addColorStop(0, 'rgba(177,140,255,0.5)');
  halo.addColorStop(1, 'rgba(177,140,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py + bob, tile * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9c8ff';
  ctx.beginPath();
  ctx.arc(px, py + bob - tile * 0.08, tile * 0.3, Math.PI, 0);
  for (let i = 0; i < 3; i++) {
    const x = px + tile * (0.3 - i * 0.3);
    ctx.lineTo(x - tile * 0.15, py + bob + tile * (0.34 + Math.sin(time * 7 + i * 2) * 0.07));
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a1650';
  ctx.beginPath();
  ctx.arc(px - tile * 0.11, py + bob - tile * 0.1, tile * 0.055, 0, Math.PI * 2);
  ctx.arc(px + tile * 0.11, py + bob - tile * 0.1, tile * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, world, g, time) {
  const p = world.player;
  const px = g.ox + p.x * g.tile;
  const py = g.oy + p.y * g.tile;
  const tile = g.tile;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * tile * 0.07 : Math.sin(time * 2.4) * tile * 0.02;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + tile * 0.36, tile * 0.3, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#ff7847';
  ctx.beginPath();
  ctx.moveTo(px, py - tile * 0.42 - bob);
  ctx.quadraticCurveTo(px + tile * 0.34, py - tile * 0.1 - bob, px + tile * 0.3, py + tile * 0.36);
  ctx.quadraticCurveTo(px, py + tile * 0.24, px - tile * 0.3, py + tile * 0.36);
  ctx.quadraticCurveTo(px - tile * 0.34, py - tile * 0.1 - bob, px, py - tile * 0.42 - bob);
  ctx.fill();
  ctx.fillStyle = '#d6542c';
  ctx.beginPath();
  ctx.moveTo(px, py - tile * 0.42 - bob);
  ctx.quadraticCurveTo(px + tile * 0.2, py, px + tile * 0.16, py + tile * 0.32);
  ctx.quadraticCurveTo(px, py + tile * 0.22, px - tile * 0.16, py + tile * 0.32);
  ctx.quadraticCurveTo(px - tile * 0.2, py, px, py - tile * 0.42 - bob);
  ctx.fill();
  // Face under the hood.
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(px, py - tile * 0.22 - bob, tile * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26203a';
  ctx.beginPath();
  ctx.arc(px + p.facing * tile * 0.06 - tile * 0.055, py - tile * 0.23 - bob, tile * 0.028, 0, Math.PI * 2);
  ctx.arc(px + p.facing * tile * 0.06 + tile * 0.055, py - tile * 0.23 - bob, tile * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, swinging as you walk.
  const swing = Math.sin(p.walkPhase) * tile * 0.08 * (p.moving ? 1 : 0.3);
  const lx = px + p.facing * tile * 0.42 + swing;
  const ly = py + tile * 0.08 - bob;
  ctx.strokeStyle = '#8a5a20';
  ctx.lineWidth = Math.max(2, tile * 0.05);
  ctx.beginPath();
  ctx.moveTo(px + p.facing * tile * 0.24, py - tile * 0.05 - bob);
  ctx.lineTo(lx, ly - tile * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#5a3c14';
  roundRect(ctx, lx - tile * 0.13, ly - tile * 0.2, tile * 0.26, tile * 0.36, 4);
  ctx.fill();
  const flame = 0.8 + Math.sin(time * 11) * 0.2;
  ctx.fillStyle = PALETTE.lantern;
  roundRect(ctx, lx - tile * 0.09, ly - tile * 0.15, tile * 0.18, tile * 0.26 * flame, 3);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.arc(lx, ly, tile * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanternGlow(ctx, world, g, time) {
  const p = world.player;
  const px = g.ox + p.x * g.tile;
  const py = g.oy + p.y * g.tile;
  const radius = (world.lightRadius || 2.6) * g.tile * (1 + Math.sin(time * 7) * 0.02);
  const glow = ctx.createRadialGradient(px, py, radius * 0.1, px, py, radius);
  glow.addColorStop(0, 'rgba(255,205,110,0.30)');
  glow.addColorStop(0.55, 'rgba(255,180,80,0.13)');
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();
  // Compass needle toward key / gate / exit, riding the glow's edge.
  if (world.state === 'playing' || world.state === 'title') {
    const target = world.compassTarget();
    const tx = g.ox + (target.x + 0.5) * g.tile, ty = g.oy + (target.y + 0.5) * g.tile;
    const angle = Math.atan2(ty - py, tx - px);
    const nx = px + Math.cos(angle) * g.tile * 1.05;
    const ny = py + Math.sin(angle) * g.tile * 1.05;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(angle);
    ctx.fillStyle = target.label === 'EXIT' ? PALETTE.exit : PALETTE.brass;
    ctx.beginPath();
    ctx.moveTo(g.tile * 0.3, 0);
    ctx.lineTo(-g.tile * 0.18, -g.tile * 0.16);
    ctx.lineTo(-g.tile * 0.18, g.tile * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, world, g) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(g.ox + p.x * g.tile, g.oy + p.y * g.tile, Math.max(1.5, p.size * g.tile), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawObjective(ctx, world) {
  ctx.fillStyle = 'rgba(13,18,48,0.92)';
  roundRect(ctx, 28, 676, 922, 34, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '700 16.5px ' + FONT;
  ctx.fillText('🎯 ' + world.objective(), 46, 698);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '600 13.5px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Shift dash · F flare · E thread · click to walk', 932, 698);
  ctx.textAlign = 'left';
}

function statRow(ctx, x, y, label, value, colour = PALETTE.parchment) {
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '700 13px ' + FONT;
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = '900 25px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(value, x + 262, y + 3);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, ratio, colour, label) {
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '700 12px ' + FONT;
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = '#0d1230';
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  if (ratio > 0.01) {
    roundRect(ctx, x + 1.5, y + 1.5, (w - 3) * Math.min(1, ratio), 10, 5);
    ctx.fill();
  }
}

function drawPanel(ctx, world, time, muted) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL.x, 0, PANEL.width, PANEL.height);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(PANEL.x, 0, 2, PANEL.height);
  const x = PANEL.x + 24;
  let y = 40;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 16.5px ' + FONT;
  ctx.fillText('⏱ TIMED & COUNTED RUN', x, y);
  y += 44;
  statRow(ctx, x, y, 'TIME', formatTime(world.totalTime), '#ffffff'); y += 40;
  statRow(ctx, x, y, 'LEVEL TIME', formatTime(world.levelTime)); y += 40;
  statRow(ctx, x, y, 'STEPS', String(world.totalSteps)); y += 40;
  statRow(ctx, x, y, 'SCORE', String(world.score), PALETTE.gold); y += 40;
  statRow(ctx, x, y, 'COINS', '¢ ' + world.coinsGot, PALETTE.gold); y += 34;
  // Key + flares as icons.
  ctx.font = '700 15px ' + FONT;
  ctx.fillStyle = world.level.gate ? (world.hasKey ? PALETTE.brass : PALETTE.danger) : PALETTE.dimText;
  ctx.fillText(world.level.gate
    ? (world.hasKey ? '🗝 BRASS KEY — in hand' : '🗝 BRASS KEY — not yet found')
    : '🗝 No gate on this level', x, y);
  y += 26;
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillText('✦ Flares (F): ' + '●'.repeat(world.flares) + '○'.repeat(Math.max(0, 3 - world.flares)), x, y);
  y += 30;
  bar(ctx, x, y, 262, world.oil / 100, world.oil < 25 ? PALETTE.danger : PALETTE.lantern,
    'LANTERN OIL ' + Math.round(world.oil) + '% — coins refill it');
  y += 42;
  bar(ctx, x, y, 262, world.player.stamina / 100, PALETTE.exit, 'DASH STAMINA (Shift)');
  y += 34;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 16px ' + FONT;
  ctx.fillText('🗺 MAP FILLS AS YOU GO  ' + Math.round(world.exploredRatio() * 100) + '%', x, y);
  y += 12;
  drawMinimap(ctx, world, { x, y, width: 262, height: 196 }, time);
  y += 196 + 26;
  ctx.font = '700 13.5px ' + FONT;
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('● exit', x, y);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillText('● key / gate', x + 62, y);
  ctx.fillStyle = PALETTE.thread;
  ctx.fillText('— your thread', x + 152, y);
  y += 24;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '600 13px ' + FONT;
  ctx.fillText('P pause · M ' + (muted ? 'unmute' : 'mute') + ' · R restart', x, y);
}

function drawBanner(ctx, banner) {
  const alpha = Math.min(1, banner.t / 0.5, (2.6 - banner.t) / 0.25 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(10,14,26,0.88)';
  roundRect(ctx, 190, 104, 600, 76, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 27px ' + FONT;
  ctx.fillText(banner.text, 490, 140);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 15.5px ' + FONT;
  ctx.fillText(banner.sub, 490, 166);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawOverlayCard(ctx, title, lines) {
  ctx.fillStyle = 'rgba(6,8,20,0.72)';
  ctx.fillRect(0, 0, PANEL.x, VIEW.height);
  ctx.fillStyle = 'rgba(18,24,48,0.97)';
  roundRect(ctx, 215, 215, 550, 270, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 40px ' + FONT;
  ctx.fillText(title, 490, 285);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 18px ' + FONT;
  lines.forEach((line, i) => ctx.fillText(line, 490, 335 + i * 32));
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world, time) {
  // The maze stays visible behind the title card — this is the cover shot:
  // maze, glowing exit, HUD clock and the filling map all read at once.
  ctx.fillStyle = 'rgba(6,8,20,0.22)';
  ctx.fillRect(0, 0, PANEL.x, VIEW.height);
  ctx.fillStyle = 'rgba(18,24,48,0.94)';
  roundRect(ctx, 205, 132, 570, 330, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 39px ' + FONT;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('🏮 LANTERN LABYRINTH', 490, 192);
  ctx.font = '600 16px ' + FONT;
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText('Five foggy mazes. One lantern. Every second and step counted.', 490, 224);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 16.5px ' + FONT;
  const lines = [
    '🗝  Find the brass key — the gate will not open without it',
    '🗺  Your map fills in as the lantern reveals each corridor',
    '👻  Wisps and thorn traps steal time and oil — wrong turns cost',
    '🧵  Tie thread markers (E), burn a flare (F), dash with Shift',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 490, 262 + i * 29));
  const blink = Math.sin(time * 4) > -0.25;
  if (blink) {
    ctx.fillStyle = PALETTE.exit;
    ctx.font = '900 22px ' + FONT;
    ctx.fillText('▶  PRESS SPACE OR CLICK TO ENTER', 490, 432);
  }
  ctx.textAlign = 'left';
}

function starsText(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

function drawLevelClear(ctx, world) {
  const c = world.lastClear;
  ctx.fillStyle = 'rgba(6,8,20,0.66)';
  ctx.fillRect(0, 0, PANEL.x, VIEW.height);
  ctx.fillStyle = 'rgba(18,24,48,0.97)';
  roundRect(ctx, 190, 170, 600, 360, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exit;
  ctx.font = '900 38px ' + FONT;
  ctx.fillText('✦ LEVEL ' + c.level + ' CLEAR! ✦', 490, 238);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 46px ' + FONT;
  ctx.fillText(starsText(c.stars), 490, 296);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '700 20px ' + FONT;
  const rows = [
    'Time  ' + formatTime(c.time) + '   (par ' + formatTime(c.par) + ')',
    'Steps  ' + c.steps + '      Map explored  ' + Math.round(c.explored * 100) + '%',
    'Clear bonus  +' + c.gained + (c.parBonus ? '  (incl. par bonus +' + c.parBonus + ')' : ''),
    'Score  ' + world.score + '      Total time  ' + formatTime(world.totalTime),
  ];
  rows.forEach((row, i) => ctx.fillText(row, 490, 348 + i * 36));
  ctx.fillStyle = PALETTE.exit;
  ctx.font = '900 22px ' + FONT;
  ctx.fillText('SPACE — next maze: ' + LEVELS[world.levelIndex + 1].name, 490, 502);
  ctx.textAlign = 'left';
}

function drawGameClear(ctx, world, time) {
  ctx.fillStyle = 'rgba(6,8,20,0.62)';
  ctx.fillRect(0, 0, PANEL.x, VIEW.height);
  ctx.fillStyle = 'rgba(18,24,48,0.97)';
  roundRect(ctx, 170, 140, 640, 430, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 42px ' + FONT;
  ctx.fillText('🏆 OUT OF THE LABYRINTH!', 490, 212);
  ctx.fillStyle = PALETTE.exit;
  ctx.font = '900 30px ' + FONT;
  ctx.fillText(world.rating(), 490, 262);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '700 21px ' + FONT;
  const rows = [
    'Total time   ' + formatTime(world.totalTime),
    'Total steps   ' + world.totalSteps,
    'Coins & gems   ¢ ' + world.coinsGot,
    'Final score   ' + world.score,
  ];
  rows.forEach((row, i) => ctx.fillText(row, 490, 322 + i * 40));
  if (Math.sin(time * 4) > -0.25) {
    ctx.fillStyle = PALETTE.exit;
    ctx.font = '900 23px ' + FONT;
    ctx.fillText('R or SPACE — run it again, faster', 490, 522);
  }
  ctx.textAlign = 'left';
}
