// Unit tests of the dock in the save (step 9b, format 4): the dock's part of a game written to a record, put through the bytes and read back is the same; a record of format 3 is brought to format 4 and taken up;
// a mibi's name keeps its letters and is cut at a letter's edge. Run: node --test src/state/restore-dock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';
import { NAME_MAX, REFUSE_FULL, MIBI_ELDER_BIT } from '../data/dock.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { game_new } from './game.mjs';
import { dock_mibi_add, dock_mibi_set, dock_carry_add, dock_set_lead, dock_refused_put, dock_trip_put, dock_trip_span, dock_trip_learned,
  dock_known_add, dock_set_probe } from './dock.mjs';
import { restore_write, restore_load } from './restore.mjs';
import { resume_open } from '../rules/resume.mjs';

const ROW = NAME_MAX + 1;

function made(seed) {
  const built = set_build(set_files(seed));
  assert.equal(built.err, SET_OK);
  return built.world;
}

function name_bytes(text) {
  const out = new Uint8Array(ROW);
  out.set(new TextEncoder().encode(text).subarray(0, NAME_MAX));
  return out;
}

function plain(o) {
  return JSON.parse(JSON.stringify(o, (key, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
}

// A game that has been to the Station: a Probe of tier 2, two mibis (one with a bond and a name with an accent), one carried and leading, a refusal, a trip, a kind known, seated.
function docked_game() {
  const g = game_new();
  const d = g.dock;
  dock_set_probe(d, 4, 2, 3);
  d.dock_seen = 3;
  d.carry_seen = 9;
  dock_mibi_add(d, 12, 0, 5);
  dock_mibi_set(d, 0, { born: 2, grow_at: 7200, since: 6000, vigour: 55 | MIBI_ELDER_BIT, bonded: 1,
    name: name_bytes('Pípa'), name_at: 0 });
  dock_mibi_add(d, 14, 0, 6);
  dock_mibi_set(d, 1, { born: 3, grow_at: 0, since: 6100, vigour: 0, bonded: 0, name: name_bytes('Roo'), name_at: 0 });
  d.mibi_released[1] = 1;
  dock_carry_add(d, 12);
  dock_set_lead(d, 12);
  dock_refused_put(d, 8, 14, REFUSE_FULL);
  dock_trip_put(d, 2, 1 | 4, 0);
  dock_trip_span(d, 3, 5);
  dock_trip_learned(d, 1 << 2 | 1 << 17, [4, 300, 0, 0]);
  g.trip.habits = 1 << 6;   // the walk under way has noted a glow and found one landmark
  g.trip.lm[0] = 12;
  dock_known_add(d, 0);
  d.seated = 1;
  return g;
}

test('the dock\'s part of a game is written, put through the bytes and read back the same', () => {
  const w = made(1);
  const g = docked_game();
  const rec = save_new();
  rec.seed = 1;
  restore_write(rec, g, w);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const g2 = game_new();
  assert.equal(resume_open(back.record, g2, w), SAVE_OK);
  assert.deepEqual(plain(g2.dock), plain(g.dock));
  assert.equal(back.record.mibi_name[0], 'Pípa');
  const learned = [g2.dock.trip_habits[0], g2.dock.trip_lm[1], g2.trip.habits, g2.trip.lm[0]];
  assert.deepEqual(learned, [1 << 2 | 1 << 17, 300, 1 << 6, 12], 'what was noted and found is kept');
  assert.deepEqual([g2.dock.mibi_vigour[0], g2.dock.mibi_vigour[1]], [55 | MIBI_ELDER_BIT, 0], 'vigour and elder bit kept');
});

test('a record of format 3 is read as format 4: nothing docked, nothing waiting, and what format 3 kept is kept', () => {
  const rec = save_new();
  rec.seed = 1;
  rec.tier = 2;
  rec.shield = 3;
  rec.mibi_count = 1;
  rec.mibi_id[0] = 7;
  rec.mibi_name[0] = 'Old';
  rec.carried_count = 1;
  rec.carried_id[0] = 7;
  const doc = JSON.parse(codec_write(rec));
  for (const k of Object.keys(doc)) if (/^(dock_|refused_|trip_|mibi_(grow_at|since|vigour|from|released))/.test(k)) delete doc[k];
  doc.format = 3;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const g = game_new();
  assert.equal(resume_open(back.record, g, made(1)), SAVE_OK);
  const d = g.dock;
  assert.deepEqual([d.seated, d.dock_seen, d.trip_n, d.refused_n, d.tier, d.shield, d.mibi_n, d.mibi_id[0], d.carried_n, d.carried[0], d.mibi_grow_at[0]], [0, 0, 0, 0, 2, 3, 1, 7, 1, 7, 0]);
  const name = Array.from(d.mibi_name.subarray(0, 3)).map((c) => String.fromCharCode(c)).join('');
  assert.equal(name, 'Old');
});

test('a name longer than the record bounds is cut at a letter\'s edge, never inside one', () => {
  const w = made(1);
  const rec = save_new();
  rec.seed = 1;
  rec.mibi_count = 1;
  rec.mibi_name[0] = 'é'.repeat(20);
  const g = game_new();
  restore_load(rec, g, w);
  const bytes = g.dock.mibi_name.subarray(0, ROW);
  assert.equal(bytes[NAME_MAX], 0);
  const out = save_new();
  restore_write(out, g, w);
  assert.equal(out.mibi_name[0], 'é'.repeat(12));
});

test('a record that was not written by the dock keeps its mibis whole through a write', () => {
  const w = made(1);
  const rec = save_new();
  rec.seed = 1;
  rec.mibi_count = 2;
  rec.mibi_id.set([5, 6]);
  rec.mibi_sp.set([0, 0]);
  rec.mibi_born.set([3, 4]);
  rec.mibi_bonded.set([1, 0]);
  rec.mibi_name[0] = 'Ann';
  rec.mibi_name[1] = 'Bo';
  rec.carried_count = 1;
  rec.carried_id[0] = 6;
  rec.lead_id = 6;
  rec.probe_seen = 4;
  rec.carry_seen = 2;
  const g = game_new();
  restore_load(rec, g, w);
  const out = save_new();
  restore_write(out, g, w);
  for (const k of ['mibi_count', 'mibi_id', 'mibi_sp', 'mibi_born', 'mibi_bonded', 'mibi_name', 'carried_count', 'carried_id', 'lead_id', 'probe_seen', 'carry_seen', 'tier', 'shield']) {
    assert.deepEqual(plain(out[k]), plain(rec[k]), k);
  }
});
