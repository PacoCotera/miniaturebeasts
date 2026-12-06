// The played test of the weather on the map (map step 3W) on the real page (headless Chromium, a local folder or --url), seed 1 set out from
// place 196, the band put over his column and the two beside it by the page's test hook (columns 3 to 5, moving east):
//   1. the reach view at the set-out: every pixel of a covered place is the light's `storm` table on the pixel the same place has without the
//      band, a place beside the band is unchanged, the west edge is cream in 3 on, 3 off, the bolt is on the screen;
//   2. he steps (right and left in turn) under the band's rain until a strike is aimed: the aimed place shows the yellow dots on the 4 x 4
//      grid, 6 of 16, and nothing but him, the bolt and the cursor's brackets over them;
//   3. the menu's Map at the reach, then Call: the whole land shows the same band (two cream dashed columns 72 px apart and the bolt).
// A pixel is read from the screen's canvas and matched through the palette's 16-bit colours, as parity/play-map-3.mjs does.
// usage: node parity/play-map-3w.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { BAYER4 } from '../src/data/walk.mjs';
import { PHASE_MAP } from '../src/data/expedition.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BAR_H = 32;                                      // the view's top on the screen
const START = 196;
const STEPS = 90;                                      // steps he may take before a strike has to be aimed
const AIM_LEVEL = 6;
const YELLOW = 42;
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];
const storm = JSON.parse(readFileSync(join(root, 'baked/light.json'), 'utf8')).storm;
const cream = JSON.parse(readFileSync(join(root, 'baked/realm.json'), 'utf8')).colours.cream;
const quantised = (rgb) => [rgb >> 19 & 31, rgb >> 10 & 63, rgb >> 3 & 31].join();
const number_of = new Map();
palette.forEach((rgb, number) => { if (!number_of.has(quantised(rgb))) number_of.set(quantised(rgb), number); });

// The screen's pixel (x, y of the view) as the quantised colour string.
const colour_at = (shown, x, y) => {
  const at = ((BAR_H + y) * shown.w + x) * 4;
  return quantised(shown.data[at] << 16 | shown.data[at + 1] << 8 | shown.data[at + 2]);
};
const colour_of = (number) => quantised(palette[number]);

async function page_open(browser, server) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(1) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return look(); };
  const shot = async (name) => { if (stills) await page.locator('#screen').screenshot({ path: join(stills, name + '.png') }); };
  const pixels = () => page.evaluate(() => {
    const canvas = document.getElementById('screen');
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d');
    context.drawImage(canvas, 0, 0);
    return { w: canvas.width, data: Array.from(context.getImageData(0, 0, canvas.width, canvas.height).data) };
  });
  return { page, errors, look, press, shot, pixels };
}

// The reach at range 2 round 196 (column 4, row 12): place (i, j) of the window has its corner at (45 + 72 i, 56 + 84 j) of the view.
const corner = (i, j) => [45 + 72 * i, 56 + 84 * j];

// The covered places' pixels (columns 3 to 5 are window columns 1 to 3), below the bolt's rows, are the storm table's answer on the plain ones.
function check_dark(plain, stormy) {
  let wrong = 0, total = 0;
  const [left, top] = corner(1, 0);
  for (let y = top; y < top + 84; y++) {
    for (let x = left + 1; x < left + 72; x++) {
      total += 1;
      if (colour_at(stormy, x, y) !== colour_of(storm[number_of.get(colour_at(plain, x, y))])) wrong += 1;
    }
  }
  say('a covered place is the storm table on the plain pixels (' + total + ' pixels)', wrong === 0, wrong + ' wrong');
  let changed = 0;
  const [other_left, other_top] = corner(4, 0);
  for (let y = other_top; y < other_top + 84; y++) for (let x = other_left; x < other_left + 72; x++) if (colour_at(stormy, x, y) !== colour_at(plain, x, y)) changed += 1;
  say('a place beside the band is unchanged', changed === 0, changed + ' changed');
}

// The west edge is the cream dash: 3 pixels on, 3 off, from the top of the land.
function check_edge(stormy) {
  const [edge_x, top] = corner(1, 0);
  const want = [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? 'cream' : 'other'));
  const got = [0, 1, 2, 3, 4, 5].map((i) => (colour_at(stormy, edge_x, top + i) === colour_of(cream) ? 'cream' : 'other'));
  say('the west edge is cream 3 on, 3 off from the top of the land', want.join() === got.join(), got.join());
}

// Counts the pixels of the yellow dots in each place of the reach: the place with most and its count.
function aimed_place(shown) {
  let best = { i: -1, j: -1, n: 0 };
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 5; i++) {
      const [left, top] = corner(i, j);
      let n = 0;
      for (let y = top; y < top + 84; y++) for (let x = left; x < left + 72; x++) if (colour_at(shown, x, y) === colour_of(YELLOW)) n += 1;
      if (n > best.n) best = { i, j, n };
    }
  }
  return best;
}

// The yellow of the aimed place is the 4 x 4 grid's 6 of 16, outside the bolt (12 x 16 in the middle) and him (his place is not this one).
function check_dots(shown, place) {
  const [left, top] = corner(place.i, place.j);
  const bolt = { x: left + ((72 - 12) >> 1), y: top + ((84 - 16) >> 1) };
  let wrong = 0, total = 0;
  for (let y = top; y < top + 84; y++) {
    for (let x = left; x < left + 72; x++) {
      if (x >= bolt.x && x < bolt.x + 12 && y >= bolt.y && y < bolt.y + 16) continue;
      total += 1;
      const dot = BAYER4[(y & 3) * 4 + (x & 3)] < AIM_LEVEL;
      if (dot !== (colour_at(shown, x, y) === colour_of(YELLOW))) wrong += 1;
    }
  }
  say('the aimed place (window ' + place.i + ', ' + place.j + ') is dotted on the grid, 6 of 16 (' + total + ' pixels)', wrong <= total / 50, wrong + ' off');
}

// The columns of the view with a cream dashed line on the whole land: those with at least 60 cream pixels.
function cream_columns(shown) {
  const out = [];
  for (let x = 0; x < 450; x++) {
    let n = 0;
    for (let y = 0; y < 532; y++) if (colour_at(shown, x, y) === colour_of(cream)) n += 1;
    if (n >= 60) out.push(x);
  }
  return out;
}

async function play(browser, server) {
  const at = await page_open(browser, server);
  for (let i = 0; i < 12 && (await at.look()).cursor !== START; i++) await at.press('ArrowDown', 50);
  const out = await at.press('Enter', 1500);
  say('set out: the reach view', out.phase === PHASE_MAP, JSON.stringify([out.phase, out.cursor]));
  await at.page.waitForTimeout(800);
  const plain = await at.pixels();
  await at.page.evaluate(() => window.__mbw.weather({ band: [3, 1, 0] }));
  await at.page.waitForTimeout(400);
  const stormy = await at.pixels();
  await at.shot('1-reach-band');
  check_dark(plain, stormy);
  check_edge(stormy);
  let aimed = null;
  for (let step = 0; step < STEPS && aimed === null; step++) {
    await at.press(step % 2 === 0 ? 'ArrowRight' : 'ArrowLeft', 90);
    const shown = await at.pixels();
    const place = aimed_place(shown);
    if (place.n > 1500) aimed = { shown, place, step };
  }
  say('a strike is aimed within ' + STEPS + ' steps under the rain', aimed !== null);
  if (aimed !== null) { await at.shot('2-aimed'); check_dots(aimed.shown, aimed.place); }
  await at.press('Enter', 1500);   // go into the place he stands in: the menu's Map is a place's
  await at.press('Escape');
  const menu = await at.press('Enter');
  say('the menu\'s Map is open at the reach', menu.map_open === 1 && menu.map_size === 0, JSON.stringify([menu.map_open, menu.map_size]));
  await at.press('c');
  await at.page.waitForTimeout(400);
  const whole = await at.pixels();
  await at.shot('3-whole');
  const lines = cream_columns(whole);
  say('the whole land shows the band: two cream dashed columns 72 px apart', lines.length >= 2 && lines.some((x) => lines.includes(x + 71)), lines.join());
  say('no page error', at.errors.length === 0, at.errors.join('; '));
}

const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try { await play(browser, server); } finally { await browser.close(); if (server) server.close(); }
console.log(bad === 0 ? 'played test ok' : 'played test FAILED: ' + bad);
process.exit(bad === 0 ? 0 : 1);
