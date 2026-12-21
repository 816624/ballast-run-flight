// Glass-cockpit HUD built around the decision: a huge ballast gauge with
// the live stall speed and climb rate it causes, altitude/speed/heading
// tapes, wind band, mission card, valley minimap and decision banner.

import { WORLD, WORLD_COUNTS, TITLE_COUNTS_LINE } from './config-ballast-systems.js';
import { stallSpeedKt, emptyStallSpeedKt, maxClimbRateMs, ballastFraction } from './ballast-scoop-dump.js';
import { firesOutCount } from './fire-spread-suppression.js';
import { currentMission } from './mission-achievements.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8,18,32,${alpha})`;
  ctx.strokeStyle = 'rgba(140,210,255,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 13, colour = '#9fd4ff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

export function drawCompassTape(ctx, W, headingDeg) {
  panel(ctx, W / 2 - 190, 12, 380, 46);
  const points = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  for (const [deg, name] of points) {
    let delta = ((deg - headingDeg + 540) % 360) - 180;
    if (Math.abs(delta) > 95) continue;
    const x = W / 2 + delta * 1.85;
    label(ctx, name, x, 42, deg === headingDeg ? 22 : 15, deg === headingDeg ? '#ffd75e' : '#cfe9ff', 'center');
  }
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, 58); ctx.lineTo(W / 2 + 8, 58); ctx.lineTo(W / 2, 48); ctx.closePath(); ctx.fill();
  panel(ctx, W / 2 - 52, 60, 104, 24, 0.8);
  label(ctx, `HDG ${String(headingDeg).padStart(3, '0')}°`, W / 2, 77, 15, '#ffffff', 'center');
}

export function drawFlightInstruments(ctx, W, plane, tank) {
  // Altitude tape (right), speed tape (left), both lit and large.
  panel(ctx, 16, 92, 148, 210);
  label(ctx, 'SPEED', 30, 118, 13, '#9fd4ff');
  label(ctx, `${Math.round(plane.speedKt)}`, 30, 162, 44, '#ffffff');
  label(ctx, 'knots', 104, 162, 15, '#9fd4ff');
  const stall = stallSpeedKt(tank);
  label(ctx, `STALL ${Math.round(stall)} kt`, 30, 192, 17, plane.speedKt < stall + 12 ? '#ff7a5c' : '#8dffb0');
  label(ctx, `(empty ${emptyStallSpeedKt()} kt)`, 30, 214, 13, '#7fa8c8');
  label(ctx, `THR ${Math.round(plane.throttle01 * 100)}%`, 30, 244, 16, '#ffd75e');
  label(ctx, `HULL ${Math.round(plane.hull01 * 100)}%`, 30, 270, 16, plane.hull01 < 0.45 ? '#ff7a5c' : '#cfe9ff');
  label(ctx, `FUEL ${Math.round(plane.fuel01 * 100)}%`, 30, 294, 16, '#cfe9ff');

  panel(ctx, W - 164, 92, 148, 210);
  label(ctx, 'ALTITUDE', W - 150, 118, 13, '#9fd4ff');
  label(ctx, `${Math.round(plane.altM).toLocaleString()}`, W - 150, 162, 38, '#ffffff');
  label(ctx, 'metres', W - 62, 162, 15, '#9fd4ff');
  const vs = plane.verticalSpeedMs;
  label(ctx, `${vs >= 0 ? '▲' : '▼'} ${vs.toFixed(1)} m/s`, W - 150, 194, 19, vs >= 0 ? '#8dffb0' : '#ffb27a');
  label(ctx, `MAX CLIMB ${maxClimbRateMs(tank).toFixed(1)}`, W - 150, 222, 16, '#ffd75e');
  label(ctx, 'm/s at this weight', W - 150, 242, 13, '#7fa8c8');
  const band = plane.currentWindBand;
  if (band) {
    label(ctx, `🌬 ${band.name}`, W - 150, 270, 14, '#aef3ff');
    label(ctx, `wind ${band.windKt > 0 ? '+' : ''}${band.windKt} kt · gust ${band.gustKt}`, W - 150, 292, 13, '#cfe9ff');
  }
}

export function drawBallastGauge(ctx, W, H, tank, plane) {
  // The centrepiece: tank level, tonnes, and the flight penalty it causes.
  const w = Math.min(620, W * 0.52), x = W / 2 - w / 2, y = H - 138;
  panel(ctx, x - 14, y - 40, w + 28, 104, 0.82);
  label(ctx, `💧 BALLAST TANK — ${tank.configName}`, x, y - 16, 17, '#aef3ff');
  label(ctx, `${(tank.waterKg / 1000).toFixed(1)}t / ${(tank.capacityKg / 1000).toFixed(1)}t`,
    x + w, y - 16, 20, '#ffffff', 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 30, 8); ctx.fill();
  const frac = ballastFraction(tank);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#1c8fe8'); grad.addColorStop(1, '#5fd2ff');
  ctx.fillStyle = grad;
  if (frac > 0.005) { ctx.beginPath(); ctx.roundRect(x, y, w * frac, 30, 8); ctx.fill(); }
  ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, 30, 8); ctx.stroke();
  for (let i = 1; i < 4; i++) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + w * i / 4, y + 3); ctx.lineTo(x + w * i / 4, y + 27); ctx.stroke();
  }
  const stall = Math.round(stallSpeedKt(tank));
  label(ctx, `water aboard → STALL ${stall} kt · MAX CLIMB ${maxClimbRateMs(tank).toFixed(1)} m/s · dump (B) restores both, loses the drop`,
    W / 2, y + 54, 15, frac > 0.55 ? '#ffb27a' : '#cfe9ff', 'center');
}

export function drawMissionCard(ctx, state) {
  const mission = currentMission(state.missions);
  panel(ctx, 16, 12, 330, 68);
  label(ctx, 'BALLAST RUN', 30, 38, 21, '#ffd75e');
  label(ctx, TITLE_COUNTS_LINE, 30, 58, 12.5, '#9fd4ff');
  if (mission) {
    panel(ctx, 16, 312, 300, 62);
    label(ctx, `MISSION ${mission.id + 1}/${WORLD_COUNTS.missions}: ${mission.name}`, 30, 338, 15, '#ffd75e');
    label(ctx, mission.brief, 30, 360, 14, '#ffffff');
  }
  const done = state.achievements.filter(a => a.unlocked).length;
  panel(ctx, 16, 384, 300, 40);
  label(ctx, `🏆 achievements ${done}/${WORLD_COUNTS.achievements} · score ${state.stats.score.toLocaleString()}`,
    30, 409, 15, '#cfe9ff');
}

export function drawScoreAndFires(ctx, W, state) {
  panel(ctx, W - 346, 12, 330, 68);
  label(ctx, `🔥 FIRES OUT ${firesOutCount(state.world)} / ${WORLD_COUNTS.wildfires}`, W - 30, 40, 21, '#ffb27a', 'right');
  label(ctx, `💧 dropped ${state.stats.tonnesOnFire.toFixed(1)}t on fire · scoops ${state.stats.scoops} · dumps ${state.stats.emergencyDumps}`,
    W - 30, 62, 13, '#cfe9ff', 'right');
}

export function drawValleyMinimap(ctx, W, H, state) {
  const w = Math.min(760, W * 0.62), x = W / 2 - w / 2, y = H - 34;
  panel(ctx, x - 10, y - 8, w + 20, 30, 0.78);
  const px = (worldXM) => x + (worldXM / WORLD.lengthM) * w;
  ctx.fillStyle = '#2c4a2e'; ctx.fillRect(x, y + 8, w, 5);
  for (const lake of state.world.lakes) { ctx.fillStyle = '#35b6ff'; ctx.fillRect(px(lake.xM) - 5, y + 4, 10, 9); }
  for (const gate of state.world.ridgeGates) {
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath(); ctx.moveTo(px(gate.xM) - 6, y + 13); ctx.lineTo(px(gate.xM), y - 2); ctx.lineTo(px(gate.xM) + 6, y + 13); ctx.closePath(); ctx.fill();
  }
  for (const fire of state.world.fires) {
    ctx.fillStyle = fire.out ? '#57d977' : '#ff5a26';
    ctx.beginPath(); ctx.arc(px(fire.xM), y + 2, fire.out ? 3 : 4.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffd75e';
  const planeX = px(state.plane.xM);
  ctx.beginPath(); ctx.moveTo(planeX - 8, y + 14); ctx.lineTo(planeX + 8, y + 14); ctx.lineTo(planeX, y + 2); ctx.closePath(); ctx.fill();
  label(ctx, '💧 lake   ⛰ ridge gate   🔥 fire   ▼ you', x + w + 8, y + 13, 12, '#9fd4ff');
}

export function drawDecisionBanner(ctx, W, banner, timeSec) {
  if (!banner) return;
  const w = Math.min(880, W * 0.78), x = W / 2 - w / 2, y = 92;
  const urgent = banner.urgent;
  ctx.fillStyle = urgent ? `rgba(120,26,8,${0.88 + Math.sin(timeSec * 7) * 0.08})` : 'rgba(8,32,52,0.88)';
  ctx.strokeStyle = urgent ? '#ff8a5c' : '#5fd2ff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, 52, 12); ctx.fill(); ctx.stroke();
  label(ctx, banner.text, W / 2, y + 34, banner.text.length > 74 ? 18 : 21,
    urgent ? '#ffe2b0' : '#dff4ff', 'center');
}

export function drawTitleOverlay(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(6,14,28,0.45)'; ctx.fillRect(0, 0, W, H);
  label(ctx, 'BALLAST RUN', W / 2, H * 0.30, 84, '#ffd75e', 'center');
  label(ctx, 'Scoop water. Lose climb. Dump to clear the ridge — or carry it and kill the fire.',
    W / 2, H * 0.30 + 52, 25, '#ffffff', 'center');
  label(ctx, TITLE_COUNTS_LINE, W / 2, H * 0.30 + 92, 20, '#aef3ff', 'center');
  label(ctx, '↑↓ pitch · ←→ turn · Shift throttle · hold F scoop a lake · Space drop on fire · B emergency dump',
    W / 2, H * 0.30 + 132, 19, '#cfe9ff', 'center');
  label(ctx, 'Press any key to fly', W / 2, H * 0.30 + 176, 24, '#8dffb0', 'center');
}

export function drawHud(ctx, canvas, state) {
  const W = canvas.width, H = canvas.height;
  drawCompassTape(ctx, W, state.plane.headingDeg);
  drawFlightInstruments(ctx, W, state.plane, state.tank);
  drawMissionCard(ctx, state);
  drawScoreAndFires(ctx, W, state);
  drawDecisionBanner(ctx, W, state.banner, state.timeSec);
  drawBallastGauge(ctx, W, H, state.tank, state.plane);
  drawValleyMinimap(ctx, W, H, state);
  if (state.plane.stalled) {
    label(ctx, '⚠ STALL — nose down, add throttle, or dump ballast (B)', W / 2, 176, 26, '#ff7a5c', 'center');
  }
  if (state.paused) label(ctx, 'PAUSED — P to resume', W / 2, H / 2, 40, '#ffffff', 'center');
  if (state.showTitle) drawTitleOverlay(ctx, W, H, state);
}
