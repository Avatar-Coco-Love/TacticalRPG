// § AI. Plans and runs a whole turn for the current unit (either team).
// Deterministic: the same state always gives the same plan.

import { ABILITIES } from '../data/abilities.js';
import { tileAt, dist } from './grid.js';
import {
  currentUnit, reachable, targetsFor, previewAt, unitById, isUp,
  moveUnit, useAbility, endTurn,
} from './battle.js';

// § Scoring

function scoreAction(state, unit, abilityId, target, x, y) {
  const ab = ABILITIES[abilityId];
  const p = previewAt(state, unit.id, abilityId, target.id, x, y);
  let score;
  if (ab.kind === 'heal') {
    const missing = target.maxHp - target.hp;
    if (missing < target.maxHp * 0.25) return null;
    score = Math.min(p.amount, missing);
  } else {
    score = p.amount + (p.amount >= target.hp ? 50 : 0);
  }
  const tx = target.id === unit.id ? x : target.x;
  const ty = target.id === unit.id ? y : target.y;
  if (tileAt(state.map, x, y).h > tileAt(state.map, tx, ty).h) score += 1;
  return score;
}

// Stay first, then reachable tiles by cost, then tile order (row by row).
function candidateTiles(state, unit) {
  const stay = { x: unit.x, y: unit.y, cost: 0, stay: true };
  if (state.turn.moved) return [stay];
  const tiles = reachable(state, unit)
    .sort((a, b) => a.cost - b.cost || (a.y * state.map.w + a.x) - (b.y * state.map.w + b.x));
  return [stay, ...tiles];
}

// § Planning

export function planTurn(state) {
  const unit = currentUnit(state);
  if (!unit || state.outcome) return { move: null, ability: null };
  const tiles = candidateTiles(state, unit);

  if (!state.turn.acted) {
    let best = null;
    for (const t of tiles) {
      for (const abilityId of unit.abilities) {
        for (const targetId of targetsFor(state, unit, abilityId, t.x, t.y)) {
          const s = scoreAction(state, unit, abilityId, unitById(state, targetId), t.x, t.y);
          if (s !== null && (!best || s > best.score)) best = { score: s, tile: t, abilityId, targetId };
        }
      }
    }
    if (best) {
      return {
        move: best.tile.stay ? null : { x: best.tile.x, y: best.tile.y },
        ability: { id: best.abilityId, targetId: best.targetId },
      };
    }
  }

  // No action: step toward the nearest living enemy.
  if (state.turn.moved) return { move: null, ability: null };
  const enemies = state.units.filter((u) => isUp(u) && u.team !== unit.team);
  if (!enemies.length) return { move: null, ability: null };
  const nearest = enemies.reduce((a, b) =>
    (dist(unit.x, unit.y, b.x, b.y) < dist(unit.x, unit.y, a.x, a.y) ? b : a));
  let bestTile = tiles[0];
  let bestD = dist(bestTile.x, bestTile.y, nearest.x, nearest.y);
  for (const t of tiles) {
    const d = dist(t.x, t.y, nearest.x, nearest.y);
    if (d < bestD) { bestD = d; bestTile = t; }
  }
  return { move: bestTile.stay ? null : { x: bestTile.x, y: bestTile.y }, ability: null };
}

// § Running

export function runTurn(state) {
  if (state.outcome) return [];
  const plan = planTurn(state);
  const events = [];
  if (plan.move) events.push(moveUnit(state, plan.move.x, plan.move.y));
  if (plan.ability) events.push(useAbility(state, plan.ability.id, plan.ability.targetId));
  events.push(...endTurn(state));
  return events;
}
