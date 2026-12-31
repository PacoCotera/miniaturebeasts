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
import { PHASE_MAP, MAP_CELLS } from '../data/expedition.mjs';
import { LANDK_CLIFFS, LANDK_TALLWOOD, SIGN_BOLT, SIGN_WARM, SIGN_OLD } from '../data/map.mjs';

const realm = (at, start_cell = [7]) => ({ seed: SET_SEEDS[at], start_n: start_cell.length, start_cell });
const fresh_out = () => ({ start_beyond: [9, 9, 9, 9], start_toward: 9, start_clear: [], start_signs: new Array(MAP_CELLS).fill(0) });

test('the start map tells of each baked land beyond the Meadows once his first pod is home, and of no other', () => {
  const game = game_new();
  const out = fresh_out();
  const sides = () => out.start_beyond.map((kind) => kind > 0);
  beyond_fill(out, game, realm(5));
  assert.deepEqual(out.start_beyond, [0, 0, 0, 0], 'no pod is home: the map is as it was');
  game.dock.mibi_n = 1;
  beyond_fill(out, game, realm(5));   // all four sides baked
  assert.ok(out.start_beyond.every((kind) => kind >= LANDK_CLIFFS && kind <= LANDK_TALLWOOD), 'a name for each of the four sides');
  assert.ok(new Set(out.start_beyond).size > 1, 'the lands differ by side');
  beyond_fill(out, game, realm(4));   // its east side is not baked yet
  assert.deepEqual(sides(), [true, true, true, false]);
  beyond_fill(out, game, realm(0));   // its south side is not baked yet
  assert.deepEqual(sides(), [true, false, true, true]);
  game_set_phase(game, PHASE_MAP);
  beyond_fill(out, game, realm(5));
  assert.deepEqual(out.start_beyond, [0, 0, 0, 0], 'only the start map tells');
});

test('the first pod at the Station keeps the marks on after the Bay empties and before any mibi hatches', () => {
  const game = game_new();
  const out = fresh_out();
  beyond_fill(out, game, realm(5));
  assert.deepEqual(out.start_beyond, [0, 0, 0, 0], 'a new game: no mark');
  once_spend(game.once, ONCE_BEYOND);   // the Station took a crate with a pod (rules/dock.mjs); no crate in the Bay, no mibi
  assert.equal(game.bay.count + game.dock.mibi_n, 0);
  beyond_fill(out, game, realm(5));
  assert.ok(out.start_beyond.every((kind) => kind > 0), 'the marks stay');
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
  beyond_fill(out, game, realm(5, [7, 9]));
  const clear = [...out.start_clear].sort((a, b) => a - b);
  assert.ok([7, 9, 40, 41, 42, 50, 51].every((cell) => clear.includes(cell)), 'each of them is kept clear');
  assert.ok(!clear.includes(52), 'a sign the map does not draw is not');
});

test('the storm band\'s bolt, at the top of the band\'s middle column, is kept clear', () => {
  const game = game_new();
  game.dock.mibi_n = 1;
  const out = fresh_out();
  game_set_cursor(game, 100);
  beyond_fill(out, game, realm(5, [100]));
  const top_row = out.start_clear.filter((cell) => cell < 16);
  assert.equal(top_row.length, 1, 'the first expedition always has a band: its bolt, a cell of the top row');
});

test('a start place nearer than his last flag to an edge with a baked land says "toward" it: the nearest land only', () => {
  const game = game_new();
  const out = fresh_out();
  game.last_start = 10 * 16 + 8;
  game_set_cursor(game, 2 * 16 + 8);
  beyond_fill(out, game, realm(5));
  assert.equal(out.start_toward, 0, 'no pod is home: nothing');
  game.dock.mibi_n = 1;
  game_set_cursor(game, 10 * 16 + 8);
  beyond_fill(out, game, realm(5));
  assert.equal(out.start_toward, 0, 'the place of his last flag is no nearer to any edge');
  game_set_cursor(game, 2 * 16 + 8);
  beyond_fill(out, game, realm(5));
  assert.equal(out.start_toward, out.start_beyond[0], 'two places from the north edge, where the flag is ten: the land north');
  game_set_cursor(game, 2 * 16 + 1);
  beyond_fill(out, game, realm(5));
  assert.equal(out.start_toward, out.start_beyond[2], 'one place from the west edge, two from the north: the nearer, the land west');
  game_set_cursor(game, 10 * 16 + 14);
  beyond_fill(out, game, realm(4));   // its east side is not baked yet
  assert.equal(out.start_toward, 0, 'no baked land beyond the edge it is nearer to');
  game_set_phase(game, PHASE_MAP);
  game_set_cursor(game, 2 * 16 + 8);
  beyond_fill(out, game, realm(5));
  assert.equal(out.start_toward, 0, 'only the start map tells');
});
