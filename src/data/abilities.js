// § Abilities. `kind` is 'damage' or 'heal'. `stat` is the user's stat the
// amount comes from. `range` is [min, max] in steps (Manhattan).
// Damage targets the other team; heal targets the user's team, self included.

export const ABILITIES = {
  strike: {
    id: 'strike', name: 'Strike', kind: 'damage', stat: 'atk', power: 1.0, range: [1, 1],
    description: 'A close attack with the weapon in hand.',
  },
  shoot: {
    id: 'shoot', name: 'Shoot', kind: 'damage', stat: 'atk', power: 0.9, range: [2, 4],
    description: 'A ranged shot; cannot hit someone right next to you.',
  },
  mend: {
    id: 'mend', name: 'Mend', kind: 'heal', stat: 'mag', power: 1.0, range: [0, 3],
    description: 'Restores health to yourself or a nearby ally.',
  },
  spark: {
    id: 'spark', name: 'Spark', kind: 'damage', stat: 'mag', power: 0.8, range: [1, 3],
    description: 'A small burst of magic at a nearby foe.',
  },
};
