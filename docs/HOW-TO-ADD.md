# How to add things (a guide for the friend)

Welcome! If you have made games in RPG Maker, you already know most of
this. In RPG Maker you fill in the Database and draw maps; here you fill in
a few small files. No coding needed for most things: you copy an entry,
change the words and numbers, save, and reload the page.

Your story is yours. Everything in `story/` is a **placeholder** until you
replace it (Hero One, Bandit, Training Field and so on).

## Where things go (RPG Maker → this game)

| RPG Maker | Here |
|---|---|
| Database > Actors | `story/characters.js` |
| Database > Classes | `src/data/classes.js` |
| Database > Skills | `src/data/abilities.js` |
| Maps (the map editor) | `src/data/maps.js` |
| Database > Troops, battle events | `src/data/battles.js` |
| Show Text events | `story/scenes.js` |
| The order of events in your story | `story/chapters.js` |
| Database > System > Sounds (SE) | `SOUNDS` in `src/audio/sfx.js` (made in code, no files) |
| The How to play card ("?" button) | `HELP` in `src/data/help.js` |

Tip: open the file, find an entry that looks like what you want, copy it,
and change it. Each file holds one big list (like `CLASSES = { ... }`);
every entry sits under a short name, and its `id` must be that same name
(short, lowercase, no spaces). Mind the commas between entries.

## Characters (Actors): `story/characters.js`

Add to `CHARACTERS`:

```js
  hero1: {
    id: 'hero1', name: 'Hero One', cls: 'swordfighter', placeholder: true,
    bio: 'PLACEHOLDER: a steady fighter who stands at the front.',
  },
```

- `cls`: the id of a class in `src/data/classes.js`.
- `placeholder: true` marks a stand-in; drop it once the character is real.

## Classes: `src/data/classes.js`

Add to `CLASSES`:

```js
  swordfighter: {
    id: 'swordfighter', name: 'Swordfighter',
    hp: 42, atk: 13, def: 9, mag: 2, move: 4, jump: 2, speed: 6,
    abilities: ['strike'],
    look: { body: 0x3f6fb5, accent: 0xd8d8e0, gear: 'sword' },
  },
```

- `move`: how many tiles a unit walks. `jump`: how many height levels it
  can climb in one step. `speed`: who goes first each round.
- `abilities`: ids from `src/data/abilities.js`.
- `look`: colours (hex, like `0xRRGGBB`) and what it holds: `'sword'`,
  `'bow'`, `'staff'` or `'club'`. The 3D model is built in code from
  these, so there are no picture files to make.

## Abilities (Skills): `src/data/abilities.js`

Add to `ABILITIES`:

```js
  strike: {
    id: 'strike', name: 'Strike', kind: 'damage', stat: 'atk', power: 1.0, range: [1, 1],
    description: 'A close attack with the weapon in hand.',
  },
  mend: {
    id: 'mend', name: 'Mend', kind: 'heal', stat: 'mag', power: 1.0, range: [0, 3],
    description: 'Restores health to yourself or a nearby ally.',
  },
```

- `kind`: `'damage'` (hits foes) or `'heal'` (helps your own side, you
  included). `stat`: `'atk'` or `'mag'`.
- `range: [min, max]` in steps. `[1, 1]` = next to you; `[0, 3]` includes
  yourself; `shoot` is `[2, 4]`, so archers can't hit someone right next
  to them (D-015).
- Damage is `stat × power − def ÷ 2`, then high ground, back and side
  attacks add more (the full rules are in `docs/TECH.md`).

## Maps: `src/data/maps.js`

A map is two pictures made of text, one row per line. `heights` uses
digits 0 to 9 (how high each tile is). `types` uses one letter per tile:
`g` grass, `d` dirt, `s` stone, `a` sand, `w` water, `r` rock wall (the
list is in `src/data/tiles.js`). Water and rock can't be walked on. Every
row must be the same width, and both pictures the same size. Add to `MAPS`:

```js
  field: {
    id: 'field',
    name: 'Training Field (placeholder)',
    heights: [
      '00001100',
      '00012210',
      // ... one row per line, 8 rows in all
    ],
    types: [
      'gggdgggg',
      'grggggdg',
      // ... the same number of rows
    ],
  },
```

x counts columns from the left (starting at 0), y counts rows from the
top (starting at 0). Row 0 is the foe side; heroes start at the bottom.

## Battles (Troops): `src/data/battles.js`

Add to `BATTLES` (ids with a dash need quotes):

```js
  'battle-1': {
    id: 'battle-1',
    name: 'Training Field (placeholder)',
    map: 'field',
    intro: 'intro-1',
    victory: 'victory-1',
    defeat: 'defeat-1',
    heroes: [
      { character: 'hero1', x: 3, y: 6, facing: 2 },
    ],
    foes: [
      { name: 'Bandit', cls: 'swordfighter', x: 4, y: 1, facing: 0 },
    ],
  },
```

- `map`: a map id. `intro`, `victory`, `defeat`: scene ids from
  `story/scenes.js`.
- `facing` is a number: `0` south (down the map, +y), `1` east, `2` north
  (up), `3` west. Leave it out and heroes face north, foes south.
- Heroes name a `character`; foes don't need one, just a `name` and a
  `cls`. Every unit needs its own walkable tile.

## Scenes (Show Text): `story/scenes.js`

Add to `SCENES`. A scene is a list of lines, shown one at a time in the
dialogue box:

```js
  'intro-1': [
    { speaker: 'Hero One', text: '(placeholder) Bandits ahead, on the training field.' },
    { speaker: 'Hero Two', text: '(placeholder) I will take the high ground if I can.' },
  ],
```

`speaker` is the name shown in the box. Lines spoken by a character still
marked `placeholder: true` keep `(placeholder)` in the text; once your
character is real, write whatever you like.

## Chapters (the order of play): `story/chapters.js`

A chapter is a list of steps played one after another: a `scene` shows a
scene, a `battle` plays a battle (with its own intro, victory and defeat
scenes). Lose a battle and you try it again. Chapters play in the order
they are written in `CHAPTERS`:

```js
  'chapter-1': {
    id: 'chapter-1',
    title: 'Chapter 1 (placeholder)',
    steps: [
      { scene: 'chapter-1-start' },
      { battle: 'battle-1' },
      { battle: 'battle-2' },
      { scene: 'chapter-1-end' },
    ],
  },
```

To jump straight to a battle while testing, add `?battle=battle-2` to the
address.

The game saves which step a player has reached (by chapter id and step
number). If you rename a chapter or shorten its steps, an old save that no
longer fits is simply ignored and the player starts over.

## Trying it out

```
npm start
```

Then open http://localhost:8080 and play. After you change a file, reload
the page. To check nothing broke:

```
npm test
```

If a test fails, it says which file and which id is wrong (for example,
a battle that names a map that doesn't exist, a class with a misspelled
ability, a map row that is too short, or two units on the same tile).

## Working with Claude Code

You can also just ask. Open the repo folder in Claude Code and say
**"continue"**, or describe what you want in your own words ("add my
character Mira, a healer", "make a map with a river and a bridge").
Claude reads `CLAUDE.md` first, which tells it how this project works:
your story is yours, and Claude never makes up story, names or world on
its own. For everything else (look, numbers, code) it picks, builds, and
tells you what it picked so you can change anything with one line.

Handy files to know:
- `docs/PROGRESS.md`: where things stand and what's next.
- `docs/OPEN-QUESTIONS.md`: things waiting for your choice.
- `docs/GLOSSARY.md`: the words used, and which names are placeholders.
