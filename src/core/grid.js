// § Map helpers. A map is { w, h, tiles }, tiles[y * w + x] = { h, type }.
// Pure functions, no drawing.

import { TILE_TYPES } from '../data/tiles.js';

// Directions, used for facing too: 0 south (+y), 1 east (+x), 2 north, 3 west.
export const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// Builds a map from the easy-to-edit text rows in src/data/maps.js.
export function buildMap(def) {
  const h = def.heights.length;
  const w = def.heights[0].length;
  const tiles = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const height = parseInt(def.heights[y][x], 36);
      const code = def.types[y][x];
      const type = Object.keys(TILE_TYPES).find((k) => TILE_TYPES[k].code === code);
      if (!type) throw new Error(`Map ${def.id}: unknown tile code "${code}" at ${x},${y}`);
      tiles.push({ h: height, type });
    }
  }
  return { id: def.id, name: def.name, w, h, tiles };
}

export function inBounds(map, x, y) {
  return x >= 0 && y >= 0 && x < map.w && y < map.h;
}

export function tileAt(map, x, y) {
  return inBounds(map, x, y) ? map.tiles[y * map.w + x] : null;
}

export function walkable(map, x, y) {
  const t = tileAt(map, x, y);
  return !!t && TILE_TYPES[t.type].walkable;
}

export function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export const key = (x, y) => `${x},${y}`;

// The facing (0..3) that best points from (ax, ay) toward (bx, by).
export function faceToward(ax, ay, bx, by, fallback = 0) {
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 0 : 2;
}
