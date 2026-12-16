// § Test helpers: build a battle, then swap in a small map and place units.
import { createBattle, unitById } from '../src/core/battle.js';
import { buildMap } from '../src/core/grid.js';

export function fresh(seed = 1) {
  return createBattle('battle-1', seed);
}

// Puts a custom map in, downs every unit not listed, places the listed ones,
// and makes the first listed unit the current one.
export function arena(rows, heights, places) {
  const s = fresh();
  s.map = buildMap({ id: 't', heights: heights || rows.map((r) => '0'.repeat(r.length)), types: rows });
  for (const u of s.units) u.hp = 0;
  for (const [id, x, y, facing = 0] of places) Object.assign(unitById(s, id), { x, y, facing, hp: unitById(s, id).maxHp });
  const first = unitById(s, places[0][0]);
  s.turn = { unitId: first.id, moved: false, acted: false, from: { x: first.x, y: first.y, facing: first.facing } };
  return s;
}
