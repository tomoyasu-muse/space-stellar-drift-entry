// Stellar Drift — deterministic screenshot scenes for ?shot=. Each scene
// builds one readable moment of the game from the seeded system, so the
// screenshots the entry ships are reproducible renders of the real game.
import { bodyPosition, bodyAt } from './system.js';
import { addLog } from './game.js';

function placeShipNear(game, bodyName, gap) {
  const body = bodyAt(game.system.bodies, bodyName);
  const p = bodyPosition(body, game.elapsed);
  game.ship.x = p.x - body.radius - gap;
  game.ship.y = p.y + 40;
  game.ship.vx = 40;
  game.ship.vy = -12;
  game.ship.heading = Math.atan2(p.y - game.ship.y, p.x - game.ship.x);
  return body;
}

function markScanned(game, bodyName, t) {
  const body = bodyAt(game.system.bodies, bodyName);
  body.scanned = true;
  game.ship.data += body.data;
  game.stats.scanned += 1;
  game.log.push({ t, text: `DISCOVERED ${body.name} — ${body.kind}. +${body.data} data.`, kind: 'good' });
  return body;
}

// shot: 'start' | 'play' | 'scan' | 'end'
export function applyShot(game, shot) {
  if (shot === 'start') {
    game.elapsed = 0;
    return;
  }
  if (shot === 'play') {
    game.elapsed = 238;
    game.timeLeft = 600 - 238;
    game.phase = 'playing';
    markScanned(game, 'Verdant', 96);
    markScanned(game, 'Ember', 164);
    markScanned(game, 'Whisper Signal', 211);
    game.log.push({ t: 226, text: 'Mined +8 crystal.', kind: 'info' });
    game.ship.crystal = 24;
    game.ship.fuel = 61;
    game.ship.hull = 88;
    placeShipNear(game, 'Glacies', 220);
    game.navTarget = { body: bodyAt(game.system.bodies, 'Glacies'), x: 0, y: 0, label: 'Glacies' };
    game.log.push({ t: 238, text: 'Approaching Glacies — ice world.', kind: 'info' });
    return;
  }
  if (shot === 'scan') {
    game.elapsed = 372;
    game.timeLeft = 600 - 372;
    game.phase = 'playing';
    markScanned(game, 'Verdant', 96);
    markScanned(game, 'Ember', 164);
    markScanned(game, 'Glacies', 288);
    markScanned(game, 'Whisper Signal', 211);
    markScanned(game, 'Ancient Monolith', 330);
    game.ship.crystal = 32;
    game.ship.fuel = 47;
    game.ship.hull = 79;
    const ember = placeShipNear(game, 'Ember', 120);
    game.scanTarget = ember;
    ember.scanProgress = 0.62;
    game.log.push({ t: 368, text: 'Scanning Ember — volcanic readings rising…', kind: 'info' });
    return;
  }
  if (shot === 'end') {
    game.elapsed = 412;
    game.timeLeft = 480 - 412;
    game.phase = 'won';
    game.result = { outcome: 'won', reason: 'survey complete' };
    markScanned(game, 'Verdant', 96);
    markScanned(game, 'Ember', 164);
    markScanned(game, 'Glacies', 288);
    markScanned(game, 'Dune', 402);
    markScanned(game, 'Whisper Signal', 211);
    markScanned(game, 'Ancient Monolith', 330);
    markScanned(game, 'SSV Meridian', 468);
    game.ship.data = 152;
    game.ship.crystal = 12;
    game.ship.fuel = 34;
    game.ship.hull = 71;
    game.stats.mined = 5;
    game.stats.docks = 3;
    game.log.push({ t: 412, text: 'Survey complete — 152 data. Mission accomplished.', kind: 'good' });
    placeShipNear(game, 'Zephyr', 420);
  }
}

export { addLog };
