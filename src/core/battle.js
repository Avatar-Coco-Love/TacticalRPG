// § Battle rules. Pure functions over one plain, JSON-safe state object:
// { seed, rng, map, units, round, order, turnIndex, turn, outcome, log }.
// See docs/TECH.md for the API and the rules.

import { makeRng, range } from './rng.js';
import { DIRS, buildMap, tileAt, walkable, dist, key, faceToward } from './grid.js';
import { MAPS } from '../data/maps.js';
import { CLASSES } from '../data/classes.js';
import { ABILITIES } from '../data/abilities.js';
import { BATTLES } from '../data/battles.js';
import { CHARACTERS } from '../../story/characters.js';

// § Setup

function makeUnit(id, name, team, clsId, x, y, facing) {
  const c = CLASSES[clsId];
  if (!c) throw new Error(`Unknown class "${clsId}"`);
  return {
    id, name, team, cls: clsId, x, y, facing: facing ?? (team === 'hero' ? 2 : 0),
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, mag: c.mag,
    move: c.move, jump: c.jump, speed: c.speed, abilities: [...c.abilities],
  };
}

export function createBattle(battleId, seed = 1) {
  const def = BATTLES[battleId];
  if (!def) throw new Error(`Unknown battle "${battleId}"`);
  const units = [];
  for (const h of def.heroes) {
    const ch = CHARACTERS[h.character];
    if (!ch) throw new Error(`Unknown character "${h.character}"`);
    units.push(makeUnit(ch.id, ch.name, 'hero', ch.cls, h.x, h.y, h.facing));
  }
  def.foes.forEach((f, i) => {
    units.push(makeUnit(`foe${i + 1}`, f.name, 'foe', f.cls, f.x, f.y, f.facing));
  });
  const state = {
    seed, rng: makeRng(seed), map: buildMap(MAPS[def.map]), units,
    round: 0, order: [], turnIndex: -1, turn: null, outcome: null, log: [],
    battleId,
  };
  advance(state);
  return state;
}

// § Lookups

export const isUp = (u) => u.hp > 0;

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function currentUnit(state) {
  return state.turn ? unitById(state, state.turn.unitId) : null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => isUp(u) && u.x === x && u.y === y) || null;
}

const heightAt = (state, x, y) => tileAt(state.map, x, y).h;

// § Movement

export function reachable(state, unit) {
  const seen = new Map([[key(unit.x, unit.y), null]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] }];
  const out = [];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.cost >= unit.move) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (seen.has(key(nx, ny)) || !walkable(state.map, nx, ny)) continue;
      if (Math.abs(heightAt(state, nx, ny) - heightAt(state, cur.x, cur.y)) > unit.jump) continue;
      const other = unitAt(state, nx, ny);
      if (other && other.team !== unit.team) continue;
      const step = { x: nx, y: ny, cost: cur.cost + 1, path: [...cur.path, [nx, ny]] };
      seen.set(key(nx, ny), step);
      queue.push(step);
      if (!other) out.push(step);
    }
  }
  return out;
}

export function moveUnit(state, x, y) {
  const u = currentUnit(state);
  if (!u || state.outcome) throw new Error('No active turn');
  if (state.turn.moved) throw new Error('Already moved this turn');
  const dest = reachable(state, u).find((r) => r.x === x && r.y === y);
  if (!dest) throw new Error(`Cannot move to ${x},${y}`);
  const [px, py] = dest.path[dest.path.length - 2];
  u.facing = faceToward(px, py, x, y, u.facing);
  u.x = x;
  u.y = y;
  state.turn.moved = true;
  return logEvent(state, { type: 'move', unitId: u.id, path: dest.path });
}

export function undoMove(state) {
  const u = currentUnit(state);
  if (!u || !state.turn.moved || state.turn.acted) throw new Error('Nothing to undo');
  const { x, y, facing } = state.turn.from;
  Object.assign(u, { x, y, facing });
  state.turn.moved = false;
  return logEvent(state, { type: 'undo', unitId: u.id, x, y, facing });
}

// § Targeting

export function targetsFor(state, unit, abilityId, fromX = unit.x, fromY = unit.y) {
  const ab = ABILITIES[abilityId];
  if (!ab || !unit.abilities.includes(abilityId)) return [];
  const [lo, hi] = ab.range;
  const h0 = heightAt(state, fromX, fromY);
  return state.units
    .filter((t) => {
      if (!isUp(t)) return false;
      if (ab.kind === 'heal' ? t.team !== unit.team : t.team === unit.team) return false;
      // The unit itself counts as standing on (fromX, fromY).
      const tx = t.id === unit.id ? fromX : t.x;
      const ty = t.id === unit.id ? fromY : t.y;
      const d = dist(fromX, fromY, tx, ty);
      if (d < lo || d > hi) return false;
      if (hi === 1 && Math.abs(heightAt(state, tx, ty) - h0) > 2) return false;
      return true;
    })
    .map((t) => t.id);
}

// § Amounts

// Where the attacker stands relative to the target's facing.
function angleOf(target, ax, ay) {
  if (ax === target.x && ay === target.y) return 'front';
  const toward = faceToward(target.x, target.y, ax, ay, target.facing);
  if (toward === target.facing) return 'front';
  if (toward === (target.facing + 2) % 4) return 'back';
  return 'side';
}

// The amount before the random roll, as if the attacker stood at (ax, ay).
function baseAmount(state, attacker, ab, target, ax, ay) {
  const raw = attacker[ab.stat] * ab.power;
  if (ab.kind === 'heal') return { kind: 'heal', raw, angle: null, higher: false, lower: false };
  const dh = heightAt(state, ax, ay) - heightAt(state, target.x, target.y);
  const angle = angleOf(target, ax, ay);
  let dmg = Math.max(1, raw - target.def / 2);
  if (dh > 0) dmg *= 1.2;
  if (dh < 0) dmg *= 0.9;
  if (angle === 'back') dmg *= 1.5;
  if (angle === 'side') dmg *= 1.2;
  return { kind: 'damage', raw: dmg, angle, higher: dh > 0, lower: dh < 0 };
}

function finish(kind, value, target) {
  if (kind === 'heal') return Math.max(0, Math.min(Math.round(value), target.maxHp - target.hp));
  return Math.max(1, Math.round(value));
}

// Expected amount (no random), with the attacker at (ax, ay). Used by the AI.
export function previewAt(state, attackerId, abilityId, targetId, ax, ay) {
  const a = unitById(state, attackerId);
  const t = unitById(state, targetId);
  const ab = ABILITIES[abilityId];
  const b = baseAmount(state, a, ab, t, ax ?? a.x, ay ?? a.y);
  return { kind: b.kind, amount: finish(b.kind, b.raw, t), angle: b.angle, higher: b.higher, lower: b.lower };
}

export function preview(state, attackerId, abilityId, targetId) {
  return previewAt(state, attackerId, abilityId, targetId);
}

// § Acting

export function useAbility(state, abilityId, targetId) {
  const u = currentUnit(state);
  if (!u || state.outcome) throw new Error('No active turn');
  if (state.turn.acted) throw new Error('Already acted this turn');
  if (!targetsFor(state, u, abilityId).includes(targetId)) {
    throw new Error(`Cannot use ${abilityId} on ${targetId}`);
  }
  const t = unitById(state, targetId);
  const ab = ABILITIES[abilityId];
  if (t.id !== u.id) u.facing = faceToward(u.x, u.y, t.x, t.y, u.facing);
  const b = baseAmount(state, u, ab, t, u.x, u.y);
  const amount = finish(b.kind, b.raw * range(state.rng, 0.9, 1.1), t);
  if (b.kind === 'heal') t.hp += amount;
  else t.hp = Math.max(0, t.hp - amount);
  state.turn.acted = true;
  return logEvent(state, {
    type: 'ability', unitId: u.id, abilityId, targetId,
    kind: b.kind, amount, angle: b.angle, ko: b.kind === 'damage' && t.hp <= 0,
  });
}

// § Turns

function checkOutcome(state) {
  const alive = (team) => state.units.some((u) => u.team === team && isUp(u));
  if (!alive('foe')) return 'win';
  if (!alive('hero')) return 'lose';
  return null;
}

function roundOrder(state) {
  return state.units
    .map((u, i) => ({ u, i }))
    .filter(({ u }) => isUp(u))
    .sort((a, b) => b.u.speed - a.u.speed
      || (a.u.team === b.u.team ? 0 : a.u.team === 'hero' ? -1 : 1)
      || a.i - b.i)
    .map(({ u }) => u.id);
}

// Begins the next living unit's turn, starting a new round when needed.
function advance(state) {
  for (;;) {
    state.turnIndex++;
    if (state.turnIndex >= state.order.length) {
      state.round++;
      state.order = roundOrder(state);
      state.turnIndex = 0;
    }
    const u = unitById(state, state.order[state.turnIndex]);
    if (u && isUp(u)) {
      state.turn = { unitId: u.id, moved: false, acted: false, from: { x: u.x, y: u.y, facing: u.facing } };
      return logEvent(state, { type: 'turn', unitId: u.id, round: state.round });
    }
  }
}

export function endTurn(state) {
  if (state.outcome) return [];
  const outcome = checkOutcome(state);
  if (outcome) {
    state.outcome = outcome;
    state.turn = null;
    return [logEvent(state, { type: 'outcome', outcome })];
  }
  return [advance(state)];
}

// § Log

function logEvent(state, ev) {
  state.log.push(ev);
  return ev;
}
