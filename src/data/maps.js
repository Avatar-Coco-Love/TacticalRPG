// § Maps. Each row is one line of tiles, y = 0 at the top (foe side).
// `heights`: one digit per tile (0-3). `types`: tile codes from tiles.js
// (g grass, d dirt, s stone, a sand, w water, r rock wall).

export const MAPS = {
  field: {
    id: 'field',
    name: 'Training Field (placeholder)',
    heights: [
      '00001100',
      '00012210',
      '00123321',
      '00012210',
      '00000100',
      '00000000',
      '01000000',
      '11000000',
    ],
    types: [
      'gggdgggg',
      'grggggdg',
      'ggdsssgg',
      'gggdssgg',
      'wwswdggg',
      'aaggdggg',
      'ggggdgrg',
      'ggggdggg',
    ],
  },
};
