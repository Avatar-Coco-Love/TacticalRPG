// § Controller: boots the view and HUD, then runs the chapter flow:
// each step is a scene or a battle (intro → turns: hero menu | move | target
// | busy/AI → outcome scene → card). Lose a battle to try it again.
// The place in the chapter is saved after each step (D-019); on start, a
// save offers Continue or New game.
// Dev hooks: ?seed=, ?battle=<id> (start there, ignoring the save),
// ?auto=1 (AI plays heroes and presses the cards), ?fast=1, window.TRPG.
// Any of ?auto=1, ?fast=1, ?battle= also keeps the first-visit help card shut.

import { VERSION } from './version.js';
import { BATTLES } from './data/battles.js';
import { SCENES } from '../story/scenes.js';
import { createBattle, currentUnit, endTurn, reachable } from './core/battle.js';
import { createRun, currentStep, chapterOf, upcomingBattle, battleNumber, battleSeed, finishStep } from './core/chapter.js';
import { readSave, writeSave, clearSave } from './core/save.js';
import { readSpeed, writeSpeed, nextSpeed, speedLabel } from './core/speed.js';
import { shouldAutoHelp, markHelpSeen } from './core/help.js';
import { HELP } from './data/help.js';
import { createView, setBounds, setInsets, rotate, zoomBy, setFocus, samplePixels, toScreen } from './render/scene.js';
import { buildMap, topY } from './render/map.js';
import { buildUnits } from './render/units.js';
import { clock, wait } from './render/anim.js';
import { createHud } from './ui/hud.js';
import { createDialogue } from './ui/dialogue.js';
import { createHelp } from './ui/help.js';
import { bindInput } from './ui/input.js';
import { createSfx } from './audio/sfx.js';
import { turnCue, outcomeCue } from './audio/cues.js';
import { heroTurn } from './play/hero.js';
import { aiTurn } from './play/foe.js';
import { orderList, className } from './play/events.js';

// § Settings from the URL

const params = new URLSearchParams(location.search);
const AUTO = params.get('auto') === '1';
const FAST = params.get('fast') === '1';
const START_BATTLE = params.get('battle');
let seed = Number.parseInt(params.get('seed'), 10);
if (!Number.isFinite(seed)) seed = Math.floor(Math.random() * 1e6);
if (FAST) clock.speed = 10;
const results = []; // { battleId, outcome, round } of every battle played
let run;
try {
  run = createRun(seed, START_BATTLE);
} catch (err) {
  console.warn(`${err.message}; starting from the beginning`);
  run = createRun(seed);
}

// § Boot

const canvas = document.getElementById('view');
const labels = document.getElementById('labels');
const view = createView(canvas);
const hud = createHud(document.getElementById('hud'));
const dialogue = createDialogue(document.getElementById('hud'));
const help = createHelp(document.getElementById('hud'), HELP); // D-024
const sfx = createSfx(storage()); // sound effects, D-021
let speed = readSpeed(storage()); // game speed setting, D-023 (?fast=1 wins)
if (!FAST) clock.speed = speed;

const ctx = {
  view, canvas, hud, dialogue, help, labels, sfx,
  state: null, units: null, overlay: null, mapView: null,
  mode: 'boot', cursor: { x: 0, y: 0 }, handlers: {},
  danger: false, // show every foe's danger zone (D-020)
  tap(x, y) {
    ctx.cursor = { x, y };
    if (ctx.handlers.tap) sfx.play('select');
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
  toggleDanger(on = !ctx.danger) {
    ctx.danger = on;
    hud.setDanger(on);
    if (ctx.handlers.refresh) ctx.handlers.refresh();
  },
  toggleSound(on = sfx.muted) {
    sfx.setMuted(!on);
    hud.setSound(on);
    sfx.play('tap');
  },
  cycleSpeed() {
    speed = nextSpeed(speed);
    writeSpeed(storage(), speed);
    if (!FAST) clock.speed = speed;
    hud.setSpeed(speedLabel(speed));
    sfx.play('tap');
  },
  toggleHelp() { help.toggle(); },
  rotate(step) { rotate(view, step); },
  zoom(f) { zoomBy(view, f); },
};

hud.setCamera([
  ['↺', 'Rotate left (Q)', () => ctx.rotate(-1)],
  ['↻', 'Rotate right (E)', () => ctx.rotate(1)],
  ['+', 'Zoom in (+)', () => ctx.zoom(1.25)],
  ['−', 'Zoom out (-)', () => ctx.zoom(1 / 1.25)],
]);
hud.setDangerButton(() => ctx.toggleDanger());
hud.setSoundButton(() => ctx.toggleSound());
hud.setSound(!sfx.muted);
hud.setSpeedButton(() => ctx.cycleSpeed());
hud.setSpeed(speedLabel(speed));
hud.setHelpButton(() => ctx.toggleHelp());
hud.onPress = () => sfx.play('tap');
const showCorner = () => hud.setCorner(`v${VERSION} · seed ${run.seed}${AUTO ? ' · auto' : ''}${FAST ? ' · fast' : ''}`);
showCorner();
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

function setupBattle(battleId, battleSeed) {
  if (ctx.units) ctx.units.dispose();
  ctx.state = createBattle(battleId, battleSeed);
  const { map } = ctx.state;
  if (ctx.mapView && ctx.mapView.map.id !== map.id) {
    ctx.mapView.dispose();
    ctx.mapView = null;
  }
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
  hud.setOrder([]);
}

function refreshOrder() {
  hud.setOrder(orderList(ctx.state, 8));
}

function scene(id) {
  ctx.mode = 'scene';
  hud.bottom.classList.add('hidden');
  return dialogue.play(SCENES[id], { auto: FAST }).then(() => hud.bottom.classList.remove('hidden'));
}

// A card with one button; resolves when it is pressed. In ?auto=1 it
// presses itself, except on the last card (so a test can press it).
function card(title, sub, label, kind, autoPress) {
  ctx.mode = 'end';
  hud.bottom.classList.add('hidden');
  return new Promise((resolve) => {
    const b = hud.showEnd(title, sub, label, () => { hud.bottom.classList.remove('hidden'); resolve(); }, kind);
    if (AUTO && autoPress) setTimeout(() => { if (b.isConnected) b.click(); }, 1500);
  });
}

// § One battle: intro scene, turns, outcome scene. Returns 'win' or 'lose'.

async function runBattle(battleId, battleSeed) {
  if (!ctx.state || ctx.state.battleId !== battleId || ctx.state.outcome) setupBattle(battleId, battleSeed);
  const def = BATTLES[battleId];
  const { state } = ctx;
  const { n, of } = battleNumber(run);
  await scene(def.intro);
  refreshOrder();
  await hud.banner(def.name, of > 1 ? `Battle ${n} of ${of}` : '', 1.2, 'round');
  let round = 0;
  while (!state.outcome) {
    const u = currentUnit(state);
    if (!u) break;
    refreshOrder();
    ctx.units.setActive(u.id);
    sfx.play(turnCue(u.team));
    const h = topY(state.map, u.x, u.y) / 0.5;
    setFocus(view, u.x, u.y, h);
    ctx.cursor = { x: u.x, y: u.y };
    if (state.round !== round) {
      round = state.round;
      await hud.banner(`Round ${round}`, '', 0.9, 'round');
    }
    if (u.team === 'hero' && !AUTO) {
      hud.banner('Your turn', `${u.name} · ${className(u)}`, 0.9, 'hero');
      firstHelp();
      await heroTurn(ctx);
    } else {
      if (u.team === 'foe') hud.banner('Enemy turn', `${u.name} · ${className(u)}`, 0.7, 'foe');
      await aiTurn(ctx);
    }
    endTurn(state);
  }
  ctx.mode = 'end';
  ctx.units.setActive(null);
  ctx.handlers = {};
  hud.setActions([]);
  hud.setPreview(null);
  hud.setOrder([]);
  const win = state.outcome === 'win';
  results.push({ battleId, outcome: state.outcome, round: state.round });
  document.body.dataset.outcome = state.outcome;
  sfx.play(outcomeCue(state.outcome));
  await hud.banner(win ? 'Victory' : 'Defeat', '', 1.4, win ? 'win' : 'lose');
  await scene(win ? def.victory : def.defeat);
  return state.outcome;
}

// § The chapter flow (D-017): steps of story/chapters.js in order.

async function runChapters() {
  delete document.body.dataset.chapter;
  let shownTitle = null;
  for (;;) {
    const step = currentStep(run);
    if (!step) break;
    const chapter = chapterOf(run);
    // Show the next battle's map behind scenes, so they never play on an empty view.
    const next = upcomingBattle(run);
    if (next && (!ctx.state || ctx.state.battleId !== next || ctx.state.outcome)) setupBattle(next, battleSeed(run));
    if (shownTitle !== chapter.id) {
      shownTitle = chapter.id;
      await hud.banner(chapter.title, '', 1.6, 'round');
    }
    if (step.scene) {
      await scene(step.scene);
      finishStep(run, 'seen');
      save();
      continue;
    }
    const { n, of } = battleNumber(run);
    const outcome = await runBattle(step.battle, battleSeed(run));
    const lastBattle = n === of;
    if (outcome === 'win') {
      await card('Victory', `Battle ${n} of ${of} won in round ${ctx.state.round}.`,
        lastBattle ? 'Continue' : 'Next battle', 'win', true);
    } else {
      await card('Defeat', `Your party fell in round ${ctx.state.round}. Try this battle again.`,
        'Try again', 'lose', true);
    }
    finishStep(run, outcome);
    save();
  }
  document.body.dataset.chapter = 'done';
  await card('The end (for now)', 'Every chapter so far is done. More story comes later.',
    'Play again', 'win', false);
  run = createRun(seed);
  showCorner();
  start();
}

// § First visit (D-024): the How to play card opens by itself once, at
// the first hero turn, unless a test URL is used.

function firstHelp() {
  if (!shouldAutoHelp(storage(), { auto: AUTO, fast: FAST, battle: START_BATTLE })) return;
  markHelpSeen(storage());
  help.open();
}

// § Save slot (D-019): localStorage, wrapped so a blocked storage only
// means no saving.

function storage() {
  try { return window.localStorage; } catch { return null; }
}

function save() {
  writeSave(storage(), run, VERSION);
}

// On start: with a save (and no ?battle=), a card offers Continue or New
// game. New game clears the save. ?auto=1 presses Continue.
function boot() {
  const saved = START_BATTLE ? null : readSave(storage());
  if (!saved) { start(); return; }
  const next = upcomingBattle(saved);
  if (next) setupBattle(next, battleSeed(saved));
  const { n, of } = battleNumber(saved);
  const where = n ? `Battle ${n} of ${of}` : 'Between battles';
  ctx.mode = 'start';
  hud.bottom.classList.add('hidden');
  const go = (fresh) => {
    hud.bottom.classList.remove('hidden');
    if (fresh) {
      clearSave(storage());
      ctx.state = null; // the map shown was the save's
    } else {
      run = saved;
      showCorner();
    }
    start();
  };
  const [cont] = hud.showChoice('Welcome back', `${chapterOf(saved).title} · ${where}`,
    [['Continue', 'continue', () => go(false)], ['New game', 'new-game', () => go(true)]]);
  if (AUTO) setTimeout(() => { if (cont.isConnected && !cont.closest('.hidden')) cont.click(); }, 1500);
}

function start() {
  runChapters().catch((err) => {
    console.error(err);
    hud.banner('Something went wrong', String(err.message || err), 5, 'lose');
  });
}

// § Dev hooks

window.TRPG = {
  get state() { return ctx.state; },
  get mode() { return ctx.mode; },
  get run() { return run; },
  results,
  version: VERSION,
  sound: () => sfx.info(),
  speed: () => ({ setting: speed, clock: clock.speed }),
  get seed() { return run.seed; },
  tapTile: (x, y) => ctx.tap(x, y),
  hover: (x, y) => ctx.hover(x, y),
  cancel: () => ctx.cancel(),
  pixels: () => samplePixels(view),
  skipScene: () => dialogue.close(),
  help: () => help.isOpen(),
  reachable: () => reachable(ctx.state, currentUnit(ctx.state)).map(({ x, y, cost }) => ({ x, y, cost })),
  tileScreen: (x, y) => toScreen(view, x, topY(ctx.state.map, x, y), y),
  get debug() { return ctx.debug; },
  highlights: () => (ctx.overlay ? ctx.overlay.shown() : []),
  wait,
};

boot();
