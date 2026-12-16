// § Data checks. These catch typos in the files the friend edits
// (docs/HOW-TO-ADD.md): each problem names the file and the bad id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/data/maps.js';
import { CLASSES } from '../src/data/classes.js';
import { ABILITIES } from '../src/data/abilities.js';
import { BATTLES } from '../src/data/battles.js';
import { TILE_TYPES } from '../src/data/tiles.js';
import { CHARACTERS } from '../story/characters.js';
import { SCENES } from '../story/scenes.js';
import { CHAPTERS } from '../story/chapters.js';
import { buildMap, walkable, inBounds, key } from '../src/core/grid.js';
import { reachable } from '../src/core/battle.js';

const CODES = new Set(Object.values(TILE_TYPES).map((t) => t.code));

// Runs `check(problems)` and fails with every problem listed, one per line.
function noProblems(check) {
  const problems = [];
  check(problems);
  assert.equal(problems.length, 0, `\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
}

// Each entry's `id` must match the name it is listed under.
function idsMatch(problems, file, table) {
  for (const [k, v] of Object.entries(table)) {
    if (Array.isArray(v)) continue;
    if (v.id !== k) problems.push(`${file}: entry "${k}" has id "${v.id}"; they must be the same`);
  }
}

// Shape problems of one map (sizes, tile codes). Empty when the map is fine.
function mapProblems(id, def) {
  const f = `src/data/maps.js: map "${id}"`;
  const out = [];
  if (!def.heights?.length || !def.types?.length) return [`${f} needs "heights" and "types" rows`];
  if (def.heights.length !== def.types.length) {
    out.push(`${f} has ${def.heights.length} rows of heights but ${def.types.length} rows of types`);
  }
  const w = def.heights[0].length;
  def.heights.forEach((r, y) => {
    if (r.length !== w) out.push(`${f}: heights row ${y} is ${r.length} wide, row 0 is ${w}`);
    if (!/^[0-9]+$/.test(r)) out.push(`${f}: heights row ${y} ("${r}") must be digits 0-9 only`);
  });
  def.types.forEach((r, y) => {
    if (r.length !== w) out.push(`${f}: types row ${y} is ${r.length} wide, heights row 0 is ${w}`);
    [...r].forEach((c, x) => {
      if (!CODES.has(c)) out.push(`${f}: unknown tile code "${c}" at x ${x}, y ${y} (see src/data/tiles.js)`);
    });
  });
  return out;
}

test('tiles: one-letter codes, none used twice', () => {
  noProblems((p) => {
    const seen = new Set();
    for (const [id, t] of Object.entries(TILE_TYPES)) {
      if (typeof t.code !== 'string' || t.code.length !== 1) p.push(`src/data/tiles.js: tile "${id}" code must be one letter`);
      if (seen.has(t.code)) p.push(`src/data/tiles.js: tile "${id}" reuses code "${t.code}"`);
      seen.add(t.code);
    }
  });
});

test('maps: same size rows, known tile codes', () => {
  noProblems((p) => {
    idsMatch(p, 'src/data/maps.js', MAPS);
    for (const [id, def] of Object.entries(MAPS)) p.push(...mapProblems(id, def));
  });
});

test('maps: every walkable tile can be reached with jump 1', () => {
  for (const [id, def] of Object.entries(MAPS)) {
    if (mapProblems(id, def).length) continue; // reported above
    const map = buildMap(def);
    const walk = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (walkable(map, x, y)) walk.push(key(x, y));
    const [sx, sy] = walk[0].split(',').map(Number);
    const unit = { id: 'u', team: 'hero', x: sx, y: sy, move: 999, jump: 1, hp: 1 };
    const got = new Set([walk[0], ...reachable({ map, units: [] }, unit).map((t) => key(t.x, t.y))]);
    const cut = walk.filter((k) => !got.has(k));
    assert.deepEqual(cut, [], `src/data/maps.js: map "${id}" has tiles cut off from the rest: ${cut.join(' ')}`);
  }
});

test('abilities: kind, stat and range are valid', () => {
  noProblems((p) => {
    idsMatch(p, 'src/data/abilities.js', ABILITIES);
    for (const [id, a] of Object.entries(ABILITIES)) {
      const f = `src/data/abilities.js: ability "${id}"`;
      if (!a.name || !a.description) p.push(`${f} needs a name and a description`);
      if (!['damage', 'heal'].includes(a.kind)) p.push(`${f}: kind must be 'damage' or 'heal', not "${a.kind}"`);
      if (!['atk', 'mag'].includes(a.stat)) p.push(`${f}: stat must be 'atk' or 'mag', not "${a.stat}"`);
      if (typeof a.power !== 'number') p.push(`${f}: power must be a number`);
      const r = a.range;
      if (!Array.isArray(r) || r.length !== 2 || !(r[0] >= 0 && r[0] <= r[1])) p.push(`${f}: range must be [min, max], min <= max`);
    }
  });
});

test('classes: stats are numbers, every ability exists, has a look', () => {
  noProblems((p) => {
    idsMatch(p, 'src/data/classes.js', CLASSES);
    for (const [id, c] of Object.entries(CLASSES)) {
      const f = `src/data/classes.js: class "${id}"`;
      for (const s of ['hp', 'atk', 'def', 'mag', 'move', 'jump', 'speed']) {
        if (typeof c[s] !== 'number') p.push(`${f}: ${s} must be a number`);
      }
      if (!c.abilities?.length) p.push(`${f} needs at least one ability`);
      for (const a of c.abilities || []) if (!ABILITIES[a]) p.push(`${f} names ability "${a}", which is not in src/data/abilities.js`);
      if (!['sword', 'bow', 'staff', 'club'].includes(c.look?.gear)) p.push(`${f}: look.gear must be sword, bow, staff or club`);
    }
  });
});

test('characters: every cls exists', () => {
  noProblems((p) => {
    idsMatch(p, 'story/characters.js', CHARACTERS);
    for (const [id, ch] of Object.entries(CHARACTERS)) {
      if (!ch.name) p.push(`story/characters.js: character "${id}" needs a name`);
      if (!CLASSES[ch.cls]) p.push(`story/characters.js: character "${id}" has cls "${ch.cls}", which is not in src/data/classes.js`);
    }
  });
});

test('scenes: every line has a speaker and text; placeholder speakers say "(placeholder)"', () => {
  const placeholderNames = new Set(Object.values(CHARACTERS).filter((c) => c.placeholder).map((c) => c.name));
  noProblems((p) => {
    for (const [id, lines] of Object.entries(SCENES)) {
      if (!Array.isArray(lines) || !lines.length) { p.push(`story/scenes.js: scene "${id}" must be a list of lines`); continue; }
      lines.forEach((l, i) => {
        if (!l.speaker || !l.text) p.push(`story/scenes.js: scene "${id}" line ${i + 1} needs a speaker and a text`);
        else if (placeholderNames.has(l.speaker) && !l.text.includes('(placeholder)')) {
          p.push(`story/scenes.js: scene "${id}" line ${i + 1} is spoken by placeholder "${l.speaker}" but is not marked "(placeholder)"`);
        }
      });
    }
  });
});

test('battles: map, scenes, characters, classes exist; units on free walkable tiles', () => {
  noProblems((p) => {
    idsMatch(p, 'src/data/battles.js', BATTLES);
    for (const [id, b] of Object.entries(BATTLES)) {
      const f = `src/data/battles.js: battle "${id}"`;
      for (const s of ['intro', 'victory', 'defeat']) {
        if (!SCENES[b[s]]) p.push(`${f} has ${s} "${b[s]}", which is not in story/scenes.js`);
      }
      if (!b.heroes?.length || !b.foes?.length) p.push(`${f} needs at least one hero and one foe`);
      for (const h of b.heroes || []) {
        if (!CHARACTERS[h.character]) p.push(`${f} has hero "${h.character}", which is not in story/characters.js`);
      }
      for (const fo of b.foes || []) {
        if (!CLASSES[fo.cls]) p.push(`${f}: foe "${fo.name}" has cls "${fo.cls}", which is not in src/data/classes.js`);
      }
      const units = [...(b.heroes || []), ...(b.foes || [])];
      for (const u of units) {
        if (u.facing !== undefined && ![0, 1, 2, 3].includes(u.facing)) {
          p.push(`${f}: ${u.character || u.name} has facing ${u.facing}; use 0, 1, 2 or 3`);
        }
      }
      if (!MAPS[b.map]) { p.push(`${f} has map "${b.map}", which is not in src/data/maps.js`); continue; }
      if (mapProblems(b.map, MAPS[b.map]).length) continue; // reported by the maps test
      const map = buildMap(MAPS[b.map]);
      const seen = new Map();
      for (const u of units) {
        const who = u.character || u.name;
        const at = `x ${u.x}, y ${u.y}`;
        if (!inBounds(map, u.x, u.y)) p.push(`${f}: ${who} at ${at} is off the map (${map.w} wide, ${map.h} tall)`);
        else if (!walkable(map, u.x, u.y)) p.push(`${f}: ${who} at ${at} stands on a tile nobody can walk on`);
        if (seen.has(key(u.x, u.y))) p.push(`${f}: ${who} and ${seen.get(key(u.x, u.y))} both stand at ${at}`);
        seen.set(key(u.x, u.y), who);
      }
    }
  });
});

test('chapters: every step is one scene or one battle that exists', () => {
  noProblems((p) => {
    idsMatch(p, 'story/chapters.js', CHAPTERS);
    if (!Object.keys(CHAPTERS).length) p.push('story/chapters.js needs at least one chapter');
    for (const [id, c] of Object.entries(CHAPTERS)) {
      const f = `story/chapters.js: chapter "${id}"`;
      if (!c.title) p.push(`${f} needs a title`);
      if (!c.steps?.length) { p.push(`${f} needs at least one step`); continue; }
      c.steps.forEach((s, i) => {
        const at = `${f} step ${i + 1}`;
        if (!!s.scene === !!s.battle) p.push(`${at} must have either "scene" or "battle", not both or neither`);
        else if (s.scene && !SCENES[s.scene]) p.push(`${at} has scene "${s.scene}", which is not in story/scenes.js`);
        else if (s.battle && !BATTLES[s.battle]) p.push(`${at} has battle "${s.battle}", which is not in src/data/battles.js`);
      });
    }
  });
});
