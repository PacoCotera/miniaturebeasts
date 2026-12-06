// The time in the browser of the map's draws (map step 3W, from parity/time-map-3t.mjs): seed 1 set out from place 196, the menu's Map at the
// reach without and with the band over three of its columns, then at the whole land with it; each is redrawn 40 times through the test hook's
// `age(0)` (which redraws what is showing) and the median and the mean of a draw are printed in milliseconds. The tree to serve is the
// argument: the tree before the step and the tree after it give the two.
// usage: node parity/time-map-3w.mjs <root of the tree to serve>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const START = 196;
const server = await serve(process.argv[2], 0);
const browser = await chromium.launch();

async function redraws(page) {
  const times = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 40; i++) { const t = performance.now(); window.__mbw.age(0); out.push(performance.now() - t); }
    return out;
  });
  const sorted = times.slice().sort((a, b) => a - b);
  return 'median ' + sorted[20].toFixed(2) + ' mean ' + (times.reduce((sum, t) => sum + t, 0) / times.length).toFixed(2) + ' min ' + sorted[0].toFixed(2) + ' max ' + sorted[39].toFixed(2);
}

try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(1) + 0.5) / SET_SEEDS.length);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return page.evaluate(() => window.__mbw.look()); };
  for (let i = 0; i < 12 && (await page.evaluate(() => window.__mbw.look())).cursor !== START; i++) await press('ArrowDown', 50);
  await press('Enter');
  await press('Enter');
  await press('Escape');
  let now = await press('Enter');
  if (now.map_open !== 1) { await press('Escape'); await press('Escape'); await press('ArrowDown'); now = await press('Enter'); }
  console.log('map open ' + now.map_open + ' size ' + now.map_size);
  console.log('reach draw ms, no band: ' + await redraws(page));
  await page.evaluate(() => window.__mbw.weather({ band: [3, 1, 0] }));   // columns 3 to 5: three of the reach's columns at place 196 (column 4)
  console.log('reach draw ms, band over three columns: ' + await redraws(page));
  await press('c');
  console.log('whole land draw ms, band over three columns: ' + await redraws(page));
} finally { await browser.close(); server.close(); }
