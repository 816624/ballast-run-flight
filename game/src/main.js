// BALLAST RUN — main loop. A firefighting seaplane scoops water from
// lakes; the water is ballast that raises stall speed and halves climb.
// Carry it over ridge gates to kill fires, or dump it to survive.

import { WORLD_COUNTS, SCORING, SEAPLANE } from './config-ballast-systems.js';
import { buildBallastValley, lakeUnderPlane, nearestLiveFire, nextRidgeGateAhead } from './world-lakes-fires-ridges.js';
import { generateWindBands, windBandAtAltitude } from './wind-bands.js';
import {
  createBallastTank, setTankConfig, scoopWaterStep, finishScoopRun, releaseWaterStep,
  ballastFraction, climbMarginToRidge, ballastDecisionSummary,
} from './ballast-scoop-dump.js';
import { createSeaplaneState, stepFlightPhysics } from './flight-stall-climb.js';
import { updateFireSpread, dropImpactPointM, applyWaterToFires } from './fire-spread-suppression.js';
import {
  generateMissions, generateAchievements, createSortieStats, checkMissionsAndAchievements,
} from './mission-achievements.js';
import { createInputState, attachKeyboardInput, attachPointerInput } from './input-controls.js';
import { createCamera, createParticleSystem, renderBallastValley, spawnWaterDropParticles, spawnScoopSpray } from './render-seaplane-terrain.js';
import { drawHud } from './hud-ballast-gauge.js';
import { createBallastAudio } from './audio-engine-water.js';
import { applyScreenshotPose, screenshotPoseFromUrl } from './screenshot-poses.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createBallastAudio();

function resizeCanvas() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

export function createBallastRunState() {
  const world = buildBallastValley();
  const windBands = generateWindBands();
  const plane = createSeaplaneState();
  plane.currentWindBand = windBandAtAltitude(windBands, plane.altM);
  return {
    world, windBands,
    plane,
    tank: createBallastTank(),
    missions: generateMissions(),
    achievements: generateAchievements(),
    stats: createSortieStats(),
    camera: createCamera(),
    particles: createParticleSystem(),
    input: createInputState(),
    banner: null, bannerUntilSec: 0,
    timeSec: 0, paused: false, showTitle: true, frozenForShot: false,
    scoopLake: null, wasScooping: false, predictedImpactXM: null,
    counts: {
      fires: world.fires.length, lakes: world.lakes.length,
      ridgeGates: world.ridgeGates.length, windBands: windBands.length,
    },
  };
}

let state = createBallastRunState();
const shotPose = screenshotPoseFromUrl();
if (shotPose) applyScreenshotPose(state, shotPose);

attachKeyboardInput(state.input, () => audio.ensureStarted());
attachPointerInput(canvas, state.input, () => audio.ensureStarted());

function showBanner(text, urgent = false, seconds = 4.5) {
  state.banner = { text, urgent };
  state.bannerUntilSec = state.timeSec + seconds;
  if (statusEl) statusEl.textContent = text;
}

function handleFlightEvents(events) {
  for (const event of events) {
    if (event.kind === 'ridge-clear') {
      state.stats.score += SCORING.ridgeGateClearBonus;
      if (event.loaded) {
        state.stats.loadedRidgeClears += 1;
        if (event.altM >= 1750) state.stats.highLoadedClears += 1;
        showBanner(`⛰ ${event.gate.name} cleared LOADED +${SCORING.ridgeGateClearBonus} — ballast carried through!`);
      } else showBanner(`⛰ ${event.gate.name} cleared light +${SCORING.ridgeGateClearBonus}`);
    } else if (event.kind === 'ridge-scrape' || event.kind === 'terrain-scrape') {
      state.stats.ridgeScrapes += 1; state.stats.score -= event.penalty;
      audio.scrapeThud();
      showBanner('💥 SCRAPE! Hull damaged — dump ballast (B) to climb away', true);
    } else if (event.kind === 'stall-recovery') {
      state.stats.stallRecoveries += 1;
      showBanner('Stall recovered — remember: a full tank stalls faster');
    } else if (event.kind === 'landing') {
      state.stats.landings += 1; state.plane.fuel01 = 1; state.plane.hull01 = Math.min(1, state.plane.hull01 + 0.35);
      showBanner('🛬 Landed at home strip — refuelled, hull patched. Shift + L to take off');
    } else if (event.kind === 'takeoff') {
      showBanner('🛫 Airborne — find a lake, hold F low to scoop');
    } else if (event.kind === 'heading') {
      showBanner(`Heading ${String(event.headingDeg).padStart(3, '0')}°`);
    }
  }
}

function stepBallastDecisions(dtSec) {
  const { plane, tank, world, input } = state;
  // Tank size keys: a bigger tank is a pre-flight ballast decision.
  if (input.tankKey != null) {
    setTankConfig(tank, input.tankKey); input.tankKey = null;
    showBanner(`Tank: ${tank.configName} — bigger tank, worse climb & stall`);
  }
  // Scooping: hold F, low over a lake, in the speed window.
  const lake = lakeUnderPlane(world, plane.xM, plane.altM, SEAPLANE.scoopMaxAltitudeM);
  state.scoopLake = lake;
  plane.scoopActive = false;
  if (input.scoopHeld && lake && !plane.landed) {
    const result = scoopWaterStep(tank, lake, plane.speedKt, dtSec);
    if (result.filledKg > 0) {
      plane.scoopActive = true; state.wasScooping = true;
      spawnScoopSpray(state.particles, plane.xM, plane.altM, plane.headingDeg);
      if (tank.waterKg >= tank.capacityKg) {
        state.stats.fullTankScoops += 1;
        showBanner(`💧 TANK FULL ${(tank.capacityKg / 1000).toFixed(1)}t — climb halved, stall up. Choose: ridge or dump?`, true);
      }
    } else if (result.reason === 'too-fast-to-scoop') {
      showBanner('Too fast to scoop — slow below 118 kt, floats in the water', true, 2);
    } else if (result.reason === 'too-slow-to-scoop') {
      showBanner('Too slow to scoop — need 62+ kt on the step', true, 2);
    }
  }
  if (state.wasScooping && !plane.scoopActive) {
    finishScoopRun(tank, lake);
    state.stats.scoops = tank.scoops;
    if (lake) { state.stats.lakesUsedSet.add(lake.id); state.stats.lakesUsed = state.stats.lakesUsedSet.size; }
    state.wasScooping = false;
    if (tank.waterKg > 200) {
      const summary = ballastDecisionSummary(tank, plane.altM, nextRidgeGateAhead(world, plane.xM, plane.headingDeg));
      showBanner(summary.text, summary.code === 'RIDGE');
    }
  }
  // Drop (Space) and emergency dump (B) start a release; water falls and
  // lands where physics + wind put it, not where you pressed the key.
  if (input.dropPressed) { input.dropPressed = false; if (tank.waterKg > 50) plane.releaseMode = 'drop'; }
  if (input.dumpPressed) {
    input.dumpPressed = false;
    if (tank.waterKg > 50) {
      plane.releaseMode = 'dump'; tank.emergencyDumps += 1; state.stats.emergencyDumps += 1;
      audio.dumpWhoosh();
      showBanner('🚨 EMERGENCY DUMP — ballast gone, climb restored, drop lost', true);
    }
  }
  if (plane.releaseMode && tank.waterKg > 0) {
    const releasedKg = releaseWaterStep(tank, dtSec);
    spawnWaterDropParticles(state.particles, plane.xM, plane.altM - 18, 9, 90);
    const band = windBandAtAltitude(state.windBands, plane.altM);
    const fire = nearestLiveFire(world, plane.xM);
    const altAbove = fire ? plane.altM - fire.groundM : plane.altM;
    const impactXM = dropImpactPointM(plane.xM, plane.headingDeg, Math.max(30, altAbove), plane.speedKt, band);
    const result = applyWaterToFires(world, impactXM, releasedKg);
    if (result.hitFire && plane.releaseMode === 'drop') {
      tank.totalDroppedOnFireKg += result.effectiveKg;
      state.stats.tonnesOnFire = tank.totalDroppedOnFireKg / 1000;
      state.stats.score += result.scoreDelta;
      if (Math.abs(result.hitFire.xM - impactXM) < 120) state.stats.precisionDrops += 1;
      if (result.putOut) {
        state.stats.firesOut += 1;
        if (result.hitFire.intensity >= 3) state.stats.crownFiresOut += 1;
        audio.fireOutFanfare();
        showBanner(`✅ ${result.hitFire.name} IS OUT! +${result.scoreDelta} — back to a lake for more water`);
      } else if (tank.waterKg <= 0) {
        audio.dropChime();
        showBanner(`💧 Hit ${result.hitFire.name} — still needs ${(result.hitFire.healthKg / 1000).toFixed(1)}t`);
      }
    } else if (plane.releaseMode === 'dump') {
      tank.totalDumpedWastedKg += releasedKg;
      state.stats.score -= Math.round(releasedKg / 1000 * SCORING.dumpPenaltyPerTonne);
    }
    if (tank.waterKg <= 0) {
      if (plane.releaseMode === 'drop') { tank.drops += 1; state.stats.drops = tank.drops; }
      plane.releaseMode = null;
    }
  }
  // Predicted impact marker for the next drop decision.
  if (tank.waterKg > 150) {
    const band = windBandAtAltitude(state.windBands, plane.altM);
    const fire = nearestLiveFire(world, plane.xM);
    const altAbove = fire ? plane.altM - fire.groundM : plane.altM;
    state.predictedImpactXM = dropImpactPointM(plane.xM, plane.headingDeg, Math.max(30, altAbove), plane.speedKt, band);
  } else state.predictedImpactXM = null;

  // Ridge warning: can this weight actually climb to clearance in time?
  const gate = nextRidgeGateAhead(world, plane.xM, plane.headingDeg);
  if (gate && gate.aheadM < 2600 && tank.waterKg > 400 && plane.altM < gate.clearanceM
      && state.timeSec > state.bannerUntilSec - 3.5) {
    const margin = climbMarginToRidge(tank, plane.altM, gate.clearanceM, gate.aheadM, plane.groundSpeedKt || plane.speedKt);
    if (!margin.canClearLoaded) {
      showBanner(`⚠ ${gate.name} ${gate.clearanceM.toLocaleString()} m in ${Math.round(gate.aheadM)} m — loaded climb falls ${Math.abs(Math.round(margin.marginM))} m short. DUMP (B) or turn!`, true, 3);
    }
  }
}

let lastMs = performance.now();
function gameLoop(nowMs) {
  const dtSec = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (state.input.restartPressed) {
    state.input.restartPressed = false;
    const input = state.input;
    state = createBallastRunState(); state.input = input; state.showTitle = false;
    attachKeyboardInput(state.input, () => audio.ensureStarted());
  }
  if (state.input.pausePressed) { state.input.pausePressed = false; state.paused = !state.paused; }
  if (state.showTitle && state.input.anyKey) state.showTitle = false;

  if (!state.paused && !state.frozenForShot) {
    state.timeSec += dtSec;
    if (!state.showTitle) {
      const events = stepFlightPhysics(state.plane, state.tank, state.world, state.windBands, state.input, dtSec, state.timeSec);
      handleFlightEvents(events);
      stepBallastDecisions(dtSec);
      updateFireSpread(state.world, dtSec);
      state.stats.maxAltM = Math.max(state.stats.maxAltM, state.plane.altM);
      for (const event of checkMissionsAndAchievements(state.missions, state.achievements, state.stats)) {
        audio.missionChime();
        showBanner(event.kind === 'mission'
          ? `🎯 MISSION DONE: ${event.name} +${event.reward}`
          : `🏆 Achievement: ${event.name}`);
      }
      if (state.plane.stalled && Math.floor(state.timeSec * 2) !== Math.floor((state.timeSec - dtSec) * 2)) audio.stallBuzz();
      audio.updateEngine(state.plane.throttle01, ballastFraction(state.tank), state.plane.scoopActive, state.plane.stalled);
    }
  }
  if (state.banner && state.timeSec > state.bannerUntilSec && !state.frozenForShot) state.banner = null;
  renderBallastValley(ctx, canvas, state, state.frozenForShot ? 0 : dtSec);
  drawHud(ctx, canvas, state);
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);

// Exposed for local verification of the generated counts (title truthfulness).
window.__BALLAST_RUN__ = {
  counts: state.counts,
  missions: state.missions.length,
  achievements: state.achievements.length,
  advertised: { ...WORLD_COUNTS },
};
