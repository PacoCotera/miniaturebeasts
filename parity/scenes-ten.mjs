// usage: node parity/scenes-ten.mjs <tree> <out folder>, then python3 parity/scenes-ten-compare.py <folder before> <folder after> (differing pixels of each scene).
// The rewrite page of <tree> in ten scenes (walk, long press, map, cargo, case, probe, menu, night, fog, boot) and two storm ones, each from a fresh page
// (random pinned), the 450 x 600 canvas as png. A creature's name tag in the walk shows or not from run to run on the same build (about one run in two): take the walk again.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const tree = resolve(process.argv[2]);
const out = resolve(process.argv[3]);
mkdirSync(out, { recursive: true });
const { serve } = await import(pathToFileURL(join(tree, 'parity/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)(join('/home/mb/pw156', 'node_modules/playwright'));
const srv = await serve(tree, 0);
const port = srv.address().port;
const browser = await chromium.launch();

const KEY = { right: 'ArrowRight', confirm: 'Enter', back: 'Escape', down: 'ArrowDown' };
const IN_PLACE = ['confirm', 'confirm'];
const SCENES = {
  boot: [],
  map: ['confirm'],
  walk: [...IN_PLACE, 'right', 'right', 'right', 'right'],
  press: [...IN_PLACE, 'hold:call:900'],
  cargo: [...IN_PLACE, 'back', 'down', 'down', 'down', 'down', 'confirm'],
  case: [...IN_PLACE, 'back', 'down', 'down', 'confirm', 'confirm'],
  probe: [...IN_PLACE, 'back', 'down', 'down', 'down', 'confirm'],
  menu: [...IN_PLACE, 'back'],
  night: [...IN_PLACE, 'eval:window.__mbw.spend(580 - window.__mbw.look().spent)'],
  fog: [...IN_PLACE, 'fog'],
  storm: [...IN_PLACE, 'band'],
  stormnight: [...IN_PLACE, 'eval:window.__mbw.spend(580 - window.__mbw.look().spent)', 'band']
};

for (const [name, steps] of Object.entries(SCENES)) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(`http://127.0.0.1:${port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.waitForTimeout(2500);
  for (const s of steps) {
    if (s.startsWith('hold:')) {
      const [, k, ms] = s.split(':');
      const box = await page.locator(`#pad [data-key="${k}"]`).boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(Number(ms));
    } else if (s.startsWith('eval:')) { await page.evaluate(s.slice(5)); await page.waitForTimeout(400); }
    else if (s === 'fog') {
      const l = await page.evaluate(() => window.__mbw.look());
      await page.evaluate((w) => window.__mbw.weather(w), { bank: [(l.cell % 16) + 0.5, Math.floor(l.cell / 16) + 0.5, 0], acts: 0 });
      await page.waitForTimeout(400);
    } else if (s === 'band') {
      const l = await page.evaluate(() => window.__mbw.look());
      await page.evaluate((w) => window.__mbw.weather(w), { band: [(l.cell % 16) - 1.5, 1, 0], acts: 0 });
      await page.waitForTimeout(400);
    } else { await page.keyboard.press(KEY[s]); await page.waitForTimeout(s === 'confirm' ? 1500 : 450); }
  }
  await page.waitForTimeout(350);
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(name, errors.length ? 'errors: ' + errors.slice(0, 2).join(' | ') : 'ok');
  await ctx.close();
}
await browser.close();
srv.close();
