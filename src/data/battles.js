// § Battles. Heroes name a story character; foes name a class.
// Facing: 0 south (+y), 1 east, 2 north, 3 west. Heroes start at the bottom.

export const BATTLES = {
  'battle-1': {
    id: 'battle-1',
    name: 'Training Field (placeholder)',
    map: 'field',
    intro: 'intro-1',
    victory: 'victory-1',
    defeat: 'defeat-1',
    heroes: [
      { character: 'hero1', x: 3, y: 6, facing: 2 },
      { character: 'hero2', x: 2, y: 7, facing: 2 },
      { character: 'hero3', x: 4, y: 7, facing: 2 },
    ],
    foes: [
      { name: 'Bandit', cls: 'swordfighter', x: 4, y: 1, facing: 0 },
      { name: 'Bandit Archer', cls: 'archer', x: 6, y: 0, facing: 0 },
      { name: 'Brute', cls: 'brute', x: 2, y: 0, facing: 0 },
    ],
  },
  'battle-2': {
    id: 'battle-2',
    name: 'Ridge (placeholder)',
    map: 'ridge',
    intro: 'intro-2',
    victory: 'victory-2',
    defeat: 'defeat-2',
    heroes: [
      { character: 'hero1', x: 3, y: 7, facing: 2 },
      { character: 'hero2', x: 1, y: 8, facing: 2 },
      { character: 'hero3', x: 4, y: 8, facing: 2 },
    ],
    foes: [
      { name: 'Bandit', cls: 'swordfighter', x: 2, y: 2, facing: 0 },
      { name: 'Bandit Archer', cls: 'archer', x: 0, y: 1, facing: 0 },
      { name: 'Bandit Archer', cls: 'archer', x: 6, y: 0, facing: 0 },
    ],
  },
  'battle-3': {
    id: 'battle-3',
    name: 'River Ford (placeholder)',
    map: 'ford',
    intro: 'intro-3',
    victory: 'victory-3',
    defeat: 'defeat-3',
    heroes: [
      { character: 'hero1', x: 3, y: 6, facing: 2 },
      { character: 'hero2', x: 6, y: 7, facing: 2 },
      { character: 'hero3', x: 2, y: 8, facing: 2 },
    ],
    foes: [
      { name: 'Brute', cls: 'brute', x: 6, y: 3, facing: 0 },
      { name: 'Bandit Archer', cls: 'archer', x: 6, y: 0, facing: 0 },
      { name: 'Brute', cls: 'brute', x: 2, y: 0, facing: 0 },
    ],
  },
};
