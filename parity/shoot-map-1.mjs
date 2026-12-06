// The map step's stills on the real page at 450 x 600 (one pixel a pixel): a fresh game on seed 61 (the page picks its seed by Math.random, pinned here to seed 61's place in SET_SEEDS), then each named state as a
// png of the page's own #screen canvas. A step is a key press or a still: "k:<key>" presses (up, down, left, right, call, confirm, back), "s:<name>" saves a still, "n:<count>:<key>" presses a key count times.
// usage: node parity/shoot-map-1.mjs <out-folder> <step> [step ...] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const plain = args.filter((a, i, all) => !["--url", "--seed"].includes(a) && !["--url", "--seed"].includes(all[i - 1]));
const [out_dir, ...steps] = plain;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', back: 'Escape' };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seed_at = args.indexOf("--seed");
const SEED = seed_at >= 0 ? Number(args[seed_at + 1]) : 61;
const pin = (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length;

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: Number(process.env.VW || 450), height: Number(process.env.VH || 800) }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((p) => { Math.random = () => p; }, pin);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  for (const step of steps) {
    const [kind, a, b] = step.split(':');
    if (kind === 's') { await page.waitForTimeout(250); await page.locator('#screen').screenshot({ path: join(out_dir, a + '.png') }); }
    else if (kind === 'h') { await page.waitForTimeout(1500); await page.keyboard.down(KEY.call); await page.waitForTimeout(900); await page.locator('#screen').screenshot({ path: join(out_dir, a + '.png') }); await page.keyboard.up(KEY.call); }
    else if (kind === 'k') await page.keyboard.press(KEY[a]);
    else if (kind === 'n') for (let i = 0; i < Number(a); i++) await page.keyboard.press(KEY[b]);
    else if (kind === 'g') {   // the start map's cursor to the start place of realm cell <a> (Right steps to the next start), so a pair with the JS game starts in the same place
      for (let i = 0; i < 12; i++) {
        if ((await page.evaluate(() => window.__mbw.look())).cursor === Number(a)) break;
        await page.keyboard.press(KEY.right);
        await page.waitForTimeout(60);
      }
      const now = await page.evaluate(() => window.__mbw.look());
      console.log('cursor ' + now.cursor + (now.cursor === Number(a) ? ' ok' : ' NOT ' + a));
    }
    else throw new Error('step ' + step);
  }
  const look = await page.evaluate(() => (window.__mbw ? window.__mbw.look() : { seed: 'live (no test hook)', phase: '-' }));
  console.log('seed ' + look.seed + ' phase ' + look.phase + ' errors: ' + JSON.stringify(errors));
} finally { await browser.close(); if (server) server.close(); }
