import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitById } from '../src/core/battle.js';
import { threatTiles, threatZone } from '../src/core/threat.js';
import { arena } from './helpers.js';

// battle-1 foes: foe1 swordfighter (move 4, jump 2), foe2 archer, foe3 brute (move 3, jump 1).
const open = (n) => Array.from({ length: n }, () => 'g'.repeat(n));
const has = (list, x, y) => list.some((t) => t.x === x && t.y === y);

test('threatTiles: a brute on open ground reaches 3 and hits 1 more', () => {
  const s = arena(open(9), null, [['foe3', 4, 4]]);
  const t = threatTiles(s, unitById(s, 'foe3'));
  assert.equal(t.filter((x) => x.move).length, 25); // diamond of radius 3, own tile included
  assert.equal(t.filter((x) => !x.move).length, 16); // the ring at distance 4
  assert.ok(t.every((x) => Math.abs(x.x - 4) + Math.abs(x.y - 4) <= 4));
});

test('threatTiles: an archer hits 2-4 away from any tile it can reach', () => {
  const s = arena(open(13), null, [['foe2', 6, 6]]);
  const t = threatTiles(s, unitById(s, 'foe2'));
  assert.ok(has(t, 6, 0) && has(t, 0, 6) && has(t, 12, 6)); // 4 walked + 2..4 shot
  let inReach = 0;
  for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) if (Math.abs(x - 6) + Math.abs(y - 6) <= 8) inReach++;
  assert.equal(t.length, inReach); // every tile within 4 + 4
  assert.equal(t.filter((x) => x.move).length, 41);
});

test('threatTiles: water and rock are left out, height limits a close attack', () => {
  const rows = ['ggggg', 'ggggg', 'gwggr'];
  const heights = ['00030', '00000', '00000'];
  const s = arena(rows, heights, [['foe3', 0, 0]]);
  unitById(s, 'foe3').move = 2;
  const t = threatTiles(s, unitById(s, 'foe3'));
  assert.ok(!has(t, 1, 2)); // water
  assert.ok(!has(t, 4, 2)); // rock
  // It can walk to (2,0), but (3,0) next to it is 3 levels up: too high to strike.
  assert.ok(has(t, 2, 0) && has(t, 2, 1) && !has(t, 3, 0));
});

test('threatTiles: a hero in the way blocks the walk but can still be hit', () => {
  const s = arena(['ggggggg'], null, [['foe3', 0, 0], ['hero1', 1, 0]]);
  const t = threatTiles(s, unitById(s, 'foe3'));
  assert.deepEqual(t.map((x) => [x.x, x.move]), [[0, true], [1, false]]);
});

test('threatTiles: a downed unit threatens nothing; state is unchanged', () => {
  const s = arena(open(5), null, [['foe1', 2, 2], ['hero1', 0, 0]]);
  const before = JSON.stringify(s);
  assert.ok(threatTiles(s, unitById(s, 'foe1')).length > 0);
  assert.equal(JSON.stringify(s), before);
  unitById(s, 'foe1').hp = 0;
  assert.deepEqual(threatTiles(s, unitById(s, 'foe1')), []);
});

test('threatZone: union of standing foes, a tile walked by one counts as move', () => {
  const s = arena(open(9), null, [['foe3', 0, 4], ['foe1', 8, 4], ['hero1', 4, 8]]);
  const z = threatZone(s);
  const a = threatTiles(s, unitById(s, 'foe3'));
  const b = threatTiles(s, unitById(s, 'foe1'));
  for (const t of [...a, ...b]) assert.ok(has(z, t.x, t.y));
  assert.equal(new Set(z.map((t) => `${t.x},${t.y}`)).size, z.length);
  const both = z.find((t) => t.x === 4 && t.y === 4); // brute hits it, swordfighter walks it
  assert.equal(both.move, true);
  assert.deepEqual(threatZone(s, 'nobody'), []);
});
