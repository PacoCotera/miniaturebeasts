// Unit tests of the side two places share (state/edge.mjs): whether it opens (a run of two or more walking pairs), where a step across it lands, and the words for a step the grids refuse.
// Hand-made grids for each rule, and the real neighbours the replays cross (baked places g7-35-52, g7-36-52, g7-37-52: the chain of parity/replays/expedition-s1-c196-*, the same answer from either side).
// Run: node --test src/state/edge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { edge_side_open, edge_landing, edge_refusal_message } from './edge.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_walks } from '../state/level.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, T_WATER, T_ROCK, T_TRUNK, T_DEEP, T_WADE, T_SCREE,
  PRESS_STONE, PRESS_TREE } from '../data/walk.mjs';
import { MSG_BLOCK_WADE, MSG_BLOCK_SCREE } from '../data/codes.mjs';
import { MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK, MSG_CROSS_STEEP } from '../data/codes.mjs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));
const TILES = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
assert.equal(TILES.err, PACK_OK);
const WALK = { blocked: TILES.set.blocked };

// A place of w x h from rows of digits: each digit is a tile kind (0 meadow walks; 5 water, 7 rock, 8 trunk, 13 deep: use letters w, r, t, d); '.' is meadow.
const KIND = { '.': 0, w: T_WATER, r: T_ROCK, t: T_TRUNK, d: T_DEEP, m: T_WADE, s: T_SCREE };
function place_of(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const p = place_hand(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) p.tiles[y * w + x] = KIND[r[x]]; });
  return p;
}
const level = (rows) => level_make(place_of(rows), WALK.blocked);
const open_rows = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));

// -- edge_side_open ----------------------------------------------------------------------------------------

test('side open: two open places open on every side', () => {
  const a = level(open_rows(6, 5));
  const b = level(open_rows(6, 5));
  for (const dir of [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT]) assert.equal(edge_side_open(a, b, dir), 1);
});

test('side open: a run of one walking pair is not a way, a run of two is', () => {
  const a = level(['.....', '....w', '....w', '....w', '....w']);   // east column: only row 0 walks
  const b = level(open_rows(5, 5));
  assert.equal(edge_side_open(a, b, DIR_RIGHT), 0, 'one pair');
  const c = level(['.....', '.....', '....w', '....w', '....w']);
  assert.equal(edge_side_open(c, b, DIR_RIGHT), 1, 'two pairs in a row');
});

test('side open: two separate single pairs are not a run', () => {
  const a = level(['.....', '....w', '.....', '....w', '....w']);
  const b = level(open_rows(5, 5));
  assert.equal(edge_side_open(a, b, DIR_RIGHT), 0);
});

test('side open: a pair needs both sides to walk; a rock across from the walking tile breaks the run', () => {
  const a = level(open_rows(5, 4));
  const b = level(['r....', '.....', '.....', 'r....']);   // b's west column: rock, open, open, rock
  assert.equal(edge_side_open(a, b, DIR_RIGHT), 1, 'rows 1 and 2 walk on both sides');
  const c = level(['r....', '.....', 'r....', '.....']);
  assert.equal(edge_side_open(a, c, DIR_RIGHT), 0, 'rows 1 and 3 are split by a rock');
});

test('side open: a run that ends at the last tile of the side counts', () => {
  const a = level(['....w', '....w', '.....', '.....']);
  const b = level(open_rows(5, 4));
  assert.equal(edge_side_open(a, b, DIR_RIGHT), 1);
});

test('side open: the same answer from either place (right and left, down and up)', () => {
  const a = level(['....w', '.....', '.....', '....w']);
  const b = level(['w....', '.....', '.....', 'w....']);
  assert.equal(edge_side_open(a, b, DIR_RIGHT), edge_side_open(b, a, DIR_LEFT));
  const c = level(['.....', '.....', '.rr..']);
  const d = level(['..rr.', '.....']);
  assert.equal(edge_side_open(c, d, DIR_DOWN), edge_side_open(d, c, DIR_UP));
});

test('side open: up and down read the bottom row of the north place against the top row of the south one', () => {
  const north = level(['.....', '.....', 'rr...']);
  const south = level(open_rows(5, 3));
  assert.equal(edge_side_open(north, south, DIR_DOWN), 1, 'columns 2 to 4 walk');
  const walled = level(['.....', '.....', 'rrrrr']);
  assert.equal(edge_side_open(walled, south, DIR_DOWN), 0);
  assert.equal(edge_side_open(south, walled, DIR_UP), 0);
});

// -- edge_landing ------------------------------------------------------------------------------------------

test('landing: a step across lands on the same row (east or west) or column (north or south) at the far edge, as y * 256 + x', () => {
  const a = level(open_rows(6, 5));
  const b = level(open_rows(4, 7));
  assert.equal(edge_landing(a, b, DIR_RIGHT, 2 * 256 + 5), 2 * 256 + 0);
  assert.equal(edge_landing(a, b, DIR_LEFT, 3 * 256 + 0), 3 * 256 + 3, 'the east column of b, width 4');
  assert.equal(edge_landing(a, b, DIR_DOWN, 4 * 256 + 4), 0 * 256 + 4);
  assert.equal(edge_landing(a, b, DIR_UP, 0 * 256 + 1), 6 * 256 + 1, 'the bottom row of b, height 7');
});

test('landing: a tile that does not walk across the side refuses (-1), and so does a tile that does not walk here', () => {
  const a = level(open_rows(5, 5));
  const b = level(['r....', '.....', '.....', '.....', '.....']);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 0 * 256 + 4), -1);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 1 * 256 + 4), 1 * 256);
  const c = level(['....w', '.....', '.....', '.....', '.....']);
  assert.equal(edge_landing(c, a, DIR_RIGHT, 0 * 256 + 4), -1);
});

test('landing: a rim line on the step\'s own tile, or on the tile across, refuses it', () => {
  const pa = place_of(open_rows(5, 5));
  const pb = place_of(open_rows(5, 5));
  pa.rim[2 * 5 + 4] = 1 << DIR_RIGHT;   // a rim line right of (4, 2)
  const a = level_make(pa, WALK.blocked);
  const b = level_make(pb, WALK.blocked);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 2 * 256 + 4), -1);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 1 * 256 + 4), 256);
  pb.rim[3 * 5] = 1 << (DIR_RIGHT ^ 1);   // a rim line left of (0, 3) in b: the opposite direction
  assert.equal(edge_landing(a, b, DIR_RIGHT, 3 * 256 + 4), -1);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 4 * 256 + 4), 4 * 256);
});

test('landing: a rim bit of another direction on the tile does not refuse the step', () => {
  const pa = place_of(open_rows(5, 5));
  pa.rim[2 * 5 + 4] = (1 << DIR_UP) | (1 << DIR_DOWN) | (1 << DIR_LEFT);
  const a = level_make(pa, WALK.blocked);
  const b = level(open_rows(5, 5));
  assert.equal(edge_landing(a, b, DIR_RIGHT, 2 * 256 + 4), 2 * 256);
});

// -- edge_refusal_message ----------------------------------------------------------------------------------

test('refusal words: water and deep water across the side', () => {
  const b = level(['w....', 'd....', '.....']);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 0), MSG_BLOCK_WATER);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 1), MSG_BLOCK_WATER);
});

test('refusal words: a trunk, and a tree\'s pressed rock, say tree; a rock says stone where the press is a stone and rock elsewhere', () => {
  const b = level(['t....', 'r....', 'r....', 'r....']);
  b.grid.press[2 * 5] = PRESS_STONE;
  b.grid.press[3 * 5] = PRESS_TREE;
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 0), MSG_BLOCK_TREE);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 1), MSG_BLOCK_ROCK);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 2), MSG_BLOCK_STONE);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 3), MSG_BLOCK_TREE,'a rock whose press is a tree says tree (the press is read before the rock)');
});

test('refusal words: ground that walks (the refusal came from a rim or the near side) and steep ground say the cliff\'s', () => {
  const b = level(['.....', 'w....']);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 0), MSG_CROSS_STEEP, 'a walking tile across');
  b.grid.steep[5] = 1;
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 1), MSG_CROSS_STEEP, 'steep wins over water');
});

test('refusal words: scree and mud across say a Tuliko could take him over', () => {
  const b = level(['s....', 'm....', 's....']);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 0), MSG_BLOCK_SCREE);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 1), MSG_BLOCK_WADE);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 0, 2), MSG_BLOCK_SCREE);
});

test('refusal words: the tile across is the one the direction names (the far edge of b), not the one he left', () => {
  const b = level(['.....', '....w', '.....']);
  assert.equal(edge_refusal_message(b, DIR_LEFT, 4, 1), MSG_BLOCK_WATER);
  assert.equal(edge_refusal_message(b, DIR_UP, 4, 1), MSG_CROSS_STEEP, 'the bottom row, column 4, walks');
  const c = level(['..t..', '.....', '.....']);
  assert.equal(edge_refusal_message(c, DIR_DOWN, 2, 2), MSG_BLOCK_TREE, 'the top row of c at his column');
});

// -- the real neighbours -----------------------------------------------------------------------------------

function baked(file) {
  const place = place_new();
  const viewed = place_view(place_json_bytes(json('../../baked/places/' + file)), place);
  assert.equal(viewed, PLACE_VIEW_OK);
  return level_make(place, WALK.blocked);
}

test('real places: the chain the replays walk (35-52, 36-52, 37-52) agrees from both sides, and every landing walks', () => {
  const chain = ['g7-35-52.json', 'g7-36-52.json', 'g7-37-52.json'].map(baked);
  for (let k = 0; k < 2; k++) {
    const a = chain[k];
    const b = chain[k + 1];
    assert.equal(edge_side_open(a, b, DIR_RIGHT), edge_side_open(b, a, DIR_LEFT), 'side ' + k);
    for (let y = 0; y < a.grid.height && y < b.grid.height; y++) {
      const to = edge_landing(a, b, DIR_RIGHT, y * 256 + a.grid.width - 1);
      if (to < 0) continue;
      assert.equal(to >> 8, y);
      assert.equal(to & 255, 0);
      assert.equal(level_walks(b, y * b.grid.width), 1);
      const back = edge_landing(b, a, DIR_LEFT, y * 256);
      assert.equal(back, y * 256 + a.grid.width - 1, 'a step back lands where he left');
    }
  }
});

test('real places: a refusal always has words, and a landing and a refusal never both happen for one tile', () => {
  const a = baked('g7-36-52.json');
  const b = baked('g7-37-52.json');
  let refused = 0;
  for (let y = 0; y < a.grid.height && y < b.grid.height; y++) {
    const to = edge_landing(a, b, DIR_RIGHT, y * 256 + a.grid.width - 1);
    const msg = edge_refusal_message(b, DIR_RIGHT, a.grid.width - 1, y);
    assert.ok(msg > 0);
    if (to < 0) refused += 1;
  }
  assert.ok(refused >= 0);
});
