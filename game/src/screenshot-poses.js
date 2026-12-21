// Deterministic screenshot poses (?shot=cover|scoop|drop|ridge). Each pose
// freezes a real game state that proves one part of the ballast mechanism:
// cover = plane + valley + fire target + lit HUD; scoop = filling on a lake;
// drop = water falling on a fire; ridge = full tank vs a clearance line.

import { terrainHeightAtM } from './world-lakes-fires-ridges.js';
import { spawnWaterDropParticles, spawnScoopSpray } from './render-seaplane-terrain.js';

export function applyScreenshotPose(state, poseName) {
  const { plane, tank, world } = state;
  state.showTitle = false;
  state.frozenForShot = true;
  const setPlane = (xM, altM, speedKt, pitchDeg, throttle01 = 0.85) => {
    plane.xM = xM; plane.altM = altM; plane.speedKt = speedKt;
    plane.pitchDeg = pitchDeg; plane.throttle01 = throttle01; plane.headingDeg = 90;
    state.camera.xM = xM; state.camera.altM = Math.max(170, Math.min(2350, altM));
  };

  if (poseName === 'cover') {
    const fire = world.fires[5];
    tank.waterKg = 4800;
    setPlane(fire.xM - 1250, fire.groundM + 380, 118, 4);
    state.banner = { text: `CARRYING 4.8t — stall up, climb halved. ${fire.name} needs ${(fire.healthKg / 1000).toFixed(1)}t: drop, or dump?`, urgent: false };
    state.stats.score = 1840; state.stats.tonnesOnFire = 6.2; state.stats.scoops = 2;
  } else if (poseName === 'scoop') {
    const lake = world.lakes[3];
    tank.waterKg = 3900;
    setPlane(lake.xM - 120, lake.surfaceM + 18, 92, 0, 0.92);
    plane.scoopActive = true;
    for (let i = 0; i < 60; i++) spawnScoopSpray(state.particles, plane.xM, plane.altM, 90);
    state.banner = { text: 'SCOOPING Mirror water — every tonne raises stall speed and cuts climb', urgent: false };
    state.banner.text = `SCOOPING ${lake.name} — every tonne raises stall speed and cuts climb`;
    state.stats.score = 960; state.stats.scoops = 3;
  } else if (poseName === 'drop') {
    const fire = world.fires[9];
    tank.waterKg = 2100;
    setPlane(fire.xM - 620, fire.groundM + 430, 104, -3);
    for (let i = 0; i < 15; i++) {
      spawnWaterDropParticles(state.particles, plane.xM + 260 + i * 46, plane.altM - 40 - i * 22, 26, 150);
    }
    state.banner = { text: `DROP AWAY on ${fire.name} — wind band drift moves where it lands`, urgent: false };
    state.stats.score = 3120; state.stats.tonnesOnFire = 11.4; state.stats.scoops = 4; state.stats.drops = 3;
    world.fires[2].out = true; world.fires[4].out = true; state.stats.firesOut = 2;
  } else if (poseName === 'ridge') {
    const gate = world.ridgeGates[3];
    tank.waterKg = 6000; // completely full 6.0t tank
    setPlane(gate.xM - 1650, gate.clearanceM - 260, 101, 7, 1);
    state.banner = {
      text: `FULL 6.0t TANK vs ${gate.name} ${gate.clearanceM.toLocaleString()} m — climb is halved: DUMP (B) or hit the ridge?`,
      urgent: true,
    };
    state.stats.score = 4210; state.stats.tonnesOnFire = 15.8; state.stats.scoops = 5;
    world.fires[2].out = true; world.fires[4].out = true; world.fires[6].out = true; state.stats.firesOut = 3;
  }
  plane.verticalSpeedMs = poseName === 'ridge' ? 2.1 : poseName === 'scoop' ? 0 : 1.4;
  plane.currentWindBand = state.windBands.find(b => plane.altM >= b.floorM && plane.altM < b.ceilingM) || state.windBands[state.windBands.length - 1];
  state.predictedImpactXM = null;
  // Warm the camera/render one step so instruments show the pose values.
  state.timeSec = 42;
  return state;
}

export function screenshotPoseFromUrl() {
  const pose = new URLSearchParams(location.search).get('shot');
  return ['cover', 'scoop', 'drop', 'ridge'].includes(pose) ? pose : null;
}
