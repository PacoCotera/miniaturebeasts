// Tests of look around (render/peek.mjs) on a small land: the island of what is lifted on dark ground (a seen tile in its own colours,
// anything else the dark), its rim the reference's soft ragged mask (peek-rim.golden.json: rows of pixels the reference's own edge code,
// render/edge.mjs of f901589, calls far, made by tools/credit-runner/runs/rewrite-peek-edge-1/rim-golden.mjs), no colour of its own at
// the rim, a neighbour with nothing lifted dark.
// Run: node --test src/render/peek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { peek_draw } from './peek.mjs';
import { veil_cover_load } from './veil.mjs';
import { cover_table } from './veil-cover.mjs';
import { peek_new } from '../rules/peek.mjs';
import { land_make, FLAG, ABSENT, told_table, fade, mapart_clear } from './map-fixture.test.mjs';
import { mapfile_new, mapfile_place } from '../store/mapfile.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { game_new, game_set_cell } from '../state/game.mjs';
import { VIEW_W, VIEW_H, BAYER4, PEEK_TILE_BIG } from '../data/walk.mjs';
import { LOOK_MARKS } from '../data/look.mjs';

veil_cover_load(cover_table());
const RIM = JSON.parse(readFileSync(new URL('./peek-rim.golden.json', import.meta.url), 'utf8'));
const INK = 250, NIGHT = 251;
const TP = PEEK_TILE_BIG;
const GROUND_TILE = 1;                          // a tile of the set whose pixels are all colours below the told colours and never clear
const X0 = Math.round(VIEW_W / 2 - 12 * TP);   // the corner of the place in play: 24 x 28 tiles, centred
const Y0 = Math.round(VIEW_H / 2 - 14 * TP);
const set = tiles_load(new Uint8Array(readFileSync(new URL('../../baked/pack/tiles.pack', import.meta.url)))).set;
const identity = Uint8Array.from({ length: 256 }, (_, c) => c);
const map = land_make();
const dark_at = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? NIGHT : INK);
const is_dark = (c) => c === INK || c === NIGHT;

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
      places, set: { ...set, told: told_table, fade: fade_table }, realm: { col_ink: INK, col_night: NIGHT }, map, map_place: mapfile_place,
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

test('a seen tile shows its own colours, a tile not seen the dark: the lifted island on dark ground, nothing of the told land', () => {
  const view = peeked(FLAG, [FLAG], block(FLAG, 6, 8, 16, 18));
  assert.ok(!is_dark(at(view, 11, 13)), 'a seen tile far from the edge: its own colour');
  assert.equal(at(view, 2, 2), dark_at(X0 + 2 * TP + 4, Y0 + 2 * TP + 4), 'a tile not seen: the dark');
  assert.equal(at(view, 20, 25), dark_at(X0 + 20 * TP + 4, Y0 + 25 * TP + 4));
});

test('the rim is the reference\'s ragged mask: the rows of pixels its own edge code calls far are the dark, the rest the ground', () => {
  for (const pattern of RIM) {
    const lift = pattern.blocks.flatMap(([x0, y0, x1, y1]) => block(FLAG, x0, y0, x1, y1));
    const view = peeked(FLAG, [FLAG], lift);
    let ragged = 0;
    for (const row of pattern.rows) {
      for (let u = 0; u < 24 * TP; u++) {
        assert.equal(is_dark(view[(Y0 + row.v) * VIEW_W + X0 + u]), row.far[u] === '1', pattern.name + ': pixel ' + u + ' of row ' + row.v);
      }
      if (row.far.includes('1') && row.far.includes('0')) ragged += 1;
    }
    assert.ok(ragged >= 5, pattern.name + ': the rows cross the rim');
  }
});

test('no colour of the rim\'s own: the tile set\'s fade table is never read, and no tile is stepped', () => {
  const lift = block(FLAG, 6, 8, 16, 18);
  assert.deepEqual(peeked(FLAG, [FLAG], lift, fade), peeked(FLAG, [FLAG], lift, identity));
  const view = peeked(FLAG, [FLAG], lift);
  let broken = 0;
  for (let ty = 8; ty <= 18; ty++) {
    const row = Array.from({ length: 8 }, (_, i) => is_dark(view[(Y0 + ty * TP + 3) * VIEW_W + X0 + 6 * TP + i]));
    if (row.includes(true) && row.includes(false)) broken += 1;
  }
  assert.ok(broken > 0, 'the rim runs through tiles: it is not on the tile grid');
});

test('a neighbour with nothing lifted is dark, and so is one the game does not hold', () => {
  const held_one = peeked(FLAG, [FLAG, FLAG + 1], block(FLAG, 6, 8, 16, 18));
  assert.ok(is_dark(at(held_one, 5, 14, 1)), 'a held neighbour with nothing lifted');
  const alone = peeked(FLAG, [FLAG], block(FLAG, 6, 8, 16, 18));
  assert.ok(is_dark(at(alone, 5, 14, 1)), 'a neighbour that is not held');
  assert.ok(is_dark(at(alone, 5, 14, -1, 1)), 'a corner neighbour');
});

test('a seen patch across the shared side of two places has no edge on the side, and ends in its own rim', () => {
  const lift = [...block(FLAG, 14, 8, 23, 20), ...block(FLAG + 1, 0, 8, 9, 20)];
  const view = peeked(FLAG, [FLAG, FLAG + 1], lift);
  for (let ty = 11; ty <= 17; ty++) {
    assert.ok(!is_dark(at(view, 23, ty)), 'the last column of the place, row ' + ty);
    assert.ok(!is_dark(at(view, 0, ty, 1)), 'the first column of the next, row ' + ty);
  }
  assert.ok(is_dark(at(view, 12, 3)) && is_dark(at(view, 10, 14, 1)), 'beyond the patch: the dark');
});

test('past the land\'s edge, and in a place the map file does not tell, it is the dark; so is a place it does tell', () => {
  const corner = peeked(0, [0], block(0, 4, 4, 14, 14));
  assert.equal(at(corner, 22, 4, -1), dark_at(X0 - 24 * TP + 22 * TP + 4, Y0 + 4 * TP + 4), 'west of the land');
  assert.equal(at(corner, 4, 26, 0, -1), dark_at(X0 + 4 * TP + 4, Y0 - 28 * TP + 26 * TP + 4), 'north of the land');
  assert.ok(is_dark(at(corner, 4, 4, 1)), 'east of it is a place that is told: still the dark');
  const beside = peeked(ABSENT + 1, [ABSENT + 1], []);
  assert.equal(at(beside, 22, 5, -1), dark_at(X0 - 24 * TP + 22 * TP + 4, Y0 + 5 * TP + 4), 'a place the land has none of');
});

test('the rim is the same wherever the place stands: the same lift gives the same pixels', () => {
  const lift = block(FLAG, 6, 8, 16, 18);
  assert.deepEqual(peeked(FLAG, [FLAG], lift), peeked(FLAG, [FLAG], lift));
  assert.ok(peeked(FLAG, [FLAG], lift).every((c) => c !== 0), 'every pixel of the view is drawn');
});
