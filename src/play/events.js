// § Turning rule events into animations, plus shared helpers for the
// controller: preview text, turn-order list, range tiles.

import { ABILITIES } from '../data/abilities.js';
import { CLASSES } from '../data/classes.js';
import { unitById, isUp, previewAt } from '../core/battle.js';
import { tileAt, inBounds, dist } from '../core/grid.js';
import { wait } from '../render/anim.js';
import { abilityCues } from '../audio/cues.js';
import { walk, face, lunge, shot, sparkle, hitFlash, floatNumber, barTo, knockOut } from '../render/effects.js';

// § Animate one event (with its sounds, D-021)

export async function playEvent(ctx, ev) {
  const { state, units, view } = ctx;
  const sfx = ctx.sfx || { play() {} };
  const fig = units.get(ev.unitId);
  const u = unitById(state, ev.unitId);
  if (ev.type === 'move') {
    await walk(fig, state.map, ev.path, () => sfx.play('step'));
    await face(fig, u.facing);
  } else if (ev.type === 'undo') {
    units.sync();
  } else if (ev.type === 'ability') {
    const tf = units.get(ev.targetId);
    const t = unitById(state, ev.targetId);
    const ab = ABILITIES[ev.abilityId];
    const cue = abilityCues(ev);
    await face(fig, u.facing);
    let motion = Promise.resolve();
    if (ab.kind === 'heal') {
      motion = lunge(fig, fig);
      await wait(0.1);
    } else if (ab.range[1] === 1) {
      motion = lunge(fig, tf);
      await wait(0.14);
    } else {
      await lunge(fig, tf);
      sfx.play(cue.launch);
      await shot(view, fig, tf, ev.abilityId === 'shoot' ? 'arrow' : 'orb');
    }
    if (ab.kind === 'heal') await sparkle(view, tf);
    sfx.play(cue.impact);
    await Promise.all([
      motion,
      hitFlash(tf, ab.kind),
      floatNumber(view, ctx.labels, tf, ab.kind === 'heal' ? `+${ev.amount}` : `${ev.amount}`,
        ab.kind === 'heal' ? 'heal' : (ev.angle === 'back' ? 'dmg crit' : 'dmg')),
      barTo(tf, t.hp),
    ]);
    if (ev.ko) {
      ctx.hud.setPreview(`${t.name} is down!`, 'ko');
      sfx.play(cue.ko);
      await knockOut(tf);
    }
  }
}

// § Preview text: "Strike → Bandit: ~12 dmg, from behind ×1.5, high ground ×1.2"

export function previewText(state, unit, abilityId, targetId) {
  const ab = ABILITIES[abilityId];
  const t = unitById(state, targetId);
  const p = previewAt(state, unit.id, abilityId, targetId);
  if (p.kind === 'heal') {
    return `${ab.name} → ${t.name}: +${p.amount} HP (${t.hp}/${t.maxHp})`;
  }
  const bits = [`~${p.amount} dmg`];
  if (p.angle === 'back') bits.push('from behind ×1.5');
  if (p.angle === 'side') bits.push('from the side ×1.2');
  if (p.higher) bits.push('high ground ×1.2');
  if (p.lower) bits.push('low ground ×0.9');
  if (p.amount >= t.hp) bits.push('KO!');
  return `${ab.name} → ${t.name}: ${bits.join(', ')}`;
}

// § Turn order: the rest of this round, then a guess at the next.

function nextRoundOrder(state) {
  return state.units
    .map((u, i) => ({ u, i }))
    .filter(({ u }) => isUp(u))
    .sort((a, b) => b.u.speed - a.u.speed
      || (a.u.team === b.u.team ? 0 : a.u.team === 'hero' ? -1 : 1)
      || a.i - b.i)
    .map(({ u }) => u);
}

export function orderList(state, n = 8) {
  const out = [];
  const cur = state.turn && state.turn.unitId;
  for (let i = Math.max(0, state.turnIndex); i < state.order.length; i++) {
    const u = unitById(state, state.order[i]);
    if (u && isUp(u)) out.push({ id: u.id, name: u.name, team: u.team, current: u.id === cur });
  }
  let r = state.round + 1;
  while (out.length < n && out.length > 0) {
    const next = nextRoundOrder(state);
    if (!next.length) break;
    out.push({ round: r++ });
    for (const u of next) out.push({ id: u.id, name: u.name, team: u.team });
  }
  return out.slice(0, n + 2);
}

// § Tiles in an ability's range (for the red/green overlay).

export function rangeTiles(state, unit, abilityId) {
  const [lo, hi] = ABILITIES[abilityId].range;
  const out = [];
  for (let y = 0; y < state.map.h; y++) {
    for (let x = 0; x < state.map.w; x++) {
      const d = dist(unit.x, unit.y, x, y);
      if (d < lo || d > hi || !inBounds(state.map, x, y)) continue;
      if (hi === 1 && Math.abs(tileAt(state.map, x, y).h - tileAt(state.map, unit.x, unit.y).h) > 2) continue;
      out.push({ x, y });
    }
  }
  return out;
}

export const className = (u) => CLASSES[u.cls].name;
