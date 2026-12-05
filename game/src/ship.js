// Stellar Drift — the survey ship SSV Kestrel: position, velocity, heading,
// fuel and hull. Pure physics: no DOM, no audio, so the headless balance
// simulation can drive the same code the browser plays.
import {
  SHIP_ACCEL, SHIP_MAX_SPEED, SHIP_BOOST_MULT, SHIP_TURN_RATE,
  SHIP_DRAG, SHIP_BRAKE, SHIP_RADIUS, FUEL_MAX, HULL_MAX,
  FUEL_THRUST_DRAIN, FUEL_BOOST_DRAIN, FUEL_IDLE_DRAIN,
} from './config.js';
import { clamp } from './random.js';

export function createShip() {
  return {
    x: 0, y: -1350, // start just outside Haven Outpost's orbit, heading in
    vx: 0, vy: 0,
    heading: Math.PI / 2, // facing the star
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    crystal: 0,
    data: 0,
    thrusting: false,
    boosting: false,
    braking: false,
    flame: 0, // 0..1 engine flame shown this frame
    hitCooldown: 0,
  };
}

// input: { turn: -1..1, thrust: 0..1, brake: bool, boost: bool }
export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;
  ship.flame = 0;

  if (ship.fuel > 0) {
    ship.heading += input.turn * SHIP_TURN_RATE * dt;
    if (input.thrust > 0) {
      const boost = input.boost && ship.fuel > 1;
      const accel = SHIP_ACCEL * (boost ? SHIP_BOOST_MULT : 1) * input.thrust;
      ship.vx += Math.cos(ship.heading) * accel * dt;
      ship.vy += Math.sin(ship.heading) * accel * dt;
      ship.fuel -= (boost ? FUEL_BOOST_DRAIN : FUEL_THRUST_DRAIN) * input.thrust * dt;
      ship.thrusting = true;
      ship.boosting = boost;
      ship.flame = boost ? 1 : 0.7;
    }
  } else if (input.thrust > 0) {
    // Out of fuel: the helm still turns, the engines do not answer.
    ship.heading += input.turn * SHIP_TURN_RATE * dt;
  }

  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const dec = Math.min(speed, SHIP_BRAKE * dt);
      ship.vx -= (ship.vx / speed) * dec;
      ship.vy -= (ship.vy / speed) * dec;
      ship.braking = true;
    }
  }

  // Gentle drag keeps drift honest without killing momentum.
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED * (ship.boosting ? SHIP_BOOST_MULT : 1)) {
    const cap = SHIP_MAX_SPEED * (ship.boosting ? SHIP_BOOST_MULT : 1);
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.fuel = clamp(ship.fuel - FUEL_IDLE_DRAIN * dt, 0, FUEL_MAX);
  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function shipRadius() {
  return SHIP_RADIUS;
}
