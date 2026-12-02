// Stills of the weather's look on the rewrite's page (headless Chromium, the page's test hooks): the place under the band, with the band two columns away, in the bank, each by day and at night.
// usage: node parity/shoot-weather-look.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAP_W = 16;
mkdirSync(out_dir, { recursive: true });
const server = await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() === 404) console.log("404", r.url()); });
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  await page.keyboard.press("Enter"); await page.waitForTimeout(200); console.log("phase after one Enter", (await look()).phase); await page.keyboard.press("Enter"); await page.waitForTimeout(300); console.log("phase after two", (await look()).phase);
  const col = (await look()).cell % MAP_W;
  const cell = (await look()).cell;
  const row = Math.floor(cell / MAP_W);
  const set = (w) => page.evaluate((x) => window.__mbw.weather(x), w);
  const spend = (n) => page.evaluate((x) => window.__mbw.spend(x), n);
  const still = async (name) => { await page.waitForTimeout(150); await page.locator('#screen').screenshot({ path: join(out_dir, name + '.png') }); };
  await page.evaluate(() => { window.__mbw.age && 0; });
  const cases = {
    'under-band': { band: [col - 1, 1, 0] },
    'rain-peak': { band: [col - 1.5, 1, 0] },
    'band-2cols': { band: [col - 3 - 2, 1, 0] },
    'band-1col': { band: [col - 3 - 0.6, 1, 0] },
    'bank': { bank: [col + 0.5, row + 0.5, 0], acts: 0 },
  };
  for (const name of Object.keys(cases)) { await set(cases[name]); await still(name + '-day'); }
  await set({});
  await still('clear-day');
  console.log('seed', (await look()).seed, 'x', (await look()).x, 'y', (await look()).y, 'facing', (await look()).facing, 'spent', (await look()).spent, 'cell', cell, 'col', col, 'level', (await look()).level, 'errors', JSON.stringify(errors));
  await browser.close();
} finally { server.close(); }
