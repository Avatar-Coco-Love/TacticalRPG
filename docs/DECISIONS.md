# Decisions

Each settled choice gets a `D-xxx` with its date. IDs are never reused or
renumbered. To change one, add a new decision ("supersedes D-00x") and mark
the old one `Superseded by D-0xx (date)`; never edit it silently. If a
decision answers a question, cite it ("answers Q-00x") and delete the Q.

## Stage 0.1 (2026-12-16)

- **D-001 Web 3D with Three.js.** Three.js vendored in `vendor/` (MIT), no
  build step, no asset files; phone first, plus PC. Rejected: plain Canvas
  2D (not 3D); Godot (harder to test from here, no play-from-a-link).
- **D-002 Reins.** Story, characters, names and world: Owner only (the
  friend's family story). Claude never invents story; placeholders are
  marked "placeholder" and live in `story/`. Everything else (code, look,
  numbers, UI, layout of placeholder maps): Claude decides and lists every
  pick in the PR and handoff, so the owner can change any with one line.
  The owner can take any area back with one line.
- **D-003 First milestone:** one small 3D battle, 3 heroes against 3 foes
  on a height map.
- **D-004 Story comes later** from the friend. Until then, placeholders;
  the story files are made easy for him to fill in himself
  (`docs/HOW-TO-ADD.md`).
- **D-005 Workflow like the owner's other games:** `CLAUDE.md`,
  `docs/PROGRESS.md` with one Next up, a decisions log, open questions, a
  changelog, a PR checklist; small PRs; tests with `node --test`; a
  headless smoke test with Playwright.
- **D-006 Built for handoff from day one:** data separate from the engine,
  and a guide for adding characters, classes, maps, battles and scenes.
- **D-007 Version scheme `0.<stage>.<step>`.** Stage 0.1 = the first
  battle; the first version is 0.1.0. The version lives in
  `src/version.js` and matches the top of `CHANGELOG.md`.
- **D-008 Turn order by speed, per round.** Every round each unit acts
  once, fastest first (ties: heroes first, then list order); down units are
  skipped. Rejected for now: phase turns (all heroes, then all foes) and a
  charge-time clock. Could revisit (Q-002).
- **D-009 A turn = move once and act once,** in either order, or wait. A
  move can be undone until the unit acts.
- **D-010 Movement:** up to `move` steps in 4 directions. Each step needs a
  walkable tile and a height change of at most `jump`. Units may pass
  allies but not foes, and must end on an empty tile.
- **D-011 Range and damage.** Range counts steps (Manhattan); melee (max
  range 1) also needs a height difference of at most 2. Damage =
  `stat × power − def ÷ 2`, at least 1; ×1.2 from higher ground, ×0.9 from
  lower; ×1.5 from behind, ×1.2 from the side; then ×0.9 to ×1.1 random
  (seeded); rounded. Heal = `mag × power`, same random, capped at max HP.
- **D-012 Win and lose:** win when all foes are down; lose when all heroes
  are down.
- **D-013 Facing is automatic:** a unit turns toward where it moved and
  toward whom it acts on. Choosing facing at the end of a turn is open
  (Q-001).
- **D-014 Balance tuned by AI against AI.** The first battle was played
  AI vs AI over 200 seeds: heroes win about 56%, in about 25 turns. To get
  there: healer hp 30, def 5, mag 12; brute hp 46, atk 15, def 6. Numbers
  are Claude's picks; the owner's playtest can move them.
- **D-015 The archer has only Shoot** (range 2 to 4), so it can't hit a
  foe right next to it. A deliberate weakness: archers must keep their
  distance. Open to change (for example, a weak close attack).
- **D-016 Hosting on GitHub Pages** (answers Q-007). The owner made the repo
  public and set Pages to deploy from GitHub Actions. The workflow
  `.github/workflows/pages.yml` runs `npm test`, then publishes only the
  game files (`index.html`, `style.css`, `src/`, `story/`, `vendor/`) on
  every push to `main`. Address: https://avatar-coco-love.github.io/TacticalRPG/

## Stage 0.2 (2026-12-16)

- **D-017 Stage 0.2 = a chapter of battles** (the owner's pick over
  exploration, leveling, save and load). `story/chapters.js` lists chapters;
  each is a list of steps, `{ scene }` or `{ battle }`, played in order by
  `src/core/chapter.js`. Claude's picks: lose a battle and you retry it with
  a new seed (no game over); every battle starts at full HP; a card after
  each battle ("Next battle" / "Try again"); "Play again" at the end starts
  over; the chapter order lives in `story/` because it is story. Placeholder
  chapter: opening scene, battles 1 to 3, closing scene.
- **D-018 Battles 2 and 3, tuned by AI against AI** (200 seeds, like
  D-014): Ridge, a swordfighter and two archers on high ground, heroes win
  about 58%; River Ford, two brutes and an archer, about 48%. The ford has
  two crossings 2 tiles wide: with one 1-tile crossing, a lone healer could
  out-heal the only foe who could reach her and the battle never ended.
  `tests/ai.test.js` now checks every battle ends.
- **D-019 Save and load** (Claude's picks, D-002). One save slot in
  `localStorage`, key `tacticalrpg.save.v1`, holding the chapter run
  (seed, chapter, step, try) as JSON with a format number. Saved after
  every step (a scene or a battle, won or lost), never mid-battle: leave
  mid-battle and that battle starts over. With a save, the start shows a
  "Welcome back" card: Continue, or New game (clears the save). A broken,
  old-format or no-longer-fitting save is ignored. Finishing the chapter
  clears it. `?battle=` ignores the save; `?auto=1` presses Continue.
  Logic in `src/core/save.js` (storage passed in, pure, tested).
- **D-020 Foe danger zones** (Claude's picks, D-002). On the player's
  menu, tapping a foe shows its stats and its danger tiles: every tile it
  could walk to, plus every tile it could hit from there with a damage
  ability (heals don't count), from where everyone stands now. Only tiles
  a unit can stand on are tinted. A "Danger" button by the camera buttons
  (key D) shows the union for all standing foes; it stays on across turns
  and battles, is not saved, and shows on the menu and the move picker
  (move tiles in danger turn blue-violet), not while targeting. Esc clears
  a tapped foe first, then turns the button off; tapping empty ground
  clears a tapped foe. Colours: violet `0xb04cff`, blue-violet `0x7a5cff`.
  Logic in `src/core/threat.js` (pure, tested).
- **D-021 Sound effects made in code** (Claude's picks, D-002). WebAudio
  only, no sound files (D-001), no music. `src/audio/sfx.js` builds each
  sound from oscillators and filtered noise with quick envelopes: tap
  (buttons), select (board tap), step (per tile walked), hit, hitHard
  (from behind), shot (arrow), zap (orb), heal (C-E-G chime), down (KO),
  turnHero / turnFoe blips, victory and defeat stings. No miss sound: the
  rules have no misses or blocks. Master volume 0.22; the same sound at
  most once per 40 ms. The AudioContext starts on the first pointer or key
  input; any failure means silence. Sound is on by default; a "Sound on /
  Sound off" button after Danger (key M, works in scenes too) saves its
  setting under `tacticalrpg.sound.v1`, apart from the save slot. Which
  event makes which sound: `src/audio/cues.js` (pure, tested).
