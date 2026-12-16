import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, next, range } from '../src/core/rng.js';
import { buildMap, tileAt } from '../src/core/grid.js';
import {
  createBattle, currentUnit, reachable, targetsFor, preview, moveUnit, undoMove,
  useAbility, endTurn, unitById,
} from '../src/core/battle.js';
import { arena } from './helpers.js';

const tiles = (list) => list.map((r) => `${r.x},${r.y}`).sort();

// § rng and maps

test('rng is deterministic and in range', () => {
  const a = makeRng(42), b = makeRng(42);
  const xs = Array.from({ length: 20 }, () => next(a));
  assert.deepEqual(xs, Array.from({ length: 20 }, () => next(b)));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  const r = makeRng(7);
  for (let i = 0; i < 100; i++) { const v = range(r, 0.9, 1.1); assert.ok(v >= 0.9 && v <= 1.1); }
  assert.notDeepEqual(xs, Array.from({ length: 20 }, (_, i, m = makeRng(43)) => next(m)));
});

test('buildMap reads heights and codes', () => {
  const m = buildMap({ id: 't', heights: ['012', '300'], types: ['gds', 'awr'] });
  assert.equal(m.w, 3); assert.equal(m.h, 2);
  assert.deepEqual(tileAt(m, 2, 0), { h: 2, type: 'stone' });
  assert.deepEqual(tileAt(m, 1, 1), { h: 0, type: 'water' });
  assert.equal(tileAt(m, 5, 5), null);
  assert.throws(() => buildMap({ id: 't', heights: ['0'], types: ['x'] }));
});

// § movement

test('reachable respects jump and water', () => {
  const rows = ['ggggg', 'ggggg', 'ggwgg'];
  const heights = ['00200', '00200', '00000'];
  // hero2 (archer) jump 1, hero1 (swordfighter) jump 2
  const s = arena(rows, heights, [['hero2', 0, 0]]);
  const r = tiles(reachable(s, unitById(s, 'hero2')));
  assert.ok(!r.includes('2,0') && !r.includes('2,1') && !r.includes('2,2'));
  assert.ok(!r.includes('0,0'), 'start tile not included');
  const s2 = arena(rows, heights, [['hero1', 0, 0]]);
  const r2 = tiles(reachable(s2, unitById(s2, 'hero1')));
  assert.ok(r2.includes('2,0') && r2.includes('2,1') && !r2.includes('2,2'));
  const step = reachable(s2, unitById(s2, 'hero1')).find((t) => t.x === 2 && t.y === 0);
  assert.equal(step.cost, 2);
  assert.deepEqual(step.path, [[0, 0], [1, 0], [2, 0]]);
});

test('reachable: pass allies, not foes; end on empty tiles', () => {
  const s = arena(['gggggg'], null, [['hero1', 0, 0], ['hero2', 1, 0], ['foe1', 3, 0]]);
  const r = tiles(reachable(s, unitById(s, 'hero1')));
  assert.deepEqual(r, ['2,0']);
  unitById(s, 'foe1').hp = 0; // down units block nothing
  assert.deepEqual(tiles(reachable(s, unitById(s, 'hero1'))), ['2,0', '3,0', '4,0']);
});

test('moveUnit throws on illegal moves and turns the unit', () => {
  const s = arena(['gggggg'], null, [['hero1', 0, 0, 0], ['foe1', 5, 0]]);
  assert.throws(() => moveUnit(s, 5, 0));
  assert.throws(() => moveUnit(s, 0, 0));
  const ev = moveUnit(s, 2, 0);
  assert.equal(ev.type, 'move');
  assert.equal(unitById(s, 'hero1').facing, 1);
  assert.throws(() => moveUnit(s, 3, 0), 'only one move per turn');
});

test('undoMove restores position until the unit acts', () => {
  const s = arena(['gggggg'], null, [['hero1', 0, 0, 2], ['foe1', 4, 0]]);
  moveUnit(s, 3, 0);
  const ev = undoMove(s);
  assert.deepEqual(ev, { type: 'undo', unitId: 'hero1', x: 0, y: 0, facing: 2 });
  assert.equal(s.turn.moved, false);
  moveUnit(s, 3, 0);
  useAbility(s, 'strike', 'foe1');
  assert.throws(() => undoMove(s));
});

// § targeting and amounts

test('targetsFor: range and melee height rule', () => {
  const s = arena(['gggggg'], null, [['hero2', 0, 0], ['foe1', 1, 0], ['foe2', 3, 0], ['foe3', 5, 0]]);
  assert.deepEqual(targetsFor(s, unitById(s, 'hero2'), 'shoot'), ['foe2']);
  assert.deepEqual(targetsFor(s, unitById(s, 'hero2'), 'shoot', 1, 0).sort(), ['foe2', 'foe3']);
  assert.deepEqual(targetsFor(s, unitById(s, 'hero2'), 'strike'), [], 'archer has no strike');
  const h = arena(['ggg'], ['032'], [['hero1', 1, 0], ['foe1', 0, 0], ['foe2', 2, 0]]);
  assert.deepEqual(targetsFor(h, unitById(h, 'hero1'), 'strike'), ['foe2']);
});

test('heal targets allies including self', () => {
  const s = arena(['ggggg'], null, [['hero3', 0, 0], ['hero1', 3, 0], ['foe1', 1, 0], ['hero2', 4, 0]]);
  assert.deepEqual(targetsFor(s, unitById(s, 'hero3'), 'mend').sort(), ['hero1', 'hero3']);
  assert.deepEqual(targetsFor(s, unitById(s, 'hero3'), 'spark'), ['foe1']);
});

test('damage formula with angle and height (preview)', () => {
  const rows = ['ggg', 'ggg', 'ggg'];
  const setup = (ax, ay, heights) => {
    const s = arena(rows, heights, [['hero1', ax, ay], ['foe1', 1, 1, 0]]);
    unitById(s, 'hero1').atk = 20;
    unitById(s, 'foe1').def = 10;
    return preview(s, 'hero1', 'strike', 'foe1');
  };
  // 20 * 1.0 - 10 / 2 = 15. Foe faces south (+y).
  assert.deepEqual(setup(1, 2), { kind: 'damage', amount: 15, angle: 'front', higher: false, lower: false });
  assert.equal(setup(0, 1).angle, 'side');
  assert.equal(setup(0, 1).amount, 18);
  assert.equal(setup(1, 0).angle, 'back');
  assert.equal(setup(1, 0).amount, 23); // 22.5
  const hi = setup(1, 2, ['000', '000', '010']);
  assert.equal(hi.amount, 18); assert.equal(hi.higher, true);
  assert.equal(setup(1, 2, ['000', '010', '000']).amount, 14); // 13.5, lower
  const s = arena(rows, null, [['hero1', 1, 2], ['foe1', 1, 1, 0]]);
  unitById(s, 'hero1').atk = 1;
  assert.equal(preview(s, 'hero1', 'strike', 'foe1').amount, 1, 'at least 1');
});

test('useAbility rolls within 0.9..1.1, faces target, KOs', () => {
  const s = arena(['ggg'], null, [['hero1', 0, 0, 0], ['foe1', 1, 0, 3]]);
  const p = preview(s, 'hero1', 'strike', 'foe1').amount;
  const ev = useAbility(s, 'strike', 'foe1');
  assert.ok(ev.amount >= Math.round(p * 0.9) - 1 && ev.amount <= Math.round(p * 1.1) + 1);
  assert.equal(unitById(s, 'hero1').facing, 1);
  assert.equal(ev.angle, 'front');
  assert.throws(() => useAbility(s, 'strike', 'foe1'), 'only one action');
  const k = arena(['ggg'], null, [['hero1', 0, 0], ['foe1', 1, 0]]);
  unitById(k, 'foe1').hp = 1;
  const ko = useAbility(k, 'strike', 'foe1');
  assert.equal(ko.ko, true); assert.equal(unitById(k, 'foe1').hp, 0);
});

test('heal is capped at max HP', () => {
  const s = arena(['ggg'], null, [['hero3', 0, 0], ['hero1', 1, 0]]);
  const t = unitById(s, 'hero1');
  t.hp = t.maxHp - 5;
  assert.equal(preview(s, 'hero3', 'mend', 'hero1').amount, 5);
  const ev = useAbility(s, 'mend', 'hero1');
  assert.equal(ev.amount, 5); assert.equal(ev.kind, 'heal'); assert.equal(t.hp, t.maxHp);
});

// § turns and outcome

test('turn order by speed, heroes first on ties, down units skipped', () => {
  const s = createBattle('battle-1', 3);
  assert.deepEqual(s.order, ['hero2', 'foe2', 'hero1', 'foe1', 'hero3', 'foe3']);
  assert.equal(currentUnit(s).id, 'hero2');
  assert.equal(s.round, 1);
  unitById(s, 'foe2').hp = 0;
  const [ev] = endTurn(s);
  assert.deepEqual(ev, { type: 'turn', unitId: 'hero1', round: 1 });
  for (let i = 0; i < 4; i++) endTurn(s);
  assert.equal(s.round, 2);
  assert.ok(!s.order.includes('foe2'));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(s)));
  assert.deepEqual(s.rng, { s: s.rng.s });
});

test('win and lose outcomes', () => {
  const w = createBattle('battle-1', 1);
  for (const u of w.units) if (u.team === 'foe') u.hp = 0;
  assert.deepEqual(endTurn(w), [{ type: 'outcome', outcome: 'win' }]);
  assert.equal(w.outcome, 'win');
  assert.deepEqual(endTurn(w), []);
  const l = createBattle('battle-1', 1);
  for (const u of l.units) if (u.team === 'hero') u.hp = 0;
  endTurn(l);
  assert.equal(l.outcome, 'lose');
});
