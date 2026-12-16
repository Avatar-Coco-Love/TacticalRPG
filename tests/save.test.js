// § Save and load (src/core/save.js, D-019).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, finishStep } from '../src/core/chapter.js';
import { SAVE_KEY, encodeSave, decodeSave, readSave, writeSave, clearSave } from '../src/core/save.js';

function memory() {
  const m = new Map();
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

const broken = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('full'); },
  removeItem() { throw new Error('blocked'); },
};

test('a run survives encode and decode', () => {
  const run = createRun(42);
  finishStep(run, 'seen');
  finishStep(run, 'lose');
  assert.deepEqual(decodeSave(encodeSave(run, '0.2.1')), run);
});

test('write, read and clear through a storage object', () => {
  const s = memory();
  assert.equal(readSave(s), null);
  const run = createRun(9);
  finishStep(run, 'seen');
  assert.equal(writeSave(s, run, 'v'), true);
  assert.ok(s.m.has(SAVE_KEY));
  assert.deepEqual(readSave(s), run);
  assert.equal(clearSave(s), true);
  assert.equal(readSave(s), null);
});

test('a finished run clears the slot', () => {
  const s = memory();
  const run = createRun(3);
  writeSave(s, run);
  run.done = true;
  writeSave(s, run);
  assert.equal(readSave(s), null);
});

test('broken, old or impossible saves are ignored', () => {
  const run = createRun(1);
  const good = JSON.parse(encodeSave(run));
  const bad = [
    null, '', 'not json', '42', 'null', '[]',
    JSON.stringify({ ...good, format: 0 }),
    JSON.stringify({ ...good, run: null }),
    JSON.stringify({ ...good, run: { ...good.run, chapterId: 'no-such-chapter' } }),
    JSON.stringify({ ...good, run: { ...good.run, chapterId: 'toString' } }),
    JSON.stringify({ ...good, run: { ...good.run, step: 999 } }),
    JSON.stringify({ ...good, run: { ...good.run, step: -1 } }),
    JSON.stringify({ ...good, run: { ...good.run, step: '1' } }),
    JSON.stringify({ ...good, run: { ...good.run, attempt: 1.5 } }),
    JSON.stringify({ ...good, run: { ...good.run, seed: 'x' } }),
    JSON.stringify({ ...good, run: { ...good.run, done: true } }),
  ];
  for (const text of bad) assert.equal(decodeSave(text), null, String(text));
  assert.deepEqual(decodeSave(JSON.stringify(good)), run);
});

test('storage that throws (or is missing) never breaks the game', () => {
  assert.equal(readSave(broken), null);
  assert.equal(writeSave(broken, createRun(1)), false);
  assert.equal(clearSave(broken), false);
  assert.equal(readSave(null), null);
  assert.equal(writeSave(null, createRun(1)), false);
});
