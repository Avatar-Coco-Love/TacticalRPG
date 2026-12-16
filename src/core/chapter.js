// § Chapter flow. Pure functions over one plain, JSON-safe "run" object:
// { seed, chapterId, step, attempt, done }. A run walks the steps of each
// chapter in story/chapters.js in order (D-017). See docs/TECH.md.

import { CHAPTERS } from '../../story/chapters.js';

// § Setup

// Starts at the first chapter, or at the step that plays `battleId`.
export function createRun(seed = 1, battleId = null) {
  const ids = Object.keys(CHAPTERS);
  if (!ids.length) throw new Error('story/chapters.js has no chapters');
  const run = { seed, chapterId: ids[0], step: 0, attempt: 0, done: false };
  if (battleId) {
    for (const id of ids) {
      const i = CHAPTERS[id].steps.findIndex((s) => s.battle === battleId);
      if (i >= 0) return { ...run, chapterId: id, step: i };
    }
    throw new Error(`No chapter plays battle "${battleId}"`);
  }
  return run;
}

// § Lookups

export const chapterOf = (run) => CHAPTERS[run.chapterId];

// The step to play now: { scene } or { battle }, or null when all are done.
export function currentStep(run) {
  if (run.done) return null;
  return chapterOf(run).steps[run.step] || null;
}

// The battle at or after the current step of this chapter (null if none).
export function upcomingBattle(run) {
  if (run.done) return null;
  const s = chapterOf(run).steps.slice(run.step).find((x) => x.battle);
  return s ? s.battle : null;
}

// { n, of }: which battle of this chapter the current step is (n = 0 if the
// step is not a battle).
export function battleNumber(run) {
  const steps = chapterOf(run).steps;
  const battles = steps.filter((s) => s.battle);
  const cur = steps[run.step];
  const n = cur && cur.battle ? steps.slice(0, run.step + 1).filter((s) => s.battle).length : 0;
  return { n, of: battles.length };
}

// The seed of the current battle: different for every battle and every try,
// and the same again for the same run seed.
export function battleSeed(run) {
  return (run.seed + run.step * 7919 + run.attempt * 104729) >>> 0;
}

// § Advancing

// Call when the current step ends. `outcome`: 'win' or 'lose' for a battle,
// anything for a scene. A lost battle stays the current step (try again).
// Returns 'retry', 'next', 'chapter' (a new chapter started) or 'done'.
export function finishStep(run, outcome) {
  if (run.done) return 'done';
  const cur = currentStep(run);
  if (cur && cur.battle && outcome === 'lose') {
    run.attempt++;
    return 'retry';
  }
  run.attempt = 0;
  run.step++;
  if (run.step < chapterOf(run).steps.length) return 'next';
  const ids = Object.keys(CHAPTERS);
  const i = ids.indexOf(run.chapterId);
  if (i + 1 < ids.length) {
    run.chapterId = ids[i + 1];
    run.step = 0;
    return 'chapter';
  }
  run.done = true;
  return 'done';
}
