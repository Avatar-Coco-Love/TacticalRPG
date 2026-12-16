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

Tip: open the file, find an entry that looks like what you want, copy it,
and change it. Each entry needs its own `id` (short, lowercase, no spaces).
Mind the commas between entries.

## Characters (Actors)

```js
{ id: 'hero1', name: 'Hero One', cls: 'swordsman',
  bio: 'Placeholder. A short line about who this is.' },
```

`cls` is the id of a class in `src/data/classes.js`.

## Classes

```js
swordsman: {
  name: 'Swordsman',
  hp: 30, atk: 9, def: 6, mag: 2,
  move: 4, jump: 2, speed: 6,
  abilities: ['strike'],
  look: { body: 0x3a5f9e, accent: 0xd9c27a, gear: 'sword' },
},
```

- `move`: how many tiles a unit walks. `jump`: how many height levels it
  can climb in one step. `speed`: who goes first each round.
- `abilities`: ids from `src/data/abilities.js`.
- `look`: colours (hex, like `0xRRGGBB`) and what it holds. The 3D model
  is built in code from these, so there are no picture files to make.

## Abilities (Skills)

```js
strike: {
  name: 'Strike', kind: 'damage', stat: 'atk', power: 1.0,
  range: [1, 1], description: 'A plain hit on a foe next to you.',
},
mend: {
  name: 'Mend', kind: 'heal', stat: 'mag', power: 2.0,
  range: [0, 3], description: 'Heals an ally up to 3 tiles away.',
},
```

- `kind`: `'damage'` or `'heal'`. `stat`: `'atk'` or `'mag'`.
- `range: [min, max]` in tiles. `[1, 1]` = next to you; `[2, 5]` = a bow.
- Damage is `stat × power − def ÷ 2`, then high ground, back and side
  attacks add more (the full rules are in `docs/TECH.md`).

## Maps

A map is two pictures made of text, one row per line. `heights` uses
digits 0 to 9 (how high each tile is). `types` uses one letter per tile:
`g` grass, `d` dirt, `s` stone, `a` sand, `w` water, `r` rock wall (the
list is in `src/data/tiles.js`). Water and rock can't be walked on. Both
pictures must be the same size.

```js
{ id: 'field', name: 'Training Field',
  heights: [
    '00011',
    '00122',
    '01223',
  ],
  types: [
    'ggggd',
    'ggwgd',
    'gggss',
  ] },
```

x counts columns from the left (starting at 0), y counts rows from the
top (starting at 0).

## Battles (Troops)

```js
{ id: 'first', name: 'The first battle', map: 'field',
  intro: 'first-intro', victory: 'first-win', defeat: 'first-lose',
  heroes: [
    { character: 'hero1', x: 0, y: 0, facing: 'east' },
  ],
  foes: [
    { name: 'Bandit', cls: 'swordsman', x: 4, y: 2, facing: 'west' },
  ] },
```

- `map`: a map id. `intro`, `victory`, `defeat`: scene ids from
  `story/scenes.js`.
- `facing`: `'north'`, `'east'`, `'south'` or `'west'`.
- Foes don't need a character entry: just a name and a class.

## Scenes (Show Text)

A scene is a list of lines, shown one at a time in the dialogue box:

```js
'first-intro': [
  { speaker: 'Hero One', text: 'Placeholder line. Your story goes here.' },
  { speaker: 'Bandit', text: 'Placeholder reply.' },
],
```

## Trying it out

```
npm start
```

Then open http://localhost:8080 and play. After you change a file, reload
the page. To check nothing broke:

```
npm test
```

If a test fails, it says which file and what is wrong (for example, a
battle that names a map that doesn't exist).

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
