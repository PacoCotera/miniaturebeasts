// Unit tests of rules/where.mjs: the words of where a creature stands off the screen, one case of the reference's whereWord
// (logic/creatures.mjs :16-24) for each, in its order. Run: node --test src/rules/where.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { where_of } from './where.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { T_TRUNK, T_WATER, T_DEEP, FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { WHERE_OVERHANG, WHERE_TREE, WHERE_BUSH, WHERE_HOLE, WHERE_WATER, WHERE_SIDE } from '../data/where.mjs';
import { WORD_WHERE } from '../data/ease-words.mjs';

const W = 30;
const H = 20;
const FROM_X = 5;
const FROM_Y = 10;

function open_place() {
  return place_hand(W, H);
}

function level_of(place) {
  const lv = level_make(place, Uint8Array.from([0, 1]));
  lv.veilable.fill(0);
  return lv;
}

test('every word has a place in the table', () => {
  assert.equal(WORD_WHERE.length, WHERE_SIDE + 9);
});

test('a tile within one of the shelter is "near the overhang"', () => {
  const place = open_place();
  place.shelter[12 * W + 20] = 1;
  const lv = level_of(place);
  assert.equal(where_of(lv, 21, 11, FROM_X, FROM_Y), WHERE_OVERHANG);
  assert.equal(where_of(lv, 22, 12, FROM_X, FROM_Y) >= WHERE_SIDE, true, 'two tiles off is not near it');
});

test('a cave has its whole floor sheltered and no overhang to name', () => {
  const place = open_place();
  place.ground = GROUND_CAVE;
  place.shelter.fill(1);
  assert.equal(where_of(level_of(place), 20, 12, FROM_X, FROM_Y) >= WHERE_SIDE, true);
});

test('a trunk within one tile is "under a tree"; two tiles off is not', () => {
  const place = open_place();
  place.tiles[8 * W + 14] = T_TRUNK;
  const lv = level_of(place);
  assert.equal(where_of(lv, 15, 9, FROM_X, FROM_Y), WHERE_TREE);
  assert.equal(where_of(lv, 16, 8, FROM_X, FROM_Y) >= WHERE_SIDE, true);
});

test('a bush or a hole within two tiles is "by a bush" or "by a hole"', () => {
  const place = open_place();
  place_hand_piece(place, 0, FEAT_BUSH, 1, 14, 6);
  place_hand_piece(place, 0, FEAT_HOLE, 2, 24, 6);
  const lv = level_of(place);
  assert.equal(where_of(lv, 16, 7, FROM_X, FROM_Y), WHERE_BUSH);
  assert.equal(where_of(lv, 26, 8, FROM_X, FROM_Y), WHERE_HOLE);
  assert.equal(where_of(lv, 17, 6, FROM_X, FROM_Y) >= WHERE_SIDE, true, 'three tiles from the bush');
});

test('shallow or deep water within two tiles is "by the water", and the edge of the place is no tile', () => {
  const place = open_place();
  place.tiles[15 * W + 3] = T_WATER;
  place.tiles[2 * W + 27] = T_DEEP;
  const lv = level_of(place);
  assert.equal(where_of(lv, 5, 14, FROM_X, FROM_Y), WHERE_WATER);
  assert.equal(where_of(lv, 29, 0, FROM_X, FROM_Y), WHERE_WATER);
});

test('else the side of him it stands on: more than two tiles off in a direction names it, else "to the side"', () => {
  const lv = level_of(open_place());
  const word = (x, y) => WORD_WHERE[where_of(lv, x, y, FROM_X, FROM_Y)];
  assert.equal(word(5, 10), 'to the side');
  assert.equal(word(7, 12), 'to the side');
  assert.equal(word(9, 10), 'to the east');
  assert.equal(word(1, 10), 'to the west');
  assert.equal(word(5, 5), 'to the north');
  assert.equal(word(5, 16), 'to the south');
  assert.equal(word(12, 4), 'to the north-east');
  assert.equal(word(0, 3), 'to the north-west');
  assert.equal(word(20, 18), 'to the south-east');
  assert.equal(word(1, 17), 'to the south-west');
});
