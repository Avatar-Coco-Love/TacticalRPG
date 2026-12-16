// § AI turn, step by step with pauses so the player can follow.
// Used for foes, and for heroes too with ?auto=1.

import { planTurn } from '../core/ai.js';
import { ABILITIES } from '../data/abilities.js';
import { currentUnit, reachable, moveUnit, useAbility, unitById } from '../core/battle.js';
import { wait } from '../render/anim.js';
import { playEvent, previewText, className } from './events.js';

export async function aiTurn(ctx) {
  const { state, hud, overlay } = ctx;
  const u = currentUnit(state);
  ctx.mode = 'busy';
  hud.setActions([]);
  hud.showUnit(u, className(u));
  overlay.cursor(u.x, u.y, u.team === 'foe' ? 0xff9a8a : 0x9fd0ff);
  await wait(0.35);
  const plan = planTurn(state);

  if (plan.move) {
    overlay.set(reachable(state, u).map((t) => ({ x: t.x, y: t.y, kind: 'move' })));
    overlay.cursor(plan.move.x, plan.move.y, 0xffffff);
    await wait(0.45);
    overlay.clear();
    overlay.cursor(null);
    await playEvent(ctx, moveUnit(state, plan.move.x, plan.move.y));
  }

  if (plan.ability) {
    const t = unitById(state, plan.ability.targetId);
    const heal = ABILITIES[plan.ability.id].kind === 'heal';
    overlay.set([{ x: t.x, y: t.y, kind: heal ? 'healTarget' : 'target' }]);
    overlay.cursor(t.x, t.y, heal ? 0x8dffb0 : 0xffb0a0);
    hud.setPreview(previewText(state, u, plan.ability.id, t.id), heal ? 'heal' : 'damage');
    await wait(0.6);
    overlay.clear();
    overlay.cursor(null);
    const ev = useAbility(state, plan.ability.id, t.id);
    await playEvent(ctx, ev);
    hud.setPreview(null);
  }
  overlay.cursor(null);
  await wait(0.25);
}
