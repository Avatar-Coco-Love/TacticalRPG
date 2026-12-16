// § Input: touch, mouse and keyboard → controller calls.
// Tap/click = select a tile; mouse hover = cursor; right-click = cancel;
// wheel/pinch = zoom. Keys: arrows (camera-relative), Enter/Space, Esc,
// Q/E rotate, +/- zoom, D danger zones, M sound on/off, S game speed,
// H how to play, 1-5 menu buttons. While the help card is open only H,
// Esc, M and S do anything.

import { pickAll, screenDirs } from '../render/scene.js';

export function bindInput(ctx) {
  const { view, canvas } = ctx;
  const pointers = new Map();
  let pinch = null;
  let down = null;

  // § Pointer
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom };
      down = null;
    } else if (pointers.size === 1 && e.button === 0) {
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      view.zoom = Math.min(2.6, Math.max(1, pinch.zoom * (d / pinch.d)));
      return;
    }
    if (e.pointerType === 'mouse' && !pointers.size) {
      const t = ctx.choose(pickAll(view, e.clientX, e.clientY));
      if (t) ctx.hover(t.x, t.y, true);
    }
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!down || e.type !== 'pointerup') { down = null; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 800;
    down = null;
    if (moved > 12 || !quick) return;
    const t = ctx.choose(pickAll(view, e.clientX, e.clientY));
    if (t) ctx.tap(t.x, t.y);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); ctx.cancel(); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    ctx.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
  }, { passive: false });

  // § Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    // M works everywhere, scenes and cards too, like the button.
    if (k === 'm' || k === 'M') { ctx.toggleSound(); return; }
    // S too: speed up a long scene or a foe's turn.
    if (k === 's' || k === 'S') { ctx.cycleSpeed(); return; }
    // H opens or closes the How to play card (D-024), anywhere.
    if (k === 'h' || k === 'H') { ctx.toggleHelp(); return; }
    if (ctx.help.isOpen()) {
      if (k === 'Escape') { e.preventDefault(); ctx.help.close(); }
      return; // the card keeps Enter/Space for its own Close button
    }
    if (ctx.dialogue.key(k)) { e.preventDefault(); return; }
    const arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (arrows[k]) {
      e.preventDefault();
      const { up: u, right: r } = screenDirs(view);
      const d = { up: u, down: [-u[0], -u[1]], right: r, left: [-r[0], -r[1]] }[arrows[k]];
      const c = ctx.cursor;
      const x = Math.max(0, Math.min(ctx.state.map.w - 1, c.x + d[0]));
      const y = Math.max(0, Math.min(ctx.state.map.h - 1, c.y + d[1]));
      ctx.hover(x, y, false);
    } else if (k === 'Enter' || k === ' ') {
      // Let a focused button handle its own Enter/Space.
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault();
      ctx.tap(ctx.cursor.x, ctx.cursor.y);
    } else if (k === 'Escape') {
      ctx.cancel();
    } else if (k === 'q' || k === 'Q') {
      ctx.rotate(-1);
    } else if (k === 'e' || k === 'E') {
      ctx.rotate(1);
    } else if (k === 'd' || k === 'D') {
      ctx.toggleDanger();
    } else if (k === '+' || k === '=') {
      ctx.zoom(1.25);
    } else if (k === '-' || k === '_') {
      ctx.zoom(1 / 1.25);
    } else if (/^[1-5]$/.test(k)) {
      ctx.hud.pressAction(Number(k) - 1);
    }
  });
}
