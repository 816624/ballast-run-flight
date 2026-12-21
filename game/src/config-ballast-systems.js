// BALLAST RUN — system counts and tuning.
// Every number in the entry title is generated from WORLD_COUNTS below:
// the world builder loops exactly these many times, the HUD prints them,
// and the README repeats them. Nothing is advertised that is not built.

export const WORLD_COUNTS = Object.freeze({
  wildfires: 24,      // generated fire fronts, each with health + intensity
  scoopLakes: 9,      // generated lakes you can skim to fill the tank
  ridgeGates: 7,      // generated ridge peaks with a clearance altitude
  windBands: 5,       // generated altitude wind bands (see wind-bands.js)
  missions: 12,       // generated mission cards (see mission-achievements.js)
  achievements: 16,   // generated achievement checks
  tankConfigs: 4,     // selectable ballast tank sizes (keys 1-4)
});

export const TITLE_COUNTS_LINE =
  `${WORLD_COUNTS.wildfires} fires · ${WORLD_COUNTS.scoopLakes} lakes · ` +
  `${WORLD_COUNTS.ridgeGates} ridge gates · ${WORLD_COUNTS.windBands} wind bands · ` +
  `${WORLD_COUNTS.missions} missions · ${WORLD_COUNTS.achievements} achievements`;

export const WORLD = Object.freeze({
  lengthM: 26000,          // valley runs west (0) to east (26000 m)
  ceilingM: 3200,          // service ceiling, metres above the valley floor
  valleyFloorM: 0,
  homeStripXM: 900,        // home water strip / runway at the west end
  homeStripWidthM: 700,
});

export const SEAPLANE = Object.freeze({
  emptyMassKg: 11500,       // airframe + crew + fuel, tank empty
  maxThrustKn: 62,
  dragBase: 0.00042,
  liftSlope: 0.105,
  stallAngleDeg: 16,
  // Tank configs: bigger tank = fewer trips, worse climb and stall speed.
  tankConfigs: Object.freeze([
    { key: '1', name: 'SPRINT 3.0t', capacityKg: 3000 },
    { key: '2', name: 'STANDARD 4.5t', capacityKg: 4500 },
    { key: '3', name: 'HEAVY 6.0t', capacityKg: 6000 },
    { key: '4', name: 'MAX BALLAST 7.5t', capacityKg: 7500 },
  ]),
  defaultTankIndex: 2,
  scoopRateKgPerSec: 1400,  // fill rate while skimming a lake
  dumpRateKgPerSec: 2600,   // emergency dump / drop rate
  scoopMaxAltitudeM: 26,    // floats must be within this of lake surface
  scoopMinSpeedKt: 62,
  scoopMaxSpeedKt: 118,
});

export const SCORING = Object.freeze({
  perTonneOnFire: 120,
  fireOutBonus: 500,
  ridgeGateClearBonus: 150,
  missionBonus: 800,
  dumpPenaltyPerTonne: 25,  // water dumped on rock is water wasted
  hullScrapePenalty: 200,
});

export const CONTROLS_HELP = Object.freeze([
  ['↑ ↓ / W S', 'pitch — climb trades speed for altitude'],
  ['← → / A D', 'bank & turn (heading flips 090° ⇄ 270°)'],
  ['Shift / Ctrl', 'throttle up / down'],
  ['hold F', 'SCOOP — skim a lake low & slow to fill the tank'],
  ['Space', 'DROP — release water over a fire'],
  ['B', 'EMERGENCY DUMP — shed ballast to climb, lose the drop'],
  ['1–4', 'tank size (bigger tank = worse climb & stall)'],
  ['L', 'land / take off on the home strip'],
  ['P / R', 'pause / restart'],
]);
