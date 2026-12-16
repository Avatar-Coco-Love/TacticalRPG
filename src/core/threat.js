// § Danger zones (D-020): where a unit could reach and hit on its next
// turn, from where everyone stands now. Pure logic; the view only tints.
// A tile is in danger when the unit could walk there, or could hit it with a
// damage ability from its own tile or any tile it could walk to.
// Unwalkable tiles (water, rock) are left out: nobody stands there.

import { ABILITIES } from '../data/abilities.js';
import { tileAt, walkable, dist, key } from './grid.js';
import { reachable, isUp } from './battle.js';

// § One unit: [{ x, y, move }] sorted by y then x; `move` = it could walk there.

export function threatTiles(state, unit) {
  if (!unit || !isUp(unit)) return [];
  const { map } = state;
  const origins = [{ x: unit.x, y: unit.y }, ...reachable(state, unit)];
  const out = new Map();
  for (const o of origins) out.set(key(o.x, o.y), { x: o.x, y: o.y, move: true });
  const hits = unit.abilities.map((id) => ABILITIES[id]).filter((a) => a && a.kind === 'damage');
  for (const ab of hits) {
    const [lo, hi] = ab.range;
    for (const o of origins) {
      const h0 = tileAt(map, o.x, o.y).h;
      for (let y = o.y - hi; y <= o.y + hi; y++) {
        for (let x = o.x - hi; x <= o.x + hi; x++) {
          const d = dist(o.x, o.y, x, y);
          if (d < lo || d > hi || !walkable(map, x, y) || out.has(key(x, y))) continue;
          // Same rule as targetsFor: a close attack cannot reach more than 2 up or down.
          if (hi === 1 && Math.abs(tileAt(map, x, y).h - h0) > 2) continue;
          out.set(key(x, y), { x, y, move: false });
        }
      }
    }
  }
  return [...out.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}

// § A whole team: the union of every standing member's tiles.

export function threatZone(state, team = 'foe') {
  const out = new Map();
  for (const u of state.units) {
    if (u.team !== team || !isUp(u)) continue;
    for (const t of threatTiles(state, u)) {
      const k = key(t.x, t.y);
      const had = out.get(k);
      if (!had) out.set(k, { ...t });
      else had.move = had.move || t.move;
    }
  }
  return [...out.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}
