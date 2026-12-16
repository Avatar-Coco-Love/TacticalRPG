// § Smoke test: serves the repo, opens headless Chromium, and checks that
// the game boots, draws, plays the whole chapter (?auto=1) and that a phone can
// tap through a hero move, then that the packed single-file playtest
// (tools/playtest.js) runs the same from file:// under an inline-only CSP.
// `npm run smoke`. Prints one line per check.
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(require('node:os').tmpdir(), 'trpg-shots');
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

// Skips scenes (tapping Skip) until the hero menu is up.
async function skipToMenu(page) {
  for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => window.TRPG && window.TRPG.mode === 'menu')) return;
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
  await page.waitForSelector('.end:not(.hidden) .again', { timeout: 20000 });
  check(await page.$eval('.end .again', (b) => b.textContent) === 'Play again', 'desktop: last card says Play again');
  await page.screenshot({ path: `${SHOTS}/chapter-end.png` });
  await page.click('.end .again');
  await page.waitForFunction(() => !document.body.dataset.chapter && window.TRPG.state.battleId === 'battle-1'
    && window.TRPG.state.round >= 1 && window.TRPG.run.step <= 1, null, { timeout: 20000 });
  check(true, 'desktop: Play again starts the chapter over');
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
