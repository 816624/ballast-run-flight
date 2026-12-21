// Deterministic seeded RNG so the valley, its 24 fires, 9 lakes and
// 7 ridge gates are identical on every load and in every screenshot.

export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function randomRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function randomInt(rng, lo, hi) { return Math.floor(randomRange(rng, lo, hi + 1)); }
export function pickFrom(rng, list) { return list[Math.floor(rng() * list.length)]; }

export function hashNoise1D(x, seed = 0) {
  const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function smoothNoise1D(x, seed = 0) {
  const xi = Math.floor(x), xf = x - xi;
  const u = xf * xf * (3 - 2 * xf);
  return hashNoise1D(xi, seed) * (1 - u) + hashNoise1D(xi + 1, seed) * u;
}

export function fractalTerrainNoise(x, seed = 0) {
  return smoothNoise1D(x * 0.00035, seed) * 0.62
       + smoothNoise1D(x * 0.0011, seed + 7) * 0.26
       + smoothNoise1D(x * 0.0034, seed + 13) * 0.12;
}
