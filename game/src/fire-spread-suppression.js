// Fire behaviour: fronts regrow while ignored, water kills by the tonne,
// and a drop only counts where the falling water actually lands — wind
// band drift and release altitude move the impact point.

import { SCORING } from './config-ballast-systems.js';
import { predictedDropDriftM } from './wind-bands.js';

export function updateFireSpread(world, dtSec) {
  for (const fire of world.fires) {
    if (fire.out) continue;
    fire.healthKg = Math.min(fire.maxHealthKg * 1.25, fire.healthKg + fire.spreadPerSec * dtSec);
    if (fire.healthKg > fire.maxHealthKg && fire.intensity < 3) fire.intensity += 0; // capped visual
  }
}

export function dropImpactPointM(planeXM, headingDeg, altAboveFireM, speedKt, windBand) {
  const dir = headingDeg === 90 ? 1 : -1;
  const forwardThrowM = speedKt * 0.514 * Math.sqrt(Math.max(0, 2 * altAboveFireM / 9.81)) * 0.82;
  return planeXM + dir * forwardThrowM + predictedDropDriftM(windBand, altAboveFireM, speedKt);
}

export function applyWaterToFires(world, impactXM, waterKg) {
  // Splash radius 260 m; the nearest live fire inside it takes the water,
  // with falloff. Returns what the drop achieved, for score and banners.
  let best = null;
  for (const fire of world.fires) {
    if (fire.out) continue;
    const dist = Math.abs(fire.xM - impactXM);
    if (dist < 420 && (!best || dist < best.dist)) best = { fire, dist };
  }
  if (!best) return { hitFire: null, effectiveKg: 0, scoreDelta: 0, putOut: false };
  const falloff = Math.max(0.25, 1 - best.dist / 520);
  const effectiveKg = waterKg * falloff;
  best.fire.healthKg -= effectiveKg;
  best.fire.dropsReceived += 1;
  const putOut = best.fire.healthKg <= 0;
  if (putOut) { best.fire.out = true; best.fire.healthKg = 0; }
  return {
    hitFire: best.fire, effectiveKg, putOut,
    scoreDelta: Math.round(effectiveKg / 1000 * SCORING.perTonneOnFire)
      + (putOut ? SCORING.fireOutBonus : 0),
  };
}

export function firesOutCount(world) { return world.fires.filter(f => f.out).length; }
export function totalFireHealthKg(world) {
  return world.fires.reduce((sum, f) => sum + (f.out ? 0 : f.healthKg), 0);
}
