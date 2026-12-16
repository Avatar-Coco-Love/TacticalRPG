// § Sound cues and the mute setting (src/audio/cues.js, D-021).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_KEY, readMuted, writeMuted, abilityCues, turnCue, outcomeCue } from '../src/audio/cues.js';
import { SOUND_NAMES } from '../src/audio/sfx.js';
import { ABILITIES } from '../src/data/abilities.js';

function memory() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } };
}
const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };

test('mute setting: default on, kept under its own key, never throws', () => {
  const s = memory();
  assert.equal(readMuted(s), false);
  writeMuted(s, true);
  assert.equal(s.m.get(SOUND_KEY), 'off');
  assert.equal(readMuted(s), true);
  writeMuted(s, false);
  assert.equal(readMuted(s), false);
  assert.notEqual(SOUND_KEY, 'tacticalrpg.save.v1');
  assert.equal(readMuted(broken), false);
  assert.doesNotThrow(() => writeMuted(broken, true));
  assert.equal(readMuted(null), false);
  assert.doesNotThrow(() => writeMuted(null, true));
});

test('ability events map to sounds like their animations', () => {
  assert.deepEqual(abilityCues({ abilityId: 'strike', angle: 'front', ko: false }), { launch: null, impact: 'hit', ko: null });
  assert.deepEqual(abilityCues({ abilityId: 'strike', angle: 'back', ko: true }), { launch: null, impact: 'hitHard', ko: 'down' });
  assert.equal(abilityCues({ abilityId: 'shoot', angle: 'side' }).launch, 'shot');
  assert.equal(abilityCues({ abilityId: 'spark', angle: 'front' }).launch, 'zap');
  assert.deepEqual(abilityCues({ abilityId: 'mend', angle: null }), { launch: null, impact: 'heal', ko: null });
  assert.deepEqual(abilityCues({ abilityId: 'nope' }), { launch: null, impact: null, ko: null });
});

test('turn and outcome cues', () => {
  assert.equal(turnCue('hero'), 'turnHero');
  assert.equal(turnCue('foe'), 'turnFoe');
  assert.equal(outcomeCue('win'), 'victory');
  assert.equal(outcomeCue('lose'), 'defeat');
  assert.equal(outcomeCue(null), null);
});

test('every cue the mapping can give has a recipe in src/audio/sfx.js', () => {
  const names = new Set(['tap', 'select', 'step', 'turnHero', 'turnFoe', 'victory', 'defeat']);
  for (const id of Object.keys(ABILITIES)) {
    for (const back of [false, true]) {
      const c = abilityCues({ abilityId: id, angle: back ? 'back' : 'front', ko: true });
      for (const n of [c.launch, c.impact, c.ko]) if (n) names.add(n);
    }
  }
  for (const n of names) assert.ok(SOUND_NAMES.includes(n), `no recipe for "${n}"`);
});
