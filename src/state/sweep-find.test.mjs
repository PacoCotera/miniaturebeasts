// Unit tests of state/sweep-find.mjs: where the sweep's charged stone and slow beat lie while out of sight, the side of the place, and the
// bottom line's words for them.
// Run: node --test src/state/sweep-find.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sweep_find, sweep_find_new, sweep_side, game_set_sweep_told } from './sweep-find.mjs';
import { game_new, game_here } from './game.mjs';
import { podw_put } from './hold.mjs';
import { piece_warm_add } from './pieces.mjs';
import { status_new, sweep_arrival_fill } from '../rules/status.mjs';
import { lines_middle, lines_message, lines_sweep_need } from '../ui/lines.mjs';
import { MSG_SWEEP_SAYS, MSG_NONE } from '../data/codes.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM } from '../data/map.mjs';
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

test('the bottom line has the short form "stone north" last, before nothing', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.sweep = 1; st.sweep_way = WAY_N;
  const forms = lines_middle(st, 'meadow');
  assert.equal(forms[forms.length - 1], 'stone north');
  st.sweep = 2; st.sweep_way = WAY_CLOSE;
  assert.equal(lines_middle(st, 'meadow').at(-1), 'beat close by');
  st.sweep = 3; st.sweep_way = WAY_N;
  const warm = lines_middle(st, 'meadow');
  assert.deepEqual(warm.slice(-2), ['warm stone north', 'warm north'], 'a warm stone is never "stone north", the charged one\'s');
});

test('the arrival line says a stone, and both on two lines with the nearer first', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.msg_kind = MSG_SWEEP_SAYS;
  st.msg_a = 1 * 16 + WAY_N; st.msg_b = 0;
  assert.equal(lines_message(st, 'meadow'), 'The Probe reads a charged stone · north');
  st.msg_a = 2 * 16 + WAY_NE; st.msg_b = 1 * 16 + WAY_SW;
  assert.equal(lines_message(st, 'meadow'),
    'The Probe reads a slow beat, often a pod · north-east\nThe Probe reads a charged stone · south-west');
});

test('the arrival line stands in an empty box once, and again after an arrival', () => {
  const game = game_new();
  game.slot = 0;
  game.phase = PHASE_PLACE;
  game.cell = 5;
  game.x = 3; game.y = 26;
  game_here(game).signs = SWEEP_BOLT;
  const st = status_new();
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, level());
  assert.equal(st.msg_kind, MSG_SWEEP_SAYS);
  assert.equal(st.msg_a, 1 * 16 + WAY_N);
  game_set_sweep_told(game, game.cell);   // the next press spends it
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, level());
  assert.notEqual(st.msg_kind, MSG_SWEEP_SAYS);
  game_set_sweep_told(game, -1);          // a new arrival
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, level());
  assert.equal(st.msg_kind, MSG_SWEEP_SAYS);
  game.msg_kind = 1;                      // a line the arrival already says wins
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, level());
  assert.notEqual(st.msg_kind, MSG_SWEEP_SAYS);
  assert.notEqual(MSG_NONE, MSG_SWEEP_SAYS);
});

test('with things to take, every form of the bottom line still carries the sweep, the stone after "to take" never drops', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.left = 1;
  st.sweep = 1; st.sweep_way = WAY_NE;
  const forms = lines_middle(st, 'meadow');
  assert.ok(forms.slice(0, -1).every((form) => form.includes('stone north-east')));
  assert.equal(forms[0].endsWith('charged stone north-east'), true);
  assert.equal(forms.at(-1), '1 to take');   // only where not even the short form fits
  assert.equal(forms.at(-2), 'stone north-east');
  assert.equal(forms.at(-3), '1 to take · stone north-east');
  assert.equal(lines_sweep_need(st), 'stone north-east');
});

test('with nothing left to take, the stone’s words still have their room and the last form carries them', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.left = 0;
  st.sweep = 1; st.sweep_way = WAY_NE;
  assert.equal(lines_sweep_need(st), 'stone north-east');
  assert.equal(lines_middle(st, 'meadow').at(-1), 'stone north-east');
});

test('a warm stone is the least: a beat is said before it, though the stone is nearer; a charged stone and a beat go by the nearer', () => {
  const game = game_new();
  game.slot = 0;
  game.phase = PHASE_PLACE;
  game.cell = 5;
  game.x = 3; game.y = 26;
  const here = game_here(game);
  podw_put(here.pod, 20, 5, 0, 0);
  here.pod.hid[0] = 1;
  const warm = level();
  warm.feat_ch = [0];
  piece_warm_add(here.piece, warm.feat_id[0]);
  here.signs = SWEEP_WARM | SWEEP_BEAT;
  const st = status_new();
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, warm);
  assert.deepEqual([st.msg_a >> 4, st.msg_b >> 4], [2, 0], 'the beat alone: a warm stone is not said where a beat is read');
  here.signs = SWEEP_BOLT | SWEEP_BEAT;
  game_set_sweep_told(game, -1);
  st.msg_kind = game.msg_kind; sweep_arrival_fill(st, game, level());
  assert.deepEqual([st.msg_a >> 4, st.msg_b >> 4], [1, 2], 'a charged stone nearer than the beat is said first, as before');
});
