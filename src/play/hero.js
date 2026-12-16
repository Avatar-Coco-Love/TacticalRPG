// § Hero turn: the player's menu → move select / target select → confirm.
// Resolves when the turn is over (the caller then calls endTurn).

import { ABILITIES } from '../data/abilities.js';
import {
  currentUnit, reachable, targetsFor, moveUnit, undoMove, useAbility, unitAt, isUp,
} from '../core/battle.js';
import { threatTiles, threatZone } from '../core/threat.js';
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
    let inspect = null; // the foe whose danger tiles are shown (D-020)

    const setMode = (m) => { mode = m; ctx.mode = m; };
    const foesLeft = () => state.units.some((x) => x.team === 'foe' && isUp(x));

    // § Danger zones (D-020): one inspected foe, else every foe with the toggle on.
    function dangerTiles() {
      const foe = inspect && state.units.find((x) => x.id === inspect);
      if (foe && isUp(foe)) return threatTiles(state, foe);
      return ctx.danger ? threatZone(state, 'foe') : [];
    }

    function paintMenu() {
      overlay.set(dangerTiles().map((t) => ({ x: t.x, y: t.y, kind: 'danger' })));
    }

    function inspectUnit(who) {
      inspect = who.team === 'foe' ? who.id : null;
      hud.showUnit(who, className(who), inspect ? 'danger shown' : 'info');
      paintMenu();
      overlay.cursor(who.x, who.y, 0xffd35a);
    }

    // § Menu
    function menu() {
      setMode('menu');
      ability = null;
      selected = null;
      inspect = null;
      paintMenu();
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
      inspect = null;
      tiles = reachable(state, u);
      // With the Danger toggle on, move tiles foes can reach turn blue-violet.
      const zone = new Map(dangerTiles().map((t) => [`${t.x},${t.y}`, t]));
      const list = tiles.map((t) => ({ x: t.x, y: t.y, kind: zone.delete(`${t.x},${t.y}`) ? 'moveDanger' : 'move' }));
      for (const t of zone.values()) list.push({ x: t.x, y: t.y, kind: 'danger' });
      overlay.set(list);
      hud.setPreview(ctx.danger ? 'Move: tap a blue tile (violet: foes can reach)' : 'Move: tap a blue tile');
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
          else if (who && who !== u) inspectUnit(who);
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
        else if (mode === 'menu') {
          // Esc clears a foe's danger tiles first, then the Danger toggle.
          if (!inspect && ctx.danger) ctx.toggleDanger(false);
          else menu();
        }
      },
      // The Danger toggle changed: redraw if the board shows it.
      refresh() {
        if (mode === 'menu') menu();
        else if (mode === 'move') startMove();
      },
    };
    ctx.debug = { startMove, startTarget, confirm, undo, finish, menu, get mode() { return mode; } };
    menu();
  });
}
