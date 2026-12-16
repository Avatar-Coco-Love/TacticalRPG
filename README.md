# TacticalRPG (working title)

An adventure RPG with tactical grid battles in 3D, right in the browser.
A small party travels through a story and fights turn-based battles on
hilly isometric maps, where high ground, facing and turn order all matter.
It plays on a phone or a PC from a link, with nothing to install. This is
version 0.2: a chapter of three battles with scenes between them, three
heroes against bandits. The story is coming later; for now every name is a
placeholder.

## Play it locally

```
npm start
```

Then open http://localhost:8080 in a browser.

## Controls

- **Tap or click** a tile, a unit or a menu button.
- **Keyboard:** arrow keys move the cursor, Enter selects, Esc cancels,
  Q and E turn the camera, D shows where foes can reach, M turns sound on
  or off, S changes the game speed (1×, 2×, 4×), H opens How to play,
  1 to 5 press the menu buttons.
- **?** opens a short How to play card (it also opens once on your first
  turn).

## Tests

```
npm test         # unit tests (node --test)
npm run smoke    # headless browser check (Playwright)
```

## Folders

| Folder | What is in it |
|---|---|
| `story/` | The story: characters, scenes, chapters (placeholders for now) |
| `src/data/` | Game data: tiles, maps, classes, abilities, battles |
| `src/core/` | The rules, as pure logic (tested with `node --test`) |
| `src/render/` | The 3D view (Three.js) |
| `src/ui/` | Menus, turn order, dialogue box |
| `src/main.js` | Joins it all together |
| `tests/` | Unit tests |
| `tools/` | Local server and smoke test |
| `vendor/` | Three.js (one file) |
| `docs/` | How we work: progress, decisions, guides |

## For the friend

Start with `docs/HOW-TO-ADD.md`. It shows where your characters, classes,
skills, maps, battles and story scenes go, in RPG Maker terms.

## Credits

- 3D: [Three.js](https://threejs.org) (MIT license, see
  `vendor/THREE-LICENSE.txt`).
- Everything else is made in code for this game.
