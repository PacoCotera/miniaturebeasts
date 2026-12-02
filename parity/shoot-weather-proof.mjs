// The weather's look, the reference's page and the rewrite's page beside each other at 450 x 600, motion off: seed 1, the start place of cell 29, the explorer on tile (12, 25), the band and the bank laid through
// each page's own state (the reference's S.exp.storm and S.exp.fog; the rewrite's test hook __mbw.weather), the clock at midday or at night.
// usage: node parity/shoot-weather-proof.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CELL = 29;
const COL = CELL % 16;
const ROW = Math.floor(CELL / 16);
const MIDDAY = 200;
const NIGHT = 550;
const CASES = {
  'under-band-day': { band: [COL - 1, 1, 0], spent: MIDDAY },
  'band-2cols-day': { band: [COL - 3 - 2, 1, 0], spent: MIDDAY },
  'band-1col-day': { band: [COL - 3 - 0.6, 1, 0], spent: MIDDAY },
  'bank-day': { bank: [COL + 0.5, ROW + 0.5, 0], spent: MIDDAY },
  'clear-day': { spent: MIDDAY },
  'clear-night': { spent: NIGHT },
  'under-band-night': { band: [COL - 1, 1, 0], spent: NIGHT },
  'bank-night': { bank: [COL + 0.5, ROW + 0.5, 0], spent: NIGHT },
};
mkdirSync(out_dir, { recursive: true });
const rewrite_server = await serve(root, 0);
const ref_server = await serve(REF_TREE, 0);
const browser = await chromium.launch();
async function save(page, sel, name) {
  const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out_dir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}
try {
  const errors = [];
  // the reference
  const ref = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  ref.on('pageerror', (e) => errors.push('ref ' + e.message));
  await ref.goto(`http://127.0.0.1:${ref_server.address().port}/prototypes/exploration/index.html?seed=1`);
  await ref.waitForTimeout(1500);
  await ref.evaluate(() => { window.__mb.RT.artHold = false; });
  for (let tries = 0; tries < 40; tries++) {
    await ref.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
    await ref.waitForTimeout(1500);
    if (await ref.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await ref.evaluate(() => {
    const m = window.__mb;
    m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null;
    m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
    m.S.exp.patch.x = 12; m.S.exp.patch.y = 25;
  });
  for (const name of Object.keys(CASES)) {
    const c = CASES[name];
    await ref.evaluate((c) => {
      const m = window.__mb;
      m.S.exp.storm = c.band ? { x: c.band[0], dir: c.band[1], w: 3, v: 0.25, t: c.band[2] } : null;
      m.S.exp.fog = c.bank ? { x: c.bank[0], y: c.bank[1], r: 2.4, dx: 0, dy: 0, at: c.bank[2] } : null;
      m.S.exp.actions = 0;
      m.S.day.spent = c.spent;
    }, c);
    await ref.waitForTimeout(700);
    await save(ref, 'screen', 'reference-' + name);
  }
  // the rewrite
  const rw = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  rw.on('pageerror', (e) => errors.push('rewrite ' + e.message));
  await rw.addInitScript(() => { Math.random = () => 0; });
  await rw.goto(`http://127.0.0.1:${rewrite_server.address().port}/src/index.html`);
  await rw.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await rw.keyboard.press('Enter');
  await rw.waitForTimeout(200);
  await rw.keyboard.press('Enter');
  await rw.waitForTimeout(400);
  await rw.evaluate(() => window.__mbw.stand([]));   // the reference's still has no creatures (S.cr and the place's cr emptied above): the rewrite's has none either
  await rw.waitForTimeout(2400);   // the place's name in the message line runs out after 2000 ms, as the reference's still is taken long after its entry
  const first = await rw.evaluate(() => window.__mbw.look());
  console.log('rewrite starts at cell', first.cell, 'tile', first.x, first.y, 'spent', first.spent);
  let spent = first.spent;
  for (const name of Object.keys(CASES)) {
    const c = CASES[name];
    if (c.spent > spent) { await rw.evaluate((n) => window.__mbw.spend(n), c.spent - spent); spent = c.spent; }
    if (c.spent < spent) throw new Error('the cases go forward in the day: ' + name);
    await rw.evaluate((w) => window.__mbw.weather(w), { band: c.band, bank: c.bank, acts: 0 });
    await rw.waitForTimeout(400);
    await save(rw, 'screen', 'rewrite-' + name);
  }
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); rewrite_server.close(); ref_server.close(); }
