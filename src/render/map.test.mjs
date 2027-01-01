// Tests of the map's drawing on a small land made by the maker's own packer: a seen tile shows its picture's pixel, an unseen tile of a
// told place its 1 px picture through the told table,
// a place not told the dark; him and the flag stand on the right pixels at the reach and the whole-land size; the reach takes the largest
// level that fits; the whole land scrolls to keep his place in view.
// Run: node --test src/render/map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapfile_new, mapfile_place } from '../store/mapfile.mjs';
import { FLAG, ABSENT, FLAG_TILE, told_table, fade, told, TOLD_LOW, TOLD_HIGH, picture, land_make, mapart_clear } from './map-fixture.test.mjs';
import { map_draw, map_reach_level, map_whole_top } from './map.mjs';
import { mapweather_new } from './mapweather.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_cursor } from '../state/game.mjs';
import { VIEW_W, VIEW_H, BAYER4, PAWN_SIZE } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_PLACE, PHASE_START } from '../data/expedition.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPCARD_ROOM, MAP_SHOW, MAPPIECE_CORNER_20, MAPPIECE_DOT_WAY_20, MAPPIECE_WAY_ARROW_20, WAY_BEARING_E,
} from '../data/map.mjs';
import { MAPFILE_CELLS, MAPFILE_SCALE } from '../data/mapfile.mjs';
import { way_line_new } from '../state/way-line.mjs';


const MARK = 99, PAWN = 50;      // a pixel of the flag's mark, of the pawn
const INK = 1, NIGHT = 2, ORANGE = 3, CREAM = 4, AMBER = 5;

const map = land_make();
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_amber: AMBER, col_cream: CREAM, start_n: 0, start_cell: [] },
  set: { told: told_table, fade },
  mapweather: mapweather_new(),
  map, map_place: mapfile_place, mapart: { ...mapart_clear, pixels: [new Uint16Array(400).fill(MARK), ...mapart_clear.pixels.slice(1)] },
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
const draw = (g, size, cursor = -1, bump = 0) => {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, loaded, g, { size, cursor, bump, layers: MAP_SHOW[0], way_n: 0 });
  return view;
};
const dark_at = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? NIGHT : INK);

// The window of the reach at range 2: 5 x 5 places of 72 x 84 pixels, 360 x 420, centred; its first place (column 6, row 8) is at (45, 56).
const REACH_X = 45, REACH_Y = 56;

test('the reach takes the largest level that fits the square of places', () => {
  assert.equal(map_reach_level(5), 0);   // 3 px a tile at range 2
  assert.equal(map_reach_level(9), 1);   // 2 px a tile at range 4
  assert.equal(map_reach_level(11), 2);  // nothing larger fits
});

// Tiles x0..x1 across and y0..y1 down of `cell` seen.
const see_block = (g, cell, x0, y0, x1, y1) => {
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) see(g, cell, tx, ty);
};
// The pixel of the view at the middle of tile (tx, ty) of the place whose corner is (x, y), px a tile.
const tile_px = (view, x, y, scale, tx, ty) => view[(y + ty * scale + (scale >> 1)) * VIEW_W + x + tx * scale + (scale >> 1)];
// The picture's pixel at the middle of tile (tx, ty), at level `level`.
const pic_px = (level, cell, tx, ty) => {
  const scale = MAPFILE_SCALE[level];
  return picture(level, cell)[(ty * scale + (scale >> 1)) * 24 * scale + tx * scale + (scale >> 1)];
};

test('a seen tile far from an unseen one shows its picture\'s pixel, at range 2 (3 px a tile) and at range 4 (2 px a tile)', () => {
  const g = game_at(2, FLAG);
  see_block(g, FLAG, 16, 0, 22, 7);   // its middle tile (19, 4) is three tiles from every unseen one
  const view = draw(g, MAP_SIZE_REACH);
  assert.equal(tile_px(view, REACH_X + 2 * 72, REACH_Y + 2 * 84, 3, 19, 4), pic_px(0, FLAG, 19, 4));
  const far = game_at(4, FLAG);
  see_block(far, FLAG, 16, 0, 22, 7);
  const view2 = draw(far, MAP_SIZE_REACH);
  assert.equal(tile_px(view2, ((VIEW_W - 9 * 48) >> 1) + 4 * 48, ((VIEW_H - 9 * 56) >> 1) + 4 * 56, 2, 19, 4), pic_px(1, FLAG, 19, 4));
});

test('the soft edge: a lone seen tile is in the fade table, at 3 px a tile and at 2', () => {
  const g = game_at(2, FLAG);
  see(g, FLAG, 20, 2);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  assert.equal(tile_px(view, x, y, 3, 20, 2), fade[pic_px(0, FLAG, 20, 2)]);
  for (const [px, py] of [[0, 0], [2, 2], [0, 2]]) assert.equal(view[(y + 6 + py) * VIEW_W + x + 60 + px], fade[picture(0, FLAG)[(6 + py) * 72 + 60 + px]]);
  const far = game_at(4, FLAG);
  see(far, FLAG, 20, 2);
  const x2 = ((VIEW_W - 9 * 48) >> 1) + 4 * 48, y2 = ((VIEW_H - 9 * 56) >> 1) + 4 * 56;
  assert.equal(tile_px(draw(far, MAP_SIZE_REACH), x2, y2, 2, 20, 2), fade[pic_px(1, FLAG, 20, 2)]);
});

test('the soft edge is two tiles wide at 3 px a tile and one at 2', () => {
  const g = game_at(2, FLAG);
  see_block(g, FLAG, 8, 20, 14, 26);   // 7 x 7 tiles, below the pawn
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  assert.equal(tile_px(view, x, y, 3, 9, 23), fade[pic_px(0, FLAG, 9, 23)], 'the second tile in is in the edge');
  assert.equal(tile_px(view, x, y, 3, 10, 23), pic_px(0, FLAG, 10, 23), 'the third is not');
  const far = game_at(4, FLAG);
  see_block(far, FLAG, 8, 20, 14, 26);
  const view2 = draw(far, MAP_SIZE_REACH);
  const x2 = ((VIEW_W - 9 * 48) >> 1) + 4 * 48, y2 = ((VIEW_H - 9 * 56) >> 1) + 4 * 56;
  assert.equal(tile_px(view2, x2, y2, 2, 8, 23), fade[pic_px(1, FLAG, 8, 23)], 'the first tile in is in the edge');
  assert.equal(tile_px(view2, x2, y2, 2, 9, 23), pic_px(1, FLAG, 9, 23), 'the second is not');
});

test('the soft edge: a seen row against a told place is all in the edge, and the told place outside it is the land\'s own picture', () => {
  const g = game_at(2, FLAG);
  see_block(g, FLAG, 4, 22, 18, 22);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  for (const tx of [4, 11, 18]) assert.equal(tile_px(view, x, y, 3, tx, 22), fade[pic_px(0, FLAG, tx, 22)]);
  const outside = tile_px(view, x, y, 3, 11, 24);
  assert.ok(outside >= TOLD_LOW && outside <= TOLD_HIGH, 'the tile two rows off is not seen: told land');
});

test('the soft edge: a seen patch across the shared side of two places has no edge on the side', () => {
  const g = game_at(2, FLAG);
  see_block(g, FLAG, 18, 8, 23, 16);
  see_block(g, FLAG + 1, 0, 8, 5, 16);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  assert.equal(tile_px(view, x, y, 3, 23, 12), pic_px(0, FLAG, 23, 12), 'the last tile of the place is plain');
  assert.equal(tile_px(view, x + 72, y, 3, 0, 12), pic_px(0, FLAG + 1, 0, 12), 'the first tile of the next place is plain');
  assert.equal(tile_px(view, x, y, 3, 18, 12), fade[pic_px(0, FLAG, 18, 12)], 'the patch\'s own edge is in the fade');
  assert.equal(tile_px(view, x + 72, y, 3, 5, 12), fade[pic_px(0, FLAG + 1, 5, 12)]);
});

test('the soft edge: the land\'s edge counts as unseen', () => {
  const g = game_at(2, FLAG);
  game_set_cell(g, 0, -1);
  see_block(g, 0, 0, 0, 5, 5);
  const view = draw(g, MAP_SIZE_WHOLE);
  const x = 33, y = 0;
  assert.equal(tile_px(view, x, y, 1, 0, 3), fade[pic_px(2, 0, 0, 3)], 'on the left side of the land');
  assert.equal(tile_px(view, x, y, 1, 3, 0), fade[pic_px(2, 0, 3, 0)], 'on its top');
  assert.equal(tile_px(view, x, y, 1, 1, 1), pic_px(2, 0, 1, 1), 'one tile in, at 1 px a tile, it is plain');
});

test('a place he has been in shows whole in full colour with no tile lifted, and a place he has not been in keeps its told land', () => {
  const g = game_at(2, FLAG);
  g.place[FLAG].entered = 1;
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  const pic = picture(0, FLAG);
  for (const [tx, ty] of [[12, 24], [5, 20], [18, 6]]) assert.equal(view[(y + ty * 3 + 1) * VIEW_W + x + tx * 3 + 1], pic[(ty * 3 + 1) * 72 + tx * 3 + 1]);
  const bare = draw(game_at(2, FLAG), MAP_SIZE_REACH);
  assert.notEqual(bare[(y + 24 * 3 + 1) * VIEW_W + x + 12 * 3 + 1], pic[(24 * 3 + 1) * 72 + 12 * 3 + 1]);
  assert.equal(tile_px(view, x, y, 3, 0, 12), fade[pic_px(0, FLAG, 0, 12)], 'the whole place has the soft edge on its side, against the places he has not been in');
});

test('an unseen tile of a told place shows its 1 px picture\'s pixel through the told table, enlarged to the reach', () => {
  const g = game_at(2, FLAG);
  const view = draw(g, MAP_SIZE_REACH);
  const x = REACH_X + 2 * 72, y = REACH_Y + 2 * 84;
  const pic = picture(2, FLAG);
  for (let ty = 0; ty < 28; ty++) {
    for (let tx = 0; tx < 24; tx++) {
      // the flag's mark, the pawn and the corner marks lie on the other tiles
      const clear = (tx >= 19 && tx <= 22 && ty >= 3 && ty <= 24) || (tx >= 1 && tx <= 5 && ty >= 7 && ty <= 24);
      if (!clear) continue;
      for (const [dx, dy] of [[0, 0], [1, 1], [2, 2]]) {
        assert.equal(view[(y + ty * 3 + dy) * VIEW_W + x + tx * 3 + dx], told(pic[ty * 24 + tx]), 'tile ' + tx + ', ' + ty);
      }
    }
  }
});

test('a place the land has none of is the dark', () => {
  const g = game_at(2, FLAG);
  const view = draw(g, MAP_SIZE_REACH);
  for (const [dx, dy] of [[3, 3], [40, 20], [70, 80]]) {
    assert.equal(view[(REACH_Y + dy) * VIEW_W + REACH_X + dx], dark_at(REACH_X + dx, REACH_Y + dy));
  }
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
  const top = map_whole_top(307, 0);
  assert.equal(top, 28);
  assert.equal(view[(19 * 28 - top + 10) * VIEW_W + 33 + 3 * 24 + 8], ORANGE);   // the square's corner
  assert.equal(view[(19 * 28 - top + 14) * VIEW_W + 33 + 3 * 24 + 12], CREAM);   // its middle
  assert.equal(view[(10 * 28 - top + 2) * VIEW_W + 33 + 8 * 24 + 2], MARK);      // the flag's tile at one pixel
  assert.equal(view[100 * VIEW_W + 10], dark_at(10, 100));                       // beside the land
});

test('the whole land scrolls to keep his place in view: top, middle and bottom rows of places', () => {
  assert.equal(map_whole_top(0, 0), 0);            // row 0
  assert.equal(map_whole_top(9 * 16 + 5, 0), 0);   // row 9: the land's middle is the view's
  assert.equal(map_whole_top(10 * 16, 0), 28);     // row 10
  assert.equal(map_whole_top(19 * 16 + 15, 0), 28); // the bottom row: the land's bottom is the view's
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    const y = ((cell / 16) | 0) * 28 - map_whole_top(cell, 0);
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
  assert.ok(inside >= TOLD_LOW && inside <= TOLD_HIGH, 'the place inside the frame is the 1 px picture through the told table');
});

test('the menu\'s map draws its cursor as an orange frame round the cursor\'s place, 72 x 84 at the reach and 24 x 28 at the whole land', () => {
  const g = game_at(2, FLAG);
  const beside = FLAG + 1;                                          // column 9, row 10: one place right of him
  const x = REACH_X + 3 * 72, y = REACH_Y - (MAPCARD_ROOM >> 1) + 2 * 84;   // the window stands above the card's room
  const reach = draw(g, MAP_SIZE_REACH, beside);
  assert.equal(reach[y * VIEW_W + x + 30], ORANGE, 'the top edge');
  assert.equal(reach[(y + 83) * VIEW_W + x + 30], ORANGE, 'the bottom edge');
  assert.equal(reach[(y + 40) * VIEW_W + x], ORANGE, 'the left edge');
  assert.equal(reach[(y + 40) * VIEW_W + x + 71], ORANGE, 'the right edge');
  assert.equal(reach[(y + 40) * VIEW_W + x + 36] === ORANGE, false, 'and not inside it');
  assert.equal(draw(g, MAP_SIZE_REACH, -1)[(REACH_Y + 2 * 84) * VIEW_W + x + 30] === ORANGE, false, 'no cursor, no frame');
  const whole = draw(g, MAP_SIZE_WHOLE, beside);
  const wx = ((VIEW_W - 16 * 24) >> 1) + 9 * 24, wy = 10 * 28 - map_whole_top(beside, MAPCARD_ROOM);
  assert.equal(whole[wy * VIEW_W + wx + 10], ORANGE, 'the top edge at the whole land');
  assert.equal(whole[(wy + 27) * VIEW_W + wx + 10], ORANGE, 'the bottom edge at the whole land');
});


// The line of a way from the place `FLAG` to the one beside it (east), along the row through their middles: from the middle of the first
// place to the middle of the second, a tile at a time (state/way-line.mjs makes it for the game).
function tile_add(line, place, x) {
  line.place[line.count] = place;
  line.x[line.count] = x;
  line.y[line.count++] = 14;
}

function line_east() {
  const line = way_line_new();
  for (let x = 12; x < 24; x++) tile_add(line, 0, x);
  for (let x = 0; x <= 12; x++) tile_add(line, 1, x);
  return line;
}

test('the way is the dot piece every 12 pixels with an arrow mid-stretch, and the four corner pieces stand on the target', () => {
  const DOT = 60, ARROW = 61, CORNER = 70;      // a pixel of the dot, of the east arrow, of the top left corner (+1, +2, +3 the others)
  const pixels = loaded.mapart.pixels.slice();
  pixels[MAPPIECE_DOT_WAY_20] = new Uint16Array(400).fill(DOT);
  pixels[MAPPIECE_WAY_ARROW_20 + WAY_BEARING_E] = new Uint16Array(400).fill(ARROW);
  for (let i = 0; i < 4; i++) pixels[MAPPIECE_CORNER_20 + i] = new Uint16Array(400).fill(CORNER + i);
  const art = { ...loaded, mapart: { ...loaded.mapart, pixels } };
  const g = game_at(2, FLAG - 1);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const way = Int16Array.of(FLAG, FLAG + 1);
  map_draw(view, art, g, { size: MAP_SIZE_REACH, cursor: -1, bump: 0, layers: MAP_SHOW[0], way, way_n: 2, line: line_east() });
  const x = REACH_X + 2 * 72 + 37;             // the middle of the flag's place's middle tile, across
  const y = REACH_Y + 2 * 84 + 43;             // and down
  for (const at of [0, 12, 60]) assert.equal(view[y * VIEW_W + x + at], DOT, 'a dot at ' + at);
  assert.equal(view[y * VIEW_W + x + 36], ARROW, 'the arrow of a stretch running east stands in its middle');
  assert.notEqual(view[y * VIEW_W + x + 22], DOT, 'the line is bare either side of the arrow');
  const left = REACH_X + 3 * 72;               // the target's place: a corner piece in each corner
  const top = REACH_Y + 2 * 84;
  assert.equal(view[top * VIEW_W + left], CORNER);
  assert.equal(view[top * VIEW_W + left + 71], CORNER + 1);
  assert.equal(view[(top + 83) * VIEW_W + left], CORNER + 2);
  assert.equal(view[(top + 83) * VIEW_W + left + 71], CORNER + 3);
  assert.notEqual(view[top * VIEW_W + left + 30], CORNER, 'corner marks, not a frame');
});

test('on foot in the way\'s first place the line is drawn from the pawn, not from the tile he stands on', () => {
  const DOT = 60;
  const pixels = loaded.mapart.pixels.slice();
  pixels[MAPPIECE_DOT_WAY_20] = new Uint16Array(400).fill(DOT);
  const art = { ...loaded, mapart: { ...loaded.mapart, pixels } };
  const line = way_line_new();
  for (let x = 0; x < 24; x++) tile_add(line, 0, x);      // found from his tile, x 0 (the left of the place); the pawn is drawn mid-place
  for (let x = 0; x <= 12; x++) tile_add(line, 1, x);
  const way = Int16Array.of(FLAG, FLAG + 1);
  const drawn = (phase) => {
    const g = game_at(2, FLAG);
    game_set_phase(g, phase);
    const view = new Uint8Array(VIEW_W * VIEW_H);
    map_draw(view, art, g, { size: MAP_SIZE_REACH, cursor: -1, bump: 0, layers: MAP_SHOW[0], way, way_n: 2, line });
    return view;
  };
  const left = REACH_X + 2 * 72;
  const y = REACH_Y + 2 * 84 + 43;
  assert.equal(drawn(PHASE_MAP)[y * VIEW_W + left + 1], DOT, 'not on foot: the line begins at its first tile');
  const foot = drawn(PHASE_PLACE);
  assert.notEqual(foot[y * VIEW_W + left + 1], DOT, 'on foot: no dot where the way was found from, far from the pawn');
  assert.equal(foot[y * VIEW_W + left + 109], DOT, 'the dots go on past the pawn');
  const behind = (view) => { for (let row = y - 10; row <= y + 10; row++) for (let x = left; x < left + 19; x++) if (view[row * VIEW_W + x] === DOT) return true; return false; };
  assert.equal(behind(drawn(PHASE_MAP)), true, 'not on foot: dots stand between the first tile and the middle');
  assert.equal(behind(foot), false, 'on foot: none between his tile and the pawn');
});

test('the cursor on the target has no frame of its own, and the way is drawn above the cursor\'s frame elsewhere', () => {
  const ARROW = 61, CORNER = 70;
  const pixels = loaded.mapart.pixels.slice();
  pixels[MAPPIECE_WAY_ARROW_20 + WAY_BEARING_E] = new Uint16Array(400).fill(ARROW);
  for (let i = 0; i < 4; i++) pixels[MAPPIECE_CORNER_20 + i] = new Uint16Array(400).fill(CORNER + i);
  const art = { ...loaded, mapart: { ...loaded.mapart, pixels } };
  const g = game_at(2, FLAG - 1);
  const way = Int16Array.of(FLAG, FLAG + 1);
  const drawn = (cursor) => {
    const view = new Uint8Array(VIEW_W * VIEW_H);
    map_draw(view, art, g, { size: MAP_SIZE_REACH, cursor, bump: 0, layers: MAP_SHOW[0], way, way_n: 2, line: line_east() });
    return view;
  };
  const top = REACH_Y - (MAPCARD_ROOM >> 1) + 2 * 84;   // the window stands above the card's room
  const target = REACH_X + 3 * 72;
  const onTarget = drawn(FLAG + 1);
  assert.equal(onTarget[top * VIEW_W + target + 30], onTarget[top * VIEW_W + target + 31], 'no frame line between the corner marks');
  assert.notEqual(onTarget[top * VIEW_W + target + 30], ORANGE, 'no orange rectangle on the target');
  assert.equal(onTarget[top * VIEW_W + target], CORNER, 'the signed corner stays');
  const onWay = drawn(FLAG);
  const left = REACH_X + 2 * 72;
  assert.equal(onWay[(top + 42) * VIEW_W + left + 72], ARROW, 'the arrow whole over the frame\'s right edge');
  assert.equal(onWay[(top + 40) * VIEW_W + left], ORANGE, 'the cursor on a place that is not the target keeps its frame');
});

test('a stretch too short to hold an arrow has dots only (the whole land)', () => {
  const ARROW = 61;
  const pixels = loaded.mapart.pixels.slice();
  for (let i = 0; i < 8; i++) pixels[MAPPIECE_WAY_ARROW_20 + i] = new Uint16Array(400).fill(ARROW);
  const art = { ...loaded, mapart: { ...loaded.mapart, pixels } };
  const g = game_at(2, FLAG - 1);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, art, g, { size: MAP_SIZE_WHOLE, cursor: -1, bump: 0, layers: MAP_SHOW[0], way: Int16Array.of(FLAG, FLAG + 1), way_n: 2,
    line: line_east() });
  assert.equal(view.includes(ARROW), false);
});

test('a seed without a map file shows the dark, him and the flag', () => {
  const none = { ...loaded, map: mapfile_new() };
  const g = game_at(2, FLAG);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, none, g, { size: MAP_SIZE_REACH, cursor: -1, bump: 0, layers: MAP_SHOW[0], way_n: 0 });
  assert.equal(view[(REACH_Y + 3) * VIEW_W + REACH_X + 3], dark_at(REACH_X + 3, REACH_Y + 3));
  assert.equal(view[(REACH_Y + 2 * 84 + 42) * VIEW_W + REACH_X + 2 * 72 + 36], PAWN);
});
