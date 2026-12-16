import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, currentUnit } from '../src/core/battle.js';
import * as ai from '../src/core/ai.js';
import { arena } from './helpers.js';

import { BATTLES } from '../src/data/battles.js';

function play(seed, battleId = 'battle-1') {
  const s = createBattle(battleId, seed);
  let n = 0;
  while (!s.outcome && n < 200) { ai.runTurn(s); n++; }
  return s;
}

test('AI vs AI finishes every battle for seeds 1..20 (no stalemates)', () => {
  for (const id of Object.keys(BATTLES)) {
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(seed, id);
      assert.ok(s.outcome === 'win' || s.outcome === 'lose', `${id} seed ${seed}`);
    }
  }
});

test('AI vs AI is deterministic for a seed', () => {
  assert.deepEqual(play(7).log, play(7).log);
});

test('AI takes a KO over bigger damage elsewhere', () => {
  const s = arena(['ggggg'], null, [['hero1', 2, 0], ['foe1', 1, 0], ['foe3', 3, 0]]);
  currentUnit(s).hp = currentUnit(s).maxHp;
  s.units.find((u) => u.id === 'foe3').hp = 2;
  assert.deepEqual(ai.planTurn(s), { move: null, ability: { id: 'strike', targetId: 'foe3' } });
});

test('AI heals only when missing at least 25%', () => {
  const s = arena(['ggggggggg'], null, [['hero3', 0, 0], ['hero1', 1, 0], ['foe3', 8, 0]]);
  const h1 = s.units.find((u) => u.id === 'hero1');
  h1.hp = h1.maxHp - 2;
  assert.equal(ai.planTurn(s).ability, null);
  h1.hp = Math.floor(h1.maxHp / 2);
  assert.deepEqual(ai.planTurn(s).ability, { id: 'mend', targetId: 'hero1' });
});

test('AI with nothing to do moves toward the nearest enemy', () => {
  const s = arena(['gggggggggggg'], null, [['hero1', 0, 0], ['foe1', 11, 0]]);
  assert.deepEqual(ai.planTurn(s), { move: { x: 4, y: 0 }, ability: null });
  const ev = ai.runTurn(s);
  assert.equal(ev[0].type, 'move');
});
