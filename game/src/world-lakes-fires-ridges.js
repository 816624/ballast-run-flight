// World generation: exactly WORLD_COUNTS.wildfires fire fronts,
// WORLD_COUNTS.scoopLakes lakes and WORLD_COUNTS.ridgeGates ridge gates,
// laid out along one 26 km valley so every sortie is a routing decision:
// which lake, how much water, which ridge, which fire first.

import { WORLD, WORLD_COUNTS } from './config-ballast-systems.js';
import { makeSeededRandom, randomRange, randomInt, fractalTerrainNoise } from './random-seeded.js';

const LAKE_NAMES = ['Mirror Lake', 'Kettle Pond', 'Long Water', 'Basin Lake', 'Heron Lake',
  'Cold Spring', 'Elbow Lake', 'Granite Pool', 'Last Water'];
const FIRE_NAMES = ['Cedar Crown', 'Dry Creek', 'Ember Ridge', 'Pine Shelf', 'Smoke Hollow',
  'Ash Basin', 'Firestep', 'Coal Seam', 'Burnt Fork', 'Widow Peak', 'Tinder Flat', 'Red Slope',
  'Charcoal Run', 'Sparks Gap', 'Hot Canyon', 'Emberfall', 'Scorched Pine', 'Flame Terrace',
  'Cinder Bowl', 'Pyre Ridge', 'Ashfall', 'Kindling Creek', 'Blaze Shelf', 'Last Ember'];
const RIDGE_NAMES = ['First Teeth', 'Sawback Ridge', 'The Anvil', 'Cloud Gate', 'Widowmaker',
  'Thin Air Pass', 'Final Wall'];

function rawTerrainHeightAtM(xM) {
  // Valley floor near the home strip, rising broken ranges to the east.
  const eastness = Math.max(0, Math.min(1, xM / WORLD.lengthM));
  const base = 60 + eastness * 520;
  const relief = fractalTerrainNoise(xM, 3) * (420 + eastness * 1150);
  const homeFlat = xM < 2200 ? Math.max(0, (2200 - xM) / 2200) : 0;
  return Math.max(18, (base + relief) * (1 - homeFlat * 0.92));
}

// Lake basins are carved flat into the terrain so a seaplane can actually
// skim them: terrain blends down to each lake's surface near its centre.
export const LAKE_BASIN_XM = Object.freeze([2700, 5100, 7800, 10900, 12700, 15500, 17600, 20600, 22800]);
const LAKE_SURFACE_M = LAKE_BASIN_XM.map(xM => Math.max(24, rawTerrainHeightAtM(xM) * 0.35));

export function terrainHeightAtM(xM) {
  let height = rawTerrainHeightAtM(xM);
  for (let i = 0; i < LAKE_BASIN_XM.length; i++) {
    const dist = Math.abs(xM - LAKE_BASIN_XM[i]);
    if (dist < 1150) {
      const blend = Math.pow(1 - dist / 1150, 1.6);
      height = height * (1 - blend) + LAKE_SURFACE_M[i] * blend;
    }
  }
  return height;
}

export function generateScoopLakes(rng) {
  const lakes = [];
  for (let i = 0; i < WORLD_COUNTS.scoopLakes; i++) {
    lakes.push({
      id: i, name: LAKE_NAMES[i], xM: LAKE_BASIN_XM[i],
      widthM: randomRange(rng, 1300, 1900),
      surfaceM: LAKE_SURFACE_M[i],
      scoopsTaken: 0,
    });
  }
  return lakes.sort((a, b) => a.xM - b.xM);
}

export function generateRidgeGates(rng) {
  const gates = [];
  for (let i = 0; i < WORLD_COUNTS.ridgeGates; i++) {
    const xM = 4200 + (i / (WORLD_COUNTS.ridgeGates - 1)) * (WORLD.lengthM - 7600)
      + randomRange(rng, -500, 500);
    const crestM = terrainHeightAtM(xM) + randomRange(rng, 360, 680);
    gates.push({
      id: i, name: RIDGE_NAMES[i], xM, crestM,
      clearanceM: Math.round(crestM + 90),   // altitude that clears it safely
      clearedLoaded: 0, clearedLight: 0, scrapes: 0,
    });
  }
  return gates.sort((a, b) => a.xM - b.xM);
}

export function generateWildfires(rng, lakes) {
  const fires = [];
  for (let i = 0; i < WORLD_COUNTS.wildfires; i++) {
    const xM = 3400 + (i / (WORLD_COUNTS.wildfires - 1)) * (WORLD.lengthM - 5600)
      + randomRange(rng, -420, 420);
    const intensity = randomInt(rng, 1, 3);           // 1 smoulder … 3 crown fire
    const nearestLake = lakes.reduce((best, lake) =>
      Math.abs(lake.xM - xM) < Math.abs(best.xM - xM) ? lake : best, lakes[0]);
    fires.push({
      id: i, name: FIRE_NAMES[i], xM,
      groundM: terrainHeightAtM(xM),
      intensity,
      healthKg: 2600 + intensity * 2400,              // water needed to kill it
      maxHealthKg: 2600 + intensity * 2400,
      spreadPerSec: 6 + intensity * 7,                // regrows if ignored
      nearestLakeName: nearestLake.name,
      out: false, dropsReceived: 0, phase: rng() * Math.PI * 2,
    });
  }
  return fires.sort((a, b) => a.xM - b.xM);
}

export function buildBallastValley(seed = 20261221) {
  const rng = makeSeededRandom(seed);
  const lakes = generateScoopLakes(rng);
  const ridgeGates = generateRidgeGates(rng);
  const fires = generateWildfires(rng, lakes);
  return {
    lakes, ridgeGates, fires,
    counts: { fires: fires.length, lakes: lakes.length, ridgeGates: ridgeGates.length },
    pines: Array.from({ length: 420 }, () => ({
      xM: randomRange(rng, 400, WORLD.lengthM - 400),
      scale: randomRange(rng, 0.6, 1.7), tone: rng(),
    })),
    clouds: Array.from({ length: 46 }, () => ({
      xM: randomRange(rng, 0, WORLD.lengthM), altM: randomRange(rng, 1500, 2900),
      scale: randomRange(rng, 0.7, 2.1), drift: randomRange(rng, 2, 7),
    })),
  };
}

export function lakeUnderPlane(world, xM, altM, maxAltAboveSurfaceM) {
  return world.lakes.find(lake =>
    Math.abs(xM - lake.xM) < lake.widthM / 2 &&
    altM - lake.surfaceM >= -6 && altM - lake.surfaceM <= maxAltAboveSurfaceM) || null;
}

export function nearestLiveFire(world, xM) {
  let best = null;
  for (const fire of world.fires) {
    if (fire.out) continue;
    if (!best || Math.abs(fire.xM - xM) < Math.abs(best.xM - xM)) best = fire;
  }
  return best;
}

export function nextRidgeGateAhead(world, xM, headingDeg) {
  const dir = headingDeg === 90 ? 1 : -1;
  let best = null;
  for (const gate of world.ridgeGates) {
    const ahead = (gate.xM - xM) * dir;
    if (ahead > 0 && (!best || ahead < best.aheadM)) best = { ...gate, aheadM: ahead };
  }
  return best;
}
