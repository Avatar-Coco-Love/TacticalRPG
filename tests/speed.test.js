// § Game speed setting (src/core/speed.js, D-023).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEED_KEY, SPEEDS, readSpeed, writeSpeed, nextSpeed, speedLabel } from '../src/core/speed.js';
import { SOUND_KEY } from '../src/audio/cues.js';
import { SAVE_KEY } from '../src/core/save.js';

function memory() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } };
}
const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };

test('speed setting: default Normal, kept under its own key, never throws', () => {
  const s = memory();
  assert.equal(readSpeed(s), 1);
  for (const v of SPEEDS) {
    writeSpeed(s, v);
    assert.equal(s.m.get(SPEED_KEY), String(v));
    assert.equal(readSpeed(s), v);
  }
  assert.notEqual(SPEED_KEY, SOUND_KEY);
  assert.notEqual(SPEED_KEY, SAVE_KEY);
  assert.equal(readSpeed(broken), 1);
  assert.doesNotThrow(() => writeSpeed(broken, 2));
  assert.equal(readSpeed(null), 1);
  assert.doesNotThrow(() => writeSpeed(null, 2));
});

test('bad stored speeds fall back to Normal', () => {
  const s = memory();
  for (const bad of ['3', '10', '0', '-2', 'fast', '', '2.5', 'NaN', '{}']) {
    s.m.set(SPEED_KEY, bad);
    assert.equal(readSpeed(s), 1, `"${bad}"`);
  }
});

test('the button cycles 1 → 2 → 4 → 1 and says the speed', () => {
  assert.deepEqual(SPEEDS, [1, 2, 4]);
  assert.equal(nextSpeed(1), 2);
  assert.equal(nextSpeed(2), 4);
  assert.equal(nextSpeed(4), 1);
  assert.equal(nextSpeed(10), 1);
  assert.equal(speedLabel(1), 'Speed 1×');
  assert.equal(speedLabel(4), 'Speed 4×');
});
