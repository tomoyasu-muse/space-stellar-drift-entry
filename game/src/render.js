// Stellar Drift — every pixel the game draws: the starfield, the star,
// orbiting bodies, the ship, particles, the HUD, the discovery log, the
// minimap and the title / pause / result screens. Canvas 2D only.
import { VIEW_W, VIEW_H, WORLD_RADIUS, DATA_GOAL, FUEL_MAX, HULL_MAX, MISSION_TIME_S } from './config.js';
import { bodyPosition } from './system.js';
import { clamp, dist, formatClock } from './random.js';

const CYAN = '#7fe7ff';
const AMBER = '#ffb454';
const GREEN = '#7dffa8';
const RED = '#ff6b6b';
const PANEL = 'rgba(8, 16, 34, 0.85)';
const PANEL_EDGE = 'rgba(127, 231, 255, 0.35)';

export function computeCamera(game, w, h) {
  return { x: game.ship.x, y: game.ship.y, zoom: 1, w, h };
}

export function screenToWorld(cam, sx, sy) {
  return {
    x: cam.x + (sx - cam.w / 2) / cam.zoom,
    y: cam.y + (sy - cam.h / 2) / cam.zoom,
  };
}

function worldToScreen(cam, wx, wy) {
  return {
    x: (wx - cam.x) * cam.zoom + cam.w / 2,
    y: (wy - cam.y) * cam.zoom + cam.h / 2,
  };
}

// ---- particles (visual only, live in the renderer) ----
const particles = [];
export function spawnThrustParticles(ship, dt) {
  if (!ship.thrusting) return;
  const bx = ship.x - Math.cos(ship.heading) * 18;
  const by = ship.y - Math.sin(ship.heading) * 18;
  for (let i = 0; i < 2; i += 1) {
    particles.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.heading) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.heading) * 120 + (Math.random() - 0.5) * 40,
      life: 0.5, max: 0.5,
      size: ship.boosting ? 3.2 : 2.2,
      hot: ship.boosting,
    });
  }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ---- bodies ----
function drawPlanet(ctx, sx, sy, body, t) {
  const r = body.radius;
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  g.addColorStop(0, body.color);
  g.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: land patches and craters, fixed per body.
  ctx.fillStyle = body.land;
  ctx.globalAlpha = 0.55;
  for (const c of body.craters) {
    const cx = sx + Math.cos(c.a) * c.d * r;
    const cy = sy + Math.sin(c.a) * c.d * r;
    ctx.beginPath();
    ctx.arc(cx, cy, c.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (body.name === 'Zephyr') {
    // Gas giant bands.
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
    ctx.lineWidth = 5;
    for (const off of [-0.45, -0.1, 0.25, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + off * r, r * 0.95, r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.7, r * 0.28, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Atmosphere rim.
  ctx.strokeStyle = body.color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawStation(ctx, sx, sy, body, t) {
  const r = body.radius;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(t * 0.4) * 0.06);
  // Ring habitat.
  ctx.strokeStyle = '#c8d6e8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  // Spokes and hub.
  ctx.strokeStyle = '#8fa3bd';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + t * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b2a44';
  ctx.fillRect(-r * 0.55, -r * 0.08, r * 1.1, r * 0.16);
  ctx.restore();
}

function drawAnomaly(ctx, sx, sy, body, t) {
  const r = body.radius;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2 + body.pulse);
  if (body.kind === 'Hazard') {
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r * 1.6);
    g.addColorStop(0, `rgba(190, 80, 255, ${0.35 + pulse * 0.25})`);
    g.addColorStop(1, 'rgba(190, 80, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c98cff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const a = t * 0.7 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * r * 0.4, sy + Math.sin(a) * r * 0.4);
      ctx.lineTo(sx + Math.cos(a) * r * (0.9 + pulse * 0.3), sy + Math.sin(a) * r * (0.9 + pulse * 0.3));
      ctx.stroke();
    }
    return;
  }
  // Signal / monolith: a bright diamond that breathes.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4 + Math.sin(t * 0.5) * 0.1);
  const s = r * (0.55 + pulse * 0.2);
  ctx.fillStyle = body.name === 'Ancient Monolith' ? '#1a1a26' : '#eaf6ff';
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.rect(-s / 2, -s / 2, s, s);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `rgba(127, 231, 255, ${0.25 + pulse * 0.4})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r * (1 + pulse * 0.25), 0, Math.PI * 2);
  ctx.stroke();
}

function drawDerelict(ctx, sx, sy, body, t) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.5 + Math.sin(t * 0.1) * 0.05);
  ctx.fillStyle = '#6b7280';
  ctx.beginPath();
  ctx.moveTo(-34, -8); ctx.lineTo(30, -14); ctx.lineTo(44, 0); ctx.lineTo(30, 14); ctx.lineTo(-34, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a4152';
  ctx.fillRect(-20, -18, 26, 8);
  ctx.fillStyle = AMBER;
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.beginPath();
  ctx.arc(36, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawBody(ctx, cam, body, t, game) {
  const p = bodyPosition(body, game.elapsed);
  const s = worldToScreen(cam, p.x, p.y);
  if (s.x < -220 || s.x > cam.w + 220 || s.y < -220 || s.y > cam.h + 220) return;
  // Orbit ring.
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cam.w / 2 - (cam.x * cam.zoom), cam.h / 2 - (cam.y * cam.zoom), body.orbit * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();

  if (body.type === 'planet') drawPlanet(ctx, s.x, s.y, body, t);
  else if (body.type === 'station') drawStation(ctx, s.x, s.y, body, t);
  else if (body.type === 'anomaly') drawAnomaly(ctx, s.x, s.y, body, t);
  else drawDerelict(ctx, s.x, s.y, body, t);

  // Scanned marker.
  if (body.scanned) {
    ctx.fillStyle = GREEN;
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓', s.x + body.radius + 12, s.y - body.radius - 2);
  }
  // Scan progress ring.
  if (game.scanTarget === body && body.scanProgress > 0) {
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, body.radius + 12, -Math.PI / 2, -Math.PI / 2 + body.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
  // Name label.
  ctx.fillStyle = body.scanned ? 'rgba(125, 255, 168, 0.9)' : 'rgba(220, 235, 255, 0.85)';
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(body.name.toUpperCase(), s.x, s.y + body.radius + 18);
  if (body.type === 'station' && body.refuel) {
    ctx.fillStyle = AMBER;
    ctx.fillText('FUEL • REPAIR', s.x, s.y + body.radius + 34);
  }
}

// ---- ship ----
function drawShip(ctx, cam, game) {
  const ship = game.ship;
  const s = worldToScreen(cam, ship.x, ship.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.heading);
  // Engine flame.
  if (ship.flame > 0) {
    const len = 20 + ship.flame * 16 + Math.random() * 6;
    const g = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    g.addColorStop(0, ship.boosting ? '#bfefff' : '#ffd27f');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey ship silhouette.
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#7fe7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b2a44';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(-10, -2, 4, 4);
  ctx.restore();

  // Hit flash.
  if (ship.hitCooldown > 0.7) {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---- HUD ----
function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dcecff';
  ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 5);
}

function drawHUD(ctx, game) {
  const ship = game.ship;
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 62);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(0, 62.5);
  ctx.lineTo(VIEW_W, 62.5);
  ctx.stroke();

  ctx.fillStyle = CYAN;
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('STELLAR DRIFT', 14, 24);
  ctx.fillStyle = 'rgba(220, 235, 255, 0.7)';
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.fillText('SSV KESTREL • KESTREL REACH', 14, 42);

  bar(ctx, 250, 30, 130, 12, ship.fuel / FUEL_MAX, ship.fuel < 25 ? RED : AMBER, 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 400, 30, 130, 12, ship.hull / HULL_MAX, ship.hull < 30 ? RED : GREEN, 'HULL', `${Math.ceil(ship.hull)}`);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#dcecff';
  ctx.font = 'bold 13px ui-monospace, Menlo, monospace';
  ctx.fillText(`◆ CRYSTAL ${ship.crystal}`, 556, 26);
  ctx.fillText(`◈ DATA ${ship.data}/${DATA_GOAL}`, 556, 44);
  ctx.fillStyle = CYAN;
  ctx.fillText(`SURVEY ${Math.min(100, Math.floor((ship.data / DATA_GOAL) * 100))}%`, 700, 26);
  ctx.fillStyle = ship.hull < 30 || ship.fuel < 25 ? RED : '#dcecff';
  ctx.fillText(`⏱ ${formatClock(game.timeLeft)}`, 700, 44);

  // Speed + nav readout.
  const speed = Math.hypot(ship.vx, ship.vy);
  ctx.fillStyle = 'rgba(220, 235, 255, 0.85)';
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(speed * 0.9)} m/s`, VIEW_W - 330, 26);
  const nav = game.navTarget;
  ctx.fillText(nav ? `▸ NAV ${nav.label}` : 'CLICK A BODY TO NAVIGATE', VIEW_W - 330, 44);

  // Low fuel warning.
  if (ship.fuel <= 0 && game.phase === 'playing') {
    ctx.fillStyle = RED;
    ctx.font = 'bold 14px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ OUT OF FUEL — STRANDED IN ${Math.ceil(game.emptyFuelTimer)}s — REACH HAVEN`, VIEW_W / 2, 84);
  }
}

function drawLog(ctx, game) {
  const x = VIEW_W - 414;
  const y = 74;
  const w = 400;
  const entries = game.log.slice(-9);
  const h = 30 + entries.length * 22 + 8;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 20);
  ctx.font = '11px ui-monospace, Menlo, monospace';
  entries.forEach((e, i) => {
    const ly = y + 44 + i * 22;
    ctx.fillStyle = 'rgba(127, 231, 255, 0.65)';
    ctx.fillText(formatClock(e.t), x + 12, ly);
    ctx.fillStyle = e.kind === 'good' ? GREEN : e.kind === 'bad' ? RED : '#c9d8ee';
    const text = e.text.length > 48 ? e.text.slice(0, 47) + '…' : e.text;
    ctx.fillText(text, x + 58, ly);
  });
}

function drawMinimap(ctx, game) {
  const size = 168;
  const x = 14;
  const y = VIEW_H - size - 14;
  const scale = size / (WORLD_RADIUS * 2 + 400);
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.strokeRect(x + 0.5, y + 0.5, size, size);
  // Star.
  ctx.fillStyle = '#ffd27f';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const b of game.system.bodies) {
    const p = bodyPosition(b, game.elapsed);
    const mx = cx + p.x * scale;
    const my = cy + p.y * scale;
    ctx.fillStyle = b.scanned ? GREEN : (b.type === 'planet' ? '#9fc4e8' : b.type === 'station' ? AMBER : '#c98cff');
    ctx.beginPath();
    ctx.arc(mx, my, b.type === 'planet' ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of game.system.asteroids) {
    if (a.crystal <= 0) continue;
    ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
    ctx.fillRect(cx + a.x * scale - 1, cy + a.y * scale - 1, 2, 2);
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(cx + game.ship.x * scale, cy + game.ship.y * scale);
  ctx.rotate(game.ship.heading);
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220, 235, 255, 0.8)';
  ctx.font = '10px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x + 6, y + 13);
}

function drawHints(ctx, game) {
  ctx.fillStyle = 'rgba(8, 16, 34, 0.7)';
  ctx.fillRect(196, VIEW_H - 34, 560, 22);
  ctx.fillStyle = 'rgba(220, 235, 255, 0.85)';
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  let hint = 'W/↑ THRUST  •  A/D STEER  •  SHIFT BOOST  •  SPACE BRAKE  •  E SCAN  •  F MINE  •  P PAUSE';
  if (game.scanTarget) hint = `SCANNING ${game.scanTarget.name.toUpperCase()} — HOLD E — ${Math.floor(game.scanTarget.scanProgress * 100)}%`;
  else if (game.mineTarget) hint = 'MINING CRYSTAL — HOLD F';
  else if (game.docked) hint = 'DOCKED AT HAVEN — REFUELLING, REPAIRS SPEND CRYSTAL';
  else if (nearestScannableHint(game)) hint = `IN SCAN RANGE — HOLD E TO SCAN ${nearestScannableHint(game)}`;
  ctx.fillText(hint, 206, VIEW_H - 19);
}

function nearestScannableHint(game) {
  for (const b of game.system.bodies) {
    if (b.type === 'station' || b.scanned) continue;
    const p = bodyPosition(b, game.elapsed);
    if (dist(game.ship.x, game.ship.y, p.x, p.y) - b.radius < 170) return b.name.toUpperCase();
  }
  return null;
}

// ---- screens ----
function dim(ctx) {
  ctx.fillStyle = 'rgba(3, 7, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawTitle(ctx, game) {
  dim(ctx);
  panel(ctx, 290, 120, 700, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 54px ui-monospace, Menlo, monospace';
  ctx.fillText('STELLAR DRIFT', VIEW_W / 2, 195);
  ctx.fillStyle = AMBER;
  ctx.font = '16px ui-monospace, Menlo, monospace';
  ctx.fillText('A SURVEY OF THE KESTREL REACH SYSTEM', VIEW_W / 2, 228);
  ctx.fillStyle = '#dcecff';
  ctx.font = '14px ui-monospace, Menlo, monospace';
  ctx.fillText('Pilot the survey ship SSV Kestrel. Scan six planets,', VIEW_W / 2, 280);
  ctx.fillText(`three anomalies and a lost derelict. Gather ${DATA_GOAL} survey`, VIEW_W / 2, 304);
  ctx.fillText(`data before the ${formatClock(MISSION_TIME_S)} window closes.`, VIEW_W / 2, 328);
  ctx.fillStyle = '#9fb6d6';
  ctx.font = '13px ui-monospace, Menlo, monospace';
  ctx.fillText('Fuel burns with every thrust — Haven Outpost refuels.', VIEW_W / 2, 366);
  ctx.fillText('Crystal asteroids pay for hull repairs. Mind the star.', VIEW_W / 2, 388);
  ctx.fillStyle = '#c9d8ee';
  ctx.fillText('W/↑ thrust · A/D steer · SHIFT boost · SPACE brake', VIEW_W / 2, 428);
  ctx.fillText('E scan · F mine · CLICK a body to navigate · P pause', VIEW_W / 2, 450);
  const blink = Math.floor(game.elapsed * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = GREEN;
    ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
    ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW_W / 2, 510);
  }
  const best = game.bestData || 0;
  if (best > 0) {
    ctx.fillStyle = 'rgba(220, 235, 255, 0.7)';
    ctx.font = '12px ui-monospace, Menlo, monospace';
    ctx.fillText(`BEST SURVEY SO FAR: ${best} DATA`, VIEW_W / 2, 556);
  }
}

function drawPaused(ctx) {
  dim(ctx);
  panel(ctx, 440, 260, 400, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 34px ui-monospace, Menlo, monospace';
  ctx.fillText('PAUSED', VIEW_W / 2, 322);
  ctx.fillStyle = '#dcecff';
  ctx.font = '14px ui-monospace, Menlo, monospace';
  ctx.fillText('P or ESC to resume · R to restart', VIEW_W / 2, 362);
  ctx.fillText('M to mute sound', VIEW_W / 2, 388);
}

function drawResult(ctx, game) {
  dim(ctx);
  const won = game.phase === 'won';
  panel(ctx, 340, 130, 600, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GREEN : RED;
  ctx.font = 'bold 40px ui-monospace, Menlo, monospace';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION FAILED', VIEW_W / 2, 200);
  ctx.fillStyle = '#dcecff';
  ctx.font = '16px ui-monospace, Menlo, monospace';
  ctx.fillText(won ? 'The Kestrel Reach system is charted. The fleet sails on your maps.'
    : `Reason: ${game.result ? game.result.reason : ''}`, VIEW_W / 2, 238);
  const rows = [
    ['SURVEY DATA', `${game.ship.data} / ${DATA_GOAL}`],
    ['BODIES SCANNED', `${game.stats.scanned} of 10`],
    ['CRYSTAL MINED', `${game.stats.mined} loads · ${game.ship.crystal} held`],
    ['DOCKS AT HAVEN', `${game.stats.docks}`],
    ['TIME', formatClock(game.elapsed)],
    ['HULL REMAINING', `${Math.ceil(game.ship.hull)}%`],
    ['FUEL REMAINING', `${Math.ceil(game.ship.fuel)}%`],
  ];
  ctx.font = '14px ui-monospace, Menlo, monospace';
  rows.forEach((r, i) => {
    const y = 286 + i * 30;
    ctx.fillStyle = 'rgba(220, 235, 255, 0.65)';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], 420, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(r[1], 860, y);
  });
  const blink = Math.floor(game.elapsed * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = GREEN;
    ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('— PRESS R TO FLY AGAIN —', VIEW_W / 2, 522);
  }
}

// ---- main frame ----
export function render(ctx, game, cam, dt, t) {
  stepParticles(dt);
  spawnThrustParticles(game.ship, dt);
  const w = cam.w;
  const h = cam.h;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#04060f');
  bg.addColorStop(1, '#0a1226');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Parallax starfield.
  for (const s of game.system.stars) {
    // Star fixed in world space, offset by camera * depth.
    const ox = (s.x - cam.x * s.depth) * 0.12 + w / 2;
    const oy = (s.y - cam.y * s.depth) * 0.12 + h / 2;
    const tw = 0.6 + 0.4 * Math.sin(t * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (s.depth < 0.5 ? 0.5 : 0.9);
    ctx.fillStyle = s.warm ? '#ffe6b8' : '#cfe4ff';
    ctx.fillRect(ox, oy, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // The star, always drawn where it sits in the world.
  const star = worldToScreen(cam, 0, 0);
  if (star.x > -600 && star.x < w + 600 && star.y > -600 && star.y < h + 600) {
    const glow = ctx.createRadialGradient(star.x, star.y, 10, star.x, star.y, 420);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 150, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 420, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(star.x - 40, star.y - 40, 10, star.x, star.y, 240);
    core.addColorStop(0, '#fff3c4');
    core.addColorStop(0.6, '#ffb347');
    core.addColorStop(1, '#e86a1c');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8dd';
    ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KESTREL PRIME', star.x, star.y + 262);
  }

  // Nav line to the target.
  if (game.navTarget && game.phase === 'playing') {
    const np = game.navTarget.body ? bodyPosition(game.navTarget.body, game.elapsed) : { x: game.navTarget.x, y: game.navTarget.y };
    const nps = worldToScreen(cam, np.x, np.y);
    const shipS = worldToScreen(cam, game.ship.x, game.ship.y);
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.5)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(shipS.x, shipS.y);
    ctx.lineTo(nps.x, nps.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = CYAN;
    ctx.beginPath();
    ctx.arc(nps.x, nps.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    const d = dist(game.ship.x, game.ship.y, np.x, np.y);
    ctx.fillStyle = CYAN;
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${game.navTarget.label} — ${Math.round(d)} km`, nps.x, nps.y - 18);
  }

  // Bodies, asteroids, particles, ship.
  for (const b of game.system.bodies) drawBody(ctx, cam, b, t, game);
  for (const a of game.system.asteroids) {
    const s = worldToScreen(cam, a.x, a.y);
    if (s.x < -60 || s.x > w + 60 || s.y < -60 || s.y > h + 60) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a.rot + game.elapsed * a.spin * 0.1);
    ctx.fillStyle = '#8d97a8';
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const ang = (i / 7) * Math.PI * 2;
      const rr = a.radius * (0.8 + 0.25 * Math.sin(a.seed + i * 2.3));
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (a.crystal > 0) {
      ctx.fillStyle = CYAN;
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + a.seed);
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  for (const p of particles) {
    const s = worldToScreen(cam, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.hot ? '#bfefff' : '#ffb454';
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawShip(ctx, cam, game);

  // Overlays.
  drawHUD(ctx, game);
  if (game.phase === 'playing' || game.phase === 'paused') drawLog(ctx, game);
  if (game.phase === 'playing' || game.phase === 'paused') drawMinimap(ctx, game);
  if (game.phase === 'playing') drawHints(ctx, game);

  if (game.phase === 'title') drawTitle(ctx, game);
  else if (game.phase === 'paused') drawPaused(ctx);
  else if (game.phase === 'won' || game.phase === 'lost') drawResult(ctx, game);
}
