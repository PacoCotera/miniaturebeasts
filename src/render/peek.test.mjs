// Tests of look around (render/peek.mjs) on a small land: the map's three answers for the tiles of the nine places of the window (a seen
// tile in its own colours, a tile not seen in a told place the survey's block through the veil table, anything else the dark), the soft
// seen
// edge two tiles wide, a neighbour with nothing lifted drawn as its blocks, and the same tiles covered as the veil lifted them.
// Run: node --test src/render/peek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { peek_draw } from './peek.mjs';
import { peek_new } from '../rules/peek.mjs';
import { land_make, FLAG, ABSENT, SURVEY_BASE, veil, fade, dark, told, mapart_clear } from './map-fixture.test.mjs';
import { mapfile_new, mapfile_place } from '../store/mapfile.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { game_new, game_set_cell } from '../state/game.mjs';
import { VIEW_W, VIEW_H, BAYER4, PEEK_TILE_BIG } from '../data/walk.mjs';
import { LOOK_MARKS } from '../data/look.mjs';

const INK = 250, NIGHT = 251;
const TP = PEEK_TILE_BIG;
const GROUND_TILE = 1;                          // a tile of the set whose pixels are all colours below the survey blocks and never clear
const X0 = Math.round(VIEW_W / 2 - 12 * TP);   // the corner of the place in play: 24 x 28 tiles, centred
const Y0 = Math.round(VIEW_H / 2 - 14 * TP);
const set = tiles_load(new Uint8Array(readFileSync(new URL('../../baked/pack/tiles.pack', import.meta.url)))).set;
const identity = Uint8Array.from({ length: 256 }, (_, c) => c);
const map = land_make();
const dark_at = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? NIGHT : INK);
const in_survey = (c) => c >= told(SURVEY_BASE) && c <= told(SURVEY_BASE + 15);

// The page's files, reduced to what the peek reads; `fade_table` is the tile set's fade table (the identity shows a tile's own colour).
function files_of(cells, fade_table) {
  const places = [];
  const lv = [];
  for (const cell of cells) {
    places[cell] = place_hand(24, 28);
    places[cell].layer_n = 1;
    places[cell].layer = new Uint16Array((24 + 2 + 1) * (28 + 2 + 1)).fill(GROUND_TILE);   // one layer of ground, one tile everywhere
    lv[cell] = level_make(places[cell], set.blocked);
  }
  return {
    places, lv, loaded: {
      places, set: { ...set, veil, dark, fade: fade_table }, realm: { col_ink: INK, col_night: NIGHT }, map, map_place: mapfile_place,
      mapart: mapart_clear,
      art: { palette: new Uint32Array(256) }, look: { mark: Array.from({ length: LOOK_MARKS }, () => new Uint16Array(1024).fill(256)) },
    },
  };
}

// The view of look around in the place of `cell`, the game holding the places `cells`; `lift` lists the tiles lifted as [cell, x, y].
function peeked(cell, cells, lift, fade_table = fade) {
  const files = files_of(cells, fade_table);
  const held = world_new(null);
  for (const c of cells) world_add(held, c, files.lv[c]);
  const g = game_new();
  game_set_cell(g, cell, cell);
  g.x = 0;
  g.y = 0;
  for (const [c, x, y] of lift) g.place[c].seen[y] |= 1 << x;
  const view = new Uint8Array(VIEW_W * VIEW_H);
  peek_draw(view, { game: g, held }, files.loaded, peek_new(), { mark_unread: [] });
  return view;
}

const block = (cell, x0, y0, x1, y1) => {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([cell, x, y]);
  return out;
};
// The pixel at the middle of tile (tx, ty) of the place in play, and of the place `across` places east and `down` south of it.
const at = (view, tx, ty, across = 0, down = 0) => view[(Y0 + down * 28 * TP + ty * TP + 4) * VIEW_W + X0 + across * 24 * TP + tx * TP + 4];

test('a seen tile shows its own colours, a tile not seen in a told place the survey\'s block through the veil table', () => {
  const view = peeked(FLAG, [FLAG], block(FLAG, 6, 8, 16, 18));
  const own = at(view, 11, 13);
  assert.ok(!in_survey(own) && own !== INK && own !== NIGHT, 'a seen tile far from the edge: its own colour ' + own);
  assert.ok(in_survey(at(view, 2, 2)), 'a tile not seen: a survey block');
  assert.ok(in_survey(at(view, 20, 25)));
});

test('the soft edge is two tiles wide: a seen tile within two tiles of one not seen is in the fade table', () => {
  const lift = block(FLAG, 6, 8, 16, 18);
  const view = peeked(FLAG, [FLAG], lift);
  const plain = peeked(FLAG, [FLAG], lift, identity);
  assert.equal(at(view, 7, 13), fade[at(plain, 7, 13)], 'the second tile in');
  assert.equal(at(view, 6, 13), fade[at(plain, 6, 13)], 'the first tile in');
  assert.equal(at(view, 8, 13), at(plain, 8, 13), 'the third tile in is its own colour');
  assert.equal(at(view, 11, 9), fade[at(plain, 11, 9)], 'on the top side too');
  assert.equal(at(view, 11, 10), at(plain, 11, 10));
});

test('a neighbour with nothing lifted shows its blocks, and so does one the game does not hold', () => {
  const held_one = peeked(FLAG, [FLAG, FLAG + 1], block(FLAG, 6, 8, 16, 18));
  assert.ok(in_survey(at(held_one, 5, 14, 1)), 'a held neighbour with nothing lifted');
  const alone = peeked(FLAG, [FLAG], block(FLAG, 6, 8, 16, 18));
  assert.ok(in_survey(at(alone, 5, 14, 1)), 'a neighbour that is not held');
  assert.ok(in_survey(at(alone, 5, 14, -1, 1)), 'a corner neighbour');
});

test('a seen patch across the shared side of two places has no edge on the side, and has one at its own end', () => {
  const lift = [...block(FLAG, 18, 10, 23, 18), ...block(FLAG + 1, 0, 10, 5, 18)];
  const view = peeked(FLAG, [FLAG, FLAG + 1], lift);
  const plain = peeked(FLAG, [FLAG, FLAG + 1], lift, identity);
  assert.equal(at(view, 23, 14), at(plain, 23, 14), 'the last tile of the place');
  assert.equal(at(view, 0, 14, 1), at(plain, 0, 14, 1), 'the first tile of the next');
  assert.equal(at(view, 18, 14), fade[at(plain, 18, 14)], 'the patch\'s own end');
  assert.equal(at(view, 5, 14, 1), fade[at(plain, 5, 14, 1)]);
});

test('past the land\'s edge, and in a place the survey does not tell, it is the dark', () => {
  const corner = peeked(0, [0], block(0, 4, 4, 14, 14));
  assert.equal(at(corner, 22, 4, -1), dark_at(X0 - 24 * TP + 22 * TP + 4, Y0 + 4 * TP + 4), 'west of the land');
  assert.equal(at(corner, 4, 26, 0, -1), dark_at(X0 + 4 * TP + 4, Y0 - 28 * TP + 26 * TP + 4), 'north of the land');
  assert.ok(in_survey(at(corner, 4, 4, 1)), 'east of it is a place that is told');
  const beside = peeked(ABSENT + 1, [ABSENT + 1], []);
  assert.equal(at(beside, 22, 5, -1), dark_at(X0 - 24 * TP + 22 * TP + 4, Y0 + 5 * TP + 4), 'a place the land has none of');
});

test('the tiles covered are the tiles lifted: a lifted tile is never a block, a tile not lifted never its own colour', () => {
  const lift = [...block(FLAG, 4, 4, 9, 9), ...block(FLAG, 12, 18, 20, 25), [FLAG, 0, 27]];
  const view = peeked(FLAG, [FLAG], lift);
  const plain = peeked(FLAG, [FLAG], lift, identity);
  const lifted = new Set(lift.map(([, x, y]) => y * 24 + x));
  for (let ty = 0; ty < 28; ty++) {
    for (let tx = 0; tx < 24; tx++) {
      assert.equal(in_survey(at(plain, tx, ty)), !lifted.has(ty * 24 + tx), 'tile ' + tx + ', ' + ty);
    }
  }
  assert.ok(view.every((c) => c !== 0), 'every pixel of the view is drawn');
});
