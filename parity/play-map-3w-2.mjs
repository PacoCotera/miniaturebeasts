// The played test of the reach on the map (map step 3W, second job) on the real page (headless Chromium, a local folder), seed 1 set out from
// place 196, motion asked for:
//   1. the reach view at the set-out: the dashed square on the outermost pixels of the 5 x 5 places (6 on 6 off, cream) and the ring of land
//      past it (no pixel of the first ring place is the map's dark);
//   2. a press toward a place past the reach: the pawn's place differs in frames taken at 0, 40, 80, 120 ms of the bump and is back at 160 ms;
//      what differs lies inside the pawn's own box, the corner marks stay put (a refused press makes the bump through the event table);
//   3. Back, down to the Map row, ✓: the whole land with the dashed square (4 on 4 off); Call: the reach with its square; Back: the reach
//      view again, nothing spent, nothing saved, the light as before.
// A pixel is read from the screen's canvas and matched through the palette's 16-bit colours, as parity/play-map-3w.mjs does.
// usage: node parity/play-map-3w-2.mjs [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { PHASE_MAP } from '../src/data/expedition.mjs';
import { map_whole_top } from '../src/render/map.mjs';
import { MAPCARD_ROOM } from '../src/data/map.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const stills = args.indexOf('--stills') >= 0 ? args[args.indexOf('--stills') + 1] : null;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BAR_H = 32;                                      // the view's top on the screen
const START = 196;
const COLS = 16;
const PLACE = { w: 72, h: 84 };                        // a place at the reach's first tier: 3 px a tile
const PAWN_BOX = 34;                                   // the pawn's 32 px and the pixel he moves
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];
const colours = JSON.parse(readFileSync(join(root, 'baked/realm.json'), 'utf8')).colours;
const quantised = (rgb) => [rgb >> 19 & 31, rgb >> 10 & 63, rgb >> 3 & 31].join();
const colour_of = (number) => quantised(palette[number]);
const CREAM = colour_of(colours.cream);
const DARK = [colours.ink, colours.night].map(colour_of);

// The screen's pixel (x, y of the view) in a snapshot {w, data}, as the quantised colour string.
const colour_at = (shown, x, y) => {
  const at = ((BAR_H + y) * shown.w + x) * 4;
  return quantised(shown.data[at] << 16 | shown.data[at + 1] << 8 | shown.data[at + 2]);
};

async function page_open(browser, server) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'no-preference' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(1) + 0.5) / SET_SEEDS.length);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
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

// A dashed line of the square along x (across 1) or y (across 0) from (x, y): the cream pixels are the first `on` of each `on + off`.
function dashed(shown, x, y, across, dash, len) {
  let wrong = 0;
  for (let i = 0; i < len - 1; i++) {
    const colour = across === 1 ? colour_at(shown, x + i, y) : colour_at(shown, x, y + i);
    if ((colour === CREAM) !== (i % (dash.on + dash.off) < dash.on)) wrong += 1;
  }
  return wrong;
}

// Presses `key` in the page itself and takes the place's rectangle of the canvas at every animation frame for 280 ms after it, with the time
// of each. Returns the frames as { ms, data }, or null when the press went (no bump was made).
async function bump_frames(at, key, rect) {
  return at.page.evaluate(([name, area]) => new Promise((done) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true }));
    if (window.__mbw.look().fx.bump !== 1) { done(null); return; }
    const canvas = document.getElementById('screen');
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d');
    const frames = [];
    const start = performance.now();
    const tick = () => {
      context.drawImage(canvas, 0, 0);
      frames.push({ ms: Math.round(performance.now() - start), data: Array.from(context.getImageData(area.x, area.y, area.w, area.h).data) });
      if (performance.now() - start < 280) requestAnimationFrame(tick); else done(frames);
    };
    requestAnimationFrame(tick);
  }), [key, rect]);
}

// How many pixels differ between two frames of a rectangle, and how many of them lie outside the pawn's box in the middle of the place.
function frame_diff(first, second, rect) {
  let all = 0, outside = 0;
  for (let j = 0; j < rect.h; j++) {
    for (let i = 0; i < rect.w; i++) {
      const at = (j * rect.w + i) * 4;
      if (first[at] === second[at] && first[at + 1] === second[at + 1] && first[at + 2] === second[at + 2]) continue;
      all += 1;
      const inside = Math.abs(i - (rect.w >> 1)) <= PAWN_BOX / 2 && Math.abs(j - (rect.h >> 1)) <= PAWN_BOX / 2;
      if (!inside) outside += 1;
    }
  }
  return { all, outside };
}

async function check_reach(at, up) {
  const shown = await at.pixels();
  say('the square, top: 6 on 6 off from (45, 56)', dashed(shown, 45, 56 - up, 1, { on: 6, off: 6 }, 360) === 0);
  say('the square, left, right and bottom', dashed(shown, 45, 56 - up, 0, { on: 6, off: 6 }, 420) + dashed(shown, 404, 56 - up, 0, { on: 6, off: 6 }, 420)
    + dashed(shown, 45, 475 - up, 1, { on: 6, off: 6 }, 360) === 0);
  let dark = 0, total = 0;
  for (let y = 100; y < 400; y += 7) for (let x = 2; x < 44; x += 3) { total += 1; if (DARK.includes(colour_at(shown, x, y))) dark += 1; }
  say('the ring: the place left of the square is land, not the map\'s dark (' + dark + ' of ' + total + ' sampled pixels dark)', dark < total / 4);
}

// Walks toward the west until a press is refused (the reach is 2 places) and checks the bump's frames.
async function check_bump(at) {
  const cell = (await at.look()).cell;
  const rect = { x: 45 + PLACE.w * (cell % COLS - (START % COLS) + 2), y: BAR_H + 56 + PLACE.h * (((cell / COLS) | 0) - ((START / COLS) | 0) + 2), w: PLACE.w, h: PLACE.h };
  let frames = null;
  for (let tries = 0; tries < 8 && frames === null; tries++) {
    const here = await at.look();
    rect.x = 45 + PLACE.w * (here.cell % COLS - (START % COLS) + 2);
    rect.y = BAR_H + 56 + PLACE.h * (((here.cell / COLS) | 0) - ((START / COLS) | 0) + 2);
    frames = await bump_frames(at, 'ArrowLeft', rect);
    await at.page.waitForTimeout(300);
  }
  say('a press toward a place past the reach (or a side that does not open) makes the bump', frames !== null);
  if (frames === null) return;
  const settled = frames[frames.length - 1].data;                      // 280 ms on: the bump is long over
  const moved = frames.filter((frame) => frame.ms < 150 && frame_diff(frame.data, settled, rect).all > 0);
  say('frames inside the 160 ms differ from the settled picture (' + moved.length + ' of ' + frames.filter((frame) => frame.ms < 150).length + ')', moved.length >= 2);
  const sides = new Set(moved.map((frame) => JSON.stringify(frame_diff(frame.data, moved[0].data, rect))));
  say('the pawn is moved to two places (the bump\'s left and right), not more', moved.every((frame) => frame_diff(frame.data, settled, rect).all > 0)
    && new Set(moved.map((frame) => frame.data.join())).size === 2, [...sides].join(' '));
  const worst = Math.max(...frames.map((frame) => frame_diff(frame.data, settled, rect).outside));
  say('only the pawn moves: the corner marks and the land stay put (' + worst + ' pixels differ outside his box)', worst === 0);
  const late = frames.filter((frame) => frame.ms >= 200);
  say('from 200 ms on he is back where he stood', late.length > 0 && late.every((frame) => frame_diff(frame.data, settled, rect).all === 0));
}

async function check_map_row(at) {
  const before = await at.press('Escape');   // the menu is open: the page has saved what the set-out left, the Map's round must add nothing
  await at.shot('4-menu');
  const menu = await at.press('ArrowDown');
  say('the menu is open on the reach view', menu.menu === 1 && menu.phase === PHASE_MAP, JSON.stringify([menu.menu, menu.phase]));
  const opened = await at.press('Enter', 500);
  say('the Map row opens the whole land (size 1)', opened.map_open === 1 && opened.map_size === 1, JSON.stringify([opened.map_open, opened.map_size]));
  await at.shot('5-whole');
  const whole = await at.pixels();
  const left = 33 + ((START % COLS) - 2) * 24;
  const top = (((START / COLS) | 0) - 2) * 28 - map_whole_top(opened.cell, MAPCARD_ROOM);
  const wrong = dashed(whole, left, top, 1, { on: 4, off: 4 }, 5 * 24) + dashed(whole, left, top, 0, { on: 4, off: 4 }, 5 * 28);
  say('the whole land has the dashed square, 4 on 4 off, on the reach\'s places', wrong === 0, wrong + ' wrong');
  const called = await at.press('c', 500);
  say('Call changes to the reach', called.map_open === 1 && called.map_size === 0, JSON.stringify([called.map_open, called.map_size]));
  await check_reach(at, MAPCARD_ROOM >> 1);
  const back = await at.press('Escape', 500);
  await at.shot('6-reach-again');
  say('Back closes the map to the reach view', back.map_open === 0 && back.phase === PHASE_MAP, JSON.stringify([back.map_open, back.phase]));
  say('nothing spent, no turn, nothing saved, the light as before', back.spent === before.spent && back.days === before.days
    && back.level === before.level && back.saved === before.saved, JSON.stringify([before.spent, back.spent, before.level, back.level, before.saved, back.saved]));
}

async function play(browser, server) {
  const at = await page_open(browser, server);
  for (let i = 0; i < 12 && (await at.look()).cursor !== START; i++) await at.press('ArrowDown', 50);
  const out = await at.press('Enter', 1500);
  say('set out: the reach view', out.phase === PHASE_MAP, JSON.stringify([out.phase, out.cursor]));
  await at.page.waitForTimeout(800);
  await at.shot('1-reach');
  await check_reach(at, 0);
  await check_map_row(at);
  await check_bump(at);
  say('no page error', at.errors.length === 0, at.errors.join('; '));
}

const server = await serve(root, 0);
const browser = await chromium.launch();
try { await play(browser, server); } finally { await browser.close(); server.close(); }
console.log(bad === 0 ? 'played test ok' : 'played test FAILED: ' + bad);
process.exit(bad === 0 ? 0 : 1);
