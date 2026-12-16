// § Chapters. This folder belongs to the owner's story.
// A chapter is a list of steps played in order: { scene: id } shows a scene
// from story/scenes.js; { battle: id } plays a battle from src/data/battles.js
// (with its own intro, victory and defeat scenes). Lose a battle and you try
// it again; win and the next step starts. Chapters play in the order below.
// Every title here is a PLACEHOLDER, to be replaced by the owner.

export const CHAPTERS = {
  'chapter-1': {
    id: 'chapter-1',
    title: 'Chapter 1 (placeholder)',
    steps: [
      { scene: 'chapter-1-start' },
      { battle: 'battle-1' },
      { battle: 'battle-2' },
      { battle: 'battle-3' },
      { scene: 'chapter-1-end' },
    ],
  },
};
