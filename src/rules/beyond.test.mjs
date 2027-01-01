// The land beyond on the start map (rules/beyond.mjs): which sides name a land, when, and which cells the chips keep clear of.
// Run: node --test src/rules/beyond.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beyond_fill } from './beyond.mjs';
import { once_spend } from '../state/once.mjs';
import { own_marks_put } from '../state/own-marks.mjs';
import { game_new, game_set_cursor, game_set_phase } from '../state/game.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { ONCE_BEYOND } from '../data/once.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { PHASE_MAP, MAP_CELLS } from '../data/expedition.mjs';
import { LANDK_MEADOWS, LANDK_CLIFFS, LANDK_TALLWOOD, SIGN_BOLT, SIGN_WARM, SIGN_OLD } from '../data/map.mjs';

const realm = (at, start_cell = [7]) => ({ seed: SET_SEEDS[at], start_n: start_cell.length, start_cell });
const fresh_out = () => ({ start_beyond: [9, 9, 9, 9], start_clear: [], start_signs: new Array(MAP_CELLS).fill(0) });

test('the start map tells of each baked land beyond the Meadows once his first pod is home, and of no other', () => {
  const game = game_new();
  const out = fresh_out();
  const sides = () => out.start_beyond.map((kind) => kind >= 0);
  beyond_fill(out, game, realm(5), LAND_MEADOWS);
  assert.deepEqual(out.start_beyond, [-1, -1, -1, -1], 'no pod is home: the map is as it was');
  game.dock.mibi_n = 1;
  beyond_fill(out, game, realm(5), LAND_MEADOWS);   // all four sides baked
  assert.ok(out.start_beyond.every((kind) => kind >= LANDK_CLIFFS && kind <= LANDK_TALLWOOD), 'a name for each of the four sides');
  assert.ok(new Set(out.start_beyond).size > 1, 'the lands differ by side');
  beyond_fill(out, game, realm(4), LAND_MEADOWS);   // its east side is not baked yet
  assert.deepEqual(sides(), [true, true, true, false]);
  beyond_fill(out, game, realm(0), LAND_MEADOWS);   // its south side is not baked yet
  assert.deepEqual(sides(), [true, false, true, true]);
  game_set_phase(game, PHASE_MAP);
  beyond_fill(out, game, realm(5), LAND_MEADOWS);
  assert.deepEqual(out.start_beyond, [-1, -1, -1, -1], 'only the start map tells');
});

test('the marks of the land in play name the lands that lie beside it, the Meadows on the side that leads home', () => {
  const game = game_new();
  game.dock.mibi_n = 1;
  const out = fresh_out();
  beyond_fill(out, game, realm(0), LAND_MEADOWS);
  const east = out.start_beyond[3];   // seed 0: the land east of the Meadows is baked, the Hills' slot is 13
  assert.ok(east >= 0, 'the Meadows name the land east of them');
  beyond_fill(out, game, realm(0), LAND_MEADOWS + 1);   // from that land: the Meadows lie west, the rest is not baked or off the atlas
  assert.deepEqual(out.start_beyond, [-1, -1, LANDK_MEADOWS, -1]);
});

test('the first pod at the Station keeps the marks on after the Bay empties and before any mibi hatches', () => {
  const game = game_new();
  const out = fresh_out();
  beyond_fill(out, game, realm(5), LAND_MEADOWS);
  assert.deepEqual(out.start_beyond, [-1, -1, -1, -1], 'a new game: no mark');
  once_spend(game.once, ONCE_BEYOND);   // the Station took a crate with a pod (rules/dock.mjs); no crate in the Bay, no mibi
  assert.equal(game.bay.count + game.dock.mibi_n, 0);
  beyond_fill(out, game, realm(5), LAND_MEADOWS);
  assert.ok(out.start_beyond.every((kind) => kind >= 0), 'the marks stay');
});

test('the chips keep clear of the start places, the cursor, the flag, his own marks and every sign the map draws', () => {
  const game = game_new();
  game.dock.mibi_n = 1;
  game_set_cursor(game, 40);
  game.last_start = 41;
  own_marks_put(game.own_marks, 42, 3, 3, 0);
  const out = fresh_out();
  out.start_signs[50] = SIGN_BOLT;
  out.start_signs[51] = SIGN_WARM;
  out.start_signs[52] = SIGN_OLD;   // not drawn on the start map
  beyond_fill(out, game, realm(5, [7, 9]), LAND_MEADOWS);
  const clear = [...out.start_clear].sort((a, b) => a - b);
  assert.ok([7, 9, 40, 41, 42, 50, 51].every((cell) => clear.includes(cell)), 'each of them is kept clear');
  assert.ok(!clear.includes(52), 'a sign the map does not draw is not');
});

test('the storm band\'s bolt, at the top of the band\'s middle column, is kept clear', () => {
  const game = game_new();
  game.dock.mibi_n = 1;
  const out = fresh_out();
  game_set_cursor(game, 100);
  beyond_fill(out, game, realm(5, [100]), LAND_MEADOWS);
  const top_row = out.start_clear.filter((cell) => cell < 16);
  assert.equal(top_row.length, 1, 'the first expedition always has a band: its bolt, a cell of the top row');
});
