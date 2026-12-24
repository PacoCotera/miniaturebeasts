// Unit tests of state/sweep-find.mjs: where the sweep's charged stone and slow beat lie while out of sight, the side of the place, and the
// bottom line's words for them.
// Run: node --test src/state/sweep-find.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sweep_find, sweep_find_new, sweep_side } from './sweep-find.mjs';
import { game_new, game_here } from './game.mjs';
import { podw_put } from './hold.mjs';
import { status_new } from '../rules/status.mjs';
import { lines_middle } from '../ui/lines.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { SWEEP_BEAT, SWEEP_BOLT } from '../data/map.mjs';
import { WAY_N, WAY_NE, WAY_CLOSE, WAY_SW } from '../data/walk.mjs';

const W = 28;
const H = 32;

// A place of W x H with one charged stone at (10, 8): a stand-in level with what the sweep reads of it.
function level() {
  const lv = { grid: { width: W, height: H }, feat_n: 1, veilable: new Uint8Array(W * H).fill(1) };
  lv.feat_kind = [FEAT_STONE]; lv.feat_x = [10]; lv.feat_y = [8]; lv.feat_ch = [2]; lv.feat_id = [2];
  return lv;
}

test('a charged stone on an unseen tile is found, a seen one is not', () => {
  const game = game_new();
  game.slot = 0;
  game.x = 3; game.y = 26;
  const here = game_here(game);
  here.signs = SWEEP_BOLT;
  const at = sweep_find(game, level(), sweep_find_new());
  assert.deepEqual([at.stone_x, at.stone_y, at.pod_x], [10, 8, -1]);
  here.seen[8] |= 1 << 10;
  assert.equal(sweep_find(game, level(), sweep_find_new()).stone_x, -1);
});

test('nothing is found where the sweep read nothing', () => {
  const game = game_new();
  game.slot = 0;
  assert.equal(sweep_find(game, level(), sweep_find_new()).stone_x, -1);
});

test('a pod not found yet is found by its tile', () => {
  const game = game_new();
  game.slot = 0;
  const here = game_here(game);
  here.signs = SWEEP_BEAT;
  podw_put(here.pod, 20, 5, 0, 0);
  here.pod.hid[0] = 1;
  const at = sweep_find(game, level(), sweep_find_new());
  assert.deepEqual([at.pod_x, at.pod_y, at.stone_x], [20, 5, -1]);
});

test('the place is cut in a 3 x 3', () => {
  const lv = level();
  assert.equal(sweep_side(lv, 10, 8), WAY_N);
  assert.equal(sweep_side(lv, 27, 0), WAY_NE);
  assert.equal(sweep_side(lv, 14, 16), WAY_CLOSE);
  assert.equal(sweep_side(lv, 0, 31), WAY_SW);
});

test('the bottom line says what the sweep read and the way, where nothing is in sight to take', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.sweep = 1; st.sweep_way = WAY_N;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · charged stone north');
  st.sweep = 2; st.sweep_way = WAY_CLOSE;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · slow beat close by');
  st.sweep = 0;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · nothing in sight to take');
});
