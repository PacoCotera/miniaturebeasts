// Tests of the Loika last seen on an earlier day (render/mapmarks.mjs): her kind's 12 px mini on her tile through the set's fade table
// at the reach, the whole land and the close size; one seen today is the signed piece instead; a kind with no mini, or a page
// that has not the creature art, draws nothing. Run: node --test src/render/mapmarks-earlier.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_make, FLAG, fade } from './map-fixture.test.mjs';
import { mapmarks_draw } from './mapmarks.mjs';
import { game_new } from '../state/game.mjs';
import { her_seen_put } from '../state/her.mjs';
import { stones_new } from '../state/stones.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { CREATURE_ROWS, CREATURE_ROW_N, CREATURE_ROW_MINI, CREATURE_MINI_SIZE } from '../data/creatures.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE, MAPPIECES, MAP_SHOW } from '../data/map.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';

const LEFT = 20, TOP = 20;
const SCALE = { [MAP_SIZE_REACH]: 3, [MAP_SIZE_WHOLE]: 1, [MAP_SIZE_CLOSE]: 8 };
const MINI_COLOUR = 5;                  // every pixel of kind 1's mini, but its corner (0: clear)
const ID = 87;
const TILE_X = 9, TILE_Y = 10;

const mapart = {
  widths: new Int32Array(MAPPIECES).fill(20), heights: new Int32Array(MAPPIECES).fill(20),
  pixels: Array.from({ length: MAPPIECES }, () => new Uint16Array(400).fill(200)),
};
// Kind 0 has no mini; kind 1's is the first of the minis; its top left pixel is clear.
const rows = new Uint8Array(CREATURE_ROWS * CREATURE_ROW_N);
rows[1 * CREATURE_ROW_N + CREATURE_ROW_MINI] = 1;
const mini = new Uint8Array(CREATURE_MINI_SIZE ** 2).fill(MINI_COLOUR);
mini[0] = 0;
rows[2 * CREATURE_ROW_N + CREATURE_ROW_MINI] = 2;
const second = new Uint8Array(CREATURE_MINI_SIZE ** 2).fill(MINI_COLOUR + 1);
// Kind 6 (the Azkon) has the third.
rows[6 * CREATURE_ROW_N + CREATURE_ROW_MINI] = 3;
const third = new Uint8Array(CREATURE_MINI_SIZE ** 2).fill(MINI_COLOUR + 2);
const art = { creature_rows: rows, creature_minis: [mini, second, third] };

function game_with(kind, turn, days) {
  const game = game_new();
  game.start_cell = FLAG + 2;   // the flag stands out of the window, so its piece never covers the mini
  game.world = { stones: stones_new() };
  game.days = days;
  game.roster.count = 1;
  game.roster.id[0] = ID;
  game.roster.sp[0] = kind;
  her_seen_put(game.her, ID, FLAG, turn, TILE_Y * 256 + TILE_X);
  return game;
}

function draw(loaded, game, size) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: SCALE[size], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 1, rows: 1 };
  mapmarks_draw(view, loaded, game, win, { size, layers: MAP_SHOW[0] });
  return view;
}

const loaded_with_art = { map: land_make(), mapart, art, set: { fade } };
const centre = (size) => [LEFT + TILE_X * SCALE[size] + (SCALE[size] >> 1), TOP + TILE_Y * SCALE[size] + (SCALE[size] >> 1)];
const at = (view, x, y) => view[y * VIEW_W + x];

test('a Loika seen on an earlier day is her kind\'s mini through the fade table on her tile, at the three sizes', () => {
  const game = game_with(1, 3, 8);
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE]) {
    const view = draw(loaded_with_art, game, size);
    const [x, y] = centre(size);
    assert.equal(at(view, x, y), fade[MINI_COLOUR], 'size ' + size);
    assert.equal(at(view, x + 5, y + 5), fade[MINI_COLOUR], 'the mini reaches five pixels right and down of its middle');
    assert.equal(at(view, x + 6, y), 0, 'and not past its 12 px');
    assert.equal(at(view, x - 6, y - 6), 0, 'its clear corner shows what is under it');
  }
});

test('none for a sighting of today (the signed piece is that row\'s)', () => {
  const [rx, ry] = centre(MAP_SIZE_REACH);
  assert.equal(at(draw(loaded_with_art, game_with(1, 8, 8), MAP_SIZE_REACH), rx, ry), 200, 'today: the piece, not the mini');
});

test('the kinds seen in a place are their minis in rows from its top left, two to a row on the whole land, in Mibis only', () => {
  const game = game_with(1, 3, 8);
  game.place[FLAG].kinds = 1 | (1 << 1) | (1 << 2);   // kind 0 has no mini: it takes no room
  const gap = CREATURE_MINI_SIZE;
  const reach = draw(loaded_with_art, game, MAP_SIZE_REACH);
  assert.equal(at(reach, LEFT + 6, TOP + 6), fade[MINI_COLOUR], 'the first kind at the corner');
  assert.equal(at(reach, LEFT + gap + 6, TOP + 6), fade[MINI_COLOUR + 1], 'the next beside it');
  const whole = draw(loaded_with_art, game, MAP_SIZE_WHOLE);
  assert.equal(at(whole, LEFT + 6, TOP + 6), fade[MINI_COLOUR]);
  assert.equal(at(whole, LEFT + gap + 6, TOP + 6), fade[MINI_COLOUR + 1], 'a 24 px place holds two');
  const close = draw(loaded_with_art, game, MAP_SIZE_CLOSE);
  assert.equal(at(close, LEFT + 6, TOP + 6), 0, 'the close size has no row of kinds');
  const finds = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: 3, col: FLAG % 16, row: (FLAG / 16) | 0, cols: 1, rows: 1 };
  mapmarks_draw(finds, loaded_with_art, game, win, { size: MAP_SIZE_REACH, layers: MAP_SHOW[2] });
  assert.equal(at(finds, LEFT + 6, TOP + 6), 0, 'Finds draws none');
});

test('a kind with no mini, a Loika never seen, and a page without the creature art draw no mini', () => {
  const [x, y] = centre(MAP_SIZE_REACH);
  assert.equal(at(draw(loaded_with_art, game_with(0, 3, 8), MAP_SIZE_REACH), x, y), 0, 'kind 0 has no mini');
  const never = game_with(1, 3, 8);
  never.her.seen_cell[ID] = -1;
  assert.equal(at(draw(loaded_with_art, never, MAP_SIZE_REACH), x, y), 0);
  const bare = { map: land_make(), mapart };
  assert.equal(at(draw(bare, game_with(1, 3, 8), MAP_SIZE_REACH), x, y), 0);
});

test('a kind far along the table, the Azkon\'s 6, has her own mini on the map, by the kind\'s number', () => {
  const [x, y] = centre(MAP_SIZE_REACH);
  assert.equal(at(draw(loaded_with_art, game_with(6, 3, 8), MAP_SIZE_REACH), x, y), fade[MINI_COLOUR + 2]);
  const game = game_with(1, 3, 8);
  game.place[FLAG].kinds = 1 << 6;
  assert.equal(at(draw(loaded_with_art, game, MAP_SIZE_REACH), LEFT + 6, TOP + 6), fade[MINI_COLOUR + 2], 'and among the kinds of a place');
});

test('a named one of another kind seen today stands as her kind\'s mini, not the Loika\'s seen-today piece', () => {
  const [x, y] = centre(MAP_SIZE_REACH);
  const game = game_with(1, 8, 8);
  game.night.name_no[ID] = 1 * 256 + 1;
  assert.equal(at(draw(loaded_with_art, game, MAP_SIZE_REACH), x, y), fade[MINI_COLOUR]);
});

test('Find a kind frames only the kind found, on the middle of its place: an earlier sighting of another kind has no frame', () => {
  const CREAM = 9, EDGE = 10;   // the palette numbers nearest the frame's cream and its dark edge
  const palette = new Uint8Array(33);
  palette[CREAM * 3] = 0xf7; palette[CREAM * 3 + 1] = 0xe7; palette[CREAM * 3 + 2] = 0xc6;
  palette[EDGE * 3] = 0x14; palette[EDGE * 3 + 1] = 0x1b; palette[EDGE * 3 + 2] = 0x1b;
  const framed_art = { creature_rows: rows, creature_minis: [mini, second, third], palette };
  const loaded = { map: land_make(), mapart, art: framed_art, set: { fade } };
  const game = game_with(1, 3, 8);   // a kind 1 seen on an earlier day, on tile (9, 10)
  game.roster.count = 2;             // and a kind 2 standing in the same place today: the kind found
  game.roster.id[1] = ID + 1;
  game.roster.sp[1] = 2;
  game.roster.cell[1] = FLAG;
  game.roster.cv[1] = 0;
  game.find_kind = 2;
  draw(loaded, game, MAP_SIZE_REACH);   // once to leave whatever a row left behind, as a second draw of the same page would
  const view = draw(loaded, game, MAP_SIZE_REACH);
  const [x, y] = centre(MAP_SIZE_REACH);
  const size = CREATURE_MINI_SIZE;
  const mid_x = LEFT + ((MAPFILE_TILES_W * SCALE[MAP_SIZE_REACH] - size) >> 1);
  const mid_y = TOP + ((MAPFILE_TILES_H * SCALE[MAP_SIZE_REACH] - size) >> 1);
  assert.equal(at(view, mid_x + 6, mid_y + 6), fade[MINI_COLOUR + 1], 'the kind found stands on the middle of its place');
  assert.equal(at(view, LEFT + 3, TOP + 3), 0, 'and not on its corner');
  assert.deepEqual([1, 2, 3, 4].map((out) => at(view, mid_x + 10, mid_y - out)), [EDGE, CREAM, CREAM, EDGE], 'edge, 2 px cream, edge');
  assert.deepEqual([1, 2, 3, 4].map((out) => at(view, mid_x + 10, mid_y + size - 1 + out)), [EDGE, CREAM, CREAM, EDGE], 'on every side');
  assert.deepEqual([1, 2, 3, 4].map((out) => at(view, mid_x + size - 1 + out, mid_y + 6)), [EDGE, CREAM, CREAM, EDGE], 'on every side');
  assert.notEqual(at(view, x - 7 + 3, y - 7), CREAM, 'the earlier sighting of kind 1 has no frame');
  assert.notEqual(at(view, x - 7 + 3, y - 7), EDGE, 'the earlier sighting of kind 1 has no frame');
  game.place[FLAG].kinds = (1 << 1) | (1 << 6);   // a kind of a higher number seen there too: its mini lies over the middle
  const whole = draw(loaded, game, MAP_SIZE_WHOLE);
  const win_x = LEFT + ((MAPFILE_TILES_W - size) >> 1), win_y = TOP + ((MAPFILE_TILES_H - size) >> 1);
  assert.equal(at(whole, win_x + 10, win_y + 2), fade[MINI_COLOUR + 1], 'the kind found is drawn last: no other mini lies over it');
  // In the flag's place at the whole land (2 minis across, 2 down; a flag over the middle and the last slot): the kind found takes the next
  // free slot like the rest, and the last slot when none is left, over one other kind's mini, so it is always drawn with its frame.
  const more = rows.slice();
  more[3 * CREATURE_ROW_N + CREATURE_ROW_MINI] = 4;
  more[4 * CREATURE_ROW_N + CREATURE_ROW_MINI] = 5;
  const small_flag = { widths: mapart.widths.slice(), heights: mapart.heights.slice(), pixels: mapart.pixels.slice() };
  small_flag.widths[0] = 6; small_flag.heights[0] = 6; small_flag.pixels[0] = new Uint16Array(36).fill(201);
  const minis = [mini, second, third, ...[3, 4].map((k) => new Uint8Array(size ** 2).fill(MINI_COLOUR + k))];
  const flagged = { map: land_make(), mapart: small_flag, art: { creature_rows: more, creature_minis: minis, palette }, set: { fade } };
  flagged.map.flag_x[FLAG] = 17;
  flagged.map.flag_y[FLAG] = 19;
  game.start_cell = FLAG;
  const at_slot = (slot_kinds, x, y) => {   // the kind found (2) where the place's slot at (x, y) is, with other kinds seen as given
    game.place[FLAG].kinds = slot_kinds;
    const view = draw(flagged, game, MAP_SIZE_WHOLE);
    assert.equal(at(view, LEFT + x + 1, TOP + y + 1), fade[MINI_COLOUR + 1], 'the kind found is drawn in the flag\'s place');
    const below = [1, 2, 3, 4].map((out) => at(view, LEFT + x + 6, TOP + y + size - 1 + out));
    assert.deepEqual(below, [EDGE, CREAM, CREAM, EDGE], 'with its frame');
  };
  at_slot(1 << 1, 12, 0);                                     // one other kind seen: the found kind takes the next free slot, as on main
  at_slot((1 << 1) | (1 << 3) | (1 << 4) | (1 << 6), 12, 12);   // four others: none left, it takes the last slot, over one other mini
});
