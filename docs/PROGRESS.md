# Progress

**Start every conversation here.** Keep this file under 4 KB: one
"Next up", and only the last 3 log entries (older ones move to
`docs/archive/PROGRESS-LOG.md`).

**Version:** 0.2.0 · **Stage:** 0.2, a chapter of battles (D-017)

## Next up
After 0.2.0 merges: the owner plays the chapter (a playtest). Then, for
stage 0.2: save and load, so a phone keeps its place in the chapter
between visits (Claude picks the details: one save slot, saved after each
step, "Continue" on start).

## Waiting on the owner
- Play the chapter and say what feels off (too easy, too hard, too slow).
- The friend's story, whenever it is ready (D-004).
- Later stages need the owner's calls: exploration (Q-004), leveling (Q-003).

## Stage 0.2: a chapter of battles
- [x] Chapter flow: scenes and battles in order, retry a lost battle (D-017)
- [x] Battles 2 and 3 with new maps, tuned AI vs AI (D-018)
- [ ] Save and load the place in the chapter
- [ ] Owner playtest of the chapter

Stage 0.1 (the first battle) is done: rules, data, 3D view, HUD, AI,
scenes, smoke test, Pages link (D-001 to D-016).

## Log (last 3)
- **2026-12-16, 0.2.0, A chapter of battles.** D-017, D-018. Three battles
  in a row with scenes between; lose and retry; two new placeholder maps.
  Playtest: https://claude.ai/artifact/25BUYrVJ2BoQikMhE9BHHz
- **2026-12-16, 0.1.2, Publishing fixed.** The Pages workflow ran Node 20,
  which can't expand `tests/*.test.js`; now Node 22.
- **2026-12-16, 0.1.1, Play it online.** D-016. A GitHub Actions workflow
  publishes the game to https://avatar-coco-love.github.io/TacticalRPG/
  on every push to `main` (the 404 was Pages waiting for a workflow).
