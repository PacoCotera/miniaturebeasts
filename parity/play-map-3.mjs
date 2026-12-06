// The played test of the map's step 3 on the real page (headless Chromium, a local folder or --url), in two plays:
//   seed 70, from place 221: its west side is a gate (code 7), and the landmark of place 236 stands south west. He is put on the west side by
//     the page's test hook (scree lies between) and Calls (the gate is learned; a pod buried at his side is found by the Call), opens the menu's Map at the reach and sees the landmark's "?",
//     the gate on the middle of the west side, the pod and the cursor on his place; the pad takes the cursor to each edge of the reach and of
//     the land; Call to the whole land and back puts the cursor on his place when the reach does not show it;
//   seed 64, from place 201: a landmark stands in the place east of it, at tile (9, 17). The Map at the reach draws its "?"; he walks into that
//     place; the Map now draws the found piece on the same tile (a place he has been in is seen whole).
// A piece is looked for on the screen by the share of its opaque pixels that match the screen's own (16-bit) colours.
// usage: node parity/play-map-3.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { MAPPIECE_NAME } from '../src/data/map.mjs';
import { mapart_load } from '../src/store/mapart.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BAR_H = 32;                                    // the view's top on the screen
const COLS = 16;
const col = (cell) => cell % COLS;
const row = (cell) => (cell / COLS) | 0;
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const loaded = mapart_load(Uint8Array.from(readFileSync(join(root, 'baked/pack/mapmarks.pack'))));
const art = Object.fromEntries(MAPPIECE_NAME.map((name, code) => [name, { w: loaded.widths[code], h: loaded.heights[code], pixels: loaded.pixels[code] }]));
const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];
const quantised = (rgb) => [rgb >> 19 & 31, rgb >> 10 & 63, rgb >> 3 & 31].join();

// What a play can do on its page: look, press, still, and the screen's pixels.
async function page_open(browser, seed, server) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(seed) + 0.5) / SET_SEEDS.length);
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

// The share of the opaque pixels of piece `name` that match the screen when its middle stands at view pixel (x, y). `covered` is a rectangle
// { x, y, w, h } of view pixels that something drawn later (him, the cursor's frame) may cover: its pixels are left out.
function share(shown, name, x, y, covered = null) {
  const piece = art[name];
  let opaque = 0, same = 0;
  for (let j = 0; j < piece.h; j++) {
    for (let i = 0; i < piece.w; i++) {
      const number = piece.pixels[j * piece.w + i];
      const view_x = x - (piece.w >> 1) + i, view_y = y - (piece.h >> 1) + j;
      const under = covered !== null && view_x >= covered.x && view_x < covered.x + covered.w && view_y >= covered.y && view_y < covered.y + covered.h;
      if (number === 256 || under) continue;
      opaque += 1;
      const at = ((BAR_H + y - (piece.h >> 1) + j) * shown.w + x - (piece.w >> 1) + i) * 4;
      if (quantised(shown.data[at] << 16 | shown.data[at + 1] << 8 | shown.data[at + 2]) === quantised(palette[number])) same += 1;
    }
  }
  return same / opaque;
}

// The corner of place `cell` on the whole land (24 x 28 pixels a place, centred across, scrolled to the cursor's place `focus`).
const whole_corner = (cell, focus) => [((450 - 16 * 24) >> 1) + col(cell) * 24, row(cell) * 28 - Math.min(20 * 28 - 532, Math.max(0, row(focus) * 28 + 14 - 266))];

// The corner of place `cell` in the reach window of range 2 round `flag` (5 x 5 places of 72 x 84 pixels, centred in the 450 x 532 view).
const corner = (cell, flag) => [45 + (col(cell) - (col(flag) - 2)) * 72, 56 + (row(cell) - (row(flag) - 2)) * 84];
const world = (state) => [col(state.cell) * 24 + state.x, row(state.cell) * 28 + state.y];

// Walks towards world tile `target` until within `near` tiles of it, a step at a time: the way that is nearest and least trodden. Returns the state.
async function walk_to(play, target, near, limit) {
  let now = await play.look();
  const visits = new Map();
  for (let steps = 0; steps < limit; steps++) {
    const [wx, wy] = world(now);
    if (Math.abs(wx - target[0]) + Math.abs(wy - target[1]) <= near) break;
    visits.set(wx + ',' + wy, (visits.get(wx + ',' + wy) || 0) + 1);
    const options = [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]]
      .map(([key, dx, dy]) => ({ key, cost: Math.abs(wx + dx - target[0]) + Math.abs(wy + dy - target[1]) + 4 * (visits.get((wx + dx) + ',' + (wy + dy)) || 0) }))
      .sort((first, second) => first.cost - second.cost);
    for (const option of options) {
      now = await play.press(option.key, 70);
      if (world(now)[0] !== wx || world(now)[1] !== wy) break;
    }
  }
  return now;
}

// Sets out from start place `start`: the start map's pad goes from one start light to the next (Down and Right on, Up and Left back), so Down
// until the cursor is on it; then two confirms.
async function set_out(play, start) {
  for (let i = 0; i < 12 && (await play.look()).cursor !== start; i++) await play.press('ArrowDown', 50);
  await play.press('Enter');
  return play.press('Enter');
}

// Opens the menu's Map (its row is the first, or the second when a wild one in sight has her page on top).
async function map_open(play) {
  await play.press('Escape');
  let now = await play.press('Enter');
  if (now.map_open !== 1) { await play.press('Escape'); await play.press('Escape'); await play.press('ArrowDown'); now = await play.press('Enter'); }   // her page came first and Back leaves it for the field: the menu again, down one row
  return now;
}

// Presses `key` `times` times and returns the last state.
async function repeat(play, key, times) {
  let now = null;
  for (let i = 0; i < times; i++) now = await play.press(key, 40);
  return now;
}

// Seed 70: the gate, the pod, the "?" and the cursor.
async function play_gate(browser, server) {
  const START = 221, LANDMARK = 236, TILE = [10, 22];
  const play = await page_open(browser, 70, server);
  let now = await set_out(play, START);
  say('seed 70: set out into place ' + START, now.phase === 2 && now.cell === START, JSON.stringify([now.phase, now.cell]));
  await play.page.evaluate((tile) => window.__mbw.pieces({ at: tile }), [1, now.y]);   // the page's test hook: the scree between him and the side is not walked
  now = await play.look();
  say('he stands at the west side of his place', now.cell === START && now.x === 1, JSON.stringify([now.cell, now.x]));
  await play.page.evaluate((spot) => window.__mbw.bury(spot[0], spot[1]), [now.x + 3, now.y]);
  now = await play.press('c', 250);
  say('the Call lifted tiles along the west side', now.seen.some((line) => (line & 1) === 1));
  say('the Call found the buried pod (it is no longer hidden)', now.pods.some((pod) => pod[3] === 0), JSON.stringify(now.pods));
  now = await map_open(play);
  say('the Map is open at the reach, the cursor on his place', now.map_open === 1 && now.map_size === 0 && now.map_cursor === START, JSON.stringify([now.map_open, now.map_size, now.map_cursor]));
  const shown = await play.pixels();
  const [px, py] = corner(START, START);
  const [lx, ly] = corner(LANDMARK, START);
  const marks = [
    ['the landmark\'s "?" is on its tile', 'landmark_q_20', lx + TILE[0] * 3 + 1, ly + TILE[1] * 3 + 1],
    ['the gate is on the middle of the west side', 'gate_20', px, py + 42],
  ];
  const pod = now.pods.find((entry) => entry[3] === 0);
  marks.push(['the pod is on its tile', 'pod_20', px + pod[0] * 3 + 1, py + pod[1] * 3 + 1]);
  for (const [what, name, x, y] of marks) say(what, share(shown, name, x, y) > 0.85, share(shown, name, x, y).toFixed(2));
  await play.shot('reach-gate-pod-cursor');
  now = await pad_round(play, START);
  now = await play.press('Escape');
  say('Back closes the map', now.map_open === 0 && now.phase === 2);
  say('no page error', play.errors.length === 0, play.errors.join(' | '));
}

// The pad on the open Map from `start`'s reach: each edge of the reach, the land's edges at the whole land, and the return to his place.
async function pad_round(play, start) {
  let now = await repeat(play, 'ArrowRight', 6);
  say('the reach stops the cursor two places right of the flag\'s place (the land\'s right edge)', col(now.map_cursor) === 15 && row(now.map_cursor) === row(start), String(now.map_cursor));
  now = await repeat(play, 'ArrowUp', 6);
  say('and two places up', row(now.map_cursor) === row(start) - 2, String(now.map_cursor));
  now = await repeat(play, 'ArrowLeft', 8);
  say('and two places left of the flag\'s place', col(now.map_cursor) === col(start) - 2, String(now.map_cursor));
  now = await repeat(play, 'ArrowDown', 8);
  say('and two places down', row(now.map_cursor) === row(start) + 2, String(now.map_cursor));
  now = await play.press('c');
  say('Call changes to the whole land, the cursor stays', now.map_size === 1 && now.map_cursor === col(start) - 2 + COLS * (row(start) + 2), JSON.stringify([now.map_size, now.map_cursor]));
  now = await repeat(play, 'ArrowUp', 30);
  now = await repeat(play, 'ArrowLeft', 20);
  say('the whole land lets it past the reach, to the land\'s top left corner', now.map_cursor === 0, String(now.map_cursor));
  await play.shot('whole-cursor-top');
  now = await repeat(play, 'ArrowDown', 30);
  say('and to the last row', row(now.map_cursor) === 19, String(now.map_cursor));
  await play.shot('whole-cursor-bottom');
  now = await play.press('c');
  say('Call back to the reach: the reach does not show it, so the cursor is on his place', now.map_size === 0 && now.map_cursor === start, JSON.stringify([now.map_size, now.map_cursor]));
  return now;
}

// Seed 64: the landmark of the place east of the start place, "?" and then found once he has walked in (a place he has been in is seen whole).
// Looked at on the whole land, where his square covers little of a piece; the pixels under it are left out of the share.
async function play_landmark(browser, server) {
  const START = 201, PLACE = 202, TILE = [9, 17];
  const play = await page_open(browser, 64, server);
  let now = await set_out(play, START);
  say('seed 64: set out into place ' + START, now.phase === 2 && now.cell === START, JSON.stringify([now.phase, now.cell]));
  now = await map_open(play);
  let shown = await play.pixels();
  const [rx, ry] = corner(PLACE, START);
  const asked = [rx + TILE[0] * 3 + 1, ry + TILE[1] * 3 + 1];
  const q = share(shown, 'landmark_q_20', asked[0], asked[1]);
  say('the Map at the reach draws the landmark\'s "?" on its tile in the place next door', q > 0.85, q.toFixed(2));
  await play.shot('reach-landmark-q');
  await play.press('Escape');
  now = await walk_to(play, [col(PLACE) * 24, world(now)[1]], 0, 120);
  say('he walked into the place', now.cell === PLACE, JSON.stringify([now.cell, now.x, now.y]));
  now = await map_open(play);
  now = await play.press('c');   // the whole land: his square covers a small part of the piece, the pawn at the reach would cover most of it
  shown = await play.pixels();
  const [wx, wy] = whole_corner(PLACE, PLACE);
  const him = { x: wx + 8, y: wy + 10, w: 8, h: 8 };
  const at = [wx + TILE[0], wy + TILE[1]];
  const found = share(shown, 'landmark_found_20', at[0], at[1], him);
  say('the Map draws the found piece on the tile and the "?" is gone (his square left out)', found > 0.85 && share(shown, 'landmark_q_20', at[0], at[1], him) < 0.5, found.toFixed(2));
  await play.shot('whole-landmark-found');
  say('no page error', play.errors.length === 0, play.errors.join(' | '));
}

const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  await play_gate(browser, server);
  await play_landmark(browser, server);
} finally { await browser.close(); if (server) server.close(); }
process.exitCode = bad === 0 ? 0 : 1;
console.log(bad === 0 ? 'played test ok' : bad + ' checks failed');
