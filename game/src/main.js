// Stellar Drift — bootstrap and frame loop. Owns the canvas, the clock,
// the edge-triggered keys (pause / mute / restart / launch) and the ?shot=
// frozen scenes used for screenshots. The rules live in game.js.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { createGame, startGame, restartGame, stepGame, setNavTarget } from './game.js';
import { createInput, attachInput, takeClick, takePressed } from './input.js';
import { render, computeCamera, screenToWorld } from './render.js';
import { applyShot } from './shots.js';
import {
  createAudio, unlockAudio, setMuted, setThrust,
  playScanTick, playDiscovery, playMine, playDock, playAlarm,
  playWin, playLose, playClick,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const audio = createAudio();
const input = createInput();
attachInput(input, canvas);
const game = createGame(seed, {
  playScanTick: () => playScanTick(audio),
  playDiscovery: () => playDiscovery(audio),
  playMine: () => playMine(audio),
  playDock: () => playDock(audio),
  playAlarm: () => playAlarm(audio),
  playWin: () => playWin(audio),
  playLose: () => playLose(audio),
  playClick: () => playClick(audio),
  setThrust: (level, boost) => setThrust(audio, level, boost),
});

let bestData = 0;
try { bestData = Number(window.localStorage.getItem('stellar-drift-best') || '0') || 0; } catch { /* private mode */ }
game.bestData = bestData;

let shotMode = false;
if (shot) {
  applyShot(game, shot);
  shotMode = true;
  if (shot === 'start') game.phase = 'title';
}

// Debug hook for the headless playtest (read-only state snapshot).
window.__gameDebug = () => ({
  phase: game.phase,
  fuel: Math.round(game.ship.fuel * 10) / 10,
  hull: Math.round(game.ship.hull * 10) / 10,
  crystal: game.ship.crystal,
  data: game.ship.data,
  x: Math.round(game.ship.x),
  y: Math.round(game.ship.y),
  speed: Math.round(Math.hypot(game.ship.vx, game.ship.vy)),
  timeLeft: Math.round(game.timeLeft),
  log: game.log.slice(-3).map((e) => e.text),
});

function rising(action) {
  return takePressed(input, action);
}

function readMoveInput() {
  return {
    turn: (input.keys.has('right') ? 1 : 0) - (input.keys.has('left') ? 1 : 0),
    thrust: input.keys.has('up') ? 1 : 0,
    brake: input.keys.has('brake'),
    boost: input.keys.has('boost'),
    scan: input.keys.has('scan'),
    mine: input.keys.has('mine'),
  };
}

function announce() {
  if (!statusEl) return;
  const ship = game.ship;
  statusEl.textContent = `Stellar Drift, ${game.phase}. Fuel ${Math.ceil(ship.fuel)}, hull ${Math.ceil(ship.hull)}, data ${ship.data} of 120, time ${Math.ceil(game.timeLeft)} seconds.`;
}

let last = performance.now();
let acc = 0;
let frame = 0;
let shotReadyFired = false;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frame += 1;

  // First gesture unlocks audio.
  if (input.anyKey) { unlockAudio(audio); input.anyKey = false; }

  // Edge-triggered keys.
  if (rising('pause')) {
    if (game.phase === 'playing') { game.phase = 'paused'; playClick(audio); }
    else if (game.phase === 'paused') { game.phase = 'playing'; playClick(audio); }
  }
  if (rising('mute')) {
    setMuted(audio, !audio.muted);
  }
  if (rising('restart') && game.phase !== 'title') {
    restartGame(game);
    game.bestData = bestData;
  }
  if (rising('confirm') && game.phase === 'title') {
    playClick(audio);
    startGame(game);
  }
  if (rising('confirm') && (game.phase === 'won' || game.phase === 'lost')) {
    restartGame(game);
    game.bestData = bestData;
  }

  // Mouse: click a body or a point to navigate.
  const click = takeClick(input);
  if (click && game.phase === 'playing') {
    const rect = canvas.getBoundingClientRect();
    const sx = (click.x / rect.width) * VIEW_W;
    const sy = (click.y / rect.height) * VIEW_H;
    const cam = computeCamera(game, VIEW_W, VIEW_H);
    const wpt = screenToWorld(cam, sx, sy);
    setNavTarget(game, wpt.x, wpt.y);
  }

  if (!shotMode && game.phase === 'playing') {
    acc += dt;
    while (acc >= STEP) {
      stepGame(game, readMoveInput(), STEP);
      acc -= STEP;
      if (game.phase !== 'playing') break;
    }
  }

  // Best survey record.
  if ((game.phase === 'won' || game.phase === 'lost') && game.ship.data > bestData) {
    bestData = game.ship.data;
    game.bestData = bestData;
    try { window.localStorage.setItem('stellar-drift-best', String(bestData)); } catch { /* ignore */ }
  }

  const cam = computeCamera(game, VIEW_W, VIEW_H);
  const t = shotMode ? 2.0 : now / 1000;
  render(ctx, game, cam, dt, t);
  if (frame % 30 === 0) announce();

  if (shotMode && !shotReadyFired) {
    shotReadyFired = true;
    window.__shotReady = true;
  }
}

requestAnimationFrame(tick);
