// THE core mechanism: water is ballast. Every tonne scooped raises the
// stall speed and cuts the climb rate; dumping restores both instantly
// but throws the drop away. Scoop / carry / dump is the whole game.

import { SEAPLANE } from './config-ballast-systems.js';

export function createBallastTank(tankIndex = SEAPLANE.defaultTankIndex) {
  const config = SEAPLANE.tankConfigs[tankIndex];
  return {
    tankIndex, configName: config.name,
    capacityKg: config.capacityKg, waterKg: 0,
    totalScoopedKg: 0, totalDroppedOnFireKg: 0, totalDumpedWastedKg: 0,
    scoops: 0, drops: 0, emergencyDumps: 0,
  };
}

export function setTankConfig(tank, tankIndex) {
  const config = SEAPLANE.tankConfigs[tankIndex];
  if (!config) return tank;
  tank.tankIndex = tankIndex;
  tank.configName = config.name;
  tank.capacityKg = config.capacityKg;
  tank.waterKg = Math.min(tank.waterKg, tank.capacityKg);
  return tank;
}

export function ballastFraction(tank) { return tank.waterKg / tank.capacityKg; }
export function totalMassKg(tank) { return SEAPLANE.emptyMassKg + tank.waterKg; }

// Stall speed grows with the square root of mass: a full 6 t tank stalls
// roughly 24% faster than the empty airframe. The HUD shows both numbers.
export function stallSpeedKt(tank) {
  const emptyStallKt = 74;
  return emptyStallKt * Math.sqrt(totalMassKg(tank) / SEAPLANE.emptyMassKg);
}

export function emptyStallSpeedKt() { return 74; }

// Best climb rate at full throttle, m/s. Full tank roughly halves it —
// that is the number that decides whether a ridge gate is crossable.
export function maxClimbRateMs(tank, throttle01 = 1) {
  const excessPower = 1 - (totalMassKg(tank) - SEAPLANE.emptyMassKg) / 9800;
  return Math.max(-2.5, (1.2 + throttle01 * 8.6) * excessPower);
}

export function climbMarginToRidge(tank, altM, ridgeClearanceM, distanceM, groundSpeedKt) {
  const secondsToRidge = distanceM / Math.max(18, groundSpeedKt * 0.514);
  const reachableAltM = altM + maxClimbRateMs(tank) * secondsToRidge;
  return {
    secondsToRidge, reachableAltM,
    marginM: reachableAltM - ridgeClearanceM,
    canClearLoaded: reachableAltM >= ridgeClearanceM,
  };
}

// Skimming a lake: fills only low, in the speed window, floats in the water.
// Scooping also drags speed off — filling up costs energy twice.
export function scoopWaterStep(tank, lake, speedKt, dtSec) {
  if (!lake || tank.waterKg >= tank.capacityKg) return { filledKg: 0, reason: 'full-or-no-lake' };
  if (speedKt < SEAPLANE.scoopMinSpeedKt) return { filledKg: 0, reason: 'too-slow-to-scoop' };
  if (speedKt > SEAPLANE.scoopMaxSpeedKt) return { filledKg: 0, reason: 'too-fast-to-scoop' };
  const filledKg = Math.min(tank.capacityKg - tank.waterKg, SEAPLANE.scoopRateKgPerSec * dtSec);
  tank.waterKg += filledKg;
  tank.totalScoopedKg += filledKg;
  return { filledKg, reason: 'scooping', dragKtPerSec: 4.5 + ballastFraction(tank) * 5 };
}

export function finishScoopRun(tank, lake) {
  if (tank.waterKg > 200) { tank.scoops += 1; if (lake) lake.scoopsTaken += 1; }
}

// Releasing water: over a fire it is a drop, anywhere else an emergency
// dump. Either way the tank empties at dumpRate and climb comes back.
export function releaseWaterStep(tank, dtSec) {
  const releasedKg = Math.min(tank.waterKg, SEAPLANE.dumpRateKgPerSec * dtSec);
  tank.waterKg -= releasedKg;
  return releasedKg;
}

export function ballastDecisionSummary(tank, altM, ridge) {
  const stall = Math.round(stallSpeedKt(tank));
  if (tank.waterKg < 150) return { code: 'EMPTY', text: `TANK EMPTY — stall ${stall} kt, climb is free. Scoop a lake.` };
  if (ridge && altM < ridge.clearanceM) {
    return { code: 'RIDGE', text: `FULL TANK, RIDGE AHEAD — stall ${stall} kt. Climb now, or press B to dump and live.` };
  }
  return { code: 'LOADED', text: `CARRYING ${(tank.waterKg / 1000).toFixed(1)}t — stall ${stall} kt, climb halved. Pick your fire.` };
}
