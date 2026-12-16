// § Hero turn: the player's menu → move select / target select → confirm.
// Resolves when the turn is over (the caller then calls endTurn).

import { ABILITIES } from '../data/abilities.js';
import {
  currentUnit, reachable, targetsFor, moveUnit, undoMove, useAbility, unitAt, isUp,
} from '../core/battle.js';
import { playEvent, previewText, rangeTiles, className } from './events.js';

export function heroTurn(ctx) {
  const { state, hud, overlay } = ctx;
  const u = currentUnit(state);
  return new Promise((resolve) => {
    let mode = 'menu';
    let ability = null;
    let targets = [];
    let selected = null;
    let tiles = [];

    const setMode = (m) => { mode = m; ctx.mode = m; };
    const foesLeft = () => state.units.some((x) => x.team === 'foe' && isUp(x));

    // § Menu
    function menu() {
      setMode('menu');
      ability = null;
      selected = null;
      overlay.clear();
      overlay.cursor(u.x, u.y, 0x9fd0ff);
      hud.setPreview(null);
      hud.showUnit(u, className(u));
      if ((state.turn.moved && state.turn.acted) || !foesLeft()) { finish(); return; }
      const acts = [];
      if (!state.turn.moved) acts.push({ id: 'move', label: 'Move', onClick: startMove, primary: true });
      if (!state.turn.acted) {
        for (const id of u.abilities) {
          const n = targetsFor(state, u, id).length;
          acts.push({ id, label: ABILITIES[id].name, sub: n ? `${n} in range` : 'none in range', onClick: () => startTarget(id), ghost: !n });
        }
      }
      if (state.turn.moved && !state.turn.acted) acts.push({ id: 'undo', label: 'Undo move', onClick: undo });
      acts.push({ id: 'wait', label: state.turn.moved || state.turn.acted ? 'End turn' : 'Wait', onClick: finish });
      hud.setActions(acts);
    }

    // § Move
    function startMove() {
      setMode('move');
      tiles = reachable(state, u);
      overlay.set(tiles.map((t) => ({ x: t.x, y: t.y, kind: 'move' })));
      hud.setPreview('Move: tap a blue tile');
      hud.setActions([{ id: 'cancel', label: 'Cancel', onClick: menu }]);
    }

    async function doMove(x, y) {
      setMode('busy');
      hud.setActions([]);
      overlay.clear();
      hud.setPreview(null);
      const ev = moveUnit(state, x, y);
      await playEvent(ctx, ev);
      menu();
    }

    function undo() {
      playEvent(ctx, undoMove(state));
      menu();
    }

    // § Target
    function startTarget(id) {
      setMode('target');
      ability = id;
      selected = null;
      targets = targetsFor(state, u, id);
      const heal = ABILITIES[id].kind === 'heal';
      const list = rangeTiles(state, u, id).map((t) => ({ ...t, kind: heal ? 'heal' : 'range' }));
      for (const tid of targets) {
        const t = state.units.find((x) => x.id === tid);
        list.push({ x: t.x, y: t.y, kind: heal ? 'healTarget' : 'target' });
      }
      overlay.set(list);
      hud.setPreview(targets.length ? `${ABILITIES[id].name}: pick a target` : `${ABILITIES[id].name}: nobody in range`);
      hud.setActions([{ id: 'cancel', label: 'Cancel', onClick: menu }]);
    }

    function select(tid) {
      selected = tid;
      const t = state.units.find((x) => x.id === tid);
      overlay.cursor(t.x, t.y, ABILITIES[ability].kind === 'heal' ? 0x8dffb0 : 0xffb0a0);
      hud.setPreview(previewText(state, u, ability, tid), ABILITIES[ability].kind);
      hud.showUnit(t, className(t), 'target');
      hud.setActions([
        { id: 'confirm', label: 'Confirm', onClick: confirm, primary: true },
        { id: 'cancel', label: 'Cancel', onClick: () => startTarget(ability) },
      ]);
    }

    async function confirm() {
      if (!selected) return;
      setMode('busy');
      hud.setActions([]);
      overlay.clear();
      overlay.cursor(null);
      const ev = useAbility(state, ability, selected);
      hud.setPreview(null);
      await playEvent(ctx, ev);
      menu();
    }

    // § Finish
    function finish() {
      setMode('busy');
      overlay.clear();
      overlay.cursor(null);
      hud.setPreview(null);
      hud.setActions([]);
      ctx.handlers = {};
      resolve();
    }

    // § Input from the board
    ctx.handlers = {
      wants(x, y) {
        const who = unitAt(state, x, y);
        if (mode === 'move') return tiles.some((t) => t.x === x && t.y === y);
        if (mode === 'target') return !!who && targets.includes(who.id);
        return !!who;
      },
      tap(x, y) {
        const who = unitAt(state, x, y);
        if (mode === 'menu') {
          if (who === u && !state.turn.moved) startMove();
          else if (who && who !== u) { hud.showUnit(who, className(who), 'info'); overlay.cursor(x, y, 0xffd35a); }
          else menu();
        } else if (mode === 'move') {
          if (tiles.some((t) => t.x === x && t.y === y)) doMove(x, y);
          else if (who === u) menu();
        } else if (mode === 'target') {
          if (who && targets.includes(who.id)) {
            if (selected === who.id) confirm(); else select(who.id);
          } else if (who === u && !targets.includes(u.id)) menu();
        }
      },
      hover(x, y) {
        if (mode === 'target') {
          const who = unitAt(state, x, y);
          if (who && targets.includes(who.id) && selected !== who.id) select(who.id);
        } else if (mode === 'move' || mode === 'menu') {
          overlay.cursor(x, y, mode === 'move' ? 0x9fd0ff : 0xffffff);
        }
      },
      cancel() {
        if (mode === 'move' || mode === 'target') menu();
        else if (mode === 'menu') menu();
      },
    };
    ctx.debug = { startMove, startTarget, confirm, undo, finish, menu, get mode() { return mode; } };
    menu();
  });
}
