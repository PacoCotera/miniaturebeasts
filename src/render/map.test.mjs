// Tests of the map's drawing on a small land made by the maker's own packer: a seen tile shows its picture's pixel, an unseen tile of a
// told place its survey block through the veil table with the roughened borders,
// a place not told the dark; him and the flag stand on the right pixels at the reach and the whole-land size; the reach takes the largest
// level that fits; the whole land scrolls to keep his place in view.
// Run: node --test src/render/map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load, mapfile_place } from '../store/mapfile.mjs';
import { map_draw, map_reach_level, map_whole_top } from './map.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_cursor } from '../state/game.mjs';
import { VIEW_W, VIEW_H, BAYER4, PAWN_SIZE } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_START } from '../data/expedition.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE } from '../data/map.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_SURVEY_N } from '../data/mapfile.mjs';

const FLAG = 168;                // the flag's place: column 8, row 10
const ABSENT = 134;              // a place of the reach window that the land has none of: column 6, row 8
const FLAG_TILE = [2, 2];
const MARK = 99, PAWN = 50;      // a pixel of the flag's mark, of the pawn
const INK = 1, NIGHT = 2, ORANGE = 3, CREAM = 4, AMBER = 5;
// a table that moves every colour on, so a pixel that went through it can be told
const veil = Uint8Array.from({ length: 256 }, (_, c) => (c + 1) & 255);

const picture = (level, cell) => {
  const w = MAPFILE_TILES_W * MAPFILE_SCALE[level];
  return Uint8Array.from({ length: w * MAPFILE_TILES_H * MAPFILE_SCALE[level] }, (_, i) => 20 + ((i % w) + 3 * ((i / w) | 0) + cell) % 100);
};

function land_make() {
  const m = mappack_new();
  mappack_start(m, 61);
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (cell === ABSENT) { mappack_cell(m, null); continue; }
    const survey = Uint8Array.from({ length: MAPFILE_SURVEY_N }, (_, b) => 120 + b);   // block b is colour 120 + b
    mappack_cell(m, { told: 1, flag_x: FLAG_TILE[0], flag_y: FLAG_TILE[1], survey, pic: [0, 1, 2].map((level) => picture(level, cell)) });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(m)));
  return map;
}

const map = land_make();
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_amber: AMBER, col_cream: CREAM, start_n: 0, start_cell: [] },
  set: { light: [{ name: 'dark', map: new Uint8Array(256) }, { name: 'veil', map: veil }] },
  map, map_place: mapfile_place, mapart: { w: Int32Array.of(20), h: Int32Array.of(20), pixels: [new Uint16Array(400).fill(MARK)] },
  art: { pawn: [0, 1, 2, 3, 4].map(() => new Uint8Array(PAWN_SIZE * PAWN_SIZE).fill(PAWN)) },
};

// A game on the reach view (or in a place, for the menu's map) set out from FLAG with `range`, standing in `cell`.
function game_at(range, cell) {
  const g = game_new();
  game_set_out(g, FLAG, range);
  game_set_cell(g, cell, -1);
  game_set_phase(g, PHASE_MAP);
  return g;
}

const see = (g, cell, tx, ty) => { g.place[cell].seen[ty] |= 1 << tx; };
const draw = (g, size) => { const view = new Uint8Array(VIEW_W * VIEW_H); map_draw(view, loaded, g, size); return view; };
const dark_at = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? NIGHT : INK);

// The window of the reach at range 2: 5 x 5 places of 72 x 84 pixels, 360 x 420, centred; its first place (column 6, row 8) is at (45, 56).
const REACH_X = 45, REACH_Y = 56;

test('the reach takes the largest level that fits the square of places', () => {
  assert.equal(map_reach_level(5), 0);   // 3 px a tile at range 2
  assert.equal(map_reach_level(9), 1);   // 2 px a tile at range 4
  assert.equal(map_reach_level(11), 2);  // nothing larger fits
});

test('a seen tile shows its picture\'s pixel, at range 2 (3 px a tile) and at range 4 (2 px a tile)', () => {
  const g = game_at(2, FLAG);
  see(g, FLAG, 20, 2);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;   // the flag's place is the middle one
  const pic = picture(0, FLAG);
  assert.equal(view[(y + 6) * VIEW_W + x + 60], pic[6 * 72 + 60]);
  assert.equal(view[(y + 8) * VIEW_W + x + 62], pic[8 * 72 + 62]);
  const far = game_at(4, FLAG);
  see(far, FLAG, 20, 2);
  const view2 = draw(far, MAP_SIZE_REACH);
  const x2 = ((VIEW_W - 9 * 48) >> 1) + 4 * 48, y2 = ((VIEW_H - 9 * 56) >> 1) + 4 * 56;
  assert.equal(view2[(y2 + 4) * VIEW_W + x2 + 40], picture(1, FLAG)[4 * 48 + 40]);
});

test('a place he has been in shows whole in full colour with no tile lifted, and a place he has not been in keeps its survey', () => {
  const g = game_at(2, FLAG);
  g.place[FLAG].entered = 1;
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  const pic = picture(0, FLAG);
  for (const [tx, ty] of [[2, 12], [12, 26], [1, 8]]) assert.equal(view[(y + ty * 3 + 1) * VIEW_W + x + tx * 3 + 1], pic[(ty * 3 + 1) * 72 + tx * 3 + 1]);
  const bare = draw(game_at(2, FLAG), MAP_SIZE_REACH);
  assert.notEqual(bare[(y + 12 * 3 + 1) * VIEW_W + x + 2 * 3 + 1], pic[(12 * 3 + 1) * 72 + 2 * 3 + 1]);
});

test('an unseen tile of a told place shows its survey block through the veil table, with the border moved by the hash', () => {
  const g = game_at(2, FLAG);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  const hash = (a, b, k) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(k, 83492791)) & 0xffff;
  let moved = 0;
  for (let ty = 0; ty < 28; ty++) {
    for (let tx = 0; tx < 24; tx++) {
      // the flag's mark, the pawn and the corner marks lie on the other tiles
      const clear = (tx >= 19 && tx <= 22 && ty >= 3 && ty <= 24) || (tx >= 1 && tx <= 5 && ty >= 6 && ty <= 24);
      if (!clear) continue;
      const lx = 8 * 24 + tx, ly = 10 * 28 + ty;
      const sx = lx + hash(lx >> 1, ly >> 1, 1) % 3 - 1, sy = ly + hash(lx >> 1, ly >> 1, 2) % 3 - 1;
      const block = (((sy % 28) / 7) | 0) * 4 + (((sx % 24) / 6) | 0);
      const own = ((ty / 7) | 0) * 4 + ((tx / 6) | 0);
      if (block !== own && (sx / 24 | 0) === 8 && (sy / 28 | 0) === 10) moved += 1;
      assert.equal(view[(y + ty * 3 + 1) * VIEW_W + x + tx * 3 + 1], veil[120 + block], 'tile ' + tx + ', ' + ty);
    }
  }
  assert.ok(moved > 0, 'the test looks at a tile whose block is not the one under it');
});

test('a place the land has none of is the dark', () => {
  const g = game_at(2, FLAG);
  const view = draw(g, MAP_SIZE_REACH);
  for (const [dx, dy] of [[3, 3], [40, 20], [70, 80]]) {
    assert.equal(view[(REACH_Y + dy) * VIEW_W + REACH_X + dx], dark_at(REACH_X + dx, REACH_Y + dy));
  }
  assert.equal(view[0], dark_at(0, 0));   // and so is the view round the window
});

test('the flag is on its tile and the pawn in his place at the reach size', () => {
  const g = game_at(2, FLAG);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  assert.equal(view[(y + FLAG_TILE[1] * 3 + 1) * VIEW_W + x + FLAG_TILE[0] * 3 + 1], MARK);
  assert.equal(view[(y + 42) * VIEW_W + x + 36], PAWN);
  assert.equal(view[(y + 1) * VIEW_W + x + 1], ORANGE);   // the corner marks of his place
});

test('the whole land is 384 wide, centred, and him a square and the flag a mark on their pixels', () => {
  const g = game_at(2, FLAG);
  game_set_cell(g, 307, -1);   // column 3, row 19
  const view = draw(g, MAP_SIZE_WHOLE);
  const top = map_whole_top(307);
  assert.equal(top, 28);
  assert.equal(view[(19 * 28 - top + 10) * VIEW_W + 33 + 3 * 24 + 8], ORANGE);   // the square's corner
  assert.equal(view[(19 * 28 - top + 14) * VIEW_W + 33 + 3 * 24 + 12], CREAM);   // its middle
  assert.equal(view[(10 * 28 - top + 2) * VIEW_W + 33 + 8 * 24 + 2], MARK);      // the flag's tile at one pixel
  assert.equal(view[100 * VIEW_W + 10], dark_at(10, 100));                       // beside the land
});

test('the whole land scrolls to keep his place in view: top, middle and bottom rows of places', () => {
  assert.equal(map_whole_top(0), 0);            // row 0
  assert.equal(map_whole_top(9 * 16 + 5), 0);   // row 9: the land's middle is the view's
  assert.equal(map_whole_top(10 * 16), 28);     // row 10
  assert.equal(map_whole_top(19 * 16 + 15), 28); // the bottom row: the land's bottom is the view's
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    const y = ((cell / 16) | 0) * 28 - map_whole_top(cell);
    assert.ok(y >= 0 && y + 28 <= VIEW_H, 'cell ' + cell + ' in view');
  }
});

test('the start map is the whole land scrolled to the cursor, with a frame on the cursor\'s place', () => {
  const g = game_new();
  game_set_phase(g, PHASE_START);
  game_set_cursor(g, 307);
  const view = draw(g, MAP_SIZE_REACH);
  const x = 33 + 3 * 24, y = 19 * 28 - 28;
  assert.equal(view[y * VIEW_W + x + 10], ORANGE);
  const inside = view[(y + 14) * VIEW_W + x + 12];
  assert.ok(inside >= veil[120] && inside <= veil[135], 'the place inside the frame is the survey through the veil table');
});

test('a seed without a map file shows the dark, him and the flag', () => {
  const none = { ...loaded, map: mapfile_new() };
  const g = game_at(2, FLAG);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, none, g, MAP_SIZE_REACH);
  assert.equal(view[(REACH_Y + 3) * VIEW_W + REACH_X + 3], dark_at(REACH_X + 3, REACH_Y + 3));
  assert.equal(view[(REACH_Y + 2 * 84 + 42) * VIEW_W + REACH_X + 2 * 72 + 36], PAWN);
});
