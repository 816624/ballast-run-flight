// 12 generated missions and 16 generated achievements. Missions rotate as
// they complete; achievements are one-shot checks over sortie statistics.

import { WORLD_COUNTS, SCORING } from './config-ballast-systems.js';

const MISSION_TEMPLATES = [
  ['FIRST WATER', 'Put out 1 fire', s => s.firesOut >= 1],
  ['TWO FRONTS', 'Put out 2 fires in one sortie', s => s.firesOut >= 2],
  ['HEAVY LIFT', 'Drop 6 tonnes on fires', s => s.tonnesOnFire >= 6],
  ['RIDGE RUNNER', 'Clear a ridge gate carrying water', s => s.loadedRidgeClears >= 1],
  ['NO WASTE', 'Put out a fire with zero emergency dumps', s => s.firesOut >= 1 && s.emergencyDumps === 0],
  ['LAKE HOPPER', 'Scoop from 3 different lakes', s => s.lakesUsed >= 3],
  ['CROWN KILLER', 'Kill an intensity-3 crown fire', s => s.crownFiresOut >= 1],
  ['FULL TANK', 'Scoop a completely full tank', s => s.fullTankScoops >= 1],
  ['THIN AIR', 'Cross a ridge gate above 1,750 m loaded', s => s.highLoadedClears >= 1],
  ['FIREBREAK', 'Put out 5 fires', s => s.firesOut >= 5],
  ['PRECISION', 'Land 3 drops within 120 m of a fire centre', s => s.precisionDrops >= 3],
  ['VALLEY SAVED', 'Put out 10 of the 24 fires', s => s.firesOut >= 10],
];

export function generateMissions() {
  return MISSION_TEMPLATES.slice(0, WORLD_COUNTS.missions).map(([name, brief, test], i) => ({
    id: i, name, brief, test, done: false, reward: SCORING.missionBonus,
  }));
}

const ACHIEVEMENT_TEMPLATES = [
  ['First Scoop', s => s.scoops >= 1], ['First Drop', s => s.drops >= 1],
  ['First Fire Out', s => s.firesOut >= 1], ['Dump To Live', s => s.emergencyDumps >= 1],
  ['Stall Survivor', s => s.stallRecoveries >= 1], ['Ridge Scraper', s => s.ridgeScrapes >= 1],
  ['Loaded Crossing', s => s.loadedRidgeClears >= 1], ['Three Lakes', s => s.lakesUsed >= 3],
  ['Ten Tonnes', s => s.tonnesOnFire >= 10], ['Five Fires', s => s.firesOut >= 5],
  ['Crown Killer', s => s.crownFiresOut >= 1], ['Jet Edge', s => s.maxAltM >= 2400],
  ['Precision x3', s => s.precisionDrops >= 3], ['Full Tank', s => s.fullTankScoops >= 1],
  ['Safe Landing', s => s.landings >= 1], ['Valley Saved', s => s.firesOut >= 10],
];

export function generateAchievements() {
  return ACHIEVEMENT_TEMPLATES.slice(0, WORLD_COUNTS.achievements).map(([name, test], i) => ({
    id: i, name, test, unlocked: false,
  }));
}

export function createSortieStats() {
  return {
    firesOut: 0, crownFiresOut: 0, tonnesOnFire: 0, scoops: 0, drops: 0,
    emergencyDumps: 0, loadedRidgeClears: 0, highLoadedClears: 0, ridgeScrapes: 0,
    lakesUsed: 0, lakesUsedSet: new Set(), fullTankScoops: 0, precisionDrops: 0,
    stallRecoveries: 0, landings: 0, maxAltM: 0, score: 0,
  };
}

export function checkMissionsAndAchievements(missions, achievements, stats) {
  const events = [];
  for (const mission of missions) {
    if (!mission.done && mission.test(stats)) {
      mission.done = true; stats.score += mission.reward;
      events.push({ kind: 'mission', name: mission.name, reward: mission.reward });
    }
  }
  for (const ach of achievements) {
    if (!ach.unlocked && ach.test(stats)) {
      ach.unlocked = true;
      events.push({ kind: 'achievement', name: ach.name, reward: 0 });
    }
  }
  return events;
}

export function currentMission(missions) { return missions.find(m => !m.done) || null; }
