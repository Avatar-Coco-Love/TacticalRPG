import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/data/maps.js';
import { CLASSES } from '../src/data/classes.js';
import { ABILITIES } from '../src/data/abilities.js';
import { BATTLES } from '../src/data/battles.js';
import { TILE_TYPES } from '../src/data/tiles.js';
import { CHARACTERS } from '../story/characters.js';
import { SCENES } from '../story/scenes.js';
import { buildMap, walkable, key } from '../src/core/grid.js';
import { reachable } from '../src/core/battle.js';

test('every map: rows match, every walkable tile connected with jump 1', () => {
  for (const def of Object.values(MAPS)) {
    assert.equal(def.heights.length, def.types.length);
    def.heights.forEach((r, i) => assert.equal(r.length, def.types[i].length));
    const map = buildMap(def);
    const walk = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (walkable(map, x, y)) walk.push(key(x, y));
    const [sx, sy] = walk[0].split(',').map(Number);
    const state = { map, units: [] };
    const unit = { id: 'u', team: 'hero', x: sx, y: sy, move: 999, jump: 1, hp: 1 };
    const got = new Set([walk[0], ...reachable(state, unit).map((t) => key(t.x, t.y))]);
    assert.deepEqual([...got].sort(), walk.sort(), `map ${def.id}`);
  }
});

test('every class ability exists and has a look', () => {
  for (const c of Object.values(CLASSES)) {
    for (const a of c.abilities) assert.ok(ABILITIES[a], `${c.id}: ${a}`);
    assert.ok(['sword', 'bow', 'staff', 'club'].includes(c.look.gear));
    for (const s of ['hp', 'atk', 'def', 'mag', 'move', 'jump', 'speed']) assert.equal(typeof c[s], 'number');
  }
  for (const a of Object.values(ABILITIES)) assert.ok(a.name && a.description && a.range.length === 2);
});

test('every battle: map, scenes, characters, units on walkable distinct tiles', () => {
  for (const b of Object.values(BATTLES)) {
    const map = buildMap(MAPS[b.map]);
    for (const s of [b.intro, b.victory, b.defeat]) assert.ok(SCENES[s]?.length, `scene ${s}`);
    const seen = new Set();
    for (const h of b.heroes) assert.ok(CHARACTERS[h.character] && CLASSES[CHARACTERS[h.character].cls]);
    for (const f of b.foes) assert.ok(CLASSES[f.cls], f.cls);
    for (const u of [...b.heroes, ...b.foes]) {
      assert.ok(walkable(map, u.x, u.y), `${b.id} ${u.x},${u.y}`);
      assert.ok(!seen.has(key(u.x, u.y)), 'distinct tiles');
      seen.add(key(u.x, u.y));
    }
  }
  for (const t of Object.values(TILE_TYPES)) assert.equal(t.code.length, 1);
  for (const lines of Object.values(SCENES)) for (const l of lines) assert.ok(l.speaker && l.text.includes('(placeholder)'));
});
