// Unit tests of the one version step of the rewrite's own save (step 9a): a game written before it (format 2: pods with no id, genome seed or place, samples with no id, crates with no day or world turn) is read, brought
// to format 3 and taken up, and the written record of format 3 reads back whole. Run: node --test src/store/save/migrate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_BROKEN, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { IDK_NIGHT, IDK_LAID, IDK_RETURNED, GS_NONE, GOT_NONE, NO_CELL, HOW_SLAB, ITEM_WHISKER } from '../../data/hold.mjs';
import { NO_LOIKA, HOW_NIGHT } from '../../data/night.mjs';
import { set_build, SET_OK } from '../set.mjs';
import { set_files } from '../../../parity/set-files.mjs';
import { game_new } from '../../state/game.mjs';
import { resume_open } from '../../rules/resume.mjs';
import { pods_gs } from '../../rules/pods.mjs';
import { hold_sample_id } from '../../rules/hold.mjs';
import { HAB_SLEEP, HAB_N } from '../../data/habit.mjs';

// The fields format 3 added (the record before them is what a format 2 text holds).
const NEW_FIELD = /^(exp_met|hold_pod_(sp|idk|ida|idb|gs|cell|name)|hold_sample_id|bay_(trip|turn|met|ev_|sample_id|pod_(bx|by|sp|idk|ida|idb|gs|cell|name))|pl_pod_(sp|idk|ida|idb|gs|name))/;

// The text of a game of format 2: pods in the case (a slab's and hers), in a crate and on the ground (a slab's and hers), a sample in the satchel and in the crate.
function format_2_text() {
  const rec = save_new();
  rec.seed = 1;
  rec.turn = 4;
  rec.next_id = 7;
  rec.hold_pod_n = 2;
  rec.hold_pod_how.set([HOW_SLAB, HOW_NIGHT]);
  rec.hold_pod_loika.set([NO_LOIKA, 94]);
  rec.hold_pod_day.set([2, 2]);
  rec.hold_sample_n = 1;
  rec.hold_sample_item[0] = ITEM_WHISKER;
  rec.hold_sample_from[0] = 94;
  rec.bay_n = 1;
  rec.bay_num[0] = 1;
  rec.bay_pod_n[0] = 2;
  rec.bay_pod_how.set([HOW_SLAB, HOW_NIGHT]);
  rec.bay_pod_loika.set([NO_LOIKA, 93]);
  rec.bay_sample_n[0] = 1;
  rec.bay_sample_item[0] = ITEM_WHISKER;
  rec.bay_sample_from[0] = 93;
  rec.pl_pod_n[196] = 2;
  rec.pl_pod_how.set([HOW_SLAB, HOW_NIGHT], 196 * 4);
  rec.pl_pod_loika.set([NO_LOIKA, 8], 196 * 4);
  const doc = JSON.parse(codec_write(rec));
  for (const k of Object.keys(doc)) if (NEW_FIELD.test(k)) delete doc[k];
  doc.format = 2;
  return JSON.stringify(doc);
}

test('a record of format 2 is read and brought to format 3: her pods are hers, the others take the next counts of the realm', () => {
  const back = codec_read(format_2_text());
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.deepEqual([r.hold_pod_idk[0], r.hold_pod_idb[0], r.hold_pod_idk[1], r.hold_pod_ida[1], r.hold_pod_name[1]], [IDK_LAID, 7, IDK_NIGHT, 94, 0]);
  assert.deepEqual([r.bay_pod_idk[0], r.bay_pod_idb[0], r.bay_pod_idk[1], r.bay_pod_ida[1], r.bay_pod_name[1]], [IDK_LAID, 8, IDK_NIGHT, 93, 0]);
  assert.deepEqual([r.pl_pod_idk[196 * 4], r.pl_pod_idb[196 * 4], r.pl_pod_idk[196 * 4 + 1], r.pl_pod_ida[196 * 4 + 1]], [IDK_LAID, 9, IDK_NIGHT, 8]);
  assert.equal(r.next_id, 10);
  assert.equal(r.hold_pod_cell[0], NO_CELL, 'the place it was taken in was not kept');
  assert.equal(r.hold_pod_gs[0], GS_NONE);
});

test('a game taken up from format 2 is settled: every pod in the case and the crate has a genome seed and every sample an id, as the reference makes them', () => {
  const built = set_build(set_files(1));
  assert.equal(built.err, SET_OK);
  const g = game_new();
  assert.equal(resume_open(codec_read(format_2_text()).record, g, built.world), SAVE_OK);
  assert.equal(g.trip.turn, 4);
  assert.equal(g.hold.pod_gs[0], pods_gs(1, 4, { sp: 0, idk: IDK_LAID, ida: 0, idb: 7 }, NO_LOIKA));
  assert.equal(g.hold.pod_gs[1], pods_gs(1, 4, { sp: 0, idk: IDK_NIGHT, ida: 94, idb: 0 }, 94));
  assert.equal(g.bay.pod_gs[1], pods_gs(1, 4, { sp: 0, idk: IDK_NIGHT, ida: 93, idb: 0 }, 93));
  assert.equal(g.hold.sample_id[0], hold_sample_id(1, 94, ITEM_WHISKER));
  assert.equal(g.bay.sample_id[0], hold_sample_id(1, 93, ITEM_WHISKER));
});

test('the migrated record is written as format 3 and reads back the same', () => {
  const r = codec_read(format_2_text()).record;
  const text = codec_write(r);
  assert.equal(JSON.parse(text).format, SAVE_FORMAT);
  const again = codec_read(text);
  assert.equal(again.err, SAVE_OK);
  assert.deepEqual(JSON.parse(codec_write(again.record)), JSON.parse(text));
});

test('a record of format 4 is brought to format 5: a pod has no part of day kept and its place is its ground', () => {
  const rec = save_new();
  rec.hold_pod_n = 1;
  rec.hold_pod_ground[0] = 3;
  rec.bay_n = 1;
  rec.bay_pod_n[0] = 1;
  rec.bay_pod_ground[0] = 1;
  const doc = JSON.parse(codec_write(rec));
  for (const k of Object.keys(doc)) if (/^(hold|bay)_pod_(part|land)$/.test(k)) delete doc[k];
  doc.format = 4;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.deepEqual([r.hold_pod_part[0], r.hold_pod_land[0], r.bay_pod_part[0], r.bay_pod_land[0]], [GOT_NONE, 3, GOT_NONE, 1]);
});

test('format 1 is still refused as broken', () => {
  assert.equal(codec_read('{"format":1}').err, SAVE_ERR_BROKEN);
});

test('a record of format 9 is brought to format 10: a returned pod is buried and in sight, a hidden or buried flag survives a write and a read', () => {
  const rec = save_new();
  rec.pl_pod_n[7] = 2;
  rec.pl_pod_idk[7 * 4 + 0] = IDK_RETURNED;
  rec.pl_pod_idk[7 * 4 + 1] = IDK_LAID;
  rec.hold_pod_n = 1;
  rec.hold_pod_idk[0] = IDK_RETURNED;
  const doc = JSON.parse(codec_write(rec));
  for (const k of Object.keys(doc)) if (/^(pl_pod_(hid|bur)|hold_pod_bur)$/.test(k)) delete doc[k];
  doc.format = 9;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.deepEqual([r.pl_pod_bur[7 * 4], r.pl_pod_bur[7 * 4 + 1], r.pl_pod_hid[7 * 4], r.hold_pod_bur[0]], [1, 0, 0, 1]);
  r.pl_pod_hid[7 * 4 + 1] = 1;
  const again = codec_read(codec_write(r)).record;
  assert.deepEqual([again.pl_pod_hid[7 * 4 + 1], again.pl_pod_bur[7 * 4], again.hold_pod_bur[0]], [1, 1, 1]);
});

test('a record of format 10 is brought to format 11: no marked cell is kept apart; the kept cells survive a write and a read in their order', () => {
  const rec = save_new();
  const doc = JSON.parse(codec_write(rec));
  delete doc.wx_kept;
  delete doc.wx_kept_n;
  doc.format = 10;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.wx_kept_n, 0);
  back.record.wx_kept[0] = 9;
  back.record.wx_kept[1] = 4;
  back.record.wx_kept_n = 2;
  const again = codec_read(codec_write(back.record)).record;
  assert.deepEqual([again.wx_kept_n, again.wx_kept[0], again.wx_kept[1]], [2, 9, 4]);
});

test('a record of format 12 is brought to format 13: not dark, nothing lost, no skull', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const k of Object.keys(doc)) if (k.startsWith('sk_dark') || k === 'sk_skull') delete doc[k];
  doc.format = 12;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const r = back.record;
  assert.deepEqual([r.sk_dark, r.sk_dark_pods, r.sk_dark_e, r.sk_dark_d, r.sk_dark_s], [0, 0, 0, 0, 0]);
  assert.ok(r.sk_skull.length > 0);
  assert.equal(r.sk_skull.every((v) => v === 0), true);
});

test('a record of format 13 is brought to format 14: no habit plays, none recorded today, nothing learnt', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const k of Object.keys(doc)) if (k.startsWith('pl_cr_hab') || k.startsWith('lc_hab') || k === 'night_sleep' || k === 'night_sleep_got' || k === 'night_hab_rec') delete doc[k];
  doc.format = 13;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.equal(r.pl_cr_hab.every((v) => v === 0) && r.pl_cr_hab_n.every((v) => v === 0) && r.pl_cr_hab_tell.every((v) => v === 0), true);
  assert.equal(r.night_sleep.every((v) => v === 0) && r.night_hab_rec.every((v) => v === 0), true);
});

test('a record of format 14 is brought to format 15: every Loika at ease, no stay counted; a bolt kept ends by the record\'s clock', () => {
  const rec0 = save_new();
  rec0.pl_cr_gone[3] = 1;
  rec0.lc_gone[1] = 1;
  rec0.day_spent = 60;
  rec0.exp_nights = 4;
  const doc = JSON.parse(codec_write(rec0));
  for (const k of Object.keys(doc)) if (/^(pl|lc)_cr?_?(ease|quiet|crowd|gone_key|gone_rest)|^lc_(ease|quiet|crowd|gone_key|gone_rest)|^pl_cr_(ease|quiet|crowd|gone_key|gone_rest)/.test(k)) delete doc[k];
  doc.format = 14;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.equal(r.pl_cr_ease.every((v) => v === 0) && r.pl_cr_quiet.every((v) => v === 0) && r.pl_cr_crowd.every((v) => v === 0), true);
  assert.equal(r.pl_cr_gone_key[3], 1, 'a day\'s bolt made in the morning');
  assert.equal(r.lc_gone_key[1], 1);
  assert.equal(r.pl_cr_gone_key[2], -1, 'no bolt, no key');
  rec0.day_spent = 560;
  const night = JSON.parse(codec_write(rec0));
  for (const k of Object.keys(night)) if (/(ease|quiet|crowd|gone_key|gone_rest)/.test(k)) delete night[k];
  night.format = 14;
  assert.equal(codec_read(JSON.stringify(night)).record.pl_cr_gone_key[3], 16 + 4, 'a night\'s bolt ends with the night the record is at');
});

test('her ease, quiet count, stay count and the end of her bolt survive a write and a read', () => {
  const rec = save_new();
  rec.pl_cr_ease[3] = 2;
  rec.pl_cr_quiet[3] = 1;
  rec.pl_cr_crowd[3] = 5;
  rec.pl_cr_gone_key[3] = 20;
  rec.pl_cr_gone_rest[3] = 4;
  rec.lc_ease[2] = 3;
  rec.lc_gone_key[2] = 2;
  const back = codec_read(codec_write(rec)).record;
  assert.deepEqual([back.pl_cr_ease[3], back.pl_cr_quiet[3], back.pl_cr_crowd[3], back.pl_cr_gone_key[3], back.pl_cr_gone_rest[3], back.lc_ease[2], back.lc_gone_key[2]], [2, 1, 5, 20, 4, 3, 2]);
  assert.equal(back.pl_cr_gone_key[0], -1);
});

test('a habit that plays and the day\'s sleep record survive a write and a read', () => {
  const rec = save_new();
  rec.pl_cr_hab[3] = 1;
  rec.pl_cr_hab_n[3] = 5;
  rec.pl_cr_hab_tell[3] = 3;
  rec.night_sleep[7] = 2;
  rec.night_hab_rec[7 * HAB_N + HAB_SLEEP] = 5;
  const back = codec_read(codec_write(rec)).record;
  assert.deepEqual([back.pl_cr_hab[3], back.pl_cr_hab_n[3], back.pl_cr_hab_tell[3], back.night_sleep[7], back.night_hab_rec[7 * HAB_N + HAB_SLEEP]], [1, 5, 3, 2, 5]);
});

// A step runs only on a record older than the step's own format: the row for 15 is keyed 15, so a future format 16 cannot run it again
// (review G6).
test('a text already at format 10 or 15 is read back unchanged: a dug-up returned pod stays dug up, a bolt key stays', () => {
  const rec = save_new();
  rec.pl_pod_n[7] = 1;
  rec.pl_pod_idk[7 * 4] = IDK_RETURNED;
  rec.pl_pod_bur[7 * 4] = 0;
  rec.pl_cr_gone[3] = 1;
  rec.pl_cr_gone_key[3] = 9;
  rec.lc_gone[1] = 1;
  rec.lc_gone_key[1] = 2;
  rec.day_spent = 560;
  const doc = JSON.parse(codec_write(rec));
  const at_15 = codec_read(JSON.stringify(doc)).record;
  assert.deepEqual([at_15.pl_pod_bur[7 * 4], at_15.pl_cr_gone_key[3], at_15.lc_gone_key[1]], [0, 9, 2]);
  for (const k of Object.keys(doc)) if (/(ease|quiet|crowd|gone_key|gone_rest)/.test(k)) delete doc[k];
  doc.format = 10;
  const at_10 = codec_read(JSON.stringify(doc)).record;
  assert.equal(at_10.pl_pod_bur[7 * 4], 0, 'a format 10 record already knows its returned pod is dug up');
});

test('a record of format 11 is brought to format 12: nothing waits, no hit, the last hit at -99, no stone struck', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const k of Object.keys(doc)) if (k.startsWith('sk_') || k.startsWith('ss_')) delete doc[k];
  doc.format = 11;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const r = back.record;
  assert.deepEqual([r.sk_stray_on, r.sk_ms_on, r.sk_ps_count, r.sk_hits, r.ss_count], [0, 0, 0, 0, 0]);
  assert.equal(back.record.sk_hit_at, -99);
});
