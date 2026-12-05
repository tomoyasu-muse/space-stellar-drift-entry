// Stellar Drift — the game itself: phases, the survey objective, scanning,
// mining, docking, hazards, the discovery log, and the win/lose conditions.
// Pure logic (no DOM, no canvas): the browser loop and the headless balance
// simulation both drive stepGame with the same rules.
import {
  MISSION_TIME_S, DATA_GOAL, SCAN_TIME_S, SCAN_RANGE_PAD,
  MINE_TIME_S, MINE_YIELD, DOCK_RADIUS, DOCK_MAX_SPEED,
  REFUEL_RATE, REPAIR_RATE, REPAIR_CRYSTAL_PER_HULL,
  FUEL_EMPTY_GRACE_S, FUEL_MAX, HULL_MAX,
  ASTEROID_HIT_DAMAGE, ASTEROID_HIT_COOLDOWN_S,
  STAR_HEAT_RADIUS, STAR_HEAT_DPS, STORM_DPS,
} from './config.js';
import { createSystem, bodyPosition } from './system.js';
import { createShip, stepShip, shipSpeed, shipRadius } from './ship.js';
import { clamp, dist, formatClock } from './random.js';

const NO_AUDIO = {
  playScanTick() {}, playDiscovery() {}, playMine() {}, playDock() {},
  playAlarm() {}, playWin() {}, playLose() {}, playClick() {}, setThrust() {},
};

export function createGame(seed, audio) {
  const system = createSystem(seed);
  return {
    seed,
    audio: audio || NO_AUDIO,
    phase: 'title', // title | playing | paused | won | lost
    elapsed: 0,
    timeLeft: MISSION_TIME_S,
    system,
    ship: createShip(),
    log: [],
    scanTarget: null,
    scanTick: 0,
    mineTarget: null,
    mineProgress: 0,
    navTarget: null,
    docked: false,
    dockStation: null,
    wasDocked: false,
    emptyFuelTimer: FUEL_EMPTY_GRACE_S,
    alarmTimer: 0,
    result: null, // { outcome: 'won'|'lost', reason: string }
    stats: { scanned: 0, mined: 0, docks: 0 },
  };
}

export function addLog(game, text, kind) {
  game.log.push({ t: game.elapsed, text, kind: kind || 'info' });
  if (game.log.length > 40) game.log.shift();
}

export function surveyPercent(game) {
  return clamp(game.ship.data / DATA_GOAL, 0, 1);
}

export function startGame(game) {
  game.phase = 'playing';
  addLog(game, 'SSV Kestrel away. Survey the Kestrel Reach system.', 'info');
  addLog(game, `Mission: gather ${DATA_GOAL} survey data before the window closes.`, 'info');
  addLog(game, 'Haven Outpost refuels and repairs. Crystal pays for repairs.', 'info');
}

export function restartGame(game) {
  const fresh = createGame(game.seed, game.audio);
  Object.keys(fresh).forEach((k) => { game[k] = fresh[k]; });
  startGame(game);
}

// The nearest body the ship can scan right now (planet, anomaly, derelict).
export function nearestScannable(game) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const b of game.system.bodies) {
    if (b.type === 'station' || b.scanned) continue;
    const p = bodyPosition(b, game.elapsed);
    const d = dist(ship.x, ship.y, p.x, p.y) - b.radius;
    if (d < SCAN_RANGE_PAD && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

export function nearestMineable(game) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const a of game.system.asteroids) {
    if (a.crystal <= 0) continue;
    const d = dist(ship.x, ship.y, a.x, a.y) - a.radius;
    if (d < 70 && d < bestD) { best = a; bestD = d; }
  }
  return best;
}

function dockStationNear(game) {
  const ship = game.ship;
  for (const b of game.system.bodies) {
    if (b.type !== 'station' || !b.refuel) continue;
    const p = bodyPosition(b, game.elapsed);
    if (dist(ship.x, ship.y, p.x, p.y) < DOCK_RADIUS + b.radius && shipSpeed(ship) < DOCK_MAX_SPEED) return b;
  }
  return null;
}

function endGame(game, outcome, reason) {
  game.phase = outcome;
  game.result = { outcome, reason };
  if (outcome === 'won') {
    game.audio.playWin();
    addLog(game, `Survey complete — ${game.ship.data} data. Mission accomplished.`, 'good');
  } else {
    game.audio.playLose();
    addLog(game, `Mission failed: ${reason}.`, 'bad');
  }
}

function damageHull(game, amount, cause) {
  const ship = game.ship;
  if (ship.hitCooldown > 0 && cause === 'impact') return;
  ship.hull = clamp(ship.hull - amount, 0, HULL_MAX);
  if (cause === 'impact') ship.hitCooldown = ASTEROID_HIT_COOLDOWN_S;
  if (ship.hull <= 0) endGame(game, 'lost', 'hull destroyed');
}

// input: { turn, thrust, brake, boost, scan, mine }
export function stepGame(game, input, dt) {
  if (game.phase !== 'playing') return;
  game.elapsed += dt;
  game.timeLeft = Math.max(0, MISSION_TIME_S - game.elapsed);

  const ship = game.ship;
  stepShip(ship, input, dt);
  game.audio.setThrust(ship.thrusting ? 1 : 0, ship.boosting);

  // --- hazards: the star burns, the ion storm stings, rocks hit back ---
  const dStar = Math.hypot(ship.x, ship.y);
  if (dStar < STAR_HEAT_RADIUS) {
    damageHull(game, STAR_HEAT_DPS * dt, 'heat');
    game.alarmTimer -= dt;
    if (game.alarmTimer <= 0) { game.audio.playAlarm(); game.alarmTimer = 1.2; }
  }
  for (const b of game.system.bodies) {
    if (b.type === 'anomaly' && b.kind === 'Hazard') {
      const p = bodyPosition(b, game.elapsed);
      if (dist(ship.x, ship.y, p.x, p.y) < b.radius + 120) {
        damageHull(game, STORM_DPS * dt, 'storm');
      }
    }
  }
  for (const a of game.system.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.radius + shipRadius()) {
      // Bounce off the rock and take a hit.
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.x = a.x + nx * (a.radius + shipRadius() + 1);
      ship.y = a.y + ny * (a.radius + shipRadius() + 1);
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) { ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny; }
      damageHull(game, ASTEROID_HIT_DAMAGE, 'impact');
      if (ship.hull > 0) addLog(game, 'Hull impact — asteroid strike.', 'bad');
    }
  }
  // Planets are solid: bounce off, light damage.
  for (const b of game.system.bodies) {
    if (b.type !== 'planet') continue;
    const p = bodyPosition(b, game.elapsed);
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < b.radius + shipRadius()) {
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      ship.x = p.x + nx * (b.radius + shipRadius() + 1);
      ship.y = p.y + ny * (b.radius + shipRadius() + 1);
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) { ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny; }
      damageHull(game, 5, 'impact');
    }
  }
  if (game.phase !== 'playing') return;

  // --- docking at Haven: fuel flows, crystal buys hull ---
  const dock = dockStationNear(game);
  game.docked = Boolean(dock);
  game.dockStation = dock;
  if (dock) {
    if (!game.wasDocked) {
      game.stats.docks += 1;
      game.audio.playDock();
      addLog(game, `Docked at ${dock.name}. Refuelling…`, 'good');
    }
    ship.fuel = clamp(ship.fuel + REFUEL_RATE * dt, 0, FUEL_MAX);
    if (ship.hull < HULL_MAX && ship.crystal > 0) {
      const want = Math.min(REPAIR_RATE * dt, HULL_MAX - ship.hull);
      const cost = want * REPAIR_CRYSTAL_PER_HULL;
      const paid = Math.min(cost, ship.crystal);
      ship.crystal -= paid;
      ship.hull += paid / REPAIR_CRYSTAL_PER_HULL;
    }
  }
  game.wasDocked = game.docked;

  // --- scanning: hold E near an unscanned body ---
  const scannable = nearestScannable(game);
  if (input.scan && scannable) {
    if (game.scanTarget !== scannable) { game.scanTarget = scannable; game.scanTick = 0; }
    scannable.scanProgress += dt / SCAN_TIME_S;
    game.scanTick += dt;
    if (game.scanTick >= 0.5) { game.scanTick = 0; game.audio.playScanTick(); }
    if (scannable.scanProgress >= 1) {
      scannable.scanned = true;
      scannable.scanProgress = 0;
      ship.data += scannable.data;
      game.stats.scanned += 1;
      game.audio.playDiscovery();
      addLog(game, `DISCOVERED ${scannable.name} — ${scannable.kind}. +${scannable.data} data.`, 'good');
      addLog(game, scannable.blurb, 'info');
      game.scanTarget = null;
    }
  } else {
    if (game.scanTarget) game.scanTarget.scanProgress = Math.max(0, game.scanTarget.scanProgress - dt * 0.5);
    game.scanTarget = null;
  }

  // --- mining: hold F near a crystal asteroid ---
  const mineable = nearestMineable(game);
  if (input.mine && mineable) {
    if (game.mineTarget !== mineable) { game.mineTarget = mineable; game.mineProgress = 0; }
    game.mineProgress += dt / MINE_TIME_S;
    if (game.mineProgress >= 1) {
      game.mineProgress = 0;
      const got = Math.min(MINE_YIELD, mineable.crystal);
      mineable.crystal -= got;
      ship.crystal += got;
      game.stats.mined += 1;
      game.audio.playMine();
      addLog(game, `Mined +${got} crystal.`, 'info');
    }
  } else {
    game.mineTarget = null;
    game.mineProgress = 0;
  }

  // --- fuel: empty tanks start the stranded countdown ---
  if (ship.fuel <= 0) {
    game.emptyFuelTimer -= dt;
    if (game.emptyFuelTimer <= 0) {
      endGame(game, 'lost', 'stranded — out of fuel');
      return;
    }
  } else {
    game.emptyFuelTimer = FUEL_EMPTY_GRACE_S;
  }

  // --- win / lose ---
  if (ship.data >= DATA_GOAL) {
    endGame(game, 'won', 'survey complete');
    return;
  }
  if (game.timeLeft <= 0.001) {
    endGame(game, 'lost', 'survey window closed');
  }
}

// Nav target: click a body to track it, or a point in space to mark it.
export function setNavTarget(game, wx, wy) {
  let best = null;
  let bestEdge = Infinity;
  for (const b of game.system.bodies) {
    const p = bodyPosition(b, game.elapsed);
    const d = dist(wx, wy, p.x, p.y) - b.radius;
    if (d < 60 && d < bestEdge) { best = b; bestEdge = d; }
  }
  if (best) {
    game.navTarget = { body: best, x: wx, y: wy, label: best.name };
    game.audio.playClick();
  } else {
    game.navTarget = { body: null, x: wx, y: wy, label: 'Waypoint' };
    game.audio.playClick();
  }
}

export function navTargetPosition(game) {
  if (!game.navTarget) return null;
  if (game.navTarget.body) return { ...bodyPosition(game.navTarget.body, game.elapsed), label: game.navTarget.label };
  return { x: game.navTarget.x, y: game.navTarget.y, label: game.navTarget.label };
}

export { formatClock };
