// Flight model where ballast is physics, not decoration: mass sets stall
// speed, climb rate and turn radius; pitch trades speed for altitude;
// terrain, ridge crests, lakes and the home strip all collide honestly.

import { WORLD, SEAPLANE, SCORING } from './config-ballast-systems.js';
import { stallSpeedKt, maxClimbRateMs, ballastFraction } from './ballast-scoop-dump.js';
import { terrainHeightAtM } from './world-lakes-fires-ridges.js';
import { windBandAtAltitude, windEffectOnPlane } from './wind-bands.js';

export function createSeaplaneState() {
  return {
    xM: WORLD.homeStripXM, altM: 420, headingDeg: 90, // 90 = east, 270 = west
    speedKt: 112, pitchDeg: 2, bankDeg: 0, throttle01: 0.72,
    verticalSpeedMs: 0, hull01: 1, fuel01: 1, landed: false,
    stalled: false, wasStalled: false, turnProgress01: 0, turning: false,
    scoopActive: false, releaseMode: null, // 'drop' | 'dump' | null
    scrapeCooldownSec: 0, gateCooldowns: {},
  };
}

export function stepFlightPhysics(plane, tank, world, windBands, input, dtSec, timeSec) {
  const events = [];
  if (plane.landed) {
    plane.speedKt = Math.max(0, plane.speedKt - 22 * dtSec);
    plane.altM = Math.max(terrainHeightAtM(plane.xM) + 4, plane.altM - 30 * dtSec);
    if (input.takeOff && plane.throttle01 > 0.55) {
      plane.landed = false; plane.speedKt = Math.max(plane.speedKt, 86);
      events.push({ kind: 'takeoff' });
    }
    return events;
  }

  // Throttle and pitch inputs.
  if (input.throttleUp) plane.throttle01 = Math.min(1, plane.throttle01 + 0.55 * dtSec);
  if (input.throttleDown) plane.throttle01 = Math.max(0.08, plane.throttle01 - 0.55 * dtSec);
  const pitchTarget = input.pitchUp ? 13 : input.pitchDown ? -11 : 1.5;
  plane.pitchDeg += (pitchTarget - plane.pitchDeg) * Math.min(1, dtSec * 2.4);

  // Turning flips heading through a banked arc; a heavy tank turns wider.
  const wantTurn = (input.turnLeft && plane.headingDeg === 90)
    || (input.turnRight && plane.headingDeg === 270)
    || (input.turnLeft && plane.headingDeg === 270 && plane.turnProgress01 === 0 && false);
  if ((input.turnLeft || input.turnRight) && !plane.turning) {
    const dirKey = input.turnLeft ? 'L' : 'R';
    if (plane.lastTurnKey !== dirKey) { plane.turning = true; plane.turnProgress01 = 0; plane.lastTurnKey = dirKey; }
  }
  if (!input.turnLeft && !input.turnRight) plane.lastTurnKey = null;
  if (plane.turning) {
    const turnRate = 0.42 / (1 + ballastFraction(tank) * 0.8);
    plane.turnProgress01 += turnRate * dtSec;
    plane.bankDeg = Math.sin(Math.min(1, plane.turnProgress01) * Math.PI) * 42;
    if (plane.turnProgress01 >= 1) {
      plane.headingDeg = plane.headingDeg === 90 ? 270 : 90;
      plane.turning = false; plane.bankDeg = 0;
      events.push({ kind: 'heading', headingDeg: plane.headingDeg });
    }
  } else plane.bankDeg *= Math.max(0, 1 - dtSec * 3);

  // Energy: throttle adds speed, pitch and ballast drag take it away.
  const band = windBandAtAltitude(windBands, plane.altM);
  const wind = windEffectOnPlane(band, plane.headingDeg, timeSec);
  const stallKt = stallSpeedKt(tank);
  const climbCapMs = maxClimbRateMs(tank, plane.throttle01);
  const desiredVsMs = Math.sin(plane.pitchDeg * Math.PI / 180) * plane.speedKt * 0.514;
  plane.verticalSpeedMs = Math.max(-26, Math.min(climbCapMs, desiredVsMs));
  if (plane.speedKt < stallKt) {
    plane.stalled = true;
    plane.verticalSpeedMs = Math.min(plane.verticalSpeedMs, -7 - (stallKt - plane.speedKt) * 0.35);
    plane.pitchDeg -= 26 * dtSec; // nose drops
  } else {
    if (plane.wasStalled) events.push({ kind: 'stall-recovery' });
    plane.stalled = false;
  }
  plane.wasStalled = plane.stalled;

  const thrustAccelKt = (plane.throttle01 * 18 - 8) * (SEAPLANE.emptyMassKg / (SEAPLANE.emptyMassKg + tank.waterKg));
  const pitchDragKt = plane.verticalSpeedMs * 1.25 + Math.max(0, plane.speedKt - 105) * 0.14;
  const scoopDragKt = plane.scoopActive ? 7 + ballastFraction(tank) * 8 : 0;
  plane.speedKt += (thrustAccelKt - pitchDragKt - scoopDragKt) * dtSec;
  plane.speedKt = Math.max(38, Math.min(196, plane.speedKt));
  plane.fuel01 = Math.max(0, plane.fuel01 - dtSec * 0.0016 * (0.4 + plane.throttle01));
  if (plane.fuel01 <= 0) plane.throttle01 = Math.max(0.08, plane.throttle01 - dtSec * 0.2);

  const groundSpeedKt = Math.max(30, plane.speedKt - wind.headwindKt + wind.gustKt * 0.4);
  const dir = plane.headingDeg === 90 ? 1 : -1;
  plane.xM += dir * groundSpeedKt * 0.514 * dtSec;
  plane.altM += plane.verticalSpeedMs * dtSec;
  plane.altM = Math.min(WORLD.ceilingM, plane.altM);
  plane.xM = Math.max(240, Math.min(WORLD.lengthM - 240, plane.xM));
  if (plane.xM <= 245 || plane.xM >= WORLD.lengthM - 245) {
    plane.headingDeg = plane.headingDeg === 90 ? 270 : 90;
    events.push({ kind: 'valley-turn', headingDeg: plane.headingDeg });
  }

  // Terrain and ridge-gate collisions.
  plane.scrapeCooldownSec = Math.max(0, plane.scrapeCooldownSec - dtSec);
  const groundM = terrainHeightAtM(plane.xM);
  for (const gate of world.ridgeGates) {
    const cool = plane.gateCooldowns[gate.id] || 0;
    if (Math.abs(plane.xM - gate.xM) < 90 && cool <= 0) {
      plane.gateCooldowns[gate.id] = 14;
      if (plane.altM >= gate.clearanceM) {
        gate.clearedLoaded += tank.waterKg > 400 ? 1 : 0;
        gate.clearedLight += tank.waterKg > 400 ? 0 : 1;
        events.push({ kind: 'ridge-clear', gate, loaded: tank.waterKg > 400, altM: plane.altM });
      } else if (plane.altM >= gate.crestM) {
        gate.scrapes += 1; plane.hull01 -= 0.14;
        events.push({ kind: 'ridge-scrape', gate, penalty: SCORING.hullScrapePenalty });
      }
    }
    plane.gateCooldowns[gate.id] = Math.max(0, (plane.gateCooldowns[gate.id] || 0) - dtSec);
  }
  if (plane.altM < groundM + 7) {
    const overLake = world.lakes.some(l => Math.abs(plane.xM - l.xM) < l.widthM / 2);
    const onHomeStrip = Math.abs(plane.xM - WORLD.homeStripXM) < WORLD.homeStripWidthM / 2;
    if ((overLake || onHomeStrip) && plane.verticalSpeedMs > -9 && plane.speedKt < 132) {
      plane.altM = groundM + 7; // skimming / water landing attitude
      if (input.land && onHomeStrip) {
        plane.landed = true; events.push({ kind: 'landing' });
      }
    } else if (plane.scrapeCooldownSec <= 0) {
      plane.scrapeCooldownSec = 1.6; plane.hull01 -= 0.2;
      plane.altM = groundM + 46; plane.speedKt = Math.max(78, plane.speedKt - 18);
      events.push({ kind: 'terrain-scrape', penalty: SCORING.hullScrapePenalty });
    }
  }
  plane.currentWindBand = band;
  plane.currentWind = wind;
  plane.groundSpeedKt = groundSpeedKt;
  return events;
}
