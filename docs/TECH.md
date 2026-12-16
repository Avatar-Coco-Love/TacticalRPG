# Tech: how the code is built

Plain HTML, CSS and JavaScript (ES modules). No build step: serve the folder
with any static server (`npm start` runs `tools/serve.js`) and open it.
The only outside code is Three.js 0.187 (MIT), kept as one file in
`vendor/three.module.min.js` and loaded through an import map in
`index.html` (`"three": "./vendor/three.module.min.js"`). No CDNs, no image,
model, font or sound files: everything is built in code.

## Folders

- `story/`: the owner's story (characters, scenes). Owner-only content.
- `src/data/`: game data as plain objects: `tiles.js`, `maps.js`,
  `classes.js`, `abilities.js`, `battles.js`. Adding content = editing data.
- `src/core/`: the rules. Pure functions over plain data. No DOM, no Three.js,
  so `node --test` can run them. `rng.js`, `grid.js`, `battle.js`, `ai.js`,
  `chapter.js`, `save.js`, `threat.js`, `speed.js` (the game speed
  setting, key `tacticalrpg.speed.v1`, D-023), `help.js` (first-visit
  How to play card, key `tacticalrpg.help.v1`, D-024).
- `src/render/`: the 3D view (Three.js). Reads state, never changes rules.
- `src/ui/`: the HTML overlay (menus, turn order, dialogue box, the How
  to play card `help.js`, text in `src/data/help.js`).
- `src/play/`: the turn controllers `src/main.js` hands each turn to:
  `events.js` (plays rule events on the view, previews, turn order),
  `hero.js` (the player's menu and picks), `foe.js` (AI turns).
- `src/audio/`: sound effects (D-021). `cues.js` (pure): which sound for
  which event, and the mute setting (`readMuted` / `writeMuted`, key
  `tacticalrpg.sound.v1`, never throw). `sfx.js`: the WebAudio synth,
  `createSfx(storage)` → `{ play(name), setMuted(on), muted, info() }`;
  recipes are data in its `SOUNDS`. `playEvent` and `src/main.js` call
  `ctx.sfx.play`; sound never changes rules. Silent if WebAudio is missing.
- `src/main.js`: the controller that joins them (modes, input, animation order).
- `tests/`: unit tests, run by `npm test` (`node --test "tests/*.test.js"`). `tools/smoke.cjs`: headless Chromium check.
- `tools/playtest.js` (`npm run playtest`): packs the game into one
  self-contained file, `dist/playtest.html` (inline style and scripts, no
  network), for playtest links. Tools only; the game itself has no build step.

## Core API (`src/core/battle.js`)

State is one plain object (JSON-safe):
`{ seed, rng, map, units, round, order, turnIndex, turn, outcome, log, battleId }`.
`turn = { unitId, moved, acted, from: {x, y, facing} }`, or `null` once the
battle is over. `outcome` is `null`, `'win'` or `'lose'`; it is set only
inside `endTurn`. Each unit:
`{ id, name, team: 'hero'|'foe', cls, x, y, facing, hp, maxHp, atk, def, mag, move, jump, speed, abilities }`.
Heroes take their character id; foes are `foe1`, `foe2`, ... Facing is
`0` south (+y), `1` east, `2` north, `3` west.
A unit with `hp <= 0` is down: it stays in `units`, takes no turns, blocks nothing.

- `createBattle(battleId, seed)` → state, first turn already begun.
- `currentUnit(state)`, `unitById(state, id)`, `unitAt(state, x, y)`
  (living units only), `isUp(unit)`.
- `reachable(state, unit)` → array of `{ x, y, cost, path: [[x,y],...] }`
  for every tile it can end on (not the start tile itself). `path` starts
  with the start tile; `cost` = number of steps.
- `targetsFor(state, unit, abilityId, fromX?, fromY?)` → array of target unit ids.
- `preview(state, attackerId, abilityId, targetId)` →
  `{ kind, amount, angle: 'front'|'side'|'back'|null, higher, lower }`
  (expected amount, no rng; `angle` is `null` for heals).
- `previewAt(state, attackerId, abilityId, targetId, ax, ay)`: the same,
  as if the attacker stood at (ax, ay). Used by the AI.
- `moveUnit(state, x, y)` → event `{ type: 'move', unitId, path }`; throws if illegal.
- `undoMove(state)` → event `{ type: 'undo', unitId, x, y, facing }` (only before acting).
- `useAbility(state, abilityId, targetId)` → event
  `{ type: 'ability', unitId, abilityId, targetId, kind, amount, angle, ko }`.
- `endTurn(state)` → array of events: `[{ type: 'turn', unitId, round }]`,
  or `[{ type: 'outcome', outcome }]` when one side is all down (then
  `turn` becomes `null`); `[]` once the battle is over.
- `ai.planTurn(state)` → `{ move: {x,y}|null, ability: {id, targetId}|null }`
  for the current unit (works for either team). Deterministic.
- `ai.runTurn(state)` → events of that whole turn (plan, move, act, end).

- `threat.threatTiles(state, unit)` → `[{ x, y, move }]`: tiles the unit
  could walk to (`move: true`) or hit with a damage ability from any of
  them, from where everyone stands now; walkable tiles only.
  `threat.threatZone(state, team = 'foe')`: the union for a team (D-020).

## Highlights (`src/render/map.js`)

`overlay.set([{ x, y, kind }])` tints tile tops; `kind` is a `COLORS` key:
`move` blue, `range`/`target` red, `heal`/`healTarget` green, `danger`
violet and `moveDanger` blue-violet (D-020). `overlay.shown()` returns the
list (tests read it via `TRPG.highlights()`).

## Chapter flow (`src/core/chapter.js`, D-017)

A run is `{ seed, chapterId, step, attempt, done }` over `story/chapters.js`
(chapters play in the order written; each is a list of `{ scene }` or
`{ battle }` steps). `createRun(seed, battleId?)` starts at the first step
or at that battle. `currentStep(run)` (null when done), `upcomingBattle`,
`battleNumber` → `{ n, of }`, `battleSeed(run)` (new per battle and per
try). `finishStep(run, outcome)` → `'retry'` (a lost battle stays),
`'next'`, `'chapter'` or `'done'`. `src/main.js` plays the steps; the URL
`?battle=battle-2` starts there.

## Save (`src/core/save.js`, D-019)

One slot, `localStorage` key `SAVE_KEY` (`tacticalrpg.save.v1`):
`{ format, version, run }`. `encodeSave(run)` / `decodeSave(text)` (null
for anything broken, old or not fitting `story/chapters.js`);
`readSave(storage)`, `writeSave(storage, run)` (a done run clears),
`clearSave(storage)` take any localStorage-like object, never throw.
`src/main.js` saves after each `finishStep` and shows Continue / New game.

## Rules (battles, D-008 to D-015)

- Turn order: every round, units act once, fastest `speed` first (ties:
  heroes first, then list order). Down units are skipped.
- A turn: move once and act once, in either order, or wait. Move can be
  undone until the unit acts.
- Movement: up to `move` steps, 4 directions. A step needs a walkable tile and
  a height change of at most `jump`. You may pass allies, not foes. You end on
  an empty tile.
- Range is counted in steps (Manhattan). Melee (max range 1) also needs a
  height difference of at most 2.
- Damage: `stat × power − def ÷ 2`, at least 1; ×1.2 from higher ground,
  ×0.9 from lower; ×1.5 from behind, ×1.2 from the side; then ×0.9 to ×1.1
  random (seeded); rounded. Heal: `mag × power`, same random, capped at max HP.
- Facing: a unit turns toward where it moved and toward whom it acts on.
- Classes (D-014, D-015): archers have only Shoot (range 2 to 4), so they
  can't hit an adjacent foe. Healers have Mend and Spark.
- Win: all foes down. Lose: all heroes down.

## Rules for code

- Mark sections with `// § name`. Keep files under ~400 lines.
- All randomness through `src/core/rng.js`. Wrap `localStorage` in try/catch.
- Phone first: touch, mouse and keyboard all work; tap targets ≥ 44 px.
