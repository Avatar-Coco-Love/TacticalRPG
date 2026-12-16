// § Game speed setting (D-023): Normal, Fast, Fastest. Pure: no DOM, so
// `node --test` runs it. src/main.js puts the value in `clock.speed`
// (src/render/anim.js); `?fast=1` overrides it with 10.

export const SPEED_KEY = 'tacticalrpg.speed.v1';
export const SPEEDS = [1, 2, 4];

// The stored speed, or 1 (Normal) for anything missing, bad or blocked.
export function readSpeed(storage) {
  try {
    const n = Number(storage && storage.getItem(SPEED_KEY));
    return SPEEDS.includes(n) ? n : 1;
  } catch {
    return 1;
  }
}

export function writeSpeed(storage, speed) {
  try {
    if (storage) storage.setItem(SPEED_KEY, String(speed));
  } catch {
    // Storage blocked or full: the setting just isn't kept.
  }
}

// § Cycle: 1 → 2 → 4 → 1 (an unknown speed goes back to Normal).
export const nextSpeed = (speed) => SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
export const speedLabel = (speed) => `Speed ${speed}×`;
