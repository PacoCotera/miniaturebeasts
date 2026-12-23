// Unit tests of a record taken up as a game (rules/resume.mjs): resume_open (the start map of a new record, a game in a place read back through the bytes, a screen the game does not hold, the names set before
// the load) and resume_land (a pawn the land moved from, a tile not reached, a game not in a place). The resume_land cases are copied from lines.test.mjs, which stays as it is. Run: node --test src/rules/resume.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { resume_open, resume_land } from './resume.mjs';
import { expedition_press } from './expedition.mjs';
import { restore_write } from '../state/restore.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { place_hand, place_hand_open, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PLACE_SIDE_W } from '../data/place-file.mjs';
import { level_walks } from '../state/level.mjs';
import { world_new, world_add } from '../state/world.mjs';
import {
  game_new, game_here, game_set_out, game_set_cell, game_set_pos, game_set_phase, game_set_facing, game_place,
} from '../state/game.mjs';
import { game_cr_made } from '../state/creature.mjs';
import { SAVE_OK, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { ACT_UP, ACT_LEFT, ACT_CALL, ACT_CONFIRM, ACT_WAIT } from '../data/codes.mjs';
import { DIR_LEFT, FEAT_BUSH } from '../data/walk.mjs';

function made(seed) {
  const built = set_build(set_files(seed));
  assert.equal(built.err, SET_OK);
  return built.world;
}
const through = (rec, g, w) => {
  restore_write(rec, g, w);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const g2 = game_new();
  return { code: resume_open(back.record, g2, w), g: g2, rec: back.record };
};

// -- resume_open -------------------------------------------------------------------------------------------

test('open: a new record (no expedition yet) opens on the start map with a place to start from', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  assert.equal(resume_open(rec, g, w), SAVE_OK);
  assert.equal(g.phase, PHASE_START);
  assert.ok(g.cursor >= 0, 'expedition_start put the cursor on a start');
});

test('open: the names of the realm are set from the record\'s seed before the load (the same seed gives the same order)', () => {
  const a = game_new();
  const b = game_new();
  const wa = made(1);
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, a, wa);
  resume_open(rec, b, wa);
  assert.deepEqual(Array.from(a.night.name_no), Array.from(b.night.name_no));
});

test('open: a game in a place goes through the bytes and stands where it stood, facing the same way', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM, ACT_UP, ACT_UP, ACT_CALL, ACT_LEFT, ACT_LEFT]) expedition_press(g, w, k);
  assert.equal(g.phase, PHASE_PLACE);
  const back = through(rec, g, w);
  assert.equal(back.code, SAVE_OK);
  assert.equal(back.g.phase, PHASE_PLACE);
  assert.deepEqual([back.g.cell, back.g.slot, back.g.x, back.g.y, back.g.facing], [g.cell, g.slot, g.x, g.y, g.facing]);
  assert.equal(back.g.spent, g.spent);
});

test('open: after a resume the next part of the day sends the creatures to the same tiles as without it', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM, ACT_UP, ACT_UP, ACT_CALL, ACT_LEFT, ACT_LEFT]) expedition_press(g, w, k);
  assert.equal(g.phase, PHASE_PLACE);
  restore_write(rec, g, w);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const g2 = game_new();
  const tiles = (x) => { const p = game_here(x); const r = []; for (let i = 0; i < p.cr_n; i++) r.push([p.cr_id[i], p.cr_x[i], p.cr_y[i]]); return r; };
  const w2 = made(1);   // a world of its own: the reopened game makes its sites again
  assert.equal(resume_open(back.record, g2, w2), SAVE_OK);
  for (let n = 0; n < 60 && g.phase === PHASE_PLACE && g2.phase === PHASE_PLACE; n++) {
    expedition_press(g, w, ACT_WAIT);
    expedition_press(g2, w2, ACT_WAIT);
    assert.deepEqual(tiles(g2), tiles(g), 'press ' + n);
  }
});

test('open: the veil he lifted and the Calls he made are back (a record the page wrote has them)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM, ACT_UP, ACT_UP, ACT_CALL]) expedition_press(g, w, k);
  const back = through(rec, g, w);
  assert.deepEqual(Array.from(game_here(back.g).seen), Array.from(game_here(g).seen));
  assert.equal(back.g.calls, g.calls);
});

test('open: a map screen is taken up on the map and needs no place', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);   // the start is chosen: the map
  const back = through(rec, g, w);
  assert.equal(back.code, SAVE_OK);
  assert.equal(back.g.phase, g.phase);
  assert.ok(back.g.phase === PHASE_MAP || back.g.phase === PHASE_PLACE);
});

test('open: a record that says he stands in a place the game does not hold is refused, not taken up', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM]) expedition_press(g, w, k);
  restore_write(rec, g, w);
  rec.exp_cell = 0;   // the ring of the realm: no place is held there
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(resume_open(back.record, game_new(), w), SAVE_ERR_FIELD);
});

test('open: the pawn of a record on a tile that no longer walks is put on the nearest one that does', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM]) expedition_press(g, w, k);
  const lv = w.lv[g.slot];
  let bad = -1;
  for (let i = 0; i < lv.grid.width * lv.grid.height && bad < 0; i++) if (!level_walks(lv, i) && lv.grid.reach[i] === 0) bad = i;
  assert.ok(bad >= 0, 'the place has a tile that does not walk');
  game_set_pos(g, bad % lv.grid.width, (bad / lv.grid.width) | 0);
  const back = through(rec, g, w);
  assert.equal(back.code, SAVE_OK);
  const i = back.g.y * lv.grid.width + back.g.x;
  assert.equal(level_walks(lv, i), 1);
  assert.equal(lv.grid.reach[i], 1);
});

// -- resume_land (copied from lines.test.mjs) --------------------------------------------------------------

const W = 8;
const H = 8;
const CELL = 5 * 16 + 5;
const blocked = Uint8Array.from([0, 1]);
function make_world(cell, ways, feats, range) {
  const p = place_hand(W, H);
  place_hand_open(p, PLACE_SIDE_W, 1, 8);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  const lv = level_make(p, blocked);
  lv.cw = { ways: Uint8Array.from([ways]), sites: { count: 1 } };   // a place already made: resume_land makes no creatures here
  const w = world_new({});
  world_add(w, cell, lv);
  const g = game_new();
  game_set_out(g, cell, range);
  game_set_cell(g, cell, cell);
  game_cr_made(g, g.slot);
  return { g: g, w: w, lv: lv };
}
function stand(g, x, y) {
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, x, y);
}

test('land: a pawn on a line tile goes to the nearest tile that walks, facing kept', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  stand(g, 0, 3);
  game_set_facing(g, DIR_LEFT);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y, g.facing], [2, 3, DIR_LEFT]);
});

test('land: a pawn on a tile that walks stays', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  stand(g, 4, 4);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [4, 4]);
});

test('land: a pawn on a tile that is not reached goes to a reached one; a tie goes to the first found', () => {
  const { g, w } = make_world(CELL, 1, [], 1);
  const lv = w.lv[g.slot];
  lv.grid.reach.fill(0);
  lv.grid.reach[2 * W + 5] = 1;
  lv.grid.reach[4 * W + 5] = 1;
  stand(g, 3, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [5, 2]);
});

test('land: the tile moved to holds nothing: a bush there is passed over', () => {
  const { g, w } = make_world(CELL, 0, [{ kind: FEAT_BUSH, id: 0, x: 2, y: 3 }], 1);
  stand(g, 0, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [2, 2]);
});

test('land: nothing moves when the game is not in a place', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  game_set_pos(g, 0, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [0, 3]);
  assert.equal(game_place(g, g.slot) !== null, true);
});

// -- resume_land: what lines.test does not show ------------------------------------------------------------

test('land: a game on the map (phase not place) or with no place under it moves nothing', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  game_set_phase(g, PHASE_MAP);
  game_set_pos(g, 0, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [0, 3]);
  game_set_phase(g, PHASE_PLACE);
  game_set_cell(g, CELL, -1);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [0, 3]);
});

test('land: nearest takes the least squared distance, and a place with no tile that walks leaves him where he is', () => {
  const { g, w } = make_world(CELL, 1, [], 1);
  const lv = w.lv[g.slot];
  lv.grid.reach.fill(0);
  lv.grid.reach[0] = 1;            // (0, 0)
  lv.grid.reach[7 * W + 7] = 1;    // (7, 7)
  stand(g, 6, 5);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [7, 7], '(7,7) is 2 away, (0,0) is 61');
  lv.grid.reach.fill(0);
  stand(g, 3, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [3, 3], 'nowhere to go: stays');
});
