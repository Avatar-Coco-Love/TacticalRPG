// § Sound effects (D-021): short sounds made in code with WebAudio,
// from oscillators and noise with envelopes. No sound files (D-001), no
// music. Browsers need a user gesture before audio, so the AudioContext is
// made (or resumed) on the first pointer or key input. Anything missing or
// throwing (old browser, sandboxed frame) just means silence.
// Reads events and plays sounds; never touches rules.

import { readMuted, writeMuted } from './cues.js';
import { makeRng, next } from '../core/rng.js';

const VOLUME = 0.22; // master gain: modest
const MIN_GAP = 0.04; // the same sound at most once per 40 ms

// § Recipes: each is a list of voices. Tone: { f, to, dur, type, vol, at }.
// Noise: { noise: true, dur, filter, f, to, q, vol, at }. Times in seconds.

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;

const SOUNDS = {
  tap: [{ f: 880, dur: 0.05, type: 'triangle', vol: 0.35 }],
  select: [{ f: 520, to: 780, dur: 0.07, type: 'triangle', vol: 0.35 }],
  step: [
    { noise: true, dur: 0.05, filter: 'lowpass', f: 700, vol: 0.45 },
    { f: 140, to: 90, dur: 0.05, type: 'sine', vol: 0.3 },
  ],
  hit: [
    { noise: true, dur: 0.14, filter: 'bandpass', f: 1400, to: 500, q: 0.8, vol: 0.9 },
    { f: 190, to: 80, dur: 0.14, type: 'square', vol: 0.25 },
  ],
  hitHard: [
    { noise: true, dur: 0.2, filter: 'bandpass', f: 1100, to: 300, q: 0.7, vol: 1 },
    { f: 150, to: 55, dur: 0.2, type: 'square', vol: 0.35 },
    { f: 900, to: 600, dur: 0.06, type: 'triangle', vol: 0.2 },
  ],
  shot: [
    { noise: true, dur: 0.16, filter: 'bandpass', f: 900, to: 3200, q: 2, vol: 0.6 },
    { f: 1200, to: 700, dur: 0.08, type: 'triangle', vol: 0.15 },
  ],
  zap: [
    { f: 500, to: 1400, dur: 0.22, type: 'sine', vol: 0.35 },
    { f: 750, to: 2100, dur: 0.22, type: 'triangle', vol: 0.12 },
  ],
  heal: [
    { f: C5, dur: 0.16, type: 'sine', vol: 0.35 },
    { f: E5, dur: 0.16, type: 'sine', vol: 0.35, at: 0.07 },
    { f: G5, dur: 0.24, type: 'sine', vol: 0.35, at: 0.14 },
  ],
  down: [
    { f: 320, to: 60, dur: 0.55, type: 'sawtooth', vol: 0.18 },
    { noise: true, dur: 0.3, filter: 'lowpass', f: 400, to: 120, vol: 0.5, at: 0.2 },
  ],
  turnHero: [
    { f: 880, dur: 0.07, type: 'sine', vol: 0.3 },
    { f: 1320, dur: 0.09, type: 'sine', vol: 0.3, at: 0.07 },
  ],
  turnFoe: [
    { f: 330, dur: 0.08, type: 'triangle', vol: 0.35 },
    { f: 247, dur: 0.1, type: 'triangle', vol: 0.35, at: 0.08 },
  ],
  victory: [
    { f: C5, dur: 0.14, type: 'triangle', vol: 0.4 },
    { f: E5, dur: 0.14, type: 'triangle', vol: 0.4, at: 0.13 },
    { f: G5, dur: 0.14, type: 'triangle', vol: 0.4, at: 0.26 },
    { f: C6, dur: 0.6, type: 'triangle', vol: 0.4, at: 0.39 },
    { f: G5, dur: 0.6, type: 'sine', vol: 0.2, at: 0.39 },
  ],
  defeat: [
    { f: 392, dur: 0.3, type: 'triangle', vol: 0.4 },
    { f: 311.1, dur: 0.3, type: 'triangle', vol: 0.4, at: 0.28 },
    { f: 261.6, to: 196, dur: 0.8, type: 'triangle', vol: 0.4, at: 0.56 },
  ],
};

export const SOUND_NAMES = Object.keys(SOUNDS);

// § Engine

export function createSfx(storage) {
  let ac = null;
  let out = null;
  let noiseBuf = null;
  let broken = false;
  let muted = readMuted(storage);
  let played = 0;
  const last = new Map();

  function unlock() {
    if (broken || muted) return;
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { broken = true; return; }
        ac = new AC();
        out = ac.createGain();
        out.gain.value = VOLUME;
        out.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.6), ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        // Noise only colours a sound; it still uses the seeded rng (CLAUDE.md).
        const rng = makeRng(0x5eed);
        for (let i = 0; i < d.length; i++) d[i] = next(rng) * 2 - 1;
      }
      if (ac.state === 'suspended') {
        const p = ac.resume();
        if (p && p.catch) p.catch(() => {});
      }
    } catch {
      broken = true;
      ac = null;
    }
  }

  // An envelope: quick attack, exponential fade to silence.
  function env(t0, dur, vol) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.01, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(out);
    return g;
  }

  function voice(v, now) {
    const t0 = now + (v.at || 0);
    const g = env(t0, v.dur, v.vol);
    let src;
    if (v.noise) {
      src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = v.filter || 'lowpass';
      f.frequency.setValueAtTime(v.f, t0);
      if (v.to) f.frequency.exponentialRampToValueAtTime(v.to, t0 + v.dur);
      if (v.q) f.Q.value = v.q;
      src.connect(f);
      f.connect(g);
    } else {
      src = ac.createOscillator();
      src.type = v.type || 'sine';
      src.frequency.setValueAtTime(v.f, t0);
      if (v.to) src.frequency.exponentialRampToValueAtTime(v.to, t0 + v.dur);
      src.connect(g);
    }
    src.start(t0);
    src.stop(t0 + v.dur + 0.02);
  }

  function play(name) {
    if (muted || broken || !ac || ac.state !== 'running' || !name) return;
    const recipe = SOUNDS[name];
    if (!recipe) return;
    try {
      const now = ac.currentTime;
      if (now - (last.get(name) ?? -1) < MIN_GAP) return;
      last.set(name, now);
      for (const v of recipe) voice(v, now);
      played++;
    } catch {
      // A sound failing never stops the game.
    }
  }

  function setMuted(on) {
    muted = on;
    writeMuted(storage, on);
    if (!on) unlock(); // the toggle press is itself a user gesture
  }

  // § First gesture: make or resume the AudioContext on any input.
  try {
    for (const type of ['pointerdown', 'keydown', 'touchend']) {
      window.addEventListener(type, unlock, { capture: true, passive: true });
    }
  } catch {
    broken = true;
  }

  return {
    play,
    setMuted,
    get muted() { return muted; },
    // For tests: what the engine is doing.
    info: () => ({ muted, broken, state: ac ? ac.state : 'none', played }),
  };
}
