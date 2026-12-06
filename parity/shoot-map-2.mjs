// The stills of the map's step 2 on the real page at 450 x 600 (one pixel a pixel): a fresh game on seed 61 (the page picks its seed by Math.random,
// pinned here to seed 61's place in SET_SEEDS), then each step as a png of the page's own #screen canvas. A step is "k:<key>" (a press: up, down, left,
// right, call, confirm, back), "n:<count>:<key>", "s:<name>" (a still), "h:<name>" (hold Call, then a still), "f:<name>:<count>:<ms>" (count stills <ms> apart,
// from where the page is: the frames of a Call pressed just before), "c:<cell>" (the start map's cursor to realm cell <cell>: tries the four keys in turn),
// "q:<key>" (a press with no wait after it, for a still inside a short effect), "z:<name>:<count>" (count quick stills of the top bar's corner, 32 x 34
// pixels, one straight after another, each named with the ms it was taken after the first), "L" (print the game's cursor, cell and seen rows). MOTION=1 keeps the page's own motion (the default is reduced motion, as the other stills).
// usage: node parity/shoot-map-2.mjs <out-folder> <step> [step ...] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const plain = args.filter((a, i, all) => a !== '--url' && all[i - 1] !== '--url');
const [out_dir, ...steps] = plain;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', back: 'Escape' };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED = Number(process.env.SEED || 61);   // SEED=1 for the land's edge (start 316, a corner of the land)
const pin = (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length;

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({
    viewport: { width: 450, height: 800 }, reducedMotion: process.env.MOTION === '1' ? 'no-preference' : 'reduce',
  })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, pin);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const shot = (name) => page.locator('#screen').screenshot({ path: join(out_dir, name + '.png') });
  for (const step of steps) {
    const [kind, a, b, d] = step.split(':');
    if (kind === 's') { await page.waitForTimeout(250); await shot(a); }
    else if (kind === 'h') { await page.waitForTimeout(1500); await page.keyboard.down(KEY.call); await page.waitForTimeout(900); await shot(a); await page.keyboard.up(KEY.call); }
    else if (kind === 'k') { await page.keyboard.press(KEY[a]); await page.waitForTimeout(120); }
    else if (kind === 'q') await page.keyboard.press(KEY[a]);
    else if (kind === 'z') {
      const box = await page.locator('#screen').boundingBox();
      const t0 = Date.now();
      for (let i = 1; i <= Number(b); i++) {
        await page.screenshot({ path: join(out_dir, a + '-' + i + '.png'), clip: { x: box.x, y: box.y, width: 32, height: 34 } });
        console.log(a + '-' + i + ' at ' + (Date.now() - t0) + ' ms');
      }
    }
    else if (kind === 'n') for (let i = 0; i < Number(a); i++) { await page.keyboard.press(KEY[b]); await page.waitForTimeout(60); }
    else if (kind === 'f') for (let i = 1; i <= Number(b); i++) { await shot(a + '-' + i); await page.waitForTimeout(Number(d)); }
    else if (kind === 'c') {
      for (let i = 0; i < 40 && (await look()).cursor !== Number(a); i++) { await page.keyboard.press(Object.values(KEY)[i % 4]); await page.waitForTimeout(60); }
      const now = await look();
      console.log('cursor ' + now.cursor + (now.cursor === Number(a) ? ' ok' : ' NOT ' + a));
    }
    else if (kind === 'L') { const now = await look(); console.log('cursor ' + now.cursor + ' cell ' + now.cell + ' phase ' + now.phase + ' at ' + now.x + ',' + now.y + ' seen ' + now.seen.join(',')); }
    else throw new Error('step ' + step);
  }
  const hooked = await page.evaluate(() => typeof window.__mbw === 'object');   // the live page has no test hook: only its errors are told
  const now = hooked ? await look() : { seed: '-', phase: '-' };
  console.log('seed ' + now.seed + ' phase ' + now.phase + ' errors: ' + errors.length);
} finally { await browser.close(); if (server) server.close(); }
