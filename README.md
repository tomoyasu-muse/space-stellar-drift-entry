# Stellar Drift

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/tomoyasu-muse/space-stellar-drift-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/tomoyasu-muse/space-stellar-drift-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): pilot the survey ship **SSV Kestrel** through the Kestrel Reach star system.

## The mission

Scan six planets, three anomalies and a lost derelict, and gather **150 survey data** before the 8-minute window closes. Every thrust burns fuel — dock at **Haven Outpost** to refuel, and mine crystal asteroids to pay for hull repairs. Mind the star: its heat burns, and the ion storm stings.

- **Ship on a map** — a live star system with orbiting planets, stations, anomalies and crystal belts, plus a system minimap.
- **Planets worth reaching** — Verdant, Ember, Glacies, Dune, Zephyr and Umbra, each with its own survey reading.
- **Resource figures** — fuel, hull, crystal and survey data in the HUD at all times.
- **Discovery log** — every scan, mine and docking is written to the log panel.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D, ← / → | Steer |
| Shift | Boost (burns fuel fast) |
| Space | Brake |
| E (hold) | Scan a nearby body |
| F (hold) | Mine a nearby crystal asteroid |
| Click | Set a navigation target |
| P / Esc | Pause |
| M | Mute |
| R | Restart |

## Win / lose

- **Win:** reach 150 survey data before the clock runs out.
- **Lose:** hull destroyed, stranded out of fuel, or the survey window closes.

## Play it

Serve `game/` with any static server — no build step, no network, no libraries:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are deterministic scenes of the real game (`?shot=play&seed=1` etc.).

## Tech

Canvas 2D, vanilla JavaScript ES modules, synthesised WebAudio (engine hum, scan ticks, discovery chimes, alarms). Source is split by job: `config.js` (tuning), `random.js` (seeded RNG), `system.js` (star system), `ship.js` (physics), `input.js`, `audio.js`, `game.js` (rules), `render.js` (drawing), `shots.js` (screenshot scenes), `main.js` (loop).

MIT licensed. Built fresh for the make.fun bounty — an original game, original names, art and sounds.
