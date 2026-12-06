// The time in the browser of one look-around draw (map step 2): set out on seed 61, walk a little and Call, hold Call, then redraw the screen 40 times through
// the test hook's `age(0)` (which redraws what is showing: here the peek) and print the median and the mean of a draw in milliseconds.
// usage: node parity/time-peek-2.mjs [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url = args.indexOf('--url') >= 0 ? args[args.indexOf('--url') + 1] : null;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(61) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  for (const key of ['Enter', 'Enter', 'c']) { await page.keyboard.press(key); await page.waitForTimeout(150); }
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(60); }
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(60); }
  await page.keyboard.press('c');
  await page.waitForTimeout(1500);
  await page.keyboard.down('c');
  await page.waitForTimeout(900);
  const times = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 40; i++) { const t = performance.now(); window.__mbw.age(0); out.push(performance.now() - t); }
    return out;
  });
  await page.keyboard.up('c');
  const sorted = times.slice().sort((a, b) => a - b);
  console.log('peek draw ms: median ' + sorted[20].toFixed(2) + ' mean ' + (times.reduce((s, t) => s + t, 0) / times.length).toFixed(2) + ' min ' + sorted[0].toFixed(2) + ' max ' + sorted[39].toFixed(2));
} finally { await browser.close(); if (server) server.close(); }
