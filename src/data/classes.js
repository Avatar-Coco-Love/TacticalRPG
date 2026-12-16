// § Classes. Units copy these stats when a battle starts.
// `look` is for the 3D view only: colours and the item the figure holds.

export const CLASSES = {
  swordfighter: {
    id: 'swordfighter', name: 'Swordfighter',
    hp: 42, atk: 13, def: 9, mag: 2, move: 4, jump: 2, speed: 6,
    abilities: ['strike'],
    look: { body: 0x3f6fb5, accent: 0xd8d8e0, gear: 'sword' },
  },
  archer: {
    id: 'archer', name: 'Archer',
    hp: 30, atk: 12, def: 5, mag: 3, move: 4, jump: 1, speed: 7,
    abilities: ['shoot'],
    look: { body: 0x3e8a4a, accent: 0xa0703c, gear: 'bow' },
  },
  healer: {
    id: 'healer', name: 'Healer',
    hp: 30, atk: 5, def: 5, mag: 12, move: 4, jump: 1, speed: 5,
    abilities: ['mend', 'spark'],
    look: { body: 0xe8e2d0, accent: 0xc9a23a, gear: 'staff' },
  },
  brute: {
    id: 'brute', name: 'Brute',
    hp: 46, atk: 15, def: 6, mag: 1, move: 3, jump: 1, speed: 3,
    abilities: ['strike'],
    look: { body: 0x8a4a3a, accent: 0x4a3a2a, gear: 'club' },
  },
};
