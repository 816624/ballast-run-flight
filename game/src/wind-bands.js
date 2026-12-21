// Five altitude wind bands. Climbing out of one band into the next changes
// headwind, turbulence and how far a water drop drifts — so the altitude
// you choose for a loaded ridge crossing is also a wind decision.

import { WORLD_COUNTS } from './config-ballast-systems.js';

export const WIND_BAND_DEFINITIONS = Object.freeze([
  { name: 'VALLEY DRAINAGE', floorM: 0,    ceilingM: 600,  windKt: -8,  gustKt: 3,  dropDriftM: -40 },
  { name: 'FOREST LAYER',    floorM: 600,  ceilingM: 1150, windKt: 6,   gustKt: 6,  dropDriftM: 70 },
  { name: 'RIDGE SHEAR',     floorM: 1150, ceilingM: 1750, windKt: -18, gustKt: 14, dropDriftM: -190 },
  { name: 'CLEAR AIR',       floorM: 1750, ceilingM: 2400, windKt: 12,  gustKt: 5,  dropDriftM: 150 },
  { name: 'JET EDGE',        floorM: 2400, ceilingM: 3200, windKt: 34,  gustKt: 9,  dropDriftM: 420 },
]);

export function generateWindBands() {
  // Exactly WORLD_COUNTS.windBands bands, built from the definitions above.
  return WIND_BAND_DEFINITIONS.slice(0, WORLD_COUNTS.windBands).map((band, i) => ({ id: i, ...band }));
}

export function windBandAtAltitude(bands, altM) {
  return bands.find(b => altM >= b.floorM && altM < b.ceilingM) || bands[bands.length - 1];
}

export function windEffectOnPlane(band, headingDeg, timeSec) {
  const headwindKt = headingDeg === 90 ? -band.windKt : band.windKt;
  const gustKt = Math.sin(timeSec * 1.7 + band.id * 2.3) * band.gustKt
               + Math.sin(timeSec * 4.1 + band.id) * band.gustKt * 0.35;
  return { headwindKt, gustKt, turbulence: Math.abs(gustKt) / 22 };
}

export function predictedDropDriftM(band, altAboveFireM, speedKt) {
  const fallSec = Math.sqrt(Math.max(0, 2 * altAboveFireM / 9.81));
  return band.dropDriftM * Math.min(1.6, fallSec / 6) + speedKt * 0.55 * fallSec * 0.12;
}
