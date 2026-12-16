// § Save and load (D-019). One save slot: the place in the chapter (a run
// from src/core/chapter.js), saved between steps, never mid-battle.
// Pure: the storage is passed in (anything with getItem, setItem,
// removeItem, like localStorage). Every storage call is wrapped in
// try/catch, so a phone that blocks storage just plays without saving.

import { CHAPTERS } from '../../story/chapters.js';

// § Format

// Bump SAVE_FORMAT (and the key) if the run's shape changes: older saves
// are then ignored, never misread.
export const SAVE_FORMAT = 1;
export const SAVE_KEY = 'tacticalrpg.save.v1';

const isInt = (n) => Number.isInteger(n) && n >= 0;

// The run as a JSON string: { format, version, run }.
export function encodeSave(run, version = '') {
  const { seed, chapterId, step, attempt } = run;
  return JSON.stringify({ format: SAVE_FORMAT, version, run: { seed, chapterId, step, attempt, done: false } });
}

// The run from a JSON string, or null if it is missing, broken, from another
// format, or points at a chapter or step that no longer exists.
export function decodeSave(text) {
  if (typeof text !== 'string' || !text) return null;
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || data.format !== SAVE_FORMAT || !data.run || typeof data.run !== 'object') return null;
  const { seed, chapterId, step, attempt, done } = data.run;
  if (!Number.isInteger(seed) || !isInt(step) || !isInt(attempt) || done) return null;
  if (typeof chapterId !== 'string' || !Object.hasOwn(CHAPTERS, chapterId)) return null;
  if (step >= CHAPTERS[chapterId].steps.length) return null;
  return { seed, chapterId, step, attempt, done: false };
}

// § Storage (any localStorage-like object, or null)

export function readSave(storage) {
  try { return storage ? decodeSave(storage.getItem(SAVE_KEY)) : null; } catch { return null; }
}

// Saves the run; a finished run clears the slot instead. True if it worked.
export function writeSave(storage, run, version = '') {
  if (run.done) return clearSave(storage);
  try {
    if (!storage) return false;
    storage.setItem(SAVE_KEY, encodeSave(run, version));
    return true;
  } catch { return false; }
}

export function clearSave(storage) {
  try {
    if (!storage) return false;
    storage.removeItem(SAVE_KEY);
    return true;
  } catch { return false; }
}
