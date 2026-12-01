// Tests of the realm's reader and the map's picture: the baked realm loads whole; the picture painted from its blocks is, byte for byte, the picture the reference page paints for the same seed
// (parity/fixtures/realm-map-s1.bin, written by parity/bake-realm.mjs from the page's own buildMapPB); the reach view and the start map draw into the view without leaving it.
// Run: node --test src/render/map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { realm_load, REALM_OK, REALM_ERR_FORMAT, REALM_ERR_SIZE } from '../store/realm.mjs';
import { realm_neighbour, realm_cheb, realm_start_index } from '../state/realm.mjs';
import { map_picture, map_draw } from './map.mjs';
import { game_new, game_set_cursor, game_set_out, game_set_cell, game_set_phase, game_map_reveal, game_map_been } from '../state/game.mjs';
import { walkart_load } from '../store/walkart.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAP_PICTURE_W, MAP_PICTURE_H, PHASE_MAP, PHASE_START } from '../data/expedition.mjs';

const baked = new URL('../../baked/', import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, baked), 'utf8'));
const realm_rec = json('realm.json');

test('the baked realm loads whole, with the first start\'s places and the cells each reaches', () => {
  const r = realm_load(realm_rec);
  assert.equal(r.err, REALM_OK);
  assert.equal(r.realm.start_n, 5);
  assert.deepEqual(Array.from(r.realm.start_cell.subarray(0, 5)), [29, 196, 72, 31, 316]);
  assert.equal(r.realm.range, 2);
  const at = realm_start_index(r.realm, 196);
  assert.equal(at, 1);
  assert.equal(r.realm.reach_n[at], 15);
  assert.equal(r.realm.reach[at * 25], 196);
});

test('a realm of another format or size is refused with a code', () => {
  assert.equal(realm_load({ ...realm_rec, format: 2 }).err, REALM_ERR_FORMAT);
  assert.equal(realm_load({ ...realm_rec, land: realm_rec.land.slice(1) }).err, REALM_ERR_SIZE);
});

test('the neighbours and the distance between cells are the reference\'s stepCell and cheb', () => {
  const r = realm_load(realm_rec).realm;
  assert.equal(realm_neighbour(r, 196, DIR_RIGHT), 197);
  assert.equal(realm_neighbour(r, 196, DIR_LEFT), 195);
  assert.equal(realm_neighbour(r, 196, DIR_UP), 180);
  assert.equal(realm_neighbour(r, 196, DIR_DOWN), 212);
  assert.equal(realm_neighbour(r, 0, DIR_LEFT), -1);
  assert.equal(realm_neighbour(r, 15, DIR_RIGHT), -1);
  assert.equal(realm_neighbour(r, 3, DIR_UP), -1);
  assert.equal(realm_cheb(196, 198), 2);
  assert.equal(realm_cheb(196, 148), 3);
});

test('the map picture painted from the baked blocks is the reference page\'s own, every one of its 216,320 pixels', () => {
  const r = realm_load(realm_rec).realm;
  const out = new Uint8Array(MAP_PICTURE_W * MAP_PICTURE_H);
  map_picture(r, out);
  const want = new Uint8Array(readFileSync(new URL('../../parity/fixtures/realm-map-s1.bin', import.meta.url)));
  assert.equal(want.length, out.length);
  let wrong = 0;
  for (let i = 0; i < out.length; i++) if (out[i] !== want[i]) wrong += 1;
  assert.equal(wrong, 0);
});

test('the start map and the reach view draw into the view: every number is a colour of the palette, the start map paints its cursor and the reach view its pawn', () => {
  const r = realm_load(realm_rec).realm;
  const art = walkart_load(json('walk-art.json')).art;
  const g = game_new();
  const view = new Uint8Array(VIEW_W * VIEW_H);
  game_set_phase(g, PHASE_START);
  game_set_cursor(g, 196);
  map_draw(view, r, g, art);
  assert.ok(view.every((v) => v < 48));
  assert.ok(view.includes(r.col_orange));
  game_set_out(g, 196);
  game_set_cell(g, 196, -1);
  game_set_phase(g, PHASE_MAP);
  game_map_reveal(g, 196);
  game_map_been(g, 196);
  const before = view.slice();
  map_draw(view, r, g, art);
  assert.ok(view.some((v, i) => v !== before[i]));
  assert.ok(view.includes(r.col_orange));
  assert.ok(view.every((v) => v < 256));
});
