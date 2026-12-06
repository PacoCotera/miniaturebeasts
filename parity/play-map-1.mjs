// The played test of the map's screen, in headless Chromium on the real page (a local folder, or a URL with --url): set out on seed 61, walk a few steps and Call in the first place, open the menu and its Map (the
// reach size), Call (the whole land), Call (the reach again), Back. The map's picture has the land's own colours on the tiles he has seen (every tile of his place that the veil lifted shows the pixels of map.bin's
// picture, not the survey's block), the game is as it was (no light spent, no Call counted, nothing saved), and Back is the field again.
// usage: node parity/play-map-1.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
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
const BAR_H = 32;                                   // the view's top on the screen
const REACH = { x: 45, y: 56, place: 5 };           // the range-2 window: 5 x 5 places of 72 x 84 pixels, centred in the 450 x 532 view
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const land = join(root, 'baked/land', SET_LAND_VERSION, 'seeds', String(SEED));
const map = mapfile_new();
mapfile_load(map, new Uint8Array(readFileSync(join(land, 'map.bin'))));
const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];

const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(120); return look(); };
  const shot = async (name) => { if (stills) await page.locator('#screen').screenshot({ path: join(stills, name + '.png') }); };
  const pixels = () => page.evaluate(() => {
    const c = document.getElementById('screen');
    const t = document.createElement('canvas');
    t.width = c.width; t.height = c.height;
    const x = t.getContext('2d');
    x.drawImage(c, 0, 0);
    return { w: c.width, data: Array.from(x.getImageData(0, 0, c.width, c.height).data) };
  });

  await press('Enter');
  let r = await press('Enter');
  say('set out into the first place', r.phase === 2);
  for (const k of ['c', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'c', 'ArrowDown', 'ArrowRight']) r = await press(k);
  const before = r;
  const seen_n = before.seen.reduce((n, row) => n + row.toString(2).split('1').length - 1, 0);
  say('he has walked and called: tiles are lifted', seen_n > 40, 'seen ' + seen_n);
  await press('Escape');
  r = await press('Enter');
  say('the menu\'s first row is the Map: it opens at the reach size', r.map_open === 1 && r.map_size === 0 && r.menu === 0, JSON.stringify([r.map_open, r.map_size, r.menu]));
  await shot('map-reach');
  const shown = await pixels();
  const cell = before.cell;
  const pic = new Uint8Array(72 * 84);
  say('the land has this place', mapfile_place(map, 0, cell, pic) === 1);
  const px = REACH.x + 2 * 72, py = REACH.y + 2 * 84 + BAR_H;   // his place is the middle one: he set out from here
  const near_mark = (x, y) => x < 9 || x >= 63 || y < 9 || y >= 75;   // the corner marks of his place; the pawn and the flag are inside it
  const clear_of_pawn = (x, y) => !(x >= 20 && x < 52 && y >= 26 && y < 58);
  const clear_of_flag = (x, y) => Math.abs(x - (map.flag_x[cell] * 3 + 1)) > 10 && Math.abs(y - (map.flag_y[cell] * 3 + 1)) > 10;
  let checked = 0, full = 0;
  for (let ty = 0; ty < 28; ty++) {
    for (let tx = 0; tx < 24; tx++) {
      if (((before.seen[ty] >>> tx) & 1) === 0) continue;
      const x = tx * 3 + 1, y = ty * 3 + 1;
      if (near_mark(x, y) || !clear_of_pawn(x, y) || !clear_of_flag(x, y)) continue;
      const rgb = palette[pic[y * 72 + x]];
      const at = ((py + y) * shown.w + px + x) * 4;
      checked += 1;
      const q = (v) => [v[0] >> 3, v[1] >> 2, v[2] >> 3].join();   // the screen is 16-bit colour: both sides cut to 5, 6 and 5 bits
      if (q(shown.data.slice(at, at + 3)) === q([rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255])) full += 1;
      else if (checked - full < 4) console.log('  tile ' + tx + ',' + ty + ' screen (' + (px + x) + ',' + (py + y) + ') has ' + shown.data.slice(at, at + 3).join(',') + ' of a canvas ' + shown.w + ' wide, the picture says ' + [rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255].join(','));
    }
  }
  say('the map has full colour where he walked: the lifted tiles show the land\'s own pixels', checked > 20 && full === checked, `${full} of ${checked}`);
  const took = await page.evaluate(() => {   // the Call key down and up in the page itself: the press, the whole land drawn into the view and the screen's own redraw, one after another
    const t0 = performance.now();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'c' }));
    return performance.now() - t0;
  });
  console.log('     the Call that draws the whole land took ' + took.toFixed(1) + ' ms in the page (headless Chromium)');
  r = await look();
  say('Call changes to the whole land', r.map_open === 1 && r.map_size === 1, JSON.stringify([r.map_open, r.map_size]));
  await shot('map-whole');
  r = await press('c');
  say('Call again changes back to the reach', r.map_open === 1 && r.map_size === 0);
  r = await press('Escape');
  say('Back closes the map to the field', r.map_open === 0 && r.menu === 0 && r.phase === 2);
  say('nothing was spent, called or moved', r.spent === before.spent && r.calls === before.calls && r.x === before.x && r.y === before.y && r.days === before.days, JSON.stringify([r.spent, before.spent, r.calls, before.calls]));
  say('nothing was saved by the map', r.saved === before.saved, JSON.stringify([r.saved, before.saved]));
  say('no page error', errors.filter((e) => !/404/.test(e)).length === 0, errors.join(' | '));
} finally { await browser.close(); if (server) server.close(); }
console.log(bad === 0 ? 'all ok' : bad + ' failed');
process.exitCode = bad === 0 ? 0 : 1;
