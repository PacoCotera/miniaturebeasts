// The played test of what the map keeps of a walk (map step 3, second job) on the real page (headless Chromium, a local folder or --url), seed
// 61, motion off:
//   1. set out, go in, walk a few steps with a Loika stood in sight: she is named, and the menu's Map at the reach shows her piece (a Loika
//      last seen today) on a tile within a few of where she stood, and a dot of the trodden line on every tile he walked that falls on the
//      reach's lattice, none on a lattice tile he did not walk;
//   2. End expedition, the sealed screen, Next expedition, set out and go in again: the Map at the reach has no dots (the line is not kept
//      between expeditions) and her mark is still there (the piece when it is the same day, her kind's mini on an earlier one).
// A piece is looked for on the screen by the share of its opaque pixels that match the screen's own colours, as play-map-3.mjs does.
// usage: node parity/play-map-3b.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { VIEW_W, VIEW_H } from '../src/data/walk.mjs';
import { MAPCARD_ROOM, MAPPIECE_NAME } from '../src/data/map.mjs';
import { mapart_load } from '../src/store/mapart.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BAR_H = 32;                                    // the view's top on the screen
const COLS = 16;
const TILES_W = 24;
const TILES_H = 28;
const STEP = 4;                                      // the reach's lattice: a dot on every tile whose land x + land y is a multiple of this
const SEED = 61;
const LOIKA = 87;
let bad = 0;
const say = (what, ok, got = '') => { if (!ok) bad += 1; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + got)); };
if (stills) mkdirSync(stills, { recursive: true });

const loaded = mapart_load(Uint8Array.from(readFileSync(join(root, 'baked/pack/mapmarks.pack'))));
const art = Object.fromEntries(MAPPIECE_NAME.map((name, code) => [name, { w: loaded.widths[code], h: loaded.heights[code], pixels: loaded.pixels[code] }]));
const palette = JSON.parse(readFileSync(join(root, 'assets/walk/palette.json'), 'utf8')).tables['walk/palette'];
const quantised = (rgb) => [rgb >> 19 & 31, rgb >> 10 & 63, rgb >> 3 & 31].join();

async function page_open(browser, server) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return look(); };
  // the screen's own pixels at their true size (450 x 600), not the page's scaled picture of the canvas
  const shot = async (name) => {
    if (!stills) return;
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png').split(',')[1]);
    writeFileSync(join(stills, name + '.png'), Buffer.from(data, 'base64'));
  };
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

// The share of the opaque pixels of piece `name` that match the screen when its middle stands at view pixel (x, y); `covered` is a rectangle
// of view pixels something drawn later (him) may cover: its pixels are left out.
function share(shown, name, x, y, covered) {
  const piece = art[name];
  let opaque = 0;
  let same = 0;
  for (let j = 0; j < piece.h; j++) {
    for (let i = 0; i < piece.w; i++) {
      const number = piece.pixels[j * piece.w + i];
      const at_x = x - (piece.w >> 1) + i;
      const at_y = y - (piece.h >> 1) + j;
      const under = covered && at_x >= covered.x && at_x < covered.x + covered.w && at_y >= covered.y && at_y < covered.y + covered.h;
      if (number === 256 || under) continue;
      opaque += 1;
      const at = ((BAR_H + at_y) * shown.w + at_x) * 4;
      if (quantised(shown.data[at] << 16 | shown.data[at + 1] << 8 | shown.data[at + 2]) === quantised(palette[number])) same += 1;
    }
  }
  return opaque === 0 ? 0 : same / opaque;
}

// The corner of place `cell` in the menu's reach window of range 2 round `flag`: the 5 x 5 places and a ring, 7 x 7 of 72 x 84 pixels, centred
// across the view and above the card's room.
const RING_PLACES = 7;
const corner = (cell, flag) => [
  ((VIEW_W - RING_PLACES * 72) >> 1) + (cell % COLS - (flag % COLS - 3)) * 72,
  ((VIEW_H - MAPCARD_ROOM - RING_PLACES * 84) >> 1) + (((cell / COLS) | 0) - (((flag / COLS) | 0) - 3)) * 84,
];
// He stands on the middle of his place, drawn over what lies there.
const pawn_box = (cell) => { const [left, top] = corner(cell, cell); return { x: left + 36 - 17, y: top + 42 - 17, w: 34, h: 34 }; };
const tile_middle =(cell, flag_cell, x, y) => { const [left, top] = corner(cell, flag_cell); return [left + x * 3 + 1, top + y * 3 + 1]; };
const on_lattice = (cell, x, y) => ((cell % COLS) * TILES_W + x + ((cell / COLS) | 0) * TILES_H + y) % STEP === 0;

// The menu's Map: its row is the first, or the second when a wild one in sight has her page on top.
async function map_open(play) {
  await play.press('Escape');
  let now = await play.press('Enter');
  if (now.map_open !== 1) { await play.press('Escape'); await play.press('Escape'); await play.press('ArrowDown'); now = await play.press('Enter'); }
  return now;
}

// The first part: the walk, the Map, the marks.
async function first_walk(play, start) {
  let now = await play.press('Enter');
  now = await play.press('Enter');
  say('1. set out and into the place', now.phase === 2, 'phase ' + now.phase);
  const cell = now.cell;
  await play.page.evaluate((spec) => window.__mbw.stand(spec), [[LOIKA, now.x + 4, now.y, 1]]);
  const walked = [[now.x, now.y]];
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowRight']) {
    now = await play.press(key, 90);
    walked.push([now.x, now.y]);
  }
  say('1. she was named', now.named.includes(LOIKA));
  const hers = now.cr.find((entry) => entry[0] === LOIKA);
  now = await map_open(play);
  say('1. the Map is open', now.map_open === 1);
  await play.shot('1-map-reach');
  return { cell, walked, hers, days: now.days };
}

async function check_marks(play, walked, cell, hers, label) {
  const shown = await play.pixels();
  const pawn = pawn_box(cell);
  let dots = 0;
  // a dot lies under the other marks: one a Loika's piece (20 pixels wide) stands over is not looked for
  const [her_x, her_y] = tile_middle(cell, cell, hers[1], hers[2]);
  const lattice_walked = walked.filter(([x, y]) => on_lattice(cell, x, y)
    && (Math.abs(tile_middle(cell, cell, x, y)[0] - her_x) >= 20 || Math.abs(tile_middle(cell, cell, x, y)[1] - her_y) >= 20));
  const shares = [];
  for (const [x, y] of lattice_walked) {
    const [mx, my] = tile_middle(cell, cell, x, y);
    const got = share(shown, 'trodden_20', mx, my, pawn);
    shares.push(got.toFixed(2) + '@' + x + ',' + y + ' px ' + mx + ',' + my);
    if (got >= 0.7) dots += 1;   // two lattice tiles side by side on a diagonal (3 pixels apart) draw over each other
  }
  say(label + ': a dot on each walked lattice tile (' + dots + ' of ' + lattice_walked.length + ': ' + shares.join(' ') + ')', lattice_walked.length > 0 && dots === lattice_walked.length);
  let stray = 0;
  for (let y = 0; y < TILES_H; y++) for (let x = 0; x < TILES_W; x++) {
    if (!on_lattice(cell, x, y) || walked.some(([wx, wy]) => wx === x && wy === y)) continue;
    const [mx, my] = tile_middle(cell, cell, x, y);
    if (share(shown, 'trodden_20', mx, my, pawn) >= 0.9) stray += 1;
  }
  say(label + ': no dot on a lattice tile he did not walk (' + stray + ')', stray === 0);
  return shown;
}

// The tile of the place whose middle her piece fits the screen on best (the pawn, who stands over what lies on his own place, left out).
function her_piece_near(shown, cell) {
  let best = null;
  let best_share = 0.75;
  for (let y = 0; y < TILES_H; y++) for (let x = 0; x < TILES_W; x++) {
    const [mx, my] = tile_middle(cell, cell, x, y);
    const got = share(shown, 'loika_seen_20', mx, my, pawn_box(cell));
    if (got > best_share) { best = [x, y]; best_share = got; }
  }
  return best;
}

async function end_and_again(play) {
  let now = await play.look();
  for (let guard = 0; guard < 4 && (now.map_open === 1 || now.menu === 1 || now.face === 1); guard++) now = await play.press('Escape');   // the field
  for (let row = 0; row < 4 && now.end_case !== 1; row++) {                  // the menu's End expedition row, found by trying each
    now = await play.press('m');
    for (let down = 0; down < row; down++) now = await play.press('ArrowDown');
    now = await play.press('Enter', 150);
    for (let guard = 0; guard < 3 && now.end_case !== 1 && (now.map_open === 1 || now.menu === 1 || now.face === 1); guard++) now = await play.press('Escape');
  }
  say('2. End expedition opens the Case', now.end_case === 1);
  now = await play.press('Enter', 250);
  if (now.phase === 2) now = await play.press('Enter', 250);
  say('2. the expedition is over: the sealed screen, the number moves on (' + now.exp_n + ')', now.exp_n === 2, 'phase ' + now.phase);
  now = await play.press('Enter', 250);             // Next expedition: the start map
  now = await play.press('Enter', 250);             // set out
  now = await play.press('Enter', 250);             // into the place
  say('2. set out again and in: phase ' + now.phase, now.phase === 2, 'phase ' + now.phase);
  return now;
}

async function main() {
  const server = url ? null : await serve(root);
  const browser = await chromium.launch();
  const play = await page_open(browser, server);
  const walk = await first_walk(play, null);
  const shown = await check_marks(play, walk.walked, walk.cell, walk.hers, '1. the first expedition');
  const spot = her_piece_near(shown, walk.cell);
  say('1. her piece (a Loika last seen today) is on a tile' + (spot ? ' (' + spot + ', she stood at ' + (walk.hers ? walk.hers.slice(1, 3) : '?') + ')' : ''), spot !== null);
  if (spot && walk.hers) say('1. and within five tiles of where she stood', Math.abs(spot[0] - walk.hers[1]) <= 5 && Math.abs(spot[1] - walk.hers[2]) <= 5);
  let now = await end_and_again(play);
  await play.page.evaluate((spec) => window.__mbw.stand(spec), []);
  now = await map_open(play);
  await play.shot('2-map-second');
  const again = await play.pixels();
  let dots = 0;
  // the tile he came in on is trodden again by this expedition's own way in; every other tile of the first line is not
  for (const [x, y] of walk.walked.slice(1)) {
    if (on_lattice(walk.cell, x, y) && share(again, 'trodden_20', ...tile_middle(walk.cell, walk.cell, x, y), null) >= 0.9) dots += 1;
  }
  say('2. the second expedition has no dot of the first one\'s line (' + dots + ')', dots === 0);
  // her piece when the world turn is the one she was seen on; on a later one her kind's mini stands there instead (the stills show it)
  if (now.days === walk.days) {
    const again_spot = her_piece_near(again, walk.cell);
    say('2. her piece is on the same tile (' + again_spot + ')', again_spot !== null && spot !== null && again_spot[0] === spot[0] && again_spot[1] === spot[1]);
  } else console.log('note 2. the world turn moved (' + walk.days + ' to ' + now.days + '): her mark is her kind\'s mini, see the still');
  say('no page error', play.errors.length === 0, play.errors.join(' | '));
  await browser.close();
  if (server) server.close();
  console.log(bad === 0 ? 'played test ok' : 'played test FAILED: ' + bad);
  process.exit(bad === 0 ? 0 : 1);
}

main();
