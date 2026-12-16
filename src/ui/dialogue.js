// § Dialogue box for scenes: speaker name + text. Tap, Enter or Space to
// advance; Skip (or Esc) ends the scene. `auto` advances by itself.

import { wait } from '../render/anim.js';

export function createDialogue(root) {
  const box = document.createElement('div');
  box.className = 'dialogue hidden';
  box.setAttribute('role', 'dialog');
  box.innerHTML = '<div class="d-speaker"></div><div class="d-text"></div>'
    + '<div class="d-next" aria-hidden="true">▼</div>'
    + '<button class="btn d-skip" type="button">Skip</button>';
  root.appendChild(box);
  const speaker = box.querySelector('.d-speaker');
  const text = box.querySelector('.d-text');
  const skip = box.querySelector('.d-skip');
  let state = null; // { lines, i, resolve }

  function show() {
    const line = state.lines[state.i];
    speaker.textContent = line.speaker || '';
    text.textContent = line.text;
  }

  function close() {
    if (!state) return;
    const { resolve } = state;
    state = null;
    box.classList.add('hidden');
    resolve();
  }

  function advance() {
    if (!state) return;
    state.i++;
    if (state.i >= state.lines.length) close();
    else show();
  }

  box.addEventListener('click', (e) => { e.stopPropagation(); advance(); });
  skip.addEventListener('click', (e) => { e.stopPropagation(); close(); });

  return {
    get active() { return !!state; },
    // Handles a key while a scene is open; true if used.
    key(k) {
      if (!state) return false;
      if (k === 'Enter' || k === ' ') advance();
      else if (k === 'Escape') close();
      return true;
    },
    play(lines, { auto = false } = {}) {
      if (!lines || !lines.length) return Promise.resolve();
      return new Promise((resolve) => {
        state = { lines, i: 0, resolve };
        box.classList.remove('hidden');
        show();
        if (auto) {
          (async () => {
            const me = state;
            while (state === me) { await wait(0.6); if (state === me) advance(); }
          })();
        }
      });
    },
    close,
  };
}
