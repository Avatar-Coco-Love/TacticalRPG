// § Sound cues (D-021): which sound goes with which battle event, and the
// mute setting. Pure: no DOM, no WebAudio, so `node --test` runs it. The
// synth that plays the cues is src/audio/sfx.js.

import { ABILITIES } from '../data/abilities.js';

// § Mute setting: its own localStorage key, apart from the save slot.

export const SOUND_KEY = 'tacticalrpg.sound.v1';

// True when the stored setting is "off". Never throws (blocked storage = on).
export function readMuted(storage) {
  try {
    return !!storage && storage.getItem(SOUND_KEY) === 'off';
  } catch {
    return false;
  }
}

export function writeMuted(storage, muted) {
  try {
    if (storage) storage.setItem(SOUND_KEY, muted ? 'off' : 'on');
  } catch {
    // Storage blocked or full: the setting just isn't kept.
  }
}

// § Event → sounds. Mirrors how src/play/events.js animates an ability:
// heals sparkle, melee (max range 1) lunges, the rest fire an arrow or orb.

export function abilityCues(ev) {
  const ab = ABILITIES[ev.abilityId];
  if (!ab) return { launch: null, impact: null, ko: null };
  let launch = null;
  if (ab.kind !== 'heal' && ab.range[1] !== 1) launch = ev.abilityId === 'shoot' ? 'shot' : 'zap';
  let impact = 'hit';
  if (ab.kind === 'heal') impact = 'heal';
  else if (ev.angle === 'back') impact = 'hitHard';
  return { launch, impact, ko: ev.ko ? 'down' : null };
}

export const turnCue = (team) => (team === 'hero' ? 'turnHero' : 'turnFoe');
export const outcomeCue = (outcome) => (outcome === 'win' ? 'victory' : outcome === 'lose' ? 'defeat' : null);
