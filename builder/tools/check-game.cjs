// Smoke test for a built game: node builder/tools/check-game.cjs path/to/game.html
// Loads it on a phone-sized screen inside a sandboxed iframe (like the app), taps to start, plays a few seconds, fails on any page error.
const { chromium, devices } = require('playwright');
(async () => {
  const file = require('path').resolve(process.argv[2]);
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  // Run it the way the app does: inside a sandboxed iframe (no localStorage, no same-origin).
  const html = require('fs').readFileSync(file, 'utf8');
  await p.setContent('<style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts"></iframe>');
  await p.$eval('iframe', (f, h) => { f.srcdoc = h }, html); await p.waitForTimeout(800);
  for (let i = 0; i < 8; i++) { await p.mouse.click(200, 500); await p.waitForTimeout(400); }
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  await b.close();
  if (errs.length) { console.error('ERRORS:\n' + errs.join('\n')); process.exit(1); } else console.log('ok');
})();
