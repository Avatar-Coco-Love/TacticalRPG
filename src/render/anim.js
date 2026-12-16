// § Tweens: tiny promise-based animation clock, driven by the frame loop.
// `clock.speed` scales game animations (?fast=1 sets it to 10).

const tweens = new Set();
export const clock = { speed: 1 };

export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
export const lerp = (a, b, t) => a + (b - a) * t;

// § Clock

export function tick(dt) {
  for (const tw of [...tweens]) {
    tw.el += dt * (tw.real ? 1 : clock.speed);
    const k = Math.min(1, tw.el / tw.dur);
    try { tw.fn(k); } catch (e) { tweens.delete(tw); tw.reject(e); continue; }
    if (k >= 1) { tweens.delete(tw); tw.resolve(); }
  }
}

// Runs fn(t) with t from 0 to 1 over `dur` seconds. `real`: ignore clock.speed.
export function tween(dur, fn, real = false) {
  return new Promise((resolve, reject) => {
    if (dur <= 0) { fn(1); resolve(); return; }
    tweens.add({ dur, el: 0, fn, real, resolve, reject });
  });
}

export function wait(sec) {
  return tween(sec, () => {});
}
