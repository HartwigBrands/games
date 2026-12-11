// Smoke test for a built game: node builder/tools/check-game.cjs path/to/game.html
// Loads it on a phone-sized screen, taps to start, plays a few seconds, fails on any page error.
const { chromium, devices } = require('playwright');
(async () => {
  const file = require('path').resolve(process.argv[2]);
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await p.goto('file://' + file); await p.waitForTimeout(800);
  for (let i = 0; i < 8; i++) { await p.mouse.click(200, 500); await p.waitForTimeout(400); }
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  await b.close();
  if (errs.length) { console.error('ERRORS:\n' + errs.join('\n')); process.exit(1); } else console.log('ok');
})();
