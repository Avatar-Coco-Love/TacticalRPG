// § Smoke checks for the How to play card (D-024), run by tools/smoke.cjs,
// which passes in its helpers. Kept apart so smoke.cjs stays small.
'use strict';

// § How to play (D-024): opens by itself once at the first hero turn (not
// with test params), fits a phone, scrolls inside, closes with Close, Esc,
// H and a tap outside; the "?" button is 44px+.

async function help(browser, base, { check, watchErrors, skipToMenu, SHOTS, HELP_KEY }) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  const errors = watchErrors(page, 'help');
  const open = () => page.evaluate(() => window.TRPG.help());
  await page.goto(`${base}/?seed=9`);
  await page.waitForSelector('.dialogue:not(.hidden) .d-skip', { timeout: 15000 });
  check(!(await open()), 'help: not open during the opening scene');
  await skipToMenu(page, true);
  check(await open() && await page.evaluate((k) => localStorage.getItem(k), HELP_KEY) === 'seen',
    'help: opens by itself at the first hero turn, remembered');
  const fit = await page.evaluate(() => {
    const c = document.querySelector('.help-card').getBoundingClientRect();
    const x = document.querySelector('.help-close').getBoundingClientRect();
    const b = document.querySelector('.help-body');
    return { in: c.top >= 0 && c.left >= 0 && c.bottom <= innerHeight && c.right <= innerWidth,
      w: x.width, h: x.height, scroll: b.scrollHeight > b.clientHeight, card: `${Math.round(c.width)}x${Math.round(c.height)}` };
  });
  check(fit.in && fit.w >= 44 && fit.h >= 44, 'help: card fits 390x844, Close at least 44px',
    `card ${fit.card}, Close ${Math.round(fit.w)}x${Math.round(fit.h)}, scrolls inside: ${fit.scroll}`);
  await page.screenshot({ path: `${SHOTS}/phone-help.png` });
  await page.tap('.help-close');
  check(!(await open()) && await page.evaluate(() => window.TRPG.mode === 'menu'), 'help: Close closes it');
  const q = await page.$eval('.help-btn', (b) => {
    const r = b.getBoundingClientRect();
    return { w: r.width, h: r.height, a: b.getAttribute('aria-label'), vis: r.right <= innerWidth && r.left >= 0 };
  });
  check(q.w >= 44 && q.h >= 44 && q.vis && q.a === 'How to play', 'help: "?" button at least 44px',
    `${Math.round(q.w)}x${Math.round(q.h)}`);
  await page.tap('.help-btn');
  check(await open(), 'help: "?" opens it');
  await page.keyboard.press('Escape');
  check(!(await open()) && await page.evaluate(() => window.TRPG.mode === 'menu'), 'help: Esc closes it (and only it)');
  await page.keyboard.press('h');
  check(await open(), 'help: H opens it');
  await page.keyboard.press('1'); // menu keys do nothing under the card
  check(await page.evaluate(() => window.TRPG.mode === 'menu'), 'help: menu keys are ignored while it is open');
  await page.keyboard.press('h');
  check(!(await open()), 'help: H closes it');
  await page.tap('.help-btn');
  await page.touchscreen.tap(195, 3);
  check(!(await open()) && await page.evaluate(() => window.TRPG.mode === 'menu'), 'help: a tap outside the card closes it');
  check(!errors.length, 'help: no console errors', errors.join(' | '));
  await page.close();
}

module.exports = { help };
