// world.js — the rules of a run: five levels, the clock and step counter,
// lantern oil and fog-of-war, key and gate, coins, traps, wisps, tools
// (flare, thread markers, compass target) and scoring with star ratings.

import { LEVELS, PLAYER, SCORE } from './config.js';
import { buildLevel, bfsPath, isSolid, keyOf, TILE } from './maze.js';
import { Player } from './player.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.state = 'title';       // title | playing | paused | levelclear | gameclear
    this.levelIndex = 0;
    this.score = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.coinsGot = 0;
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.banner = null;
    this.lastClear = null;
    this.loadLevel(0);
  }

  loadLevel(index) {
    this.levelIndex = index;
    const spec = LEVELS[index];
    this.level = buildLevel(spec, index, this.seed);
    this.player = new Player(this.level.start);
    this.levelTime = 0;
    this.levelSteps = 0;
    this.penalty = 0;
    this.hasKey = !this.level.gate;
    this.oil = spec.oil;
    this.flares = PLAYER.flaresPerLevel;
    this.flareTimer = 0;
    this.revealAround(this.player.x, this.player.y, PLAYER.revealRadius);
    this.banner = { text: 'LEVEL ' + (index + 1) + ' — ' + spec.name.toUpperCase(), sub: this.objective(), t: 2.6 };
  }

  objective() {
    if (this.level.gate && !this.hasKey) return 'Find the brass key, open the gate, reach the glowing exit';
    if (this.level.gate && !this.level.gateOpen) return 'Key in hand — unlock the brass gate, then reach the exit';
    return 'Reach the glowing exit — coins hide in the dead ends';
  }

  startRun() {
    this.score = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.coinsGot = 0;
    this.loadLevel(0);
    this.state = 'playing';
  }

  // The map fills as you go: every floor cell the lantern light touches is
  // remembered forever, on the big maze and on the minimap alike.
  revealAround(px, py, radius) {
    const { level } = this;
    const r = Math.ceil(radius);
    for (let y = Math.floor(py) - r; y <= Math.floor(py) + r; y++) {
      for (let x = Math.floor(px) - r; x <= Math.floor(px) + r; x++) {
        if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d > radius + 0.6) continue;
        // Walls next to lit floor are sketched in too, so corridors read.
        level.explored.add(keyOf(x, y));
      }
    }
  }

  exploredRatio() {
    let floors = 0, seen = 0;
    const { level } = this;
    for (let y = 0; y < level.rows; y++)
      for (let x = 0; x < level.cols; x++)
        if (level.grid[y][x] !== TILE.WALL) {
          floors++;
          if (level.explored.has(keyOf(x, y))) seen++;
        }
    return floors ? seen / floors : 0;
  }

  burst(x, y, colour, count = 14, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
        life: 0.5 + Math.random() * 0.5, max: 1, colour, size: 0.05 + Math.random() * 0.07,
      });
    }
  }

  floatText(x, y, text, colour = '#ffc93c') {
    this.floaters.push({ x, y, text, colour, life: 1.15 });
  }

  compassTarget() {
    if (this.level.gate && !this.hasKey && this.level.key) return { ...this.level.key, label: 'KEY' };
    if (this.level.gate && !this.level.gateOpen) return { ...this.level.gate, label: 'GATE' };
    return { ...this.level.exit, label: 'EXIT' };
  }

  useFlare(sound) {
    if (this.state !== 'playing' || this.flares <= 0) return;
    this.flares--;
    this.flareTimer = PLAYER.flareSeconds;
    this.revealAround(this.player.x, this.player.y, PLAYER.flareRadius);
    this.burst(this.player.x, this.player.y, '#ffd98a', 26, 3.4);
    sound.flare();
  }

  dropMarker(sound) {
    if (this.state !== 'playing') return;
    const cell = this.player.cell;
    const existing = this.level.markers.findIndex((m) => m.x === cell.x && m.y === cell.y);
    if (existing >= 0) this.level.markers.splice(existing, 1);
    else {
      this.level.markers.push({ ...cell });
      this.floatText(cell.x + 0.5, cell.y + 0.2, 'thread tied', '#ff8fb2');
    }
    sound.marker();
  }

  clickWalk(cell, sound) {
    if (this.state !== 'playing') return;
    if (this.player.walkTo(this.level, cell)) {
      this.level.clickMark = { ...cell, t: 0.9 };
      sound.marker();
    }
  }

  update(dt, input, sound) {
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt; p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.y -= dt * 0.7; f.life -= dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.level.clickMark) {
      this.level.clickMark.t -= dt;
      if (this.level.clickMark.t <= 0) this.level.clickMark = null;
    }
    if (this.state !== 'playing') return;

    this.levelTime += dt;
    this.totalTime += dt;
    this.oil = Math.max(0, this.oil - dt * 0.55);
    this.flareTimer = Math.max(0, this.flareTimer - dt);

    const wasDashing = this.player.dashing;
    const events = this.player.update(dt, this.level, input.axis(), input.dashing);
    if (this.player.dashing && !wasDashing) sound.dash();
    for (const ev of events) {
      if (ev === 'bump') sound.bump();
      if (ev === 'step') {
        this.levelSteps++;
        this.totalSteps++;
        sound.step();
        const cell = this.player.cell;
        const thread = this.level.thread;
        if (!thread.length || thread[thread.length - 1].x !== cell.x || thread[thread.length - 1].y !== cell.y)
          thread.push({ ...cell });
        if (thread.length > 400) thread.shift();
      }
    }
    const lightRadius = PLAYER.revealRadius * (0.55 + 0.45 * Math.min(1, this.oil / 45))
      + (this.flareTimer > 0 ? 2.2 : 0);
    this.lightRadius = lightRadius;
    this.revealAround(this.player.x, this.player.y, lightRadius);
    this.checkPickups(sound);
    this.updateWisps(dt, sound);
    this.checkTraps(sound);
    this.checkGateAndExit(sound);
  }

  checkPickups(sound) {
    const cell = this.player.cell;
    for (const coin of this.level.coins) {
      if (coin.taken || coin.x !== cell.x || coin.y !== cell.y) continue;
      coin.taken = true;
      this.coinsGot++;
      const points = coin.gem ? SCORE.gem : SCORE.coin;
      this.score += points;
      this.oil = Math.min(100, this.oil + (coin.gem ? 14 : 6));
      this.burst(coin.x + 0.5, coin.y + 0.5, coin.gem ? '#7df9ff' : '#ffc93c', coin.gem ? 22 : 12);
      this.floatText(coin.x + 0.5, coin.y + 0.15, '+' + points + (coin.gem ? ' GEM' : ''));
      if (coin.gem) sound.gem(); else sound.coin();
    }
    const key = this.level.key;
    if (key && !this.hasKey && key.x === cell.x && key.y === cell.y) {
      this.hasKey = true;
      this.score += SCORE.key;
      this.burst(key.x + 0.5, key.y + 0.5, '#ffb347', 24, 2.8);
      this.floatText(key.x + 0.5, key.y + 0.1, 'BRASS KEY! +' + SCORE.key, '#ffb347');
      this.banner = { text: 'BRASS KEY FOUND', sub: 'Now unlock the gate — follow the compass', t: 2.0 };
      sound.key();
    }
  }

  checkTraps(sound) {
    const cell = this.player.cell;
    for (const trap of this.level.traps) {
      trap.cool = Math.max(0, trap.cool - 1 / 60);
      if (trap.x !== cell.x || trap.y !== cell.y || trap.cool > 0 || this.player.hurtCool > 0) continue;
      trap.cool = 2.5;
      this.player.hurtCool = 1.0;
      this.penalty += SCORE.trapPenaltySeconds;
      this.levelTime += SCORE.trapPenaltySeconds;
      this.totalTime += SCORE.trapPenaltySeconds;
      this.shake = 0.55;
      this.burst(cell.x + 0.5, cell.y + 0.5, '#ff5d73', 16, 2.6);
      this.floatText(cell.x + 0.5, cell.y + 0.1, 'THORNS! +' + SCORE.trapPenaltySeconds + 's', '#ff5d73');
      sound.trap();
    }
  }

  updateWisps(dt, sound) {
    const { level, player } = this;
    for (const wisp of level.wisps) {
      const cell = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
      if (!wisp.target || Math.hypot(wisp.target.x + 0.5 - wisp.x, wisp.target.y + 0.5 - wisp.y) < 0.1) {
        // Wander: prefer the neighbour that drifts toward the lantern glow
        // when close, otherwise roam — a wrong turn into one costs time.
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy }))
          .filter((c) => !isSolid(level, c.x, c.y));
        if (options.length) {
          const distToPlayer = Math.hypot(player.x - wisp.x, player.y - wisp.y);
          options.sort((a, b) => {
            const da = Math.hypot(player.x - a.x - 0.5, player.y - a.y - 0.5);
            const db = Math.hypot(player.x - b.x - 0.5, player.y - b.y - 0.5);
            return distToPlayer < 4.5 ? da - db : Math.random() - 0.5;
          });
          wisp.target = options[0];
        }
      }
      if (wisp.target) {
        const dx = wisp.target.x + 0.5 - wisp.x, dy = wisp.target.y + 0.5 - wisp.y;
        const d = Math.hypot(dx, dy) || 1;
        wisp.x += dx / d * wisp.speed * dt;
        wisp.y += dy / d * wisp.speed * dt;
      }
      if (Math.hypot(player.x - wisp.x, player.y - wisp.y) < 0.55 && player.hurtCool <= 0) {
        player.hurtCool = 1.6;
        this.penalty += SCORE.wispPenaltySeconds;
        this.levelTime += SCORE.wispPenaltySeconds;
        this.totalTime += SCORE.wispPenaltySeconds;
        this.oil = Math.max(0, this.oil - 12);
        this.shake = 0.7;
        this.burst(player.x, player.y, '#b18cff', 24, 3);
        this.floatText(player.x, player.y - 0.5, 'WISP! +' + SCORE.wispPenaltySeconds + 's, oil spilt', '#b18cff');
        sound.wisp();
        wisp.x = wisp.home.x + 0.5;
        wisp.y = wisp.home.y + 0.5;
        wisp.target = null;
      }
    }
  }

  checkGateAndExit(sound) {
    const { level, player } = this;
    if (level.gate && !level.gateOpen) {
      const near = Math.abs(player.x - (level.gate.x + 0.5)) + Math.abs(player.y - (level.gate.y + 0.5)) < 1.35;
      if (near && this.hasKey) {
        level.gateOpen = true;
        level.grid[level.gate.y][level.gate.x] = TILE.FLOOR;
        this.score += SCORE.gate;
        this.burst(level.gate.x + 0.5, level.gate.y + 0.5, '#ffb347', 30, 3);
        this.floatText(level.gate.x + 0.5, level.gate.y, 'GATE OPEN +' + SCORE.gate, '#ffb347');
        this.banner = { text: 'THE GATE GRINDS OPEN', sub: 'The exit is yours — run!', t: 2.0 };
        sound.gate();
      } else if (near && !this.lockedWarned) {
        this.lockedWarned = true;
        this.floatText(level.gate.x + 0.5, level.gate.y, 'LOCKED — find the brass key', '#ff5d73');
        sound.locked();
      }
      if (!near) this.lockedWarned = false;
    }
    const cell = player.cell;
    if (cell.x === level.exit.x && cell.y === level.exit.y) this.clearLevel(sound);
  }

  clearLevel(sound) {
    const spec = LEVELS[this.levelIndex];
    const parBonus = Math.max(0, Math.round((spec.par - this.levelTime) * SCORE.parBonusPerSecond));
    const gained = SCORE.levelClear + parBonus;
    this.score += gained;
    const stars = this.levelTime <= spec.par ? 3 : this.levelTime <= spec.par * 1.6 ? 2 : 1;
    this.lastClear = {
      level: this.levelIndex + 1, name: spec.name, time: this.levelTime,
      steps: this.levelSteps, par: spec.par, parBonus, gained, stars,
      explored: this.exploredRatio(),
    };
    this.burst(this.level.exit.x + 0.5, this.level.exit.y + 0.5, '#3dffb0', 46, 3.6);
    this.burst(this.level.exit.x + 0.5, this.level.exit.y + 0.5, '#ffc93c', 30, 2.6);
    if (this.levelIndex >= LEVELS.length - 1) {
      this.state = 'gameclear';
      sound.fanfare();
    } else {
      this.state = 'levelclear';
      sound.clear();
    }
  }

  nextLevel() {
    if (this.levelIndex >= LEVELS.length - 1) { this.startRun(); return; }
    this.loadLevel(this.levelIndex + 1);
    this.state = 'playing';
  }

  rating() {
    const totalPar = LEVELS.reduce((sum, l) => sum + l.par, 0);
    if (this.totalTime <= totalPar) return 'S — Lantern Master';
    if (this.totalTime <= totalPar * 1.35) return 'A — Swift Explorer';
    if (this.totalTime <= totalPar * 1.8) return 'B — Steady Wanderer';
    return 'C — Out at Last';
  }
}
