// § Tile types. `code` is the letter used in the map rows (src/data/maps.js).
// Colours are for the 3D view: top of the tile and its sides.

export const TILE_TYPES = {
  grass: { code: 'g', name: 'Grass', walkable: true, top: 0x6fa84a, side: 0x6b4f32 },
  dirt: { code: 'd', name: 'Dirt', walkable: true, top: 0xa07a4f, side: 0x6b4f32 },
  stone: { code: 's', name: 'Stone', walkable: true, top: 0x9a9a92, side: 0x6e6e68 },
  sand: { code: 'a', name: 'Sand', walkable: true, top: 0xd8c48a, side: 0x9c8657 },
  water: { code: 'w', name: 'Water', walkable: false, top: 0x3d7fc4, side: 0x2c5a8a },
  rock: { code: 'r', name: 'Rock wall', walkable: false, top: 0x7a746c, side: 0x57524c },
};
