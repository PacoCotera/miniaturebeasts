// The Case's pad: the brackets start on the first sample, else the first pod, else the first supply; the pad moves them to the nearest place
// the way it points; off the left edge it turns the page to the Log and off the right edge to Riding. Run: node --test src/ui/cargo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CONFIRM } from '../data/codes.mjs';
import { game_new } from '../state/game.mjs';
import {
  cargo_open, cargo_open_end, cargo_close, cargo_is_open, cargo_is_end, cargo_key, cargo_build, cargo_hide, CASE_LOG, CASE_RIDING,
} from './cargo.mjs';
import { screens_fixture, hud_pieces, part_pictures } from './screens-fixture.mjs';

screens_fixture();
cargo_build(hud_pieces, part_pictures);

test('the Case opens and closes, and the one opened from End expedition says so', () => {
  cargo_open();
  assert.equal(cargo_is_open(), 1);
  assert.equal(cargo_is_end(), 0);
  cargo_close();
  assert.equal(cargo_is_open(), 0);
  cargo_open_end();
  assert.equal(cargo_is_end(), 1);
  cargo_close();
  assert.equal(cargo_is_end(), 0);
});

test('a key that is not the pad changes nothing', () => {
  cargo_open();
  assert.equal(cargo_key(game_new(), ACT_CONFIRM), 0);
});

test('up and down move the brackets and never turn a page, however often they are pressed', () => {
  const game = game_new();
  cargo_open();
  for (let k = 0; k < 20; k++) assert.equal(cargo_key(game, k < 10 ? ACT_DOWN : ACT_UP), 0);
});

test('off the left edge the pad turns to the Log, off the right edge to Riding', () => {
  const game = game_new();
  cargo_open();
  let page = 0;
  for (let k = 0; k < 40 && page === 0; k++) page = cargo_key(game, ACT_LEFT);
  assert.equal(page, CASE_LOG);
  cargo_open();
  page = 0;
  for (let k = 0; k < 40 && page === 0; k++) page = cargo_key(game, ACT_RIGHT);
  assert.equal(page, CASE_RIDING);
  cargo_hide();
});
