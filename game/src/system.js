// Stellar Drift — the Kestrel Reach star system: one star, six planets on
// slow orbits, two stations, a derelict, three anomalies and two crystal
// belts. All positions derive from the seed, so every run of one seed is
// the same system.
import { makeRng } from './random.js';

export const PLANETS = [
  { name: 'Verdant', kind: 'Ocean world', orbit: 1050, radius: 92, color: '#3fa7d6', land: '#57b25e', data: 16, speed: 0.011,
    blurb: 'Liquid oceans under a thin blue sky. Microbial mats bloom along the coasts.' },
  { name: 'Ember', kind: 'Volcanic world', orbit: 1550, radius: 70, color: '#c94f2e', land: '#e8a13a', data: 14, speed: 0.008,
    blurb: 'Lava rivers cut glowing veins across black basalt plains.' },
  { name: 'Glacies', kind: 'Ice world', orbit: 2050, radius: 82, color: '#bfe3ee', land: '#7fb8cc', data: 15, speed: 0.006,
    blurb: 'A frozen ocean hides warm vents — and something moving beneath the ice.' },
  { name: 'Dune', kind: 'Desert world', orbit: 2650, radius: 76, color: '#d9a45b', land: '#a8763e', data: 13, speed: 0.005,
    blurb: 'Wind-carved dunes hide the ruins of a river that ran dry long ago.' },
  { name: 'Zephyr', kind: 'Gas giant', orbit: 3350, radius: 150, color: '#c9a86a', land: '#8a6f45', data: 18, speed: 0.0035,
    blurb: 'Banded storms wider than moons. Its rings glitter with captured ice.' },
  { name: 'Umbra', kind: 'Shadow world', orbit: 4150, radius: 66, color: '#5d5a73', land: '#33314a', data: 14, speed: 0.0028,
    blurb: 'Tidally locked: one face scorched, one face frozen, a twilight band between.' },
];

export const ANOMALIES = [
  { name: 'Whisper Signal', kind: 'Anomaly', orbit: 1800, radius: 46, data: 25, speed: 0.007,
    blurb: 'A repeating signal in prime numbers. No known transmitter makes it.' },
  { name: 'Ancient Monolith', kind: 'Anomaly', orbit: 2450, radius: 52, data: 25, speed: 0.0045,
    blurb: 'A black slab older than the system, warm to the touch of a scanner.' },
  { name: 'Ion Storm', kind: 'Hazard', orbit: 3650, radius: 130, data: 25, speed: 0.003,
    blurb: 'Charged plasma churns here. Rich readings — and a hull that hates it.' },
];

export const STATIONS = [
  { name: 'Haven Outpost', kind: 'Fuel & repair', orbit: 1300, radius: 60, speed: 0.009, refuel: true },
  { name: 'Kestrel Relay', kind: 'Comms relay', orbit: 2950, radius: 54, speed: 0.004, refuel: false },
];

export const DERELICT = {
  name: 'SSV Meridian', kind: 'Derelict', orbit: 3850, radius: 58, data: 20, speed: 0.0032,
  blurb: 'A survey ship lost forty years ago. Her logs are still aboard.',
};

export function createSystem(seed) {
  const rng = makeRng(seed);
  const bodies = [];

  for (const p of PLANETS) {
    bodies.push({
      ...p, type: 'planet', angle: rng.range(0, Math.PI * 2),
      scanned: false, scanProgress: 0,
      craters: Array.from({ length: 7 }, () => ({
        a: rng.range(0, Math.PI * 2), d: rng.range(0.15, 0.7), r: rng.range(0.05, 0.16),
      })),
    });
  }
  for (const a of ANOMALIES) {
    bodies.push({
      ...a, type: 'anomaly', angle: rng.range(0, Math.PI * 2),
      scanned: false, scanProgress: 0, pulse: rng.range(0, Math.PI * 2),
    });
  }
  for (const s of STATIONS) {
    bodies.push({ ...s, type: 'station', angle: rng.range(0, Math.PI * 2), scanned: false, scanProgress: 0 });
  }
  bodies.push({
    ...DERELICT, type: 'derelict', angle: rng.range(0, Math.PI * 2),
    scanned: false, scanProgress: 0,
  });

  // Two crystal belts: one between Ember and Glacies, one beyond Zephyr.
  const asteroids = [];
  for (const belt of [{ r: 1800, n: 8 }, { r: 3750, n: 8 }]) {
    for (let i = 0; i < belt.n; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const r = belt.r + rng.range(-160, 160);
      asteroids.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        radius: rng.range(16, 26), crystal: 24,
        spin: rng.range(-0.4, 0.4), rot: rng.range(0, Math.PI * 2),
        seed: rng.range(0, 1000),
      });
    }
  }

  // Background stars, three parallax depths.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng.range(-5200, 5200), y: rng.range(-5200, 5200),
      depth: rng.pick([0.25, 0.5, 0.85]), size: rng.range(0.6, 2.1),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.next() < 0.25,
    });
  }

  return { bodies, asteroids, stars, seed };
}

// Current position of an orbiting body at time `t` (seconds).
export function bodyPosition(body, t) {
  const a = body.angle + body.speed * t;
  return { x: Math.cos(a) * body.orbit, y: Math.sin(a) * body.orbit };
}

export function bodyAt(bodies, name) {
  return bodies.find((b) => b.name === name);
}
