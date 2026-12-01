// Unit tests of step 8b: a game written to a record and read back is the same game (the new game's own play, and the owner's three old saves), the codec refuses what it cannot read, and the one
// "left out" line names kinds of thing. Run: node --test src/state/restore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { save_convert } from '../store/save/convert.mjs';
import { leftout_line } from '../store/save/leftout.mjs';
import { SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_SIZE, SAVE_ERR_FIELD, SAVE_FORMAT } from '../store/save/limits.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { game_new } from './game.mjs';
import { night_met_add, night_fed_add, night_eat_set, night_woke_set, night_set_confirm } from './night.mjs';
import { podw_put_her, podw_set_night, hold_pod_put_her, hold_pod_put, hold_set_mat, hold_sample_put } from './hold.mjs';
import { bay_seal, report_set } from './bay.mjs';
import { game_count_exp, game_count_moment, game_set_phase } from './game.mjs';
import { PHASE_SEALED } from '../data/end.mjs';
import { MAT_D } from '../data/hold.mjs';
import { restore_write } from './restore.mjs';
import { resume_open } from '../rules/resume.mjs';
import { expedition_press } from '../rules/expedition.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM } from '../data/codes.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';

const TRANSIENT = new Set(['ev_kind', 'ev_a', 'ev_b', 'ev_count', 'msg_kind', 'msg_a', 'msg_b', 'note_kind', 'note_a', 'note_b', 'note_pri', 'note_age', 'note_n', 'last_why']);

// Everything the record is meant to hold of a game, in plain lists: the current place's part is read from where the game keeps it while he is in it.
function snapshot(g, w) {
  const out = {};
  for (const k of Object.keys(g)) {
    if (TRANSIENT.has(k) || k.startsWith('cr_') && k !== 'cr_n' && k !== 'cr_acts') continue;
    const v = g[k];
    if (ArrayBuffer.isView(v)) out[k] = Array.from(v);
    else if (typeof v === 'number') out[k] = v;
  }
  out.hold = JSON.parse(JSON.stringify(g.hold, (key, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
  const plain = (o) => JSON.parse(JSON.stringify(o, (key, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
  out.night = plain(g.night);
  out.bay = plain(g.bay);
  out.report = plain(g.report);
  out.slab_of = plain(g.slab_of.slice(0, w.n));
  out.pod_of = plain(g.pod_of.slice(0, w.n));
  out.cr = [];
  for (let s = 0; s < w.n; s++) {
    const n = s === g.slot ? g.cr_n : g.slot_cr_n[s];
    const at = s * 12;
    out.cr.push([n, g.slot_cr_made[s], ...['id', 'x', 'y', 'px', 'py', 'face', 'held', 'go_part', 'go_tile', 'wary', 'drive', 'late'].map((f) => Array.from(g.slot_cr[f].subarray(at, at + n)))]);
  }
  out.walked_all = Array.from({ length: w.n }, (_, s) => (s === g.slot ? g.walked : g.slot_walked[s]));
  out.bare_all = Array.from({ length: w.n }, (_, s) => Array.from(s === g.slot ? g.bare : g.slot_bare.subarray(s * 16, s * 16 + 16)));
  delete out.slot_walked;
  delete out.slot_bare;
  delete out.slot_cr_n;
  delete out.walked;
  delete out.bare;
  return out;
}

function made(seed) {
  const built = set_build(set_files(seed));
  assert.equal(built.err, SET_OK);
  return built.world;
}

// A game written, put through the bytes and read back into a new game.
function through_bytes(rec, g, w) {
  restore_write(rec, g, w);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const g2 = game_new();
  assert.equal(resume_open(back.record, g2, w), SAVE_OK);
  return { g: g2, rec: back.record };
}

test('a new game played and read back is the same game after every press', () => {
  const w = made(1);
  let g = game_new();
  let rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);   // the start map
  const keys = [ACT_CONFIRM, ACT_CONFIRM, ACT_UP, ACT_UP, ACT_CALL, ACT_LEFT, ACT_LEFT, ACT_DOWN, ACT_RIGHT, ACT_RIGHT, ACT_RIGHT, ACT_CALL, ACT_UP, ACT_UP, ACT_UP, ACT_UP];
  keys.forEach((k, n) => {
    expedition_press(g, w, k);
    const back = through_bytes(rec, g, w);
    assert.deepEqual(snapshot(back.g, w), snapshot(g, w), 'after press ' + (n + 1));
    g = back.g;   // carry on from the reloaded game, as the page does after a reload
    rec = back.rec;
  });
  assert.equal(g.phase, PHASE_PLACE);
});

test('the written record keeps what the page does not model, as it was read', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  rec.mibi_count = 1;
  rec.mibi_name[0] = 'Pip';
  rec.found_count = 1;
  rec.found[0] = 'a thing';
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  const back = through_bytes(rec, g, w);
  assert.equal(back.rec.mibi_name[0], 'Pip');
  assert.equal(back.rec.found[0], 'a thing');
  assert.equal(back.rec.play_on, 1);
});

test('who is named and fed, who stands eating, her pods and the confirm that waits read back (step 6)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  night_met_add(g.night, 94);
  night_met_add(g.night, 91);
  night_fed_add(g.night, 94);
  night_eat_set(g.night, 94, 2);
  night_woke_set(g.night, 91);
  night_set_confirm(g.night, 0);
  podw_put_her(g.pod, 5, 6, 0, 2, 94, 5, 6);
  podw_set_night(g.pod, 0, 3);
  hold_pod_put_her(g.hold, 0, 1, 2, 1, 93, 7, 8);
  const back = through_bytes(rec, g, w);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  assert.equal(back.g.night.met_id[0], 94);
  assert.equal(back.g.pod.loika[0], 94);
  assert.equal(back.g.hold.pod_loika[0], 93);
});

test('the expedition ended: the crate in the Bay, the report and the sealed screen read back (step 7)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  hold_set_mat(g.hold, MAT_D, 5);
  hold_pod_put(g.hold, 0, 1, 1, 2);
  hold_sample_put(g.hold, 2, 94);
  bay_seal(g.bay, g.hold, 1, 2, 3);
  report_set(g.report, 2, 1, 1, 2, 0, 1, 0, 4, 0);
  game_count_exp(g);
  game_count_moment(g);
  game_set_phase(g, PHASE_SEALED);
  const back = through_bytes(rec, g, w);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  assert.equal(back.g.phase, PHASE_SEALED);
  assert.equal(back.g.bay.n, 1);
  assert.equal(back.g.bay.mat[MAT_D], 5);
  assert.equal(back.g.exp_n, 2);
});

test('the codec refuses what it cannot read, and a trimmed list reads back whole', () => {
  const rec = save_new();
  rec.seed = 7;
  rec.rev[319] = 1;
  rec.found_count = 1;
  rec.found[0] = 'x';
  const text = codec_write(rec);
  const back = codec_read(text).record;
  assert.equal(back.rev[319], 1);
  assert.equal(back.rev.length, 320);
  assert.equal(back.found[0], 'x');
  assert.ok(text.length < 4000, 'a game with little in it is a small text (' + text.length + ' bytes)');
  assert.equal(codec_read('not json').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('[]').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('{"format":' + (SAVE_FORMAT + 1) + '}').err, SAVE_ERR_NEWER);
  assert.equal(codec_read('{"format":0}').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('{"format":1,"rev":' + JSON.stringify(Array(321).fill(0)) + '}').err, SAVE_ERR_SIZE);
  assert.equal(codec_read('{"format":1,"seed":"x"}').err, SAVE_ERR_FIELD);
  assert.equal(codec_read('{"format":1,"rev":[1.5]}').err, SAVE_ERR_FIELD);
});

// The three saves of the plan, read from the handover pack (never copied into the repo; MB_SAVES overrides the folder).
const PACK = process.env.MB_SAVES || '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves';
const THREE = [['178', PACK + '/owner-178-180/178.save'], ['180', PACK + '/owner-178-180/180.save'], ['182', PACK + '/bug-reports/mx1twvmu29a598/replay.save']];
for (const [name, file] of THREE) {
  test('his save ' + name + ' opens on the baked places, reads back the same, and the left out line names kinds', { skip: existsSync(file) ? false : 'the pack is not here' }, () => {
    const out = save_convert(JSON.parse(readFileSync(file, 'utf8')), Date.UTC(2026, 11, 1));
    assert.equal(out.err, SAVE_OK);
    const w = made(out.record.seed);
    const g = game_new();
    assert.equal(resume_open(out.record, g, w), SAVE_OK);
    assert.equal(g.phase, PHASE_PLACE);
    assert.equal(g.cell, out.record.exp_cell);
    assert.equal(g.facing >= DIR_UP, true);
    assert.equal(g.spent, out.record.day_spent);
    const back = through_bytes(out.record, g, w);
    assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
    const line = leftout_line(out.record, out.dropped, w);
    assert.match(line, /^left out: [A-Za-z0-9 ,']+$/);
    assert.ok(!/[0-9]{3,}/.test(line), 'no value of the save in the line');
  });
}
