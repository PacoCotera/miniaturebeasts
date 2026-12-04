// The played test of the top bar's corner map and look around (map step 2), in headless Chromium on the real page (a local folder, or a URL with --url):
// set out on seed 61, walk a little and Call. The corner (the page's #screen canvas at 4, 2, 24 x 28) shows his place: after the Call every lifted tile is the
// map file's 1 px picture (the page's own pixels, not a stand-in), and in the instant after the Call the tiles it lifted are the flash's bright colour, except
// with reduced motion, where they show their picture at once. The corner does not change when nothing happens. Holding Call shows the land next door as the
// survey's blocks, not as the dark. The exit code is the number of FAIL lines.
// usage: node parity/play-corner-2.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { mapfile_new, mapfile_load, mapfile_place } from '../src/store/mapfile.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 61;
const CORNER = { x: 4, y: 2, w: 24, h: 28 };
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const map = mapfile_new();
mapfile_load(map, new Uint8Array(readFileSync(join(root, 'baked/land', SET_LAND_VERSION, 'seeds', String(SEED), 'map.bin'))));
const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];
const colours = JSON.parse(readFileSync(join(root, 'baked/realm.json'), 'utf8')).colours;
// the screen is 16-bit colour: both sides cut to 5, 6 and 5 bits
const quant = (r, g, b) => [r >> 3, g >> 2, b >> 3].join();
const of_palette = (n) => quant(palette[n] >> 16 & 255, palette[n] >> 8 & 255, palette[n] & 255);
const lifted_in = (rows) => rows.map((row, y) => Array.from({ length: 24 }, (_, x) => ((row >>> x) & 1) === 1 ? y * 24 + x : -1).filter((i) => i >= 0)).flat();

const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  for (const reduced of [false, true]) {
    const name = reduced ? 'reduced motion: ' : '';
    const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
    await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    const look = () => page.evaluate(() => window.__mbw.look());
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(120); return look(); };
    // the canvas's pixels at a rectangle, each quantised as the screen is
    const pixels = (r) => page.evaluate((c) => {
      const canvas = document.getElementById('screen');
      const t = document.createElement('canvas');
      t.width = canvas.width; t.height = canvas.height;
      const x = t.getContext('2d');
      x.drawImage(canvas, 0, 0);
      const d = x.getImageData(c.x, c.y, c.w, c.h).data;
      return Array.from({ length: c.w * c.h }, (_, i) => [d[i * 4] >> 3, d[i * 4 + 1] >> 2, d[i * 4 + 2] >> 3].join());
    }, r);

    await press('Enter');
    await press('Enter');
    for (let i = 0; i < 3; i++) await press('ArrowLeft');
    const was = await look();
    const placed = was.cell;
    await page.keyboard.press('c');
    const first = await pixels(CORNER);   // the instant after the Call
    await page.waitForTimeout(600);
    const after = await pixels(CORNER);
    const now = await look();
    const rows_were = was.seen, rows_now = now.seen;
    const fresh = lifted_in(rows_now.map((row, y) => row & ~rows_were[y]));
    say(name + 'the Call lifted tiles', fresh.length > 10, fresh.length);

    const pic = new Uint8Array(24 * 28);
    say(name + 'the land has this place at one pixel a tile', mapfile_place(map, 2, placed, pic) === 1);
    const him = now.y * 24 + now.x;
    const all = lifted_in(rows_now).filter((i) => i !== him);
    const plain = all.filter((i) => after[i] === of_palette(pic[i]));
    say(name + 'every lifted tile of the corner is the map file\'s own pixel', plain.length === all.length, plain.length + ' of ' + all.length);
    const cream = of_palette(colours.cream);
    const bright = fresh.filter((i) => first[i] === cream && i !== him).length;
    if (reduced) say(name + 'no flash: the tiles the Call lifted show their picture at once', bright === 0, bright + ' bright');
    else say('the tiles the Call lifted flash in the bright colour in the instant after it', bright > fresh.length / 2, bright + ' of ' + fresh.length);
    say(name + 'he is on his pixel in the realm\'s orange', after[him] === of_palette(colours.orange), after[him]);
    const later = await pixels(CORNER);
    say(name + 'the corner does not change when nothing happens', later.every((p, i) => p === after[i]));
    if (stills) await page.locator('#screen').screenshot({ path: join(stills, 'corner-after' + (reduced ? '-reduced' : '') + '.png') });

    if (!reduced) {
      await page.waitForTimeout(1500);
      await page.keyboard.down('c');
      await page.waitForTimeout(900);
      const beside = await pixels({ x: 20, y: 300, w: 60, h: 40 });   // the land next door, left of his place
      if (stills) await page.locator('#screen').screenshot({ path: join(stills, 'peek-held.png') });
      await page.keyboard.up('c');
      const dark = new Set([of_palette(colours.ink), of_palette(colours.night)]);
      const blocks = beside.filter((p) => !dark.has(p)).length;
      say('holding Call shows the land next door as the survey\'s blocks, not the dark', blocks > beside.length / 2, blocks + ' of ' + beside.length);
    }
    say(name + 'no page error', errors.filter((e) => !/404/.test(e)).length === 0, errors.join(' | '));
    await page.close();
  }
} finally { await browser.close(); if (server) server.close(); }
console.log(bad === 0 ? 'all ok' : bad + ' failed');
process.exit(bad);
