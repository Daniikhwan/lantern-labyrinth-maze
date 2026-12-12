// player.js — the lantern-bearer: smooth tile-space movement with wall
// collision, dash stamina, walk-cycle phase and click-to-walk pathing.

import { PLAYER } from './config.js';
import { bfsDistances, bfsPath, isSolid, keyOf } from './maze.js';

export class Player {
  constructor(start) {
    this.x = start.x + 0.5;
    this.y = start.y + 0.5;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;          // 1 right, -1 left
    this.walkPhase = 0;
    this.moving = false;
    this.dashing = false;
    this.stamina = 100;
    this.cellX = start.x;
    this.cellY = start.y;
    this.path = [];           // click-to-walk waypoints
    this.bumpCool = 0;
    this.hurtCool = 0;
  }

  get cell() { return { x: Math.floor(this.x), y: Math.floor(this.y) }; }

  // Circle vs solid tiles, resolved one axis at a time so sliding along a
  // wall feels smooth instead of sticky.
  collides(level, x, y) {
    const r = PLAYER.radius;
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) {
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
        if (!isSolid(level, tx, ty)) continue;
        const nearX = Math.max(tx, Math.min(x, tx + 1));
        const nearY = Math.max(ty, Math.min(y, ty + 1));
        if ((x - nearX) ** 2 + (y - nearY) ** 2 < r * r) return true;
      }
    }
    return false;
  }

  walkTo(level, targetCell) {
    const blocked = level.gateOpen || !level.gate
      ? new Set() : new Set([keyOf(level.gate.x, level.gate.y)]);
    let path = isSolid(level, targetCell.x, targetCell.y)
      ? null : bfsPath(level.grid, this.cell, targetCell, blocked);
    if (!path) {
      // Clicked the locked gate, a wall, or beyond the gate: walk to the
      // reachable corridor cell nearest the click instead of doing nothing.
      const reach = bfsDistances(level.grid, this.cell, blocked);
      let best = null, bestScore = Infinity;
      for (const [k, d] of reach) {
        const [x, y] = k.split(',').map(Number);
        const score = Math.abs(x - targetCell.x) + Math.abs(y - targetCell.y);
        if (score < bestScore || (score === bestScore && d < (best?.d ?? Infinity))) {
          bestScore = score;
          best = { x, y, d };
        }
      }
      if (!best || bestScore > 6) return false;
      path = bfsPath(level.grid, this.cell, best, blocked);
    }
    if (!path || path.length < 2) return false;
    this.path = path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
    return true;
  }

  // Returns events the world reacts to: 'step' (new cell), 'bump'.
  update(dt, level, axis, wantDash) {
    const events = [];
    let ax = axis.x, ay = axis.y;
    if (ax || ay) this.path = [];
    else if (this.path.length) {
      const wp = this.path[0];
      const dx = wp.x - this.x, dy = wp.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.08) this.path.shift();
      else { ax = dx / d; ay = dy / d; }
    }
    this.moving = !!(ax || ay);
    this.dashing = this.moving && wantDash && this.stamina > 1;
    if (this.dashing) this.stamina = Math.max(0, this.stamina - PLAYER.dashDrain * dt);
    else this.stamina = Math.min(100, this.stamina + PLAYER.staminaRegen * dt);
    const speed = this.dashing ? PLAYER.dashSpeed : PLAYER.walkSpeed;
    this.vx = ax * speed;
    this.vy = ay * speed;
    if (ax) this.facing = ax > 0 ? 1 : -1;

    const nx = this.x + this.vx * dt;
    if (!this.collides(level, nx, this.y)) this.x = nx;
    else if (Math.abs(this.vx) > 0.5 && this.bumpCool <= 0) { events.push('bump'); this.bumpCool = 0.35; }
    const ny = this.y + this.vy * dt;
    if (!this.collides(level, this.x, ny)) this.y = ny;
    else if (Math.abs(this.vy) > 0.5 && this.bumpCool <= 0) { events.push('bump'); this.bumpCool = 0.35; }

    if (this.moving) this.walkPhase += dt * (this.dashing ? 15 : 10);
    this.bumpCool = Math.max(0, this.bumpCool - dt);
    this.hurtCool = Math.max(0, this.hurtCool - dt);

    const cell = this.cell;
    if (cell.x !== this.cellX || cell.y !== this.cellY) {
      this.cellX = cell.x;
      this.cellY = cell.y;
      events.push('step');
    }
    return events;
  }
}
