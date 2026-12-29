// A pod, a sample, a returned pod and a Log row of another land survive a load with the Meadows in play, as they were:
// her name's number on a pod, the home mark and a sample's name are not made again from the tables of the land in play
// for a row that is not of it. Run: node --test src/state/restore-lands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { game_new } from './game.mjs';
import { restore_write } from './restore.mjs';
import { resume_open } from '../rules/resume.mjs';
import { expedition_press } from '../rules/expedition.mjs';
import { ACT_CONFIRM } from '../data/codes.mjs';
import { night_met_add } from './night.mjs';
import { names_free } from '../rules/loika-names.mjs';
import {
  hold_pod_put_her, hold_pod_set_id, hold_pod_set_atlas, hold_sample_put, hold_sample_set_atlas, hold_sample_set_whose,
} from './hold.mjs';
import { bay_seal } from './bay.mjs';
import { book_add } from './book.mjs';
import { dock_pend_put } from './dock.mjs';
import { IDK_NIGHT, LAND_MEADOWS } from '../data/hold.mjs';
import { BOOK_MET, FROM_EAST } from '../data/log.mjs';
import { PART_MIDDAY } from '../data/day.mjs';
import { LAND_HEATH } from '../data/turn.mjs';
import { pods_gs } from '../rules/pods.mjs';
import { hold_sample_id } from '../rules/hold.mjs';

const CLIFFS = 8;
const OTHER_NAME = 256 * 6 + 33;   // a number the tables of the Meadows never give her

function made(seed) {
  const built = set_build(set_files(seed));
  assert.equal(built.err, SET_OK);
  return built.world;
}

test('a pod, a sample, a returned pod and a Log row of slot 8 survive a load with the Meadows in play', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  for (const id of [94, 93]) night_met_add(g.night, id, names_free(w.realm, g.night, id, g.night.met_n));
  // the case: a pod of the Meadows (93) and one of the Cliffs (94, a name the Meadows' tables do not give her), a sample of each land
  hold_pod_put_her(g.hold, 0, { ground: 1, how: 2, day: 1, loika: 93, bx: 7, by: 8 });
  const gs93 = pods_gs(1, 4, { sp: 0, idk: IDK_NIGHT, ida: 93, idb: 0 }, 93);
  hold_pod_set_id(g.hold, 0, { sp: 0, idk: IDK_NIGHT, ida: 93, idb: 0, cell: 196, name: g.night.name_no[93], gs: gs93 });
  hold_pod_put_her(g.hold, 1, { ground: 1, how: 2, day: 1, loika: 94, bx: 5, by: 6 });
  const gs94 = pods_gs(1, 4, { sp: 0, idk: IDK_NIGHT, ida: 94, idb: 0 }, 94, CLIFFS);
  hold_pod_set_id(g.hold, 1, { sp: 0, idk: IDK_NIGHT, ida: 94, idb: 0, cell: 197, name: OTHER_NAME, gs: gs94 });
  hold_pod_set_atlas(g.hold, 1, CLIFFS);
  const cliffs = hold_sample_put(g.hold, 1, 94, hold_sample_id(1, 94, 1, CLIFFS));
  hold_sample_set_atlas(g.hold, cliffs, CLIFFS);
  hold_sample_set_whose(g.hold, cliffs, OTHER_NAME, 2);
  const meadows = hold_sample_put(g.hold, 2, 93, hold_sample_id(1, 93, 2));
  hold_sample_set_whose(g.hold, meadows, g.night.name_no[93], 0);
  bay_seal(g.bay, g.hold, g.trip, { num: 1, day_end: 1, explored: 2, of: 3 });
  const entry = { kind: BOOK_MET, day: 2, turn: 9, part: PART_MIDDAY, land: LAND_HEATH, from: FROM_EAST };
  book_add(g.book, { ...entry, atlas: CLIFFS, name: OTHER_NAME, who: 94 });
  book_add(g.book, { ...entry, land: 0, atlas: LAND_MEADOWS, name: g.night.name_no[93], who: 93 });
  dock_pend_put(g.dock, { ret: 4, sp: 0, ground: 1, gs: 5, cell: 90, atlas: CLIFFS, shed: 0 });
  restore_write(rec, g, w);
  assert.deepEqual(Array.from(rec.hold_pod_atlas.subarray(0, 2)), [LAND_MEADOWS, CLIFFS]);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const g2 = game_new();
  assert.equal(resume_open(back.record, g2, w), SAVE_OK);
  assert.equal(g2.trip.atlas, LAND_MEADOWS);
  // the case
  assert.deepEqual(Array.from(g2.hold.pod_atlas.subarray(0, 2)), [LAND_MEADOWS, CLIFFS]);
  assert.equal(g2.hold.pod_name[1], OTHER_NAME, 'her name\'s number on a pod of the Cliffs is not made again from the Meadows\' tables');
  assert.equal(g2.hold.pod_name[0], g2.night.name_no[93], 'a pod of the land in play is');
  assert.equal(g2.hold.pod_gs[1], g.hold.pod_gs[1]);
  assert.deepEqual(Array.from(g2.hold.sample_atlas.subarray(0, 2)), [CLIFFS, LAND_MEADOWS]);
  assert.equal(g2.hold.sample_name[0], OTHER_NAME);
  assert.equal(g2.hold.sample_sp[0], 2);
  assert.equal(g2.hold.sample_name[1], g2.night.name_no[93]);
  assert.equal(g2.hold.sample_id[0], hold_sample_id(1, 94, 1, CLIFFS));
  // the crate
  assert.equal(g2.bay.pod_atlas[1], CLIFFS);
  assert.equal(g2.bay.pod_name[1], OTHER_NAME);
  assert.equal(g2.bay.sample_atlas[0], CLIFFS);
  assert.equal(g2.bay.sample_name[0], OTHER_NAME);
  assert.equal(g2.night.home[93], 1, 'the home mark of a crate\'s pod of the land in play');
  assert.equal(g2.night.home[94], 0, 'and none for a pod of the Cliffs: her land is not in play');
  // the Log and the returned pod
  const row = g2.book.count - 2;   // the walk may have written rows of its own before these two
  assert.deepEqual(Array.from(g2.book.atlas.subarray(row, row + 2)), [CLIFFS, LAND_MEADOWS]);
  assert.deepEqual(Array.from(g2.book.land.subarray(row, row + 2)), [LAND_HEATH, 0], 'each row keeps the word it was written with');
  assert.equal(g2.book.name[row], OTHER_NAME);
  assert.equal(g2.book.name[row + 1], g2.night.name_no[93]);
  assert.equal(g2.dock.pend_atlas[0], CLIFFS);
  // and written back, the record is the one read
  const again = save_new();
  restore_write(again, g2, w);
  const KEPT = ['hold_pod_atlas', 'hold_pod_name', 'hold_sample_atlas', 'hold_sample_name', 'hold_sample_sp', 'bay_pod_atlas',
    'bay_pod_name', 'bay_sample_atlas', 'bay_sample_name', 'bay_sample_sp', 'book_atlas', 'book_land', 'book_name', 'pend_atlas'];
  for (const key of KEPT) {
    assert.deepEqual(Array.from(again[key]), Array.from(rec[key]), key);
  }
});
