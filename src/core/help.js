// § First-visit help (D-024): the "How to play" card opens by itself once,
// at the first hero turn. Pure: storage is passed in, so `node --test`
// runs it. Test URLs (?auto=1, ?fast=1, ?battle=) never open it.

export const HELP_KEY = 'tacticalrpg.help.v1';

// True once the card was shown (or storage can't be read: then never nag).
export function helpSeen(storage) {
  try {
    return !storage || storage.getItem(HELP_KEY) === 'seen';
  } catch {
    return true;
  }
}

export function markHelpSeen(storage) {
  try {
    if (storage) storage.setItem(HELP_KEY, 'seen');
  } catch {
    // Storage blocked or full: the card may show again next visit.
  }
}

// Should the card open by itself now? `flags`: { auto, fast, battle }.
export function shouldAutoHelp(storage, flags = {}) {
  if (flags.auto || flags.fast || flags.battle) return false;
  return !helpSeen(storage);
}
