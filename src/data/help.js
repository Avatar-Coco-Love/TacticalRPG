// § How to play (D-024): the text of the help card, opened with the "?"
// button or key H. Edit the words here; src/ui/help.js only lays them out.
// Each section has a heading and a list of short lines. Keep it true to
// the rules (docs/TECH.md "Rules").

export const HELP = {
  title: 'How to play',
  sections: [
    {
      heading: 'Goal',
      items: [
        'Win a battle by defeating every foe. You lose if all your heroes fall; then you can try that battle again.',
      ],
    },
    {
      heading: 'Your turn',
      items: [
        'The strip at the top shows who acts next. The fastest go first.',
        'Each hero can move once and act once, in either order. Or tap Wait to skip.',
        'Move: tap Move, then a blue tile. Changed your mind? Undo move works until you act.',
        'Act: tap an action (like Strike or Shoot), then a foe in range.',
      ],
    },
    {
      heading: 'Height and facing',
      items: [
        'Hit from higher ground for more damage, from lower ground for less.',
        'Hit a foe from the side for more damage, and from behind for the most.',
        'Units turn to face where they moved and whom they act on.',
      ],
    },
    {
      heading: 'Danger zones',
      items: [
        'Tap a foe to see where it can reach this turn.',
        'The Danger button (key D) shows where all foes can reach.',
      ],
    },
    {
      heading: 'Camera',
      items: [
        'Turn the view with ↺ and ↻ (keys Q and E).',
        'Zoom with + and − (keys + and -), a pinch or the mouse wheel.',
        'Keyboard: arrow keys move the cursor, Enter selects, Esc goes back, 1 to 5 press the menu buttons.',
      ],
    },
    {
      heading: 'Sound and speed',
      items: [
        'The Sound button (key M) turns sound on or off.',
        'The Speed button (key S) plays the game at 1×, 2× or 4×.',
      ],
    },
    {
      heading: 'Saving',
      items: [
        'The game saves by itself after each scene and each battle, never in the middle of a battle.',
        'Next time, choose Continue to pick up where you left off.',
      ],
    },
  ],
  close: 'Close',
};
