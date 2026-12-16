// § First-visit help card (src/core/help.js, D-024) and its text (src/data/help.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HELP_KEY, helpSeen, markHelpSeen, shouldAutoHelp } from '../src/core/help.js';
import { HELP } from '../src/data/help.js';
import { SPEED_KEY } from '../src/core/speed.js';
import { SOUND_KEY } from '../src/audio/cues.js';
import { SAVE_KEY } from '../src/core/save.js';

function memory() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } };
}
const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };

test('help card opens by itself once, then is remembered under its own key', () => {
  const s = memory();
  assert.equal(HELP_KEY, 'tacticalrpg.help.v1');
  assert.ok(![SPEED_KEY, SOUND_KEY, SAVE_KEY].includes(HELP_KEY));
  assert.equal(helpSeen(s), false);
  assert.equal(shouldAutoHelp(s), true);
  markHelpSeen(s);
  assert.equal(s.m.get(HELP_KEY), 'seen');
  assert.equal(helpSeen(s), true);
  assert.equal(shouldAutoHelp(s), false);
});

test('test URLs never open it; blocked storage never throws or nags', () => {
  const s = memory();
  for (const flags of [{ auto: true }, { fast: true }, { battle: 'battle-1' }]) {
    assert.equal(shouldAutoHelp(s, flags), false, JSON.stringify(flags));
  }
  assert.equal(shouldAutoHelp(s, { auto: false, fast: false, battle: null }), true);
  assert.equal(shouldAutoHelp(broken), false);
  assert.doesNotThrow(() => markHelpSeen(broken));
  assert.equal(shouldAutoHelp(null), false);
  assert.doesNotThrow(() => markHelpSeen(null));
});

test('help text: a title, sections with headings and short lines', () => {
  assert.ok(HELP.title && HELP.close);
  assert.ok(HELP.sections.length >= 5);
  for (const sec of HELP.sections) {
    assert.ok(sec.heading, 'heading');
    assert.ok(sec.items.length >= 1, sec.heading);
    for (const line of sec.items) assert.ok(typeof line === 'string' && line.length < 160, line);
  }
});
