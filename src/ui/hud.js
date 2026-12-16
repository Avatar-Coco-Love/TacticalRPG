// § HUD: the HTML overlay over the 3D view. Turn order strip, unit panel,
// action buttons, preview line, camera buttons, banners and end screen.
// Pure DOM; the controller (src/main.js) decides what to show.

import { wait } from '../render/anim.js';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};

// § Build

export function createHud(root) {
  root.textContent = '';
  const top = el('div', 'topbar', root);
  const order = el('div', 'order', top);
  order.setAttribute('aria-label', 'Turn order');
  const cam = el('div', 'cam', root);
  const corner = el('div', 'corner', root);
  const bottom = el('div', 'bottom', root);
  const panel = el('div', 'panel hidden', bottom);
  const side = el('div', 'side', bottom);
  const preview = el('div', 'preview hidden', side);
  const actions = el('div', 'actions', side);
  const banner = el('div', 'banner hidden', root);
  const end = el('div', 'end hidden', root);

  const hud = { root, order, panel, preview, actions, banner, end, cam, corner, bottom, top };
  let current = [];
  // Called on every button press (mouse, touch or keys 1-5): the tap sound.
  hud.onPress = () => {};
  root.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('button')) hud.onPress();
  }, true);

  // § Camera buttons
  hud.setCamera = (handlers) => {
    cam.textContent = '';
    for (const [label, title, fn] of handlers) {
      const b = el('button', 'btn cam-btn', cam, label);
      b.title = title;
      b.setAttribute('aria-label', title);
      b.addEventListener('click', fn);
    }
  };

  // § Danger toggle (D-020): a labelled button after the camera ones.
  let dangerBtn = null;
  hud.setDangerButton = (fn) => {
    dangerBtn = el('button', 'btn cam-btn danger-btn', cam, 'Danger');
    dangerBtn.title = 'Show where foes can reach (D)';
    dangerBtn.setAttribute('aria-pressed', 'false');
    dangerBtn.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  };
  hud.setDanger = (on) => {
    if (!dangerBtn) return;
    dangerBtn.classList.toggle('on', on);
    dangerBtn.setAttribute('aria-pressed', String(on));
  };

  // § Sound toggle (D-021): says "Sound on" or "Sound off".
  let soundBtn = null;
  hud.setSoundButton = (fn) => {
    soundBtn = el('button', 'btn cam-btn sound-btn', cam, 'Sound on');
    soundBtn.title = 'Sound on or off (M)';
    soundBtn.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  };
  hud.setSound = (on) => {
    if (!soundBtn) return;
    soundBtn.textContent = on ? 'Sound on' : 'Sound off';
    soundBtn.classList.toggle('off', !on);
    soundBtn.setAttribute('aria-pressed', String(on));
  };

  // § Speed button (D-023): says "Speed 1×", "Speed 2×" or "Speed 4×".
  let speedBtn = null;
  hud.setSpeedButton = (fn) => {
    speedBtn = el('button', 'btn cam-btn speed-btn', cam, 'Speed 1×');
    speedBtn.title = 'Game speed (S)';
    speedBtn.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  };
  hud.setSpeed = (label) => {
    if (speedBtn) speedBtn.textContent = label;
  };

  // § Help button (D-024): "?" opens the How to play card.
  hud.setHelpButton = (fn) => {
    const b = el('button', 'btn cam-btn help-btn', cam, '?');
    b.title = 'How to play (H)';
    b.setAttribute('aria-label', 'How to play');
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  };

  hud.setCorner = (text) => { corner.textContent = text; };

  // § Turn order: [{ id, name, team, current, round }]
  hud.setOrder = (list) => {
    order.textContent = '';
    for (const it of list) {
      if (it.round) { el('div', 'chip-round', order, `R${it.round}`); continue; }
      const c = el('div', `chip ${it.team}${it.current ? ' current' : ''}`, order);
      el('b', '', c, it.name.split(' ').map((w) => w[0]).join('').slice(0, 2));
      el('span', '', c, it.name);
      c.title = it.name;
    }
  };

  // § Unit panel
  hud.showUnit = (u, clsName, note) => {
    if (!u) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    panel.className = `panel ${u.team}`;
    panel.innerHTML = '';
    const head = el('div', 'p-head', panel);
    el('b', 'p-name', head, u.name);
    el('span', 'p-cls', head, `${clsName}${note ? ` · ${note}` : ''}`);
    const hp = el('div', 'p-hp', panel);
    const bar = el('div', 'p-bar', hp);
    el('i', '', bar).style.width = `${(u.hp / u.maxHp) * 100}%`;
    el('span', 'p-hpnum', hp, `HP ${u.hp}/${u.maxHp}`);
    el('div', 'p-stats', panel,
      `ATK ${u.atk} · DEF ${u.def} · MAG ${u.mag} · MOV ${u.move} · JMP ${u.jump}`);
  };

  // § Actions: [{ label, sub, onClick, disabled, primary }]
  hud.setActions = (list) => {
    actions.textContent = '';
    current = list;
    list.forEach((a, i) => {
      const b = el('button', `btn act${a.primary ? ' primary' : ''}${a.ghost ? ' ghost' : ''}`, actions);
      b.dataset.action = a.id || a.label.toLowerCase();
      el('span', 'k', b, String(i + 1));
      el('span', 'l', b, a.label);
      if (a.sub) el('span', 's', b, a.sub);
      b.disabled = !!a.disabled;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) a.onClick(); });
    });
  };
  hud.pressAction = (i) => {
    const a = current[i];
    if (a && !a.disabled) { hud.onPress(); a.onClick(); }
  };

  hud.setPreview = (text, kind = '') => {
    preview.className = `preview ${kind}${text ? '' : ' hidden'}`;
    preview.textContent = text || '';
  };

  // § Banner: shows for `sec` seconds (scaled by game speed).
  let bannerToken = 0;
  hud.banner = async (text, sub = '', sec = 1.1, cls = '') => {
    const me = ++bannerToken;
    banner.className = `banner ${cls}`;
    banner.innerHTML = '';
    el('div', 'b-main', banner, text);
    if (sub) el('div', 'b-sub', banner, sub);
    await wait(sec);
    if (me === bannerToken) banner.classList.add('hidden');
  };

  // § End screen
  // A card with a title, a line and one button (class "again" for tests).
  hud.showEnd = (title, sub, label, onClick, kind = '') => {
    end.className = `end ${kind}`;
    end.innerHTML = '';
    const card = el('div', 'end-card', end);
    el('div', 'end-title', card, title);
    el('div', 'end-sub', card, sub);
    const b = el('button', 'btn primary again', card, label);
    b.addEventListener('click', () => { hud.hideEnd(); onClick(); }, { once: true });
    b.focus();
    return b;
  };
  hud.hideEnd = () => { end.className = 'end hidden'; };
  // The same card with several buttons: [[label, cls, onClick], ...]. The
  // first is the main one. Returns the buttons.
  hud.showChoice = (title, sub, choices, kind = '') => {
    end.className = `end ${kind}`;
    end.innerHTML = '';
    const card = el('div', 'end-card', end);
    el('div', 'end-title', card, title);
    el('div', 'end-sub', card, sub);
    const row = el('div', 'end-row', card);
    const bs = choices.map(([label, cls, fn], i) => {
      const b = el('button', `btn ${i === 0 ? 'primary ' : ''}${cls}`, row, label);
      b.addEventListener('click', () => { hud.hideEnd(); fn(); }, { once: true });
      return b;
    });
    if (bs[0]) bs[0].focus();
    return bs;
  };

  // Space the HUD takes at the edges, so the map can fit between.
  hud.insets = () => {
    const H = window.innerHeight;
    const W = window.innerWidth;
    const t = top.getBoundingClientRect();
    const c = cam.getBoundingClientRect();
    if (W > H && H <= 500) {
      // Short landscape: panel + camera on the left, actions on the right.
      const p = panel.getBoundingClientRect();
      const a = side.getBoundingClientRect();
      return {
        top: t.bottom, bottom: 8,
        left: Math.max(p.width ? p.right : 0, c.right) + 6,
        right: (a.width ? W - a.left : 0) + 6,
      };
    }
    const b = bottom.getBoundingClientRect();
    const landscape = W > H;
    return {
      top: t.bottom + (landscape ? 4 : c.height + 12),
      bottom: b.height ? H - b.top + 6 : 8,
      left: 8,
      right: landscape ? c.width + 16 : 8,
    };
  };
  return hud;
}
