// § How to play card (D-024): a modal card over the game. Opened by the
// "?" button, key H, or once by itself on a first visit. Closes with the
// Close button, Esc, H again, or a tap outside the card. It pauses no
// rules; it only sits on top. The words live in src/data/help.js.

export function createHelp(root, text) {
  const el = (tag, cls, parent, t) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (t != null) e.textContent = t;
    if (parent) parent.appendChild(e);
    return e;
  };

  // § Build
  const wrap = el('div', 'help hidden', root);
  const card = el('div', 'help-card', wrap);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'help-title');
  el('h2', 'help-title', card, text.title).id = 'help-title';
  const body = el('div', 'help-body', card);
  for (const sec of text.sections) {
    el('h3', '', body, sec.heading);
    const ul = el('ul', '', body);
    for (const line of sec.items) el('li', '', ul, line);
  }
  const close = el('button', 'btn primary help-close', card, text.close);
  close.type = 'button';

  // § Open and close
  let before = null;
  const api = {
    isOpen: () => !wrap.classList.contains('hidden'),
    open() {
      if (api.isOpen()) return;
      before = document.activeElement;
      wrap.classList.remove('hidden');
      body.scrollTop = 0;
      close.focus();
    },
    close() {
      if (!api.isOpen()) return;
      wrap.classList.add('hidden');
      if (before && before.isConnected && before.focus) before.focus();
      else if (document.activeElement === close) close.blur();
      before = null;
    },
    toggle() { if (api.isOpen()) api.close(); else api.open(); },
  };
  close.addEventListener('click', (e) => { e.stopPropagation(); api.close(); });
  // A tap on the dim backdrop (not on the card) closes it.
  wrap.addEventListener('click', (e) => { if (e.target === wrap) api.close(); });
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  return api;
}
