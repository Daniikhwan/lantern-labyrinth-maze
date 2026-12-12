// minimap.js — the parchment map in the side panel. It fills in cell by
// cell as the lantern reveals the maze: explored corridors glow, the thread
// you walked is drawn in pink, and you / key / gate / exit stay marked so
// the way out is always worth finding, never lost.

import { PALETTE } from './config.js';
import { keyOf, TILE } from './maze.js';

export function drawMinimap(ctx, world, box, time) {
  const { level } = world;
  ctx.save();
  ctx.fillStyle = '#0d1230';
  roundRect(ctx, box.x, box.y, box.width, box.height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const pad = 10;
  const cell = Math.min((box.width - pad * 2) / level.cols, (box.height - pad * 2) / level.rows);
  const ox = box.x + (box.width - cell * level.cols) / 2;
  const oy = box.y + (box.height - cell * level.rows) / 2;

  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const seen = level.explored.has(keyOf(x, y));
      const tile = level.grid[y][x];
      if (!seen) {
        ctx.fillStyle = '#141a3d';
      } else if (tile === TILE.WALL) {
        ctx.fillStyle = '#5563a8';
      } else {
        ctx.fillStyle = '#c9d4ff';
      }
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }

  // The pink thread of where you have walked.
  if (level.thread.length > 1) {
    ctx.strokeStyle = PALETTE.thread;
    ctx.lineWidth = Math.max(1.6, cell * 0.28);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    level.thread.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cell, py = oy + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  for (const m of level.markers) {
    ctx.fillStyle = PALETTE.thread;
    ctx.beginPath();
    ctx.arc(ox + (m.x + 0.5) * cell, oy + (m.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  const dot = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const pulse = 0.75 + Math.sin(time * 5) * 0.25;
  // Exit always marked — the way out is worth finding.
  dot(level.exit.x, level.exit.y, PALETTE.exit, cell * 0.62 * pulse + 2);
  dot(level.exit.x, level.exit.y, PALETTE.exitCore, cell * 0.28 + 1);
  if (level.key && !world.hasKey) dot(level.key.x, level.key.y, PALETTE.brass, cell * 0.5 + 1.5);
  if (level.gate && !level.gateOpen) {
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(ox + level.gate.x * cell + 1, oy + level.gate.y * cell + 1, cell - 2, cell - 2);
  }
  for (const coin of level.coins) {
    if (!coin.taken && level.explored.has(keyOf(coin.x, coin.y)))
      dot(coin.x, coin.y, coin.gem ? '#7df9ff' : PALETTE.gold, Math.max(1.6, cell * 0.22));
  }
  // You, with a white ring so you never lose yourself.
  const px = ox + world.player.x * cell, py = oy + world.player.y * cell;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, cell * 0.52 + 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff7847';
  ctx.beginPath(); ctx.arc(px, py, cell * 0.38 + 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
