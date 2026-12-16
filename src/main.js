// § Controller: boots the view and HUD, then runs the flow
// scene → battle (hero menu | move | target | busy/AI) → outcome scene → end.
// Dev hooks: ?seed=, ?auto=1 (AI plays heroes), ?fast=1, window.TRPG.

import { VERSION } from './version.js';
import { BATTLES } from './data/battles.js';
import { SCENES } from '../story/scenes.js';
import { createBattle, currentUnit, endTurn, reachable } from './core/battle.js';
import { createView, setBounds, setInsets, rotate, zoomBy, setFocus, samplePixels, toScreen } from './render/scene.js';
import { buildMap, topY } from './render/map.js';
import { buildUnits } from './render/units.js';
import { clock, wait } from './render/anim.js';
import { createHud } from './ui/hud.js';
import { createDialogue } from './ui/dialogue.js';
import { bindInput } from './ui/input.js';
import { heroTurn } from './play/hero.js';
import { aiTurn } from './play/foe.js';
import { orderList, className } from './play/events.js';

// § Settings from the URL

const params = new URLSearchParams(location.search);
const AUTO = params.get('auto') === '1';
const FAST = params.get('fast') === '1';
const BATTLE_ID = 'battle-1';
let seed = Number.parseInt(params.get('seed'), 10);
if (!Number.isFinite(seed)) seed = Math.floor(Math.random() * 1e6);
if (FAST) clock.speed = 10;

// § Boot

const canvas = document.getElementById('view');
const labels = document.getElementById('labels');
const view = createView(canvas);
const hud = createHud(document.getElementById('hud'));
const dialogue = createDialogue(document.getElementById('hud'));

const ctx = {
  view, canvas, hud, dialogue, labels,
  state: null, units: null, overlay: null, mapView: null,
  mode: 'boot', cursor: { x: 0, y: 0 }, handlers: {},
  tap(x, y) {
    ctx.cursor = { x, y };
    if (ctx.handlers.tap) ctx.handlers.tap(x, y);
  },
  hover(x, y, fromMouse) {
    ctx.cursor = { x, y };
    if (ctx.handlers.hover) ctx.handlers.hover(x, y, fromMouse);
  },
  cancel() { if (ctx.handlers.cancel) ctx.handlers.cancel(); },
  // Of the tiles under the pointer, the first the current mode cares about.
  choose(list) {
    const want = ctx.handlers.wants;
    return (want && list.find((t) => want(t.x, t.y))) || list[0] || null;
  },
  rotate(step) { rotate(view, step); },
  zoom(f) { zoomBy(view, f); },
};

hud.setCamera([
  ['↺', 'Rotate left (Q)', () => ctx.rotate(-1)],
  ['↻', 'Rotate right (E)', () => ctx.rotate(1)],
  ['+', 'Zoom in (+)', () => ctx.zoom(1.25)],
  ['−', 'Zoom out (-)', () => ctx.zoom(1 / 1.25)],
]);
hud.setCorner(`v${VERSION} · seed ${seed}${AUTO ? ' · auto' : ''}${FAST ? ' · fast' : ''}`);
bindInput(ctx);

// Keep the map clear of the HUD (eased so it never jumps).
view.onFrame.push(() => {
  const want = hud.insets();
  const cur = view.insets;
  const k = ctx.mode === 'boot' ? 1 : 0.15;
  setInsets(view, {
    top: cur.top + (want.top - cur.top) * k,
    bottom: cur.bottom + (want.bottom - cur.bottom) * k,
    left: cur.left + (want.left - cur.left) * k,
    right: cur.right + (want.right - cur.right) * k,
  });
});

// § Battle setup

function setupBattle() {
  if (ctx.units) ctx.units.dispose();
  ctx.state = createBattle(BATTLE_ID, seed);
  const { map } = ctx.state;
  if (!ctx.mapView) {
    ctx.mapView = buildMap(view, map);
    ctx.overlay = ctx.mapView.overlay;
    setBounds(view, map.w, map.h, Math.max(...map.tiles.map((t) => t.h)));
  }
  ctx.units = buildUnits(view, map, ctx.state.units, labels);
  ctx.overlay.clear();
  ctx.overlay.cursor(null);
  delete document.body.dataset.outcome;
  hud.hideEnd();
}

function refreshOrder() {
  hud.setOrder(orderList(ctx.state, 8));
}

function scene(id) {
  hud.bottom.classList.add('hidden');
  return dialogue.play(SCENES[id], { auto: FAST }).then(() => hud.bottom.classList.remove('hidden'));
}

// § Main flow

async function runBattle() {
  setupBattle();
  const def = BATTLES[BATTLE_ID];
  const { state } = ctx;
  refreshOrder();
  ctx.mode = 'scene';
  await scene(def.intro);
  let round = 0;
  while (!state.outcome) {
    const u = currentUnit(state);
    if (!u) break;
    refreshOrder();
    ctx.units.setActive(u.id);
    const h = topY(state.map, u.x, u.y) / 0.5;
    setFocus(view, u.x, u.y, h);
    ctx.cursor = { x: u.x, y: u.y };
    if (state.round !== round) {
      round = state.round;
      await hud.banner(`Round ${round}`, '', 0.9, 'round');
    }
    if (u.team === 'hero' && !AUTO) {
      hud.banner('Your turn', `${u.name} · ${className(u)}`, 0.9, 'hero');
      await heroTurn(ctx);
    } else {
      if (u.team === 'foe') hud.banner('Enemy turn', `${u.name} · ${className(u)}`, 0.7, 'foe');
      await aiTurn(ctx);
    }
    endTurn(state);
  }
  await finishBattle(def);
}

async function finishBattle(def) {
  const { state } = ctx;
  ctx.mode = 'end';
  ctx.units.setActive(null);
  ctx.handlers = {};
  hud.setActions([]);
  hud.setPreview(null);
  hud.setOrder([]);
  const win = state.outcome === 'win';
  document.body.dataset.outcome = state.outcome;
  await hud.banner(win ? 'Victory' : 'Defeat', '', 1.4, win ? 'win' : 'lose');
  ctx.mode = 'scene';
  await scene(win ? def.victory : def.defeat);
  ctx.mode = 'end';
  hud.bottom.classList.add('hidden');
  hud.showEnd(win ? 'Victory' : 'Defeat',
    `${win ? 'The field is clear' : 'Your party fell'} in round ${state.round}.`,
    () => { hud.bottom.classList.remove('hidden'); start(); });
}

function start() {
  runBattle().catch((err) => {
    console.error(err);
    hud.banner('Something went wrong', String(err.message || err), 5, 'lose');
  });
}

// § Dev hooks

window.TRPG = {
  get state() { return ctx.state; },
  get mode() { return ctx.mode; },
  version: VERSION,
  seed,
  tapTile: (x, y) => ctx.tap(x, y),
  hover: (x, y) => ctx.hover(x, y),
  cancel: () => ctx.cancel(),
  pixels: () => samplePixels(view),
  skipScene: () => dialogue.close(),
  reachable: () => reachable(ctx.state, currentUnit(ctx.state)).map(({ x, y, cost }) => ({ x, y, cost })),
  tileScreen: (x, y) => toScreen(view, x, topY(ctx.state.map, x, y), y),
  get debug() { return ctx.debug; },
  wait,
};

start();
