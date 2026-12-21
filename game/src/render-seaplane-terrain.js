// Rendering: a big readable firefighting seaplane over a burning valley.
// Lakes are blue scoop targets, fires are flame columns with health bars,
// ridge gates carry a dashed clearance line — the three decisions are
// visible in the world, not just in the HUD.

import { WORLD } from './config-ballast-systems.js';
import { terrainHeightAtM } from './world-lakes-fires-ridges.js';
import { hashNoise1D } from './random-seeded.js';

export function createCamera() { return { xM: 900, altM: 500 }; }

export function makeViewTransform(canvas, camera, plane) {
  const W = canvas.width, H = canvas.height;
  const viewWidthM = 5600;
  const pxPerM = W / viewWidthM;
  const pxPerAltM = H / 2100;
  const planeScreenX = plane.headingDeg === 90 ? W * 0.40 : W * 0.60;
  const camXM = plane.xM - ((planeScreenX / W) - 0.5) * viewWidthM;
  const camAltM = Math.max(170, Math.min(2350, plane.altM));
  camera.xM += (camXM - camera.xM) * 0.12;
  camera.altM += (camAltM - camera.altM) * 0.08;
  return {
    W, H, pxPerM, pxPerAltM, viewWidthM,
    x: (worldXM) => (worldXM - camera.xM) * pxPerM + W / 2,
    y: (altM) => H * 0.62 - (altM - camera.altM) * pxPerAltM,
    planeScreenX,
  };
}

function drawSky(ctx, v, timeSec, windBand) {
  const g = ctx.createLinearGradient(0, 0, 0, v.H);
  g.addColorStop(0, '#1d3a6e'); g.addColorStop(0.42, '#4a7fb8');
  g.addColorStop(0.68, '#e8a35c'); g.addColorStop(0.86, '#f4c47c'); g.addColorStop(1, '#8a5a34');
  ctx.fillStyle = g; ctx.fillRect(0, 0, v.W, v.H);
  // Sun with glow, low in the east.
  const sunX = v.W * 0.83, sunY = v.H * 0.30;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,236,180,0.95)'); glow.addColorStop(0.25, 'rgba(255,190,90,0.45)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 7); ctx.fill();
  // Wind streaks: speed and direction come from the current wind band.
  if (windBand) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    const dir = windBand.windKt >= 0 ? 1 : -1;
    for (let i = 0; i < 16; i++) {
      const speed = 30 + Math.abs(windBand.windKt) * 4;
      const sx = ((hashNoise1D(i, 9) * v.W + timeSec * speed * dir) % (v.W + 160) + v.W + 160) % (v.W + 160) - 80;
      const sy = 50 + hashNoise1D(i, 21) * v.H * 0.42;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * (34 + Math.abs(windBand.windKt) * 1.6), sy); ctx.stroke();
    }
  }
}

function drawClouds(ctx, v, world, timeSec) {
  ctx.fillStyle = 'rgba(255,244,228,0.55)';
  for (const cloud of world.clouds) {
    const cx = v.x(cloud.xM + timeSec * cloud.drift), cy = v.y(cloud.altM);
    if (cx < -260 || cx > v.W + 260 || cy < -90 || cy > v.H) continue;
    const s = cloud.scale;
    for (const [ox, oy, r] of [[0, 0, 46], [-44, 8, 34], [46, 9, 36], [8, -16, 32]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.52, 0, 0, 7); ctx.fill();
    }
  }
}

function drawFarRidges(ctx, v, camera) {
  for (const [parallax, baseAlt, amp, colour] of [
    [0.35, 1250, 620, 'rgba(74,88,128,0.75)'],
    [0.58, 880, 560, 'rgba(58,84,84,0.88)'],
  ]) {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, v.H);
    for (let sx = 0; sx <= v.W; sx += 26) {
      const worldX = camera.xM * parallax + sx / v.pxPerM;
      const alt = baseAlt + Math.sin(worldX * 0.0009 + parallax * 9) * amp * 0.55
        + Math.sin(worldX * 0.0027 + parallax * 4) * amp * 0.30;
      ctx.lineTo(sx, v.y(alt));
    }
    ctx.lineTo(v.W, v.H); ctx.closePath(); ctx.fill();
  }
}

function drawTerrain(ctx, v, camera) {
  const grad = ctx.createLinearGradient(0, v.H * 0.45, 0, v.H);
  grad.addColorStop(0, '#5d7a43'); grad.addColorStop(0.5, '#3f5c33'); grad.addColorStop(1, '#24371f');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(0, v.H);
  for (let sx = 0; sx <= v.W; sx += 18) {
    const worldX = camera.xM + (sx - v.W / 2) / v.pxPerM;
    ctx.lineTo(sx, v.y(terrainHeightAtM(worldX)));
  }
  ctx.lineTo(v.W, v.H); ctx.closePath(); ctx.fill();
  // Sunlit slope highlights.
  ctx.strokeStyle = 'rgba(255,205,120,0.5)'; ctx.lineWidth = 3; ctx.beginPath();
  for (let sx = 0; sx <= v.W; sx += 18) {
    const worldX = camera.xM + (sx - v.W / 2) / v.pxPerM;
    const sy = v.y(terrainHeightAtM(worldX));
    if (sx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
}

function drawPines(ctx, v, world) {
  for (const pine of world.pines) {
    const sx = v.x(pine.xM); if (sx < -30 || sx > v.W + 30) continue;
    const sy = v.y(terrainHeightAtM(pine.xM));
    const h = 30 * pine.scale;
    ctx.fillStyle = pine.tone > 0.5 ? '#1e3d24' : '#2a5230';
    ctx.beginPath();
    ctx.moveTo(sx, sy - h); ctx.lineTo(sx - h * 0.32, sy); ctx.lineTo(sx + h * 0.32, sy);
    ctx.closePath(); ctx.fill();
  }
}

function drawHomeStrip(ctx, v) {
  const sx = v.x(WORLD.homeStripXM), sy = v.y(terrainHeightAtM(WORLD.homeStripXM));
  if (sx < -300 || sx > v.W + 300) return;
  ctx.fillStyle = '#3c4148'; ctx.fillRect(sx - 150, sy - 4, 300, 12);
  ctx.fillStyle = '#ffd75e';
  for (let i = -6; i <= 6; i++) ctx.fillRect(sx + i * 22 - 5, sy + 1, 10, 3);
  ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.fillText('HOME STRIP — press L to land', sx, sy - 18);
}

function drawLakes(ctx, v, world, timeSec, scoopLake) {
  for (const lake of world.lakes) {
    const sx = v.x(lake.xM); if (sx < -320 || sx > v.W + 320) continue;
    const sy = v.y(lake.surfaceM);
    const halfW = lake.widthM / 2 * v.pxPerM;
    const grad = ctx.createLinearGradient(sx - halfW, sy, sx + halfW, sy);
    grad.addColorStop(0, '#1c6fb8'); grad.addColorStop(0.5, '#39a7e8'); grad.addColorStop(1, '#1c6fb8');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(sx, sy + 8, halfW, 20, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const wx = sx - halfW * 0.7 + i * halfW * 0.45 + Math.sin(timeSec * 2 + i) * 6;
      ctx.beginPath(); ctx.moveTo(wx, sy + 4 + i * 4); ctx.lineTo(wx + 34, sy + 4 + i * 4); ctx.stroke();
    }
    const active = scoopLake && scoopLake.id === lake.id;
    ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#aef3ff' : '#dff4ff';
    ctx.fillText(`${active ? '▼ SCOOPING ' : '💧 '}${lake.name} — hold F low`, sx, sy - 26);
  }
}

function drawRidgeGates(ctx, v, world, plane) {
  for (const gate of world.ridgeGates) {
    const sx = v.x(gate.xM); if (sx < -260 || sx > v.W + 260) continue;
    const crestY = v.y(gate.crestM), clearY = v.y(gate.clearanceM);
    // Rocky peak.
    ctx.fillStyle = '#6b6259';
    ctx.beginPath();
    ctx.moveTo(sx - 150, v.y(terrainHeightAtM(gate.xM - 650)));
    ctx.lineTo(sx, crestY); ctx.lineTo(sx + 150, v.y(terrainHeightAtM(gate.xM + 650)));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f7fa'; // snow cap
    ctx.beginPath(); ctx.moveTo(sx - 34, crestY + 40); ctx.lineTo(sx, crestY); ctx.lineTo(sx + 34, crestY + 40);
    ctx.lineTo(sx + 12, crestY + 30); ctx.lineTo(sx - 10, crestY + 44); ctx.closePath(); ctx.fill();
    // Dashed clearance line: above it loaded is safe, below it is a decision.
    const safe = plane.altM >= gate.clearanceM;
    ctx.strokeStyle = safe ? 'rgba(90,255,150,0.95)' : 'rgba(255,84,60,0.98)';
    ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(sx - 190, clearY); ctx.lineTo(sx + 190, clearY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = safe ? '#8dffb0' : '#ff9a7a';
    ctx.fillText(`⛰ ${gate.name} — CLEAR AT ${gate.clearanceM.toLocaleString()} m`, sx, clearY - 12);
  }
}

function drawFires(ctx, v, world, timeSec) {
  for (const fire of world.fires) {
    const sx = v.x(fire.xM); if (sx < -240 || sx > v.W + 240) continue;
    const sy = v.y(fire.groundM);
    if (fire.out) {
      ctx.fillStyle = 'rgba(40,40,40,0.85)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 4, 62, 13, 0, 0, 7); ctx.fill();
      ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#9fe8a8';
      ctx.fillText(`✓ ${fire.name} OUT`, sx, sy - 26);
      continue;
    }
    const size = 26 + fire.intensity * 15;
    // Smoke column.
    for (let i = 0; i < 7; i++) {
      const t = (timeSec * 0.24 + i / 7 + fire.phase) % 1;
      ctx.fillStyle = `rgba(52,48,52,${0.42 * (1 - t)})`;
      ctx.beginPath();
      ctx.ellipse(sx + Math.sin(t * 7 + fire.phase) * 26 + t * 70, sy - size - t * 230,
        20 + t * 58, 15 + t * 34, 0, 0, 7); ctx.fill();
    }
    // Flames, three tongues.
    for (const [ox, scale, colour] of [[-0.55, 0.75, '#e64a12'], [0, 1, '#f47b16'], [0.55, 0.8, '#e64a12'], [0, 0.62, '#ffc21f']]) {
      const flick = 1 + Math.sin(timeSec * 11 + fire.phase + ox * 6) * 0.16;
      ctx.fillStyle = colour; ctx.beginPath();
      ctx.moveTo(sx + ox * size - size * 0.34 * scale, sy + 6);
      ctx.quadraticCurveTo(sx + ox * size, sy - size * 1.7 * scale * flick, sx + ox * size + size * 0.34 * scale, sy + 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(30,20,14,0.9)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 7, size * 1.05, 11, 0, 0, 7); ctx.fill();
    // Name + health bar: how many tonnes this fire still needs.
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe2b0';
    ctx.fillText(`🔥 ${fire.name} · ${(fire.healthKg / 1000).toFixed(1)}t`, sx, sy - size * 1.72 - 20);
    const bw = 96, frac = Math.max(0, fire.healthKg / fire.maxHealthKg);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(sx - bw / 2, sy - size * 1.72 - 13, bw, 8);
    ctx.fillStyle = '#ff5a26'; ctx.fillRect(sx - bw / 2, sy - size * 1.72 - 13, bw * frac, 8);
  }
}

export function drawSeaplane(ctx, sx, sy, plane, tank, timeSec) {
  const dir = plane.headingDeg === 90 ? 1 : -1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((-plane.pitchDeg * Math.PI / 180) * dir + (plane.bankDeg * Math.PI / 180) * 0.12);
  ctx.scale(dir, 1);
  // Shadow-side wing behind fuselage.
  ctx.fillStyle = '#b83a1e';
  ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(58, -58); ctx.lineTo(78, -50); ctx.lineTo(26, -16); ctx.closePath(); ctx.fill();
  // Tail.
  ctx.fillStyle = '#e64a1e';
  ctx.beginPath(); ctx.moveTo(-96, -8); ctx.lineTo(-128, -52); ctx.lineTo(-104, -56); ctx.lineTo(-74, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6f2ea';
  ctx.beginPath(); ctx.moveTo(-100, 2); ctx.lineTo(-138, 12); ctx.lineTo(-136, 22); ctx.lineTo(-92, 14); ctx.closePath(); ctx.fill();
  // Fuselage, fire-service red/white.
  const body = ctx.createLinearGradient(0, -34, 0, 34);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, '#f2e9dc'); body.addColorStop(0.52, '#e64a1e'); body.addColorStop(1, '#b83216');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-112, -6);
  ctx.quadraticCurveTo(-60, -30, 18, -30);
  ctx.quadraticCurveTo(96, -28, 128, -4);
  ctx.quadraticCurveTo(132, 12, 104, 22);
  ctx.quadraticCurveTo(30, 36, -52, 26);
  ctx.quadraticCurveTo(-104, 18, -112, -6);
  ctx.closePath(); ctx.fill();
  // Cockpit glass.
  ctx.fillStyle = '#173a52';
  ctx.beginPath(); ctx.ellipse(66, -18, 30, 13, -0.12, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.85)';
  ctx.beginPath(); ctx.ellipse(74, -22, 17, 6, -0.12, 0, 7); ctx.fill();
  // Windows + rescue stripe text.
  ctx.fillStyle = '#173a52';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(18 - i * 24, -14, 7, 6, 0, 0, 7); ctx.fill(); }
  ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.fillText('BALLAST RUN · FIRE 7', -6, 17);
  // Main wing over the top.
  ctx.fillStyle = '#e64a1e';
  ctx.beginPath(); ctx.moveTo(-18, -28); ctx.lineTo(38, -88); ctx.lineTo(64, -82); ctx.lineTo(30, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd75e'; ctx.fillRect(34, -90, 32, 9);
  // Floats on struts — this is a seaplane, it scoops on these.
  ctx.strokeStyle = '#39424c'; ctx.lineWidth = 5;
  for (const ox of [-44, 44]) { ctx.beginPath(); ctx.moveTo(ox, 24); ctx.lineTo(ox + 6, 52); ctx.stroke(); }
  ctx.fillStyle = '#f6f2ea';
  ctx.beginPath(); ctx.ellipse(2, 60, 86, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e64a1e'; ctx.fillRect(-84, 52, 172, 6);
  // Belly tank gauge painted on the hull: blue fill = water aboard.
  const frac = tank.waterKg / tank.capacityKg;
  ctx.fillStyle = 'rgba(10,20,30,0.75)'; ctx.fillRect(-46, 26, 96, 13);
  ctx.fillStyle = '#35b6ff'; ctx.fillRect(-44, 28, 92 * frac, 9);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.strokeRect(-46, 26, 96, 13);
  // Propeller blur + spinner.
  ctx.fillStyle = 'rgba(30,34,40,0.35)';
  ctx.beginPath(); ctx.ellipse(134, -2, 7, 52, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,30,0.8)'; ctx.lineWidth = 4;
  const pa = timeSec * 46;
  ctx.beginPath(); ctx.moveTo(134, -2 + Math.sin(pa) * 50); ctx.lineTo(134, -2 - Math.sin(pa) * 50); ctx.stroke();
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(132, -2, 9, 0, 7); ctx.fill();
  ctx.restore();
}

export function createParticleSystem() { return { drops: [], spray: [] }; }

export function spawnWaterDropParticles(particles, xM, altM, count, spreadM = 60) {
  for (let i = 0; i < count; i++) {
    particles.drops.push({
      xM: xM + (Math.random() - 0.5) * spreadM, altM: altM - Math.random() * 26,
      vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 22, life: 2.6,
    });
  }
  if (particles.drops.length > 900) particles.drops.splice(0, particles.drops.length - 900);
}

export function spawnScoopSpray(particles, xM, altM, headingDeg) {
  const dir = headingDeg === 90 ? 1 : -1;
  for (let i = 0; i < 7; i++) {
    particles.spray.push({
      xM: xM - dir * (30 + Math.random() * 90), altM: altM - 12 + Math.random() * 16,
      vx: -dir * (26 + Math.random() * 40), vy: 12 + Math.random() * 26, life: 0.9,
    });
  }
  if (particles.spray.length > 420) particles.spray.splice(0, particles.spray.length - 420);
}

function drawParticles(ctx, v, particles, dtSec) {
  ctx.fillStyle = 'rgba(90,200,255,0.9)';
  particles.drops = particles.drops.filter(p => (p.life -= dtSec) > 0);
  for (const p of particles.drops) {
    p.xM += p.vx * dtSec; p.altM += p.vy * dtSec; p.vy -= 55 * dtSec;
    ctx.beginPath(); ctx.arc(v.x(p.xM), v.y(p.altM), 3.4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(220,246,255,0.95)';
  particles.spray = particles.spray.filter(p => (p.life -= dtSec) > 0);
  for (const p of particles.spray) {
    p.xM += p.vx * dtSec; p.altM += p.vy * dtSec; p.vy -= 70 * dtSec;
    ctx.beginPath(); ctx.arc(v.x(p.xM), v.y(p.altM), 4.6, 0, 7); ctx.fill();
  }
}

export function renderBallastValley(ctx, canvas, state, dtSec) {
  const { world, plane, tank, camera, particles, timeSec, scoopLake } = state;
  const v = makeViewTransform(canvas, camera, plane);
  drawSky(ctx, v, timeSec, plane.currentWindBand);
  drawClouds(ctx, v, world, timeSec);
  drawFarRidges(ctx, v, camera);
  drawTerrain(ctx, v, camera);
  drawHomeStrip(ctx, v);
  drawLakes(ctx, v, world, timeSec, scoopLake);
  drawPines(ctx, v, world);
  drawRidgeGates(ctx, v, world, plane);
  drawFires(ctx, v, world, timeSec);
  drawParticles(ctx, v, particles, dtSec);
  // Drop predictor: where released water would land right now.
  if (tank.waterKg > 150 && state.predictedImpactXM != null) {
    const ix = v.x(state.predictedImpactXM);
    ctx.strokeStyle = '#35b6ff'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(v.planeScreenX, v.y(plane.altM) + 46);
    ctx.quadraticCurveTo((v.planeScreenX + ix) / 2, v.y(plane.altM) + 150, ix, v.y(terrainHeightAtM(state.predictedImpactXM)));
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#35b6ff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('▼ DROP LANDS HERE', ix, v.y(terrainHeightAtM(state.predictedImpactXM)) - 14);
  }
  drawSeaplane(ctx, v.planeScreenX, v.y(plane.altM), plane, tank, timeSec);
  return v;
}
