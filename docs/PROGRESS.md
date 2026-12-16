# Progress

**Start every conversation here.** Keep this file under 4 KB: one
"Next up", and only the last 3 log entries (older ones move to
`docs/archive/PROGRESS-LOG.md`).

**Version:** 0.1.2 · **Stage:** 0.1, the first battle (D-003, D-007)

## Next up
After the first PR (0.1.0) merges: the owner plays the battle (a
playtest), then plan stage 0.2 with the owner. Options to offer:
- an exploration map to walk around between battles (Q-004);
- more battles and a chapter flow;
- save and load;
- classes and leveling (Q-003).

## Waiting on the owner
- Play the first battle and say what feels off.
- The friend's story, whenever it is ready (D-004).

## Stage 0.1: the first battle
- [x] Rules for the first battle (D-008 to D-013, D-015)
- [x] Data: tiles, map, classes, abilities, battle, placeholder story;
  `npm test` names the file and id of any bad reference
- [ ] 3D view of the height map and units
- [ ] HUD: turn order, unit info, action menu
- [x] Enemy AI (`src/core/ai.js`), balance by AI vs AI (D-014)
- [ ] Intro and victory scenes
- [ ] Smoke test (headless browser)
- [x] Playtest page: https://avatar-coco-love.github.io/TacticalRPG/ (D-016)

## Log (last 3)
- **2026-12-16, 0.1.2, Publishing fixed.** The Pages workflow ran Node 20,
  which can't expand `tests/*.test.js`; now Node 22.
- **2026-12-16, 0.1.1, Play it online.** D-016. A GitHub Actions workflow
  publishes the game to https://avatar-coco-love.github.io/TacticalRPG/
  on every push to `main` (the 404 was Pages waiting for a workflow).
- **2026-12-16, 0.1.0, The first battle.** D-001 to D-015. The project
  starts: docs, rules, data and the first 3D battle.
