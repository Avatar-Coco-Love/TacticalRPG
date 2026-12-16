# Decisions

Each settled choice gets a `D-xxx` with its date. IDs are never reused or
renumbered. To change one, add a new decision ("supersedes D-00x") and mark
the old one `Superseded by D-0xx (date)`; never edit it silently. If a
decision answers a question, cite it ("answers Q-00x") and delete the Q.

## Stage 0.1 (2026-12-16)

D-001 to D-016 are in `docs/archive/DECISIONS-0.1.md`, word for word.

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
- **D-022 Claude merges its own PRs** (the owner's call, 2026-12-16;
  changes the PR rule of D-005). Claude opens each PR, checks that
  `npm test` and `npm run smoke` pass, merges it into `main`, and goes on
  to the next. Subagents do broad work to keep context small. Questions
  for the owner go in `docs/OPEN-QUESTIONS.md` or AskUserQuestion; the
  owner checks in from time to time. The owner can take merging back with
  one line. The stage 0.1 decisions moved to `docs/archive/DECISIONS-0.1.md`
  (DECISIONS.md was near its 8 KB cap).
- **D-023 Game speed button** (Claude's picks, D-002). Three speeds, one
  button that cycles them: Normal 1×, Fast 2×, Fastest 4× (`clock.speed`
  in `src/render/anim.js`, which scales every game animation, banners and
  waits included). Label "Speed 1×" / "Speed 2×" / "Speed 4×", placed
  after the Sound button, same style; key S (was free), works in scenes
  too. Kept under its own key `tacticalrpg.speed.v1` (apart from the save
  slot and sound); a missing or bad value means Normal. `?fast=1` (tests)
  still sets 10 and wins over the setting. On narrow phones the camera
  row wraps, so Speed may sit on a second row at the right. A tap sound
  plays on each press. Logic in `src/core/speed.js` (pure, tested).
- **D-024 How to play card** (Claude's picks, D-002). A "?" button after
  Speed, same style (aria-label "How to play"), and key H (was free; works
  in scenes too) open a modal card over the game; it pauses no rules.
  Close with the Close button (48 px tall), Esc, H again, or a tap on the
  dim area outside. While it is open, only H, Esc, M and S keys act.
  Seven short sections: Goal, Your turn, Height and facing, Danger zones,
  Camera, Sound and speed, Saving. Gold-bordered dark card like the end
  card, up to 520 px wide, the list scrolls inside on small screens. The
  words are data in `src/data/help.js`. It opens by itself once, at the
  first hero turn of a first visit, remembered under `tacticalrpg.help.v1`
  (marked when shown); never with `?auto=1`, `?fast=1` or `?battle=`;
  blocked storage means it never opens by itself. Logic in
  `src/core/help.js` (pure, tested). Layout fix: in portrait the version
  line moves under the first camera row (10 px text).
