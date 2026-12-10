// Tests of the Station's map pane (render/mappane.mjs) on the small land of render/map-fixture.test.mjs: the pane is the map drawer's own
// picture of the same window but for the room's named changes (no weather, his marks on top, the Loikas hidden where the way runs, the
// trodden line in the room's colour), and the outline is exactly the tiles seen now and not at the last dock.
// Each piece of the map art is a solid square of its own colour, so a pixel says which piece stands there.
// Run: node --test src/render/mappane.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapfile_place } from '../store/mapfile.mjs';
import { told_table, fade, land_make, FLAG, LM_CELL } from './map-fixture.test.mjs';
import { map_window_draw } from './map.mjs';
import { mapweather_new } from './mapweather.mjs';
import {
  mappane_new, mappane_draw, mappane_seen_new, mappane_seen_take, MAPPANE_W, MAPPANE_H, MAPPANE_COLS, MAPPANE_ROWS, MAPPANE_LEVEL,
  MAPPANE_LEVEL_WHOLE,
} from './mappane.mjs';
import { game_new, game_set_target, game_trod_put } from '../state/game.mjs';
import { her_seen_put } from '../state/her.mjs';
import { own_marks_put } from '../state/own-marks.mjs';
import { stones_new } from '../state/stones.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import {
  MAP_SIZE_REACH, MAPPIECES, MAPPIECE_NAME, MAPPIECE_FLAG_20, MAPPIECE_LOIKA_SEEN_20, MAPPIECE_MARK_20, MAPPIECE_TRODDEN_20, MAP_SHOW,
  LAYER_TRAIL, MARK_DISC, MAPTROD_WHITE, MAPFOG_COLOUR, MAP_SIZE_WHOLE, MAPTROD_ROOM,
} from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

const INK = 1, NIGHT = 2, ORANGE = 3, AMBER = 5;
const TROD = 250;                          // the colour a test asks the trodden dot to be drawn in
const COL = 2, ROW = 2;                    // the window's first place: the land's last 14 columns and rows 2 to 10, the flag's place in it
const SCALE = 2;
const FLAG_X = (FLAG % 16 - COL) * 24 * SCALE, FLAG_Y = (((FLAG / 16) | 0) - ROW) * 28 * SCALE;   // the flag's place in the pane

const side_of = (piece) => (MAPPIECE_NAME[piece].endsWith('_40') ? 40 : 20);
const colour_of = (piece) => 100 + piece;
const mapart = {
  widths: Int32Array.from({ length: MAPPIECES }, (_, piece) => side_of(piece)),
  heights: Int32Array.from({ length: MAPPIECES }, (_, piece) => side_of(piece)),
  pixels: Array.from({ length: MAPPIECES }, (_, piece) => new Uint16Array(side_of(piece) ** 2).fill(colour_of(piece))),
};
mapart.pixels[MAPPIECE_TRODDEN_20] = new Uint16Array(400).fill(MAPTROD_WHITE);
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_amber: AMBER, col_cream: COLOUR_CREAM, start_n: 0, start_cell: [] },
  set: { told: told_table, fade },
  mapweather: mapweather_new(),
  map: land_make(), map_place: mapfile_place, mapart, art: {},
};
const room = (extra = {}) => ({ level: MAPPANE_LEVEL, col: COL, row: ROW, cursor: -1, from: FLAG, before: null, ...extra });

function game_make() {
  const game = game_new();
  game.start_cell = FLAG;
  game.world = { stones: stones_new() };
  return game;
}

// The pane for the game, with the pane's own options or `ask` changes of a test.
function pane_of(game, extra = {}, ask = {}) {
  const pane = mappane_new();
  Object.assign(pane.ask, ask);
  mappane_draw(pane, loaded, game, room(extra));
  return pane.pixels;
}
const at = (pixels, x, y) => pixels[y * MAPPANE_W + x];
const lift = (game, cell, tx, ty) => { game.place[cell].seen[ty] |= 1 << tx; };
const lift_block = (game, cell, x0, y0, x1, y1) => {
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) lift(game, cell, tx, ty);
};

// The drawer's own picture of the pane's window, a view at a time, with the options the Companion's screens have (none).
function drawer_pane(game, ask) {
  const out = new Uint8Array(MAPPANE_W * MAPPANE_H);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  for (const ox of [0, 448]) {
    const span = { level: MAPPANE_LEVEL, col: COL, row: ROW, cols: MAPPANE_COLS, rows: MAPPANE_ROWS, x: -ox, y: 0 };
    map_window_draw(view, loaded, game, ask, span);
    for (let y = 0; y < MAPPANE_H; y++) {
      for (let x = 0; x < Math.min(VIEW_W, MAPPANE_W - ox); x++) out[y * MAPPANE_W + ox + x] = view[y * VIEW_W + x];
    }
  }
  return out;
}

test('the pane is 672 x 504, 14 x 9 places at 2 px a tile', () => {
  assert.equal(MAPPANE_W, 672);
  assert.equal(MAPPANE_H, 504);
  assert.equal(pane_of(game_make()).length, 672 * 504);
});

test('with none of the room\'s changes in play the pane is the drawer\'s own picture of the window', () => {
  const game = game_make();
  lift_block(game, FLAG, 4, 4, 14, 12);
  lift_block(game, LM_CELL, 0, 0, 23, 27);
  const plain = { size: MAP_SIZE_REACH, cursor: -1, layers: MAP_SHOW[0] | LAYER_TRAIL, way_n: 0, no_reach_square: 1 };
  assert.deepEqual(pane_of(game, { cursor: FLAG + 1 }), drawer_pane(game, { ...plain, cursor: FLAG + 1 }));
});

test('the reach\'s dashed square is drawn only while a target is set, and never for a save that has not set out', () => {
  const game = game_make();
  const cream = (pixels) => pixels.reduce((n, c) => n + (c === COLOUR_CREAM ? 1 : 0), 0);
  assert.deepEqual(pane_of(game, { from: FLAG }), pane_of(game, { from: -1 }), 'no target: no square, wherever the last set-out was');
  game_set_target(game, FLAG + 1);
  assert.ok(cream(pane_of(game, { from: FLAG })) > cream(pane_of(game, { from: -1 })), 'a target set: the square round the last set-out');
});

test('the pane draws no weather: the fog bank over the window is left out', () => {
  const game = game_make();
  lift_block(game, FLAG, 0, 0, 23, 27);
  const bare = pane_of(game);
  weather_bank_set(game.weather, { x: FLAG % 16 + 0.5, y: ((FLAG / 16) | 0) + 0.5, dx: 0, dy: 0, at: 0 });
  assert.deepEqual(pane_of(game), bare);
  const plain = { size: MAP_SIZE_REACH, cursor: -1, layers: MAP_SHOW[0], way_n: 0 };
  assert.ok(drawer_pane(game, plain).includes(MAPFOG_COLOUR), 'the Companion\'s draw of the same save has the fog');
});

test('his own marks stand on top of the game\'s marks, as the 20 px piece at 2x', () => {
  const game = game_make();
  own_marks_put(game.own_marks, FLAG, 14, 2, MARK_DISC);      // the flag's piece stands at its place's corner: the two pieces overlap
  const pixels = pane_of(game);
  const x = FLAG_X + 14 * SCALE + 1, y = FLAG_Y + 2 * SCALE + 1;
  assert.equal(at(pixels, x, y), colour_of(MAPPIECE_MARK_20 + 2 * MARK_DISC), 'his mark over the flag');
  assert.equal(at(pixels, x - 20, y - 20), colour_of(MAPPIECE_MARK_20 + 2 * MARK_DISC), 'a piece 20 px wide drawn 40 px');
  assert.notEqual(at(pixels, x - 21, y), colour_of(MAPPIECE_MARK_20 + 2 * MARK_DISC), 'and no wider');
  assert.equal(at(pixels, FLAG_X + 2, y), colour_of(MAPPIECE_FLAG_20), 'the flag beside it');
});

test('with a target the Loikas stand hidden in the places the way runs through, and his marks keep their own colour', () => {
  const game = game_make();
  game.days = 7;
  her_seen_put(game.her, 40, FLAG, 7, 18 * 256 + 8);
  her_seen_put(game.her, 41, LM_CELL, 7, 20 * 256 + 15);   // away from the landmark that stands at (5, 6)
  own_marks_put(game.own_marks, FLAG, 14, 3, MARK_DISC);   // clear of the flag, the Loika and the target's corners
  const loika = colour_of(MAPPIECE_LOIKA_SEEN_20), mine = colour_of(MAPPIECE_MARK_20 + 2 * MARK_DISC);
  const count = (pixels, colour) => pixels.reduce((n, c) => n + (c === colour ? 1 : 0), 0);
  const before = pane_of(game);
  assert.equal(count(before, loika), 800, 'both Loikas are drawn while there is no target');
  game_set_target(game, FLAG);
  const after = pane_of(game);
  assert.equal(count(after, loika), 400, 'the one in the way\'s place is gone, the one beside it stays');
  assert.equal(at(after, FLAG_X + 22, FLAG_Y + 7), mine, 'his mark there keeps its colour');
});

test('the trodden line is drawn in the room\'s colour in place of the dot\'s white, and the Companion\'s drawer keeps the white', () => {
  const game = game_make();
  game_trod_put(game, FLAG, 15, 11);  // land x + y = 207 + 291, a multiple of the lattice step 6
  const pixels = pane_of(game, {}, { trod_colour: TROD });
  assert.equal(pixels.filter((c) => c === TROD).length, 400);
  assert.equal(pixels.filter((c) => c === MAPTROD_WHITE).length, 0);
  const plain = { size: MAP_SIZE_REACH, cursor: -1, layers: MAP_SHOW[0] | LAYER_TRAIL, way_n: 0, no_reach_square: 1 };
  assert.equal(drawer_pane(game, plain).filter((c) => c === MAPTROD_WHITE).length, 400);
});

test('the record of the last dock is every place\'s rows, 40,960 bytes, a place he has been in whole', () => {
  const seen = mappane_seen_new();
  assert.equal(seen.byteLength, 40960);
  const game = game_make();
  lift(game, FLAG, 3, 4);
  game.place[LM_CELL].entered = 1;
  mappane_seen_take(game, seen);
  assert.equal((seen[FLAG * 32 + 4] >>> 3) & 1, 1);
  assert.equal(seen[FLAG * 32 + 5], 0);
  assert.equal(seen[LM_CELL * 32 + 27], 2 ** 24 - 1, 'every tile of a place he has been in');
});

test('the outline is a cream line round the tiles seen now and not at the last dock, with a dark pixel outside it', () => {
  const game = game_make();
  lift_block(game, FLAG, 2, 2, 5, 5);
  const seen = mappane_seen_new();
  mappane_seen_take(game, seen);                           // the dock: these were seen then
  lift(game, FLAG, 10, 10);                                // new since: one tile
  lift_block(game, FLAG, 14, 10, 15, 11);                  // and a block of two by two
  const bare = pane_of(game);
  const outlined = pane_of(game, { before: seen });
  const px = (tx, ty) => [FLAG_X + tx * SCALE, FLAG_Y + ty * SCALE];
  const expected = new Map();
  const mark = (x, y, colour) => {
    if (!expected.has(y * MAPPANE_W + x) || colour === COLOUR_CREAM) expected.set(y * MAPPANE_W + x, colour);
  };
  for (const [tx, ty, w, h] of [[10, 10, 1, 1], [14, 10, 2, 2]]) {
    const [x0, y0] = px(tx, ty);
    const x1 = x0 + w * SCALE - 1, y1 = y0 + h * SCALE - 1;
    for (let x = x0 - 1; x <= x1 + 1; x++) for (const y of [y0 - 1, y1 + 1]) mark(x, y, INK);
    for (let y = y0 - 1; y <= y1 + 1; y++) for (const x of [x0 - 1, x1 + 1]) mark(x, y, INK);
    for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) mark(x, y, COLOUR_CREAM);
    for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) mark(x, y, COLOUR_CREAM);
  }
  for (let i = 0; i < outlined.length; i++) {
    assert.equal(outlined[i], expected.has(i) ? expected.get(i) : bare[i], 'pixel ' + (i % MAPPANE_W) + ', ' + ((i / MAPPANE_W) | 0));
  }
  assert.deepEqual(pane_of(game, { before: null }), bare, 'no record of a dock, no outline');
});

test('the Station\'s record outlines nothing where a place was entered at the last dock', () => {
  const game = game_make();
  game.place[FLAG].entered = 1;
  const seen = mappane_seen_new();
  mappane_seen_take(game, seen);
  assert.deepEqual(pane_of(game, { before: seen }), pane_of(game));
});

// Call's whole land: all 16 x 20 places at 1 px a tile, centred across the pane and scrolled to keep the cursor's place in view.
const WHOLE_X = (MAPPANE_W - 16 * 24) >> 1;
const whole_room = (extra = {}) => room({ level: MAPPANE_LEVEL_WHOLE, ...extra });

// The drawer's own whole-land picture of the pane's window with its top at `top`, a view at a time.
function whole_drawer_pane(game, top, cursor) {
  const out = new Uint8Array(MAPPANE_W * MAPPANE_H);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const ask = { size: MAP_SIZE_WHOLE, cursor, layers: MAP_SHOW[0] | LAYER_TRAIL, way: null, way_n: 0, no_weather: 1, no_reach_square: 1, own_on_top: 1, trod_colour: MAPTROD_ROOM, hide_loikas: null };
  for (const ox of [0, 448]) {
    const span = { level: MAPPANE_LEVEL_WHOLE, col: 0, row: 0, cols: 16, rows: 20, x: WHOLE_X - ox, y: -top };
    map_window_draw(view, loaded, game, ask, span);
    for (let y = 0; y < MAPPANE_H; y++) {
      for (let x = 0; x < Math.min(VIEW_W, MAPPANE_W - ox); x++) out[y * MAPPANE_W + ox + x] = view[y * VIEW_W + x];
    }
  }
  return out;
}

test('the whole land is the drawer\'s own whole-land picture, scrolled as the Companion scrolls it', () => {
  const game = game_make();
  assert.deepEqual(pane_of(game, whole_room({ cursor: 0 })), whole_drawer_pane(game, 0, 0), 'the top place: no scroll');
  assert.deepEqual(pane_of(game, whole_room({ cursor: 319 })), whole_drawer_pane(game, 560 - MAPPANE_H, 319), 'the last place: the land\'s foot');
  assert.deepEqual(pane_of(game, whole_room({ cursor: -1 })), whole_drawer_pane(game, 42, -1), 'no cursor: the place the way starts at');
});

test('the whole land is outlined at 1 px a tile, the window\'s first row as it scrolls', () => {
  const game = game_make();
  const seen = mappane_seen_new();
  mappane_seen_take(game, seen);
  lift(game, FLAG, 10, 10);
  const bare = pane_of(game, whole_room());
  const outlined = pane_of(game, whole_room({ before: seen }));
  const x = WHOLE_X + (FLAG % 16) * 24 + 10, y = (((FLAG / 16) | 0) * 28 + 10) - 42;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      assert.equal(at(outlined, x + i, y + j), i === 0 && j === 0 ? COLOUR_CREAM : INK, 'round the new tile: ' + i + ', ' + j);
    }
  }
  let changed = 0;
  for (let i = 0; i < outlined.length; i++) if (outlined[i] !== bare[i]) changed += 1;
  assert.equal(changed, 9, 'nothing else changes');
});
