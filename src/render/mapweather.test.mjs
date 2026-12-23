// Tests of the storm's layer on the map (render/mapweather.mjs) on the small land of render/map-fixture.test.mjs, through map_draw: which
// places the dark takes and that a darkened pixel is the storm table's answer on the pixel the land drew, the edges' pixels at a band x of
// 2.25, the bolt's and the arrow's corners for a band going each way, an edge off the window not drawn, the aimed cell's dots at the level
// and none on a cell the map does not show, no band drawing nothing, and the start map's band with no dark and no heading.
// Run: node --test src/render/mapweather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapfile_place } from '../store/mapfile.mjs';
import { told_table, fade, land_make, mapart_clear, FLAG } from './map-fixture.test.mjs';
import { map_draw } from './map.mjs';
import { mapweather_new } from './mapweather.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_cursor } from '../state/game.mjs';
import { strike_ms_set, strike_stray_set } from '../state/strike.mjs';
import { VIEW_W, VIEW_H, BAYER4, PAWN_SIZE } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_START } from '../data/expedition.mjs';
import { SCOPE_MAP, SCOPE_PLACE } from '../data/strike.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPPIECE_ARROW_E_20, MAPPIECE_ARROW_W_20, MAPSTORM_AIM_LEVEL, MAPSTORM_YELLOW, MAPRAIN_ICE,
} from '../data/map.mjs';

const INK = 1, NIGHT = 2, ORANGE = 3, CREAM = 4, AMBER = 5;
const BOLT = 77, ARROW_E = 60, ARROW_W = 61;
const BOLT_W = 12, BOLT_H = 16;
const STORM = Uint8Array.from({ length: 256 }, (_, colour) => (colour * 7 + 3) & 255);   // a table that moves every colour to another
const BELOW = 80;   // the rows under the bolt, in the reach's first place

const pieces = [...mapart_clear.pixels];
pieces[MAPPIECE_ARROW_E_20] = new Uint16Array(400).fill(ARROW_E);
pieces[MAPPIECE_ARROW_W_20] = new Uint16Array(400).fill(ARROW_W);
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_amber: AMBER, col_cream: CREAM, start_n: 0, start_cell: [] },
  set: { told: told_table, fade },
  map: land_make(), map_place: mapfile_place, mapart: { ...mapart_clear, pixels: pieces },
  art: { pawn: [0, 1, 2, 3, 4].map(() => new Uint8Array(PAWN_SIZE * PAWN_SIZE).fill(50)) },
  mapweather: mapweather_new(),
};
loaded.mapweather.storm = STORM;
loaded.mapweather.bolt = { width: BOLT_W, height: BOLT_H, pixels: new Uint8Array(BOLT_W * BOLT_H).fill(BOLT) };

// A game on the reach view set out from `start` with range 2, standing in `start`.
function game_at(start) {
  const g = game_new();
  game_set_out(g, start, 2);
  game_set_cell(g, start, -1);
  game_set_phase(g, PHASE_MAP);
  return g;
}

// The map drawn with the band `band` ({ on, west, dir, heading }; no band by default).
function draw(g, size, band = { on: 0, west: 0, dir: 1, heading: 1 }) {
  Object.assign(loaded.mapweather.band, band);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  map_draw(view, loaded, g, { size, cursor: -1, bump: 0, way_n: 0 });
  return view;
}

const at = (view, x, y) => view[y * VIEW_W + x];
// The pixels (x, y) of the rectangle for which `skip(x, y)` is not true.
function pixels_of(rect, skip) {
  const out = [];
  for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) if (!skip(x, y)) out.push([x, y]);
  return out;
}
const none = () => false;

// The window of the reach at range 2 on FLAG (column 8, row 10): 5 x 5 places of 72 x 84 pixels, the first (column 6, row 8) at (45, 56).
const place_at = (i, j) => ({ x: 45 + i * 72, y: 56 + j * 84, w: 72, h: 84 });

const under = (colour) => (colour === 180 ? 180 : STORM[colour]);   // the path's number is the one the map's storm leaves be

test('a told place in a column the band covers goes through the storm table (but for the path\'s 180), pixel by pixel; the others stay as the land drew them', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_REACH);
  const stormy = draw(g, MAP_SIZE_REACH, { on: 1, west: 7, dir: 1, heading: 0 });   // columns 7 to 9
  const west = 117;                                                              // the west edge's pixel column: a dashed line
  const first = place_at(1, 0);                                                  // column 7, row 8: below the bolt, which stands at its top
  const covered = pixels_of({ ...first, y: BELOW, h: first.y + first.h - BELOW }, (x) => x === west);
  assert.ok(covered.length > 3000);
  for (const [x, y] of covered) assert.equal(at(stormy, x, y), under(at(plain, x, y)), `(${x}, ${y})`);
  for (const [x, y] of pixels_of(place_at(4, 0), none)) assert.equal(at(stormy, x, y), at(plain, x, y), 'column 10 is not covered');
});

test('a place the map does not tell (no picture) stays the map\'s dark under the band', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_REACH);
  const stormy = draw(g, MAP_SIZE_REACH, { on: 1, west: 5, dir: 1, heading: 0 });   // columns 5 to 7: column 6, row 8 is the land's gap
  const absent = place_at(0, 0);
  const low = { ...absent, y: BELOW, h: absent.h - (BELOW - absent.y) };
  for (const [x, y] of pixels_of(low, none)) assert.equal(at(stormy, x, y), at(plain, x, y));
  const told = pixels_of({ ...place_at(1, 1), h: 30 }, (x) => x === 188);        // column 7 is covered and told: it is shaded
  for (const [x, y] of told) assert.equal(at(stormy, x, y), under(at(plain, x, y)));
});

test('a place off the land is not shaded and nothing is read off the land; the first column of the land is', () => {
  const g = game_at(17);                                                         // column 1, row 1: the window starts at column -1, row -1
  const plain = draw(g, MAP_SIZE_REACH);
  const stormy = draw(g, MAP_SIZE_REACH, { on: 1, west: -1, dir: 1, heading: 0 }); // columns -1 to 1
  for (const [x, y] of pixels_of(place_at(0, 2), none)) assert.equal(at(stormy, x, y), at(plain, x, y), 'column -1 is off the land');
  const square = (x) => x === 117;                                               // the reach's square, cut at the land's edge, is over the dark
  for (const [x, y] of pixels_of({ ...place_at(1, 3), h: 30 }, square)) assert.equal(at(stormy, x, y), STORM[at(plain, x, y)], 'column 0');
});

test('the two edges at a band x of 2.25 on the whole land: 1 px, dashed 3 on 3 off from the top of the land, cream on the dashes', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_WHOLE);
  const stormy = draw(g, MAP_SIZE_WHOLE, { on: 1, west: 2.25, dir: 1, heading: 0 });
  const west = Math.round(33 + 2.25 * 24);
  const east = Math.round(33 + 5.25 * 24) - 1;                                    // the pixel before the next column
  for (const x of [west, east]) {
    for (let y = 0; y < 12; y++) {
      assert.equal(at(stormy, x, y), y % 6 < 3 ? CREAM : STORM[at(plain, x, y)], `(${x}, ${y})`);
    }
  }
  assert.equal(at(stormy, west + 1, 0), STORM[at(plain, west + 1, 0)], 'the line is one pixel wide');
});

test('the bolt stands centred on the band under the top of the land; the arrow\'s tail is on the leading edge, east or west', () => {
  const g = game_at(FLAG);
  const east_view = draw(g, MAP_SIZE_WHOLE, { on: 1, west: 4, dir: 1, heading: 1 });
  const west = 33 + 4 * 24;                                                       // 129
  const east = 33 + 7 * 24 - 1;                                                   // 200
  const left = (west + east + 1 - BOLT_W) >> 1;
  assert.equal(at(east_view, left, 4), BOLT);
  assert.equal(at(east_view, left + BOLT_W - 1, 4 + BOLT_H - 1), BOLT);
  assert.notEqual(at(east_view, left, 3), BOLT);
  assert.notEqual(at(east_view, left - 1, 4), BOLT);
  const arrow_top = (VIEW_H - 20) >> 1;
  assert.equal(at(east_view, east + 1, arrow_top), ARROW_E, 'tail on the leading (east) edge, the point beyond it');
  assert.equal(at(east_view, east + 20, arrow_top + 19), ARROW_E);
  assert.notEqual(at(east_view, east + 21, arrow_top), ARROW_E);
  const west_view = draw(g, MAP_SIZE_WHOLE, { on: 1, west: 4, dir: -1, heading: 1 });
  assert.equal(at(west_view, west - 20, arrow_top), ARROW_W, 'tail on the leading (west) edge, the point beyond it');
  assert.equal(at(west_view, west - 1, arrow_top + 19), ARROW_W);
  assert.notEqual(at(west_view, west - 21, arrow_top), ARROW_W);
});

test('an edge off the window is not drawn, nor the bolt nor the arrow of a band wholly off it', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_WHOLE);
  for (const x of [-10, 20]) assert.deepEqual(draw(g, MAP_SIZE_WHOLE, { on: 1, west: x, dir: 1, heading: 1 }), plain, 'band at ' + x);
  const half = draw(g, MAP_SIZE_WHOLE, { on: 1, west: -2, dir: -1, heading: 1 });   // its east edge only is on the land: column 1's last pixel
  assert.equal(at(half, 33 + 1 * 24 - 1, 0), CREAM);
  assert.notEqual(at(half, 33, 0), CREAM, 'the west edge lies off the land');
  assert.ok(!half.includes(ARROW_W), 'the leading edge is the west one, off the land');
});

test('an aimed cell is dotted in the yellow on the 4 x 4 grid at the level, the bolt centred; none on a cell the map does not show', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_REACH);
  const cell = FLAG + 1;                                                         // column 9, row 10
  strike_ms_set(g.strike, cell, 5);
  assert.deepEqual(draw(g, MAP_SIZE_REACH), plain, 'the map does not show the cell (game.rev)');
  g.rev[cell] = 1;
  const view = draw(g, MAP_SIZE_REACH);
  const rect = place_at(3, 2);
  const bolt = { x: rect.x + ((rect.w - BOLT_W) >> 1), y: rect.y + ((rect.h - BOLT_H) >> 1) };
  const in_bolt = (x, y) => x >= bolt.x && x < bolt.x + BOLT_W && y >= bolt.y && y < bolt.y + BOLT_H;
  for (const [x, y] of pixels_of(rect, in_bolt)) {
    assert.equal(at(view, x, y), BAYER4[(y & 3) * 4 + (x & 3)] < MAPSTORM_AIM_LEVEL ? MAPSTORM_YELLOW : at(plain, x, y), `(${x}, ${y})`);
  }
  assert.equal(at(view, bolt.x, bolt.y), BOLT);
  assert.equal(at(view, bolt.x + BOLT_W - 1, bolt.y + BOLT_H - 1), BOLT);
});

test('a stray aimed at his cell on the map is dotted as well; one aimed at his tile of a place is not', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_REACH);
  const cell = FLAG - 16;                                                        // column 8, row 9
  g.rev[cell] = 1;
  strike_stray_set(g.strike, { at: 5, scope: SCOPE_PLACE, cell, x: 3, y: 4 });
  assert.deepEqual(draw(g, MAP_SIZE_REACH), plain);
  strike_stray_set(g.strike, { at: 5, scope: SCOPE_MAP, cell, x: 0, y: 0 });
  const view = draw(g, MAP_SIZE_REACH);
  const rect = place_at(2, 1);
  assert.ok(pixels_of(rect, none).some(([x, y]) => at(view, x, y) === MAPSTORM_YELLOW));
  assert.equal(at(view, rect.x + 36 - (BOLT_W >> 1), rect.y + 42 - (BOLT_H >> 1)), BOLT);
});

test('no band and nothing aimed draws nothing: the layer touches neither table', () => {
  const g = game_at(FLAG);
  const plain = draw(g, MAP_SIZE_REACH);
  const { storm, bolt } = loaded.mapweather;
  loaded.mapweather.storm = null;
  loaded.mapweather.bolt = null;
  try { assert.deepEqual(draw(g, MAP_SIZE_REACH), plain); } finally { loaded.mapweather.storm = storm; loaded.mapweather.bolt = bolt; }
});

test('the start map draws the would-be band: its two edges and its bolt, no dark and no heading', () => {
  const g = game_new();
  game_set_phase(g, PHASE_START);
  game_set_cursor(g, FLAG);
  const plain = draw(g, MAP_SIZE_WHOLE);
  const view = draw(g, MAP_SIZE_WHOLE, { on: 1, west: 4, dir: 1, heading: 0 });
  const west = 33 + 4 * 24;
  const east = 33 + 7 * 24 - 1;
  assert.equal(at(view, west, 0), CREAM);
  assert.equal(at(view, east, 0), CREAM);
  assert.equal(at(view, (west + east + 1 - BOLT_W) >> 1, 4), BOLT);
  assert.ok(!view.includes(ARROW_E) && !view.includes(ARROW_W), 'no heading');
  const under = pixels_of({ x: west + 2, y: 20, w: 30, h: 40 }, none);
  for (const [x, y] of under) assert.equal(at(view, x, y), at(plain, x, y), `no dark at ${x}, ${y}`);
});

test('the game\'s own band rains ice streaks in its columns (whole land) and the place\'s piece (reach); a would-be band does not', () => {
  const RAIN = 91;
  loaded.mapweather.rain = { width: 4, height: 11, pixels: new Uint8Array(44).fill(RAIN) };
  const g = game_at(FLAG);
  const whole = draw(g, MAP_SIZE_WHOLE, { on: 1, west: 4, dir: 1, heading: 1 });
  const west = 33 + 4 * 24;
  const east = 33 + 7 * 24 - 1;
  let ice = 0;
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      if (at(whole, x, y) !== MAPRAIN_ICE) continue;
      ice += 1;
      assert.ok(x > west && x < east, `streak at ${x} lies in the band`);
    }
  }
  assert.ok(ice > 0, 'rain falls');
  assert.ok(draw(g, MAP_SIZE_REACH, { on: 1, west: 7, dir: 1, heading: 1 }).includes(RAIN), 'the reach rains the place\'s piece');
  assert.ok(!draw(g, MAP_SIZE_WHOLE, { on: 1, west: 4, dir: 1, heading: 0 }).includes(MAPRAIN_ICE), 'a would-be band has no rain');
});
