// The time in the browser of the map's draws (map step 3W, second job, from parity/time-map-3w.mjs): seed 1 set out from place 196, the reach
// view at the set-out, then in the place the menu's Map at the reach and at the whole land; each is redrawn 40 times through the test hook's
// `age(0)` (which redraws what is showing) and the median and the mean of a draw are printed in milliseconds. The tree to serve is the
// argument: the tree before the step (no ring, no square) and the tree after it give the two.
// usage: node parity/time-map-3w-2.mjs <root of the tree to serve>      PW_DIR names the folder with node_modules/playwright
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
  const mean = times.reduce((sum, t) => sum + t, 0) / times.length;
  return 'median ' + sorted[20].toFixed(2) + ' mean ' + mean.toFixed(2) + ' min ' + sorted[0].toFixed(2) + ' max ' + sorted[39].toFixed(2);
}

try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(1) + 0.5) / SET_SEEDS.length);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return look(); };
  for (let i = 0; i < 12 && (await look()).cursor !== START; i++) await press('ArrowDown', 50);
  await press('Enter', 1500);
  const view = await look();
  console.log('reach view: phase ' + view.phase + ' map open ' + view.map_open);
  console.log('reach view draw ms: ' + await redraws(page));
  await press('Enter', 1500);   // into the place he stands in: the menu's Map is a place's
  await press('Escape');
  let now = await press('Enter');
  if (now.map_open !== 1) { await press('Escape'); await press('Escape'); await press('ArrowDown'); now = await press('Enter'); }
  console.log('menu map: open ' + now.map_open + ' size ' + now.map_size);
  console.log('menu map at the reach draw ms: ' + await redraws(page));
  await press('c');
  console.log('whole land draw ms: ' + await redraws(page));
} finally { await browser.close(); server.close(); }
