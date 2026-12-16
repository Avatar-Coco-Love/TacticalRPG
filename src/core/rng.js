// § Seeded random numbers (mulberry32). All randomness in the game goes
// through here, so a battle with the same seed plays out the same way.

export function makeRng(seed) {
  return { s: seed >>> 0 };
}

// A number from 0 (included) to 1 (not included). Advances the rng.
export function next(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// A number between lo and hi.
export function range(rng, lo, hi) {
  return lo + (hi - lo) * next(rng);
}
