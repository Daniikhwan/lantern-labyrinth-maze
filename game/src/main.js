// main.js — boots Lantern Labyrinth: canvas sizing, the fixed-step game
// loop, action routing (start / pause / flare / thread / mute / click-to-
// walk) and the deterministic screenshot poses. Everything else lives in
// its own module: maze, world, player, render, minimap, input, audio.

import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { cellAtPoint, drawScene } from './render.js';
import { applyShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

const world = new World(seed);
const sound = new SoundBank();
const input = new Input(canvas, VIEW);
let shotReady = false;

if (shot && applyShot(world, shot, sound)) {
  // Poses are frozen: draw a few frames so glows and portals settle, then
  // flag readiness for the screenshot tool.
  let frames = 0;
  const settle = () => {
    drawScene(ctx, world, 0.9 + frames * 0.02, sound.muted);
    if (++frames < 6) requestAnimationFrame(settle);
    else { window.__shotReady = true; shotReady = true; }
  };
  requestAnimationFrame(settle);
}

function announce(text) {
  if (status) status.textContent = text;
}

function handleAction(action) {
  sound.ensure();
  if (action === 'mute') {
    sound.muted = !sound.muted;
    announce(sound.muted ? 'Sound muted' : 'Sound on');
    return;
  }
  if (action === 'confirm' || (action === 'click' && world.state !== 'playing')) {
    if (world.state === 'title') {
      world.startRun();
      announce('Level 1. ' + world.objective());
    } else if (world.state === 'levelclear') {
      world.nextLevel();
      announce('Level ' + (world.levelIndex + 1) + '. ' + world.objective());
    } else if (world.state === 'gameclear') {
      world.startRun();
    } else if (world.state === 'paused') {
      world.state = 'playing';
    }
    return;
  }
  if (action === 'pause') {
    if (world.state === 'playing') world.state = 'paused';
    else if (world.state === 'paused') world.state = 'playing';
    return;
  }
  if (action === 'restart') {
    world.startRun();
    announce('Run restarted. ' + world.objective());
    return;
  }
  if (action === 'flare') world.useFlare(sound);
  if (action === 'marker') world.dropMarker(sound);
  if (action === 'click' && world.state === 'playing' && input.click) {
    const cell = cellAtPoint(world.level, input.click.x, input.click.y);
    if (cell) world.clickWalk(cell, sound);
  }
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  if (shotReady) return;
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const action of input.drainActions()) handleAction(action);
  accumulator += dt;
  while (accumulator >= STEP) {
    world.update(STEP, input, sound);
    accumulator -= STEP;
  }
  drawScene(ctx, world, now / 1000, sound.muted);
}
if (!shot) requestAnimationFrame(frame);

// A small handle for headless playtests: read state, never cheat with it.
window.__game = { world, sound, input };
