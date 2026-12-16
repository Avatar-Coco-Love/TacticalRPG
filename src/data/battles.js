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
};
