// Tests of the reach on the map (render/map.mjs) on the small land of render/map-fixture.test.mjs: the dashed square on the outermost
// pixels of the places the Probe reaches at the reach's first tier and its second, cut at the land's edge, 4 on 4 at the whole land; the
// ring of land past the square at the reach size with the level still chosen by the reach's own side; the cursor at each side of the
// reach; the pawn's jitter, which moves him and not his corner marks. Run: node --test src/render/mapreach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapfile_place } from '../store/mapfile.mjs';
import { FLAG, FLAG_TILE, told_table, fade, TOLD_LOW, TOLD_HIGH, land_make, mapart_clear } from './map-fixture.test.mjs';
import { map_draw, map_whole_top } from './map.mjs';
import { mapweather_new } from './mapweather.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase } from '../state/game.mjs';
import { VIEW_W, VIEW_H, PAWN_SIZE } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_START } from '../data/expedition.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPCARD_ROOM } from '../data/map.mjs';

const MARK = 99, PAWN = 50;
const INK = 1, NIGHT = 2, ORANGE = 3, CREAM = 4, AMBER = 5;
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_amber: AMBER, col_cream: CREAM, start_n: 0, start_cell: [] },
  set: { told: told_table, fade },
  mapweather: mapweather_new(),
  map: land_make(),
  map_place: mapfile_place,
  mapart: { ...mapart_clear, pixels: [new Uint16Array(400).fill(MARK), ...mapart_clear.pixels.slice(1)] },
  art: { pawn: [0, 1, 2, 3, 4].map(() => new Uint8Array(PAWN_SIZE * PAWN_SIZE).fill(PAWN)) },
};

function game_at(start, range) {
  const g = game_new();
  game_set_out(g, start, range);
  game_set_cell(g, start, -1);
  game_set_phase(g, PHASE_MAP);
  return g;
}

const draw = (g, size, cursor = -1, bump = 0) => {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, loaded, g, { size, cursor, bump, way_n: 0 });
  return view;
};
const at = (view, x, y) => view[y * VIEW_W + x];
const told_land = (colour) => colour >= TOLD_LOW && colour <= TOLD_HIGH;

// A dashed line of the square from (x, y), `on` pixels on then `off` off, along x when across is 1 and along y when it is 0, for `len`
// pixels but the last, where the next side's first dash may stand.
function assert_dashed(view, x, y, across, dash, len, what) {
  for (let i = 0; i < len - 1; i++) {
    const colour = across === 1 ? at(view, x + i, y) : at(view, x, y + i);
    assert.equal(colour === CREAM, i % (dash.on + dash.off) < dash.on, `${what}, pixel ${i}`);
  }
}

const REACH_DASH = { on: 6, off: 6 };
const WHOLE_DASH = { on: 4, off: 4 };

test('the square at the first tier: 1 px, 6 on 6 off, cream, on the outer pixels of the 5 x 5 places (x 45 to 404, y 56 to 475)', () => {
  const view = draw(game_at(FLAG, 2), MAP_SIZE_REACH);
  assert_dashed(view, 45, 56, 1, REACH_DASH, 360, 'top');
  assert_dashed(view, 45, 475, 1, REACH_DASH, 360, 'bottom');
  assert_dashed(view, 45, 56, 0, REACH_DASH, 420, 'left');
  assert_dashed(view, 404, 56, 0, REACH_DASH, 420, 'right');
  assert.notEqual(at(view, 48, 57), CREAM, 'the line is one pixel wide');
  assert.notEqual(at(view, 46, 59), CREAM);
});

test('the square at the second tier (9 x 9 places at 2 px a tile) is on the reach\'s outer pixels, not the ring\'s', () => {
  const shown = 11;
  const left = ((VIEW_W - shown * 48) >> 1) + 48;
  const top = ((VIEW_H - shown * 56) >> 1) + 56;
  const view = draw(game_at(FLAG, 4), MAP_SIZE_REACH);
  assert_dashed(view, left, top, 1, REACH_DASH, 9 * 48, 'top');
  assert_dashed(view, left + 9 * 48 - 1, top, 0, REACH_DASH, 9 * 56, 'right');
  assert_dashed(view, left, top + 9 * 56 - 1, 1, REACH_DASH, 9 * 48, 'bottom');
  assert_dashed(view, left, top, 0, REACH_DASH, 9 * 56, 'left');
});

test('the square is cut where the land ends: a start in the land\'s corner has its square on the land\'s own edge', () => {
  const g = game_at(0, 2);
  game_set_cell(g, 17, -1);                                                      // he stands inside the square, clear of its lines
  const view = draw(g, MAP_SIZE_REACH);
  const left = -27 + 3 * 72, top = -28 + 3 * 84;                                 // the window starts at column -3, row -3
  assert_dashed(view, left, top, 1, REACH_DASH, 3 * 72, 'top');
  assert_dashed(view, left, top, 0, REACH_DASH, 3 * 84, 'left');
  assert_dashed(view, left + 3 * 72 - 1, top, 0, REACH_DASH, 3 * 84, 'right');
  assert_dashed(view, left, top + 3 * 84 - 1, 1, REACH_DASH, 3 * 72, 'bottom');
  assert.notEqual(at(view, 45, top), CREAM, 'no line where the square would lie off the land');
  assert.notEqual(at(view, 45 + 3, top + 3 * 84 - 1), CREAM);
});

test('at the whole land the square is 4 on 4 off on the same places, one tile a pixel', () => {
  const g = game_at(FLAG, 2);
  const view = draw(g, MAP_SIZE_WHOLE);
  const left = 33 + 6 * 24, top = 8 * 28 - map_whole_top(FLAG, 0);
  assert_dashed(view, left, top, 1, WHOLE_DASH, 5 * 24, 'top');
  assert_dashed(view, left, top, 0, WHOLE_DASH, 5 * 28, 'left');
  assert_dashed(view, left + 5 * 24 - 1, top, 0, WHOLE_DASH, 5 * 28, 'right');
  assert_dashed(view, left, top + 5 * 28 - 1, 1, WHOLE_DASH, 5 * 24, 'bottom');
});

test('the start map has no square: no reach before a set-out', () => {
  const g = game_new();
  game_set_phase(g, PHASE_START);
  const view = draw(g, MAP_SIZE_REACH);
  assert.equal(view.includes(CREAM), false);
});

test('the ring: land past the square at the reach size, one place wide, cut by the view; nothing of it past that', () => {
  const view = draw(game_at(FLAG, 2), MAP_SIZE_REACH);
  assert.ok(told_land(at(view, 10, 430)), 'the place left of the square, column 5');
  assert.ok(told_land(at(view, 200, 20)), 'the place above it, row 7');
  assert.ok(told_land(at(view, 440, 520)), 'the corner place of the ring, column 11 and row 13');
  assert.ok(told_land(at(view, 0, 0)), 'the window\'s corner lies off the view and the ring fills it');
});

test('the ring with a start in the land\'s corner: the ring and the square meet the land\'s edge, the rest is the map\'s dark', () => {
  const view = draw(game_at(0, 2), MAP_SIZE_REACH);
  assert.ok(told_land(at(view, 200, 300)), 'inside the square');
  assert.ok(!told_land(at(view, 100, 300)), 'column -1: off the land');
  assert.ok(!told_land(at(view, 300, 100)), 'row -1: off the land');
  assert.ok(told_land(at(view, 440, 520)), 'the ring past the square, column 3 and row 3');
});

test('the level is the reach\'s own side\'s with the ring: the flag\'s mark is 3 px a tile at range 2 and 2 at range 4', () => {
  const near = draw(game_at(FLAG, 2), MAP_SIZE_REACH);
  const x = 45 + 2 * 72, y = 56 + 2 * 84;
  assert.equal(at(near, x + FLAG_TILE[0] * 3 + 1, y + FLAG_TILE[1] * 3 + 1), MARK);
  const far = draw(game_at(FLAG, 4), MAP_SIZE_REACH);
  const fx = ((VIEW_W - 11 * 48) >> 1) + 5 * 48, fy = ((VIEW_H - 11 * 56) >> 1) + 5 * 56;
  assert.equal(at(far, fx + FLAG_TILE[0] * 2 + 1, fy + FLAG_TILE[1] * 2 + 1), MARK);
});

test('the cursor at each side of the reach: its frame is on the square\'s outermost places, over the square\'s dashes', () => {
  const g = game_at(FLAG, 2);
  const x = 45, y = 56 - (MAPCARD_ROOM >> 1);   // the window stands above the card's room
  // the square's four corner places: across and down from the flag's, then in places from the square's first corner
  const corners = [[-2, -2, 0, 0], [2, -2, 4, 0], [-2, 2, 0, 4], [2, 2, 4, 4]];
  for (const [across, down, near_x, near_y] of corners) {
    const cell = FLAG + across + down * 16;
    const px = x + near_x * 72;
    const py = y + near_y * 84;
    const view = draw(g, MAP_SIZE_REACH, cell);
    assert.equal(at(view, px + 1, py + 1), ORANGE, `the frame's corner at ${px},${py}`);
    assert.equal(at(view, px + 36, py + 42) === ORANGE, false, 'not inside it');
  }
});

test('the pawn\'s jitter moves him a pixel across and not his corner marks, nor anything else of the picture', () => {
  const g = game_at(FLAG, 2);
  const still = draw(g, MAP_SIZE_REACH, -1, 0);
  const x = 45 + 2 * 72, y = 56 + 2 * 84;
  const left = x + ((72 - PAWN_SIZE) >> 1), top = y + ((84 - PAWN_SIZE) >> 1);
  for (const bump of [-1, 1]) {
    const view = draw(g, MAP_SIZE_REACH, -1, bump);
    assert.equal(at(view, left + bump, top + 10), PAWN, 'his first column moved');
    assert.equal(at(view, left + PAWN_SIZE - 1 + bump, top + 10), PAWN, 'and his last');
    for (let j = 0; j < VIEW_H; j++) {
      for (let i = 0; i < VIEW_W; i++) {
        const inside = i >= left - 1 && i <= left + PAWN_SIZE && j >= top && j < top + PAWN_SIZE;
        if (!inside) assert.equal(at(view, i, j), at(still, i, j), `(${i}, ${j}) is not his and does not move`);
      }
    }
    assert.equal(at(view, x + 1, y + 1), ORANGE, 'the corner marks stay');
    assert.equal(at(view, x + 72 - 2, y + 84 - 2), ORANGE);
  }
});
