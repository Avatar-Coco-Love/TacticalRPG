// § Smoke test: serves the repo, opens headless Chromium, and checks that
// the game boots, draws, plays the whole chapter (?auto=1) and that a phone can
// tap through a hero move, see foe danger zones, that a save offers Continue after a reload,
// that the sound toggle works and is kept, that the speed button cycles and is kept,
// that the How to play card opens, closes and fits a phone, then that the packed single-file playtest
// (tools/playtest.js) runs the same from file:// under an inline-only CSP.
// `npm run smoke`. Prints one line per check.
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { help } = require('./smoke-help.cjs');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(require('node:os').tmpdir(), 'trpg-shots');
const SAVE_KEY = 'tacticalrpg.save.v1'; // src/core/save.js
const SOUND_KEY = 'tacticalrpg.sound.v1'; // src/audio/cues.js
const SPEED_KEY = 'tacticalrpg.speed.v1'; // src/core/speed.js
const HELP_KEY = 'tacticalrpg.help.v1'; // src/core/help.js
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

// § Tiny static server on a free port

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// § Checks

let failed = 0;
function check(ok, name, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
}

function watchErrors(page, label) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`));
  return errors;
}

// Skips scenes (tapping Skip) until the hero menu is up. A first visit
// opens the How to play card there (D-024); it is closed unless keepHelp.
async function skipToMenu(page, keepHelp = false) {
  for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => window.TRPG && window.TRPG.mode === 'menu')) {
      if (!keepHelp && await page.evaluate(() => window.TRPG.help())) await page.tap('.help-close');
      return;
    }
    const skip = await page.$('.dialogue:not(.hidden) .d-skip');
    if (skip) await skip.tap().catch(() => {});
    await page.waitForTimeout(150);
  }
  throw new Error('hero menu never came up');
}

async function desktop(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errors = watchErrors(page, 'desktop');
  await page.goto(`${base}/?auto=1&fast=1&seed=7`);
  await page.waitForFunction(() => window.TRPG && window.TRPG.state, null, { timeout: 15000 });
  check(true, 'desktop: game booted', `v${await page.evaluate(() => window.TRPG.version)}`);
  await page.mouse.click(4, 400); // a user gesture: sound starts (D-021)
  await page.waitForFunction(() => window.TRPG.state.round >= 2 && window.TRPG.mode === 'busy', null, { timeout: 15000 });
  const px = await page.evaluate(() => window.TRPG.pixels());
  const distinct = new Set(px.filter((p) => p[3] > 0).map((p) => p.slice(0, 3).join(','))).size;
  check(distinct >= 4, 'desktop: WebGL canvas is drawn', `${distinct} distinct colours in 81 samples`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/desktop-battle.png` });
  await page.waitForSelector('body[data-outcome]', { timeout: 120000 });
  const outcome = await page.evaluate(() => window.TRPG.results[0] && window.TRPG.results[0].outcome);
  check(outcome === 'win' || outcome === 'lose', 'desktop: first auto battle finished', outcome);
  await page.waitForSelector('.end:not(.hidden) .again', { timeout: 20000 });
  check(true, 'desktop: card after the battle', await page.$eval('.end .again', (b) => b.textContent));
  await page.screenshot({ path: `${SHOTS}/end-screen.png` });
  // ?auto=1 presses the cards itself, retrying lost battles, to the chapter's end.
  await page.waitForSelector('body[data-chapter="done"]', { timeout: 600000 });
  const results = await page.evaluate(() => window.TRPG.results.map((r) => `${r.battleId} ${r.outcome}`));
  const won = new Set(results.filter((r) => r.endsWith('win')).map((r) => r.split(' ')[0]));
  check(won.size >= 3, 'desktop: auto played the whole chapter', results.join(', '));
  check(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY) === null, 'desktop: finished chapter clears the save');
  await page.waitForSelector('.end:not(.hidden) .again', { timeout: 20000 });
  check(await page.$eval('.end .again', (b) => b.textContent) === 'Play again', 'desktop: last card says Play again');
  await page.screenshot({ path: `${SHOTS}/chapter-end.png` });
  await page.click('.end .again');
  await page.waitForFunction(() => !document.body.dataset.chapter && window.TRPG.state.battleId === 'battle-1'
    && window.TRPG.state.round >= 1 && window.TRPG.run.step <= 1, null, { timeout: 20000 });
  check(true, 'desktop: Play again starts the chapter over');
  const snd = await page.evaluate(() => window.TRPG.sound());
  check(snd.state === 'running' && snd.played > 20, 'desktop: chapter played with sound on', JSON.stringify(snd));
  check(!(await page.evaluate(() => window.TRPG.help())) && await page.evaluate((k) => localStorage.getItem(k), HELP_KEY) === null,
    'desktop: ?auto=1 never opens the help card');
  check(!errors.length, 'desktop: no console errors', errors.join(' | '));
  await page.close();
}

async function phone(browser, base) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  const errors = watchErrors(page, 'phone');
  await page.goto(`${base}/?seed=7`);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  await skipToMenu(page);
  check(true, 'phone: scenes skipped, hero menu up');
  const boxes = await page.$$eval('.actions .btn', (bs) => bs.map((b) => {
    const r = b.getBoundingClientRect();
    return { w: r.width, h: r.height, vis: r.width > 0 && r.bottom <= innerHeight && r.top >= 0, t: b.dataset.action };
  }));
  check(boxes.length >= 2 && boxes.every((b) => b.vis), 'phone: hero menu buttons visible', boxes.map((b) => b.t).join(','));
  check(boxes.every((b) => b.w >= 44 && b.h >= 44), 'phone: buttons at least 44px',
    boxes.map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`).join(' '));
  await danger(page);
  await page.tap('.actions .btn[data-action="move"]');
  await page.waitForFunction(() => window.TRPG.mode === 'move');
  const before = await page.evaluate(() => {
    const s = window.TRPG.state;
    const u = s.units.find((x) => x.id === s.turn.unitId);
    return { id: u.id, x: u.x, y: u.y };
  });
  // Farthest reachable tile, tapped on screen through the real picker.
  const dest = await page.evaluate(() => window.TRPG.reachable().sort((a, b) => b.cost - a.cost)[0]);
  const at = await page.evaluate(({ x, y }) => window.TRPG.tileScreen(x, y), dest);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForFunction(() => window.TRPG.state.turn.moved && window.TRPG.mode === 'menu', null, { timeout: 10000 });
  const after = await page.evaluate((id) => {
    const u = window.TRPG.state.units.find((x) => x.id === id);
    return { x: u.x, y: u.y };
  }, before.id);
  check(after.x !== before.x || after.y !== before.y, 'phone: tapped tile, unit moved',
    `${before.x},${before.y} → ${after.x},${after.y} (wanted ${dest.x},${dest.y})`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/phone-battle.png` });
  check(!errors.length, 'phone: no console errors', errors.join(' | '));
  await page.close();
}

// § Danger zones (D-020): the toggle tints every foe's reach; tapping a foe
// tints its own; Esc and tapping empty ground clear them.

async function danger(page) {
  const count = () => page.evaluate(() => window.TRPG.highlights().filter((h) => h.kind === 'danger').length);
  check(await count() === 0, 'danger: nothing tinted at first');
  const box = await page.$eval('.danger-btn', (b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  check(box[0] >= 44 && box[1] >= 44, 'danger: toggle at least 44px', box.map(Math.round).join('x'));
  await page.tap('.danger-btn');
  const all = await count();
  check(all > 0 && await page.$eval('.danger-btn', (b) => b.getAttribute('aria-pressed')) === 'true',
    'danger: toggle shows highlights', `${all} tiles`);
  await page.screenshot({ path: `${SHOTS}/phone-danger.png` });
  await page.keyboard.press('Escape');
  check(await count() === 0 && await page.evaluate(() => window.TRPG.mode === 'menu'), 'danger: Esc turns it off');
  const foe = await page.evaluate(() => window.TRPG.state.units.find((u) => u.team === 'foe' && u.hp > 0));
  await page.evaluate(({ x, y }) => window.TRPG.tapTile(x, y), foe);
  const one = await count();
  const panel = await page.$eval('.panel', (p) => p.textContent);
  check(one > 0 && one <= all && panel.includes(foe.name), 'danger: tapping a foe shows its reach', `${one} tiles`);
  const empty = await page.evaluate(() => {
    const s = window.TRPG.state;
    for (let y = s.map.h - 1; y >= 0; y--) for (let x = 0; x < s.map.w; x++) {
      if (!s.units.some((u) => u.hp > 0 && u.x === x && u.y === y)) return { x, y };
    }
    return null;
  });
  await page.evaluate(({ x, y }) => window.TRPG.tapTile(x, y), empty);
  check(await count() === 0 && await page.evaluate(() => window.TRPG.mode === 'menu'), 'danger: tapping empty ground clears it');
}

// § Save and load (D-019): the game saves between steps; a reload with a
// save shows Continue / New game; a broken save is ignored.

async function saves(browser, base) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  const errors = watchErrors(page, 'save');
  const url = `${base}/?seed=11`;
  await page.goto(url);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  check(!(await page.$('.end:not(.hidden)')), 'save: no start card without a save');
  await skipToMenu(page); // the opening scene ends: step 1 is saved
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SAVE_KEY);
  check(!!saved && saved.run.step === 1 && saved.run.seed === 11, 'save: saved after the opening scene',
    saved ? JSON.stringify(saved.run) : 'none');
  // Pretend battle 1 was won: the save is at step 2.
  await page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.run.step = 2;
    localStorage.setItem(k, JSON.stringify(d));
  }, SAVE_KEY);
  await page.reload();
  await page.waitForSelector('.end:not(.hidden) .continue', { timeout: 15000 });
  const labels = await page.$$eval('.end .end-row .btn', (bs) => bs.map((b) => {
    const r = b.getBoundingClientRect();
    return `${b.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`;
  }));
  check(labels.length === 2 && labels[0].startsWith('Continue') && labels[1].startsWith('New game'),
    'save: reload shows Continue and New game', labels.join(', '));
  await page.screenshot({ path: `${SHOTS}/save-start-card.png` });
  await page.tap('.end .continue');
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  const run = await page.evaluate(() => ({ ...window.TRPG.run, battle: window.TRPG.state.battleId }));
  check(run.step === 2 && run.seed === 11 && run.battle === 'battle-2', 'save: Continue resumes at battle 2',
    JSON.stringify(run));
  await page.reload();
  await page.waitForSelector('.end:not(.hidden) .new-game', { timeout: 15000 });
  await page.tap('.end .new-game');
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  const fresh = await page.evaluate((k) => ({ step: window.TRPG.run.step, save: localStorage.getItem(k) }), SAVE_KEY);
  check(fresh.step === 0 && fresh.save === null, 'save: New game starts over and clears the save', JSON.stringify(fresh));
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), SAVE_KEY);
  await page.reload();
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  check(!(await page.$('.end:not(.hidden)')), 'save: a broken save is ignored');
  check(!errors.length, 'save: no console errors', errors.join(' | '));
  await page.close();
}

// § Sound (D-021): the toggle is 44px+, says on/off, mutes, works with M,
// and keeps its setting (its own key) after a reload.

async function sound(browser, base) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  const errors = watchErrors(page, 'sound');
  await page.goto(`${base}/?seed=5&battle=battle-1`);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  const btn = () => page.$eval('.sound-btn', (b) => {
    const r = b.getBoundingClientRect();
    return { t: b.textContent, w: r.width, h: r.height, vis: r.right <= innerWidth && r.left >= 0 };
  });
  let b = await btn();
  check(b.t === 'Sound on' && b.w >= 44 && b.h >= 44 && b.vis, 'sound: toggle says Sound on, at least 44px',
    `${Math.round(b.w)}x${Math.round(b.h)}`);
  await skipToMenu(page, true); // taps: the gesture that starts audio
  check(!(await page.evaluate(() => window.TRPG.help())), 'help: ?battle= never opens the help card');
  let info = await page.evaluate(() => window.TRPG.sound());
  check(info.state === 'running' && info.played > 0 && !info.muted, 'sound: audio runs after a tap', JSON.stringify(info));
  await page.tap('.sound-btn');
  b = await btn();
  info = await page.evaluate(() => window.TRPG.sound());
  const stored = () => page.evaluate((k) => localStorage.getItem(k), SOUND_KEY);
  check(b.t === 'Sound off' && info.muted && await stored() === 'off', 'sound: tap turns it off', b.t);
  await page.screenshot({ path: `${SHOTS}/phone-sound-off.png` });
  await page.reload();
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  b = await btn();
  check(b.t === 'Sound off' && (await page.evaluate(() => window.TRPG.sound())).muted, 'sound: off is kept after a reload');
  await page.keyboard.press('m');
  b = await btn();
  check(b.t === 'Sound on' && await stored() === 'on', 'sound: M turns it back on');
  check(!errors.length, 'sound: no console errors', errors.join(' | '));
  await page.close();
}

// § Speed (D-023): the button is 44px+, cycles 1× → 2× → 4× → 1×, sets
// clock.speed, keeps its setting after a reload, works with S; ?fast=1 wins.

async function speed(browser, base) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  const errors = watchErrors(page, 'speed');
  await page.goto(`${base}/?seed=5&battle=battle-1`);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  const btn = () => page.$eval('.speed-btn', (b) => {
    const r = b.getBoundingClientRect();
    return { t: b.textContent, w: r.width, h: r.height, vis: r.right <= innerWidth && r.left >= 0 };
  });
  const info = () => page.evaluate(() => window.TRPG.speed());
  const stored = () => page.evaluate((k) => localStorage.getItem(k), SPEED_KEY);
  let b = await btn();
  let i = await info();
  check(b.t === 'Speed 1×' && b.w >= 44 && b.h >= 44 && b.vis && i.clock === 1, 'speed: button says Speed 1×, at least 44px',
    `${Math.round(b.w)}x${Math.round(b.h)}`);
  const seen = [];
  for (let n = 0; n < 3; n++) {
    await page.tap('.speed-btn');
    b = await btn();
    i = await info();
    seen.push(`${b.t}/${i.clock}/${await stored()}`);
  }
  check(seen.join(' ') === 'Speed 2×/2/2 Speed 4×/4/4 Speed 1×/1/1', 'speed: taps cycle 1× → 2× → 4× → 1×, clock follows', seen.join(' '));
  await page.tap('.speed-btn');
  await page.tap('.speed-btn');
  await page.screenshot({ path: `${SHOTS}/phone-speed.png` });
  await page.reload();
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  b = await btn();
  i = await info();
  check(b.t === 'Speed 4×' && i.clock === 4, 'speed: Fastest is kept after a reload', `${b.t}/${i.clock}`);
  await page.keyboard.press('s');
  b = await btn();
  i = await info();
  check(b.t === 'Speed 1×' && i.clock === 1 && await stored() === '1', 'speed: S cycles it (4× → 1×)', `${b.t}/${i.clock}`);
  await page.evaluate((k) => localStorage.setItem(k, 'warp'), SPEED_KEY);
  await page.reload();
  await page.waitForSelector('.speed-btn', { timeout: 15000 });
  check((await btn()).t === 'Speed 1×' && (await info()).clock === 1, 'speed: a bad stored value means Normal');
  await page.evaluate((k) => localStorage.setItem(k, '2'), SPEED_KEY);
  await page.goto(`${base}/?seed=5&battle=battle-1&fast=1`);
  await page.waitForSelector('.speed-btn', { timeout: 15000 });
  i = await info();
  check(i.clock === 10 && i.setting === 2, '?fast=1 overrides the speed setting', JSON.stringify(i));
  check(!errors.length, 'speed: no console errors', errors.join(' | '));
  await page.close();
}

// § Packed playtest: dist/playtest.html with a CSP meta like the host's
// (inline scripts only), opened via file://, with and without query params.

async function packed(browser) {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/playtest.js')], { stdio: 'ignore' });
  const html = fs.readFileSync(path.join(ROOT, 'dist/playtest.html'), 'utf8').replace('<head>',
    `<head>\n  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">`);
  const file = path.join(ROOT, 'dist/playtest-csp.html');
  fs.writeFileSync(file, html);
  const url = `file://${file}`;

  let page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  let errors = watchErrors(page, 'packed');
  await page.goto(`${url}?auto=1&fast=1&seed=7`);
  await page.waitForFunction(() => window.TRPG && window.TRPG.state && window.TRPG.state.round >= 2, null, { timeout: 15000 });
  const px = await page.evaluate(() => window.TRPG.pixels());
  const distinct = new Set(px.filter((p) => p[3] > 0).map((p) => p.slice(0, 3).join(','))).size;
  check(distinct >= 4, 'packed: canvas is drawn under CSP', `${distinct} distinct colours`);
  await page.waitForSelector('body[data-outcome]', { timeout: 120000 });
  check(true, 'packed: auto battle finished', await page.evaluate(() => document.body.dataset.outcome));
  check(!errors.length, 'packed: no console errors', errors.join(' | '));
  await page.close();

  page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  errors = watchErrors(page, 'packed-plain');
  await page.goto(url);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  await skipToMenu(page);
  check(true, 'packed: no params plays normally (intro, then hero menu)');
  await page.tap('.sound-btn');
  await page.tap('.sound-btn');
  check(await page.$eval('.sound-btn', (b) => b.textContent) === 'Sound on', 'packed: sound toggle works',
    JSON.stringify(await page.evaluate(() => window.TRPG.sound())));
  await page.screenshot({ path: `${SHOTS}/packed-phone.png` });
  check(!errors.length, 'packed: no console errors without params', errors.join(' | '));
  await page.close();
}

// § Run

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    await desktop(browser, base);
    await phone(browser, base);
    await saves(browser, base);
    await sound(browser, base);
    await speed(browser, base);
    await help(browser, base, { check, watchErrors, skipToMenu, SHOTS, HELP_KEY });
    await packed(browser);
  } catch (e) {
    check(false, 'smoke run', e.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failed ? `smoke: ${failed} check(s) failed` : `smoke: all checks passed (shots in ${SHOTS})`);
  process.exit(failed ? 1 : 0);
})();
