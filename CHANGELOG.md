# Changelog

Newest first. One entry per PR, in player words. The version at the top
must match `src/version.js` (D-007).

## 0.2.6 — 2026-12-16 — How to play

- A new "?" button (or the H key) opens a "How to play" card: the goal,
  how a turn works, height and facing, danger zones, the camera, sound,
  speed and saving. Close it with Close, Esc, H, or a tap outside it.
- The card opens by itself once, at your first turn on a first visit.
- On a phone held upright, the small version line no longer sits on top
  of the camera buttons.

## 0.2.5 — 2026-12-16 — Game speed button

- A new "Speed" button next to Sound makes battles play faster: tap it to
  go from Speed 1× (normal) to 2× (fast) to 4× (fastest) and back. Walking,
  attacks, banners and foe turns all speed up.
- The S key does the same. The game remembers your choice.

## 0.2.4 — 2026-12-16 — Workflow: Claude merges its own PRs

- Nothing changes in the game. Claude now merges each PR itself once the
  tests pass, and older decisions moved to `docs/archive/` to keep the
  docs small.

## 0.2.3 — 2026-12-16 — Sound effects, with a mute button

- The game now makes sounds: a click when you press a button, footsteps,
  sword hits (a heavier one from behind), arrows and magic, a chime for
  heals, a thud when someone goes down, a blip at each turn, and a short
  tune when you win or lose. No music yet.
- Sound starts after your first tap, click or key press.
- The new "Sound on / Sound off" button (or the M key) mutes it. The game
  remembers your choice.

## 0.2.2 — 2026-12-16 — See where foes can reach

- On your turn, tap or click a foe to see its stats and, tinted violet,
  every tile it could walk to or hit on its next turn.
- The new "Danger" button (or the D key) shows where all the foes still
  standing can reach. While it is on, tiles you could move to that are in
  danger turn blue-violet.
- Tap empty ground or press Esc to clear it.

## 0.2.1 — 2026-12-16 — Save and load

- The game now remembers where you are in the chapter, on this phone or
  computer, after every scene and battle.
- Come back later and a card offers "Continue" (go on from where you were)
  or "New game" (start over and forget the old place).
- Leaving in the middle of a battle starts that battle again from the top.
- Finishing the chapter clears the save.

## 0.2.0 — 2026-12-16 — A chapter of battles

- The game is now a chapter: a scene, three battles in a row, and an ending
  scene. Each battle has its own scenes before and after.
- Two new battles: archers holding a ridge, and brutes guarding a river
  ford.
- After a win, a card says which battle of the chapter you won and leads on
  to the next. Lose, and you try that battle again.
- At the end of the chapter, "Play again" starts it over.
- The chapter, its scenes, and the new map and battle names are all
  placeholders until the real story arrives.

## 0.1.2 — 2026-12-16 — Publishing fixed

- The publish step now uses the same Node version as the tests need (22),
  so the online link actually updates.

## 0.1.1 — 2026-12-16 — Play it online

- The game is published to GitHub Pages every time `main` changes, so the
  link https://avatar-coco-love.github.io/TacticalRPG/ works on a phone.

## 0.1.0 — 2026-12-16 — The first battle

- A small 3D battle: three heroes against three foes on a hilly field.
- Units take turns by speed; the turn order is shown on screen.
- On your turn, move and act in either order, and undo a move until you act.
- High ground hits harder, and so does striking from the side or behind.
- Foes think for themselves and fight back.
- Archers shoot from 2 to 4 tiles away, but can't hit someone right next to them.
- A short scene before the battle and after it.
- Plays with touch, mouse or keyboard; turn the camera with Q and E.
- All names and story are placeholders until the real story arrives.
