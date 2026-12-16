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
  so `node --test` can run them. `rng.js`, `grid.js`, `battle.js`, `ai.js`.
- `src/render/`: the 3D view (Three.js). Reads state, never changes rules.
- `src/ui/`: the HTML overlay (menus, turn order, dialogue box).
- `src/main.js`: the controller that joins them (modes, input, animation order).
- `tests/`: `node --test` unit tests. `tools/smoke.cjs`: headless Chromium check.

## Core API (`src/core/battle.js`)

State is one plain object (JSON-safe):
`{ seed, rng, map, units, round, order, turnIndex, turn, outcome, log }`.
`turn = { unitId, moved, acted, from: {x, y, facing} }`. `outcome` is
`null`, `'win'` or `'lose'`. Each unit:
`{ id, name, team: 'hero'|'foe', cls, x, y, facing, hp, maxHp, atk, def, mag, move, jump, speed, abilities }`.
A unit with `hp <= 0` is down: it stays in `units`, takes no turns, blocks nothing.

- `createBattle(battleId, seed)` → state, first turn already begun.
- `currentUnit(state)`
- `reachable(state, unit)` → array of `{ x, y, cost, path: [[x,y],...] }` (not the start tile).
- `targetsFor(state, unit, abilityId, fromX?, fromY?)` → array of target unit ids.
- `preview(state, attackerId, abilityId, targetId)` → `{ kind, amount, back|side|front, higher }` (no rng).
- `moveUnit(state, x, y)` → event `{ type: 'move', unitId, path }`; throws if illegal.
- `undoMove(state)` → event `{ type: 'undo', unitId, x, y, facing }` (only before acting).
- `useAbility(state, abilityId, targetId)` → event
  `{ type: 'ability', unitId, abilityId, targetId, kind, amount, angle, ko }`.
- `endTurn(state)` → array of events (`{ type: 'turn', unitId, round }`,
  `{ type: 'outcome', outcome }`).
- `ai.planTurn(state)` → `{ move: {x,y}|null, ability: {id, targetId}|null }`
  for the current unit (works for either team).
- `ai.runTurn(state)` → events of that whole turn (plan, move, act, end).

## Rules (first battle, D-008 to D-012)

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
- Win: all foes down. Lose: all heroes down.

## Rules for code

- Mark sections with `// § name`. Keep files under ~400 lines.
- All randomness through `src/core/rng.js`. Wrap `localStorage` in try/catch.
- Phone first: touch, mouse and keyboard all work; tap targets ≥ 44 px.
