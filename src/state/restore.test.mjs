// Unit tests of step 8b: a game written to a record and read back is the same game (the new game's own play, and the owner's three old saves), the codec refuses what it cannot read, and the one
// "left out" line names kinds of thing. Run: node --test src/state/restore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { save_convert } from '../convert/convert.mjs';
import { leftout_line } from '../convert/leftout.mjs';
import { SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_SIZE, SAVE_ERR_FIELD, SAVE_FORMAT } from '../data/save-limits.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { game_new, game_here, game_set_out } from './game.mjs';
import { load_map, write_map } from './restore-map.mjs';
import { night_sleep_set, night_calm_set, night_calm_came } from './night.mjs';
import { HAB_SLEEP, HAB_N, DAY_LOST, GOT_COAT, GOT_PLACE, CW_DRAWN, CW_CAME } from '../data/habit.mjs';
import { ST_HAB, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';
import { names_free } from '../rules/loika-names.mjs';
import { night_met_add, night_fed_add, night_earned_add, night_eat_set, night_woke_set, night_set_confirm } from './night.mjs';
import {
  podw_put_her, podw_set_id, podw_set_night, hold_pod_put_her, hold_pod_set_id, hold_set_mat, hold_sample_put, hold_sample_set_whose,
} from './hold.mjs';
import { bay_seal, report_set, trip_met_add } from './bay.mjs';
import { IDK_NIGHT, IDK_SLAB } from '../data/hold.mjs';
import { WEV_FRUIT, WEV_QUIET, WEV_MAX } from '../data/cargo.mjs';
import { game_count_exp, game_count_moment, game_set_phase } from './game.mjs';
import { PHASE_SEALED } from '../data/end.mjs';
import { MAT_D } from '../data/hold.mjs';
import { restore_write } from './restore.mjs';
import { resume_open } from '../rules/resume.mjs';
import { expedition_press } from '../rules/expedition.mjs';
import { idle_lead } from '../rules/idle-lead.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { once_has, once_spend } from './once.mjs';
import { once_met } from '../data/once-met.mjs';
import { ONCE_FRUIT, ONCE_TEACH_EATS, ONCE_MET } from '../data/once.mjs';
import { TILE_FLAG } from '../data/probe-tiles.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM } from '../data/codes.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_cr_add } from './creature.mjs';
import { game_cr_taken, game_cr_calm } from './creature-turn.mjs';
import { moment_award } from '../rules/moment.mjs';
import { roster_sp } from './roster.mjs';
import { game_cr_hab_start, game_cr_visit } from './creature-routine.mjs';
import { cr_spec } from './creature-fixture.mjs';
import { NO_LOIKA, EARNED_FED, EARNED_FOLLOWED } from '../data/night.mjs';
import { book_add } from './book.mjs';
import { her_met_put, her_seen_put, her_seen_clear } from './her.mjs';
import { BOOK_MET, BOOK_FED, FROM_EAST, FROM_FLAG } from '../data/log.mjs';
import { PART_MIDDAY, PART_AFTERNOON } from '../data/day.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const TRANSIENT = new Set([
  'haunt', 'ev_kind', 'ev_a', 'ev_b', 'ev_count', 'msg_kind', 'msg_a', 'msg_b', 'note_kind', 'note_a', 'note_b', 'note_pri', 'note_age',
  'note_n', 'last_why', 'turn_acts', 'waits', 'note_made', 'tells_made', 'beats_made', 'stops_made', 'naps_made', 'partner', 'still',
  'sweep_told', 'named_settles',
]);

// Everything the record is meant to hold of a game, in plain lists: the game record's own fields, then each place the game holds by its cell.
function snapshot(g, w) {
  const out = {};
  for (const k of Object.keys(g)) {
    if (TRANSIENT.has(k) || k.startsWith('cr_') && k !== 'cr_n') continue;
    const v = g[k];
    if (ArrayBuffer.isView(v)) out[k] = Array.from(v);
    else if (typeof v === 'number') out[k] = v;
  }
  out.hold = JSON.parse(JSON.stringify(g.hold, (key, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
  const plain = (o) => JSON.parse(JSON.stringify(o, (key, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
  out.night = plain(g.night);
  out.bay = plain(g.bay);
  out.trip = plain(g.trip);
  out.report = plain(g.report);
  out.once = plain(g.once);
  out.places = Array.from({ length: w.count }, (_, k) => plain(g.place[w.cell[k]]));   // each place the game holds, by its cell: what the save is meant to hold of it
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

test('the Calls made in a place are saved: after a reload the lead of the check button says what it said (rules/idle-lead.mjs)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM, ACT_UP, ACT_UP, ACT_CALL]) expedition_press(g, w, k);
  assert.equal(g.place[g.cell].calls, 1);
  const lead = idle_lead(g, w, w.lv[g.slot]);
  assert.notEqual(lead, 0, 'the control: this Call leaves a lead to say');
  const back = through_bytes(rec, g, w);
  assert.equal(back.g.place[back.g.cell].calls, 1);
  assert.equal(idle_lead(back.g, w, w.lv[back.g.slot]), lead);
});

test('a creature that has settled stays settled after a reload: no second Data, her quiet count and the place\'s moment kept', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  for (const k of [ACT_CONFIRM, ACT_CONFIRM]) expedition_press(g, w, k);
  const place = game_here(g);
  const settler = game_cr_add(g, cr_spec({ id: 40, sp: 1, x: g.x + 5, y: g.y }));
  const odd = game_cr_add(g, cr_spec({ id: 41, sp: 1, x: g.x + 6, y: g.y }));
  game_cr_calm(g, settler, 5);
  game_cr_calm(g, odd, 200);
  const data = g.hold.mat[MAT_D];
  assert.equal(place.cr_calm[odd], 15, 'the control: a count stops at 15');
  assert.equal(moment_award(g, settler, MOMENT_ACT_SETTLE), 1, 'the control: her first settle counts');
  assert.equal(g.hold.mat[MAT_D], data + 1, 'and pays 1 Data');
  game_cr_taken(g, place.cr_sp[settler]);
  const back = through_bytes(rec, g, w);
  const after = game_here(back.g);
  assert.equal(after.cr_taken, 1 << 1, 'the place\'s settle moment of her kind is had');
  assert.deepEqual([after.cr_calm[settler], after.cr_calm[odd]], [5, 15], 'quiet counts kept');
  assert.equal(moment_award(back.g, settler, MOMENT_ACT_SETTLE), 0, 'she has settled: it does not count again');
  assert.equal(back.g.hold.mat[MAT_D], data + 1, 'no second Data');
});

test('the written record keeps what the page does not model, as it was read', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  rec.mibi_count = 1;
  rec.mibi_name[0] = 'Pip';
  rec.met_count = 1;
  rec.met[0] = 4;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  const back = through_bytes(rec, g, w);
  assert.equal(back.rec.mibi_name[0], 'Pip');
  assert.equal(back.rec.met[0], 4);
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
  for (const id of [94, 91, 93]) night_met_add(g.night, id, names_free(w.realm, g.night, id, g.night.met_n));   // her pods carry her name's number
  night_fed_add(g.night, 94);
  night_earned_add(g.night, 94, EARNED_FED);
  night_earned_add(g.night, 94, EARNED_FOLLOWED);
  night_eat_set(g.night, 94, 2);
  night_woke_set(g.night, 91);
  night_set_confirm(g.night, 0);
  podw_put_her(game_here(g).pod, 5, 6, { ground: 0, how: 2, loika: 94, bx: 5, by: 6 });
  podw_set_id(game_here(g).pod, 0, { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 94, idb: 0, name: g.night.name_no[94], gs: 0 });
  podw_set_night(game_here(g).pod, 0, 3);
  hold_pod_put_her(g.hold, 0, { ground: 1, how: 2, day: 1, loika: 93, bx: 7, by: 8 });
  hold_pod_set_id(g.hold, 0, { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 93, idb: 0, cell: 196, name: g.night.name_no[93], gs: 4000000001 });
  const back = through_bytes(rec, g, w);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  assert.equal(back.g.night.met_id[0], 94);
  assert.equal(back.g.night.earned[94], EARNED_FED | EARNED_FOLLOWED);   // written and loaded (restore-hold.mjs)
  assert.equal(back.g.night.earned[91], 0);
  assert.equal(game_here(back.g).pod.loika[0], 94);
  assert.equal(back.g.hold.pod_loika[0], 93);
  assert.equal(back.g.hold.pod_gs[0], 4000000001);
  assert.equal(back.g.hold.pod_cell[0], 196);
  assert.equal(game_here(back.g).pod.name[0], g.night.name_no[94]);
  assert.equal(back.g.hold.pod_name[0], g.night.name_no[93]);
});

test('a habit that plays, the day\'s sleep record and what a sleep card has learnt read back (format 14)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  const i = game_cr_add(g, cr_spec({ id: 94, x: 4, y: 5, wary: 50, drive: 60 }));
  game_cr_hab_start(g, i, HAB_SLEEP, 2, 4);
  night_sleep_set(g.night, 91, DAY_LOST);
  night_calm_set(g.night, 94, CW_DRAWN);
  night_calm_came(g.night, 94);
  game_cr_visit(g, i, i, 190);
  g.night.hab_rec[94 * HAB_N + HAB_SLEEP] = GOT_COAT | GOT_PLACE;
  const back = through_bytes(rec, g, w);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  const p = game_here(back.g);
  assert.deepEqual([p.cr_hab[i], p.cr_hab_n[i], p.cr_hab_tell[i], p.cr_st[i]], [HAB_SLEEP, 2, 4, ST_HAB]);
  assert.deepEqual([back.g.night.sleep[91], back.g.night.hab_rec[94 * HAB_N + HAB_SLEEP]], [DAY_LOST, GOT_COAT | GOT_PLACE]);
  assert.deepEqual([back.g.night.calm_win[94], p.cr_visitor[i], p.cr_visit_until[i]], [CW_DRAWN | CW_CAME, 94, 190]);
});

// The one played game leaves these at 0 (review round 1: R2, R4, W2, W5, W6): each gets a distinct non-zero value, so a field read or
// written from its neighbour, or not at all, shows.
test('fields a played game leaves at 0 read back with their own values: a day, the fruit sign spent, a held note, a crate\'s supplies', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  g.days = 3;
  g.out_day = 2;
  g.find_kind = 19;
  once_spend(g.once, ONCE_FRUIT);
  g.held_n = 1;
  g.held_kind[0] = 2;
  g.held_a[0] = 7;
  g.held_b[0] = 11;
  g.held_pri[0] = 5;
  g.held_age[0] = 4;
  bay_seal(g.bay, g.hold, g.trip, { num: 1, day_end: 1, explored: 2, of: 3 });
  g.bay.mat[0] = 4;
  g.bay.mat[1] = 5;
  g.bay.mat[2] = 6;
  const back = through_bytes(rec, g, w);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  assert.deepEqual([back.g.days, back.g.out_day, back.g.find_kind, once_has(back.g.once, ONCE_FRUIT)], [3, 2, 19, 1]);
  assert.deepEqual([back.g.held_a[0], back.g.held_b[0], back.g.held_age[0]], [7, 11, 4]);
  assert.deepEqual([back.g.bay.mat[0], back.g.bay.mat[1], back.g.bay.mat[2]], [4, 5, 6]);
});

// Format 16: the spent flags in the order spent, and each place's Calls and its two expedition flags, each with a value of its own.
test('the once-flags in order, a place\'s Calls and its entered flags read back with their own values (format 16)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  once_spend(g.once, ONCE_TEACH_EATS);
  once_spend(g.once, ONCE_FRUIT);
  once_spend(g.once, once_met(TILE_FLAG));
  const [a, b, c] = [w.cell[0], w.cell[1], w.cell[2]];
  g.place[a].calls = 7;
  g.place[b].calls = 255;
  g.place[a].exp_in = 1;
  g.place[b].last_in = 1;
  g.place[c].exp_in = 1;
  g.place[c].last_in = 1;
  const back = through_bytes(rec, g, w);
  assert.equal(back.g.once.count, 3);
  assert.deepEqual(Array.from(back.g.once.code.slice(0, 4)), [ONCE_TEACH_EATS, ONCE_FRUIT, once_met(TILE_FLAG), 0]);
  assert.deepEqual([back.g.place[a].calls, back.g.place[b].calls, back.g.place[c].calls], [7, 255, 0]);
  assert.deepEqual([back.g.place[a].exp_in, back.g.place[b].exp_in, back.g.place[c].exp_in], [1, 0, 1]);
  assert.deepEqual([back.g.place[a].last_in, back.g.place[b].last_in, back.g.place[c].last_in], [0, 1, 1]);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
});

test('the Log\'s rows, when and where she was met and where she was last seen read back with their own values (format 17)', () => {
  const w = made(1);
  const g = game_new();
  const rec = save_new();
  rec.seed = 1;
  resume_open(rec, g, w);
  book_add(g.book, { kind: BOOK_MET, day: 2, turn: 9, part: PART_MIDDAY, land: 1, from: FROM_EAST, who: 87 });
  book_add(g.book, { kind: BOOK_FED, day: 2, turn: 10, part: PART_AFTERNOON, land: 3, from: FROM_FLAG, who: 87 });
  her_met_put(g.her, 87, { day: 2, turn: 9, part: PART_MIDDAY, land: 1, from: FROM_EAST });
  her_seen_put(g.her, 87, w.cell[1], 11, 9 * 256 + 3);
  her_seen_put(g.her, 88, w.cell[2], 4, 2 * 256 + 20);
  her_seen_clear(g.her, 88);
  const back = through_bytes(rec, g, w);
  const b = back.g.book;
  assert.equal(b.count, 2);
  assert.deepEqual([b.kind[1], b.day[1], b.turn[1], b.part[1], b.land[1], b.from[1], b.who[1]], [BOOK_FED, 2, 10, PART_AFTERNOON, 3, FROM_FLAG, 87]);
  const h = back.g.her;
  assert.deepEqual([h.day[87], h.turn[87], h.part[87], h.land[87], h.from[87], h.seen_cell[87], h.seen_turn[87]], [2, 9, PART_MIDDAY, 1, FROM_EAST, w.cell[1], 11]);
  assert.deepEqual([h.day[88], h.seen_cell[88], h.seen_turn[88], h.seen_tile[87], h.seen_tile[88]], [0, -1, 0, 9 * 256 + 3, -1]);
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
});

// A converted save's list of creatures standing in places (lc_*): each joins its place with the save's own kind.
function listed_record(kinds) {
  const rec = save_new();
  rec.seed = 1;
  rec.lc_count = kinds.length;
  kinds.forEach((sp, t) => {
    [rec.lc_cell[t], rec.lc_id[t], rec.lc_sp[t], rec.lc_x[t], rec.lc_y[t]] = [196, 30 + t, sp, 6 + t, 9];
    rec.lc_live[196] = 1;
  });
  return rec;
}

test('a creature an old save lists in a place keeps the save\'s kind, whatever the kind', () => {
  const w = made(1);
  const g = game_new();
  assert.equal(resume_open(listed_record([0, 1, 0]), g, w), SAVE_OK);
  const p = g.place[196];
  assert.deepEqual([p.cr_n, p.cr_id[0], p.cr_sp[0], p.cr_id[1], p.cr_sp[1], p.cr_id[2], p.cr_sp[2]], [3, 30, 0, 31, 1, 32, 0]);
});

test('a kind with no routine is taken up with its own number and the fields of any kind', () => {
  const w = made(1);
  const g = game_new();
  const rec = listed_record([2, 0]);
  rec.lc_bold[0] = 64;
  rec.lc_ready[0] = 1;
  rec.lc_go[0] = 1;
  rec.lc_fl[0] = 2;
  rec.lc_fid[0] = 7;
  rec.lc_wet[0] = 1;
  rec.lc_visit_id[0] = 102;
  rec.lc_visit_until[0] = 180;
  rec.lc_visitor[0] = 1000565;
  rec.lc_edge_in[0] = 1;
  assert.equal(resume_open(rec, g, w), SAVE_OK);
  const p = g.place[196];
  assert.deepEqual([p.cr_n, p.cr_id[0], p.cr_sp[0], p.cr_id[1], p.cr_sp[1]], [2, 30, 2, 31, 0]);
  assert.deepEqual([p.cr_bold[0], p.cr_ready[0], p.cr_go[0], p.cr_fl[0], p.cr_fid[0], p.cr_wet[0]], [64, 1, 1, 2, 7, 1]);
  assert.deepEqual([p.cr_visit_id[0], p.cr_visit_until[0], p.cr_edge_in[0], p.cr_fl[1], p.cr_visit_id[1]], [102, 180, 1, -1, -1]);
  assert.deepEqual([p.cr_visitor[0], p.cr_visitor[1]], [1000565, -1]);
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
  hold_pod_put_her(g.hold, 0, { ground: 1, how: 1, day: 2, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(g.hold, 0, { sp: LOIKA_KIND, idk: IDK_SLAB, ida: 211, idb: 0, cell: 211, name: 0, gs: 960277674 });
  const sample = hold_sample_put(g.hold, 2, 94, 123456789);
  hold_sample_set_whose(g.hold, sample, g.night.name_no[94], roster_sp(g.roster, 94));
  g.trip.turn = 7; g.trip.camps = 1;
  trip_met_add(g.trip, LOIKA_KIND);
  const at = bay_seal(g.bay, g.hold, g.trip, { num: 1, day_end: 1, explored: 2, of: 3, cass_n: 2, cass: [5, 11] });
  // The crate carries the events a converted save gives it: no rule seals any.
  g.bay.ev_n[at] = 2;
  g.bay.ev_kind.set([WEV_FRUIT, WEV_QUIET], at * WEV_MAX);
  g.bay.ev_place.set([2, 0], at * WEV_MAX);
  g.bay.ev_who.set([-1, -1], at * WEV_MAX);
  g.bay.ev_amt.set([3, 0], at * WEV_MAX);
  report_set(g.report, { kind: 2, number: 1, days: 1, places: 2, tier: 1, data: 0, acts: 4 }, { sealed: 0, pods: 2, cass_n: 2 });
  game_count_exp(g);
  game_count_moment(g);
  game_set_phase(g, PHASE_SEALED);
  const back = through_bytes(rec, g, w);
  assert.deepEqual([back.g.bay.cass_n[0], back.g.bay.cass[0], back.g.bay.cass[1], back.g.report.cass], [2, 5, 11, 2]);   // the crate keeps its cassettes across a reload
  assert.deepEqual(snapshot(back.g, w), snapshot(g, w));
  assert.equal(back.g.phase, PHASE_SEALED);
  assert.equal(back.g.bay.count, 1);
  assert.equal(back.g.bay.mat[MAT_D], 5);
  assert.equal(back.g.exp_n, 2);
  assert.deepEqual([back.g.bay.trip[0], back.g.bay.turn[0], back.g.bay.met_n[0], back.g.bay.met[0], back.g.bay.ev_n[0]], [1, 7, 1, LOIKA_KIND, 2]);
  assert.deepEqual([back.g.bay.ev_kind[1], back.g.bay.ev_place[0], back.g.bay.ev_amt[0]], [WEV_QUIET, 2, 3]);
  assert.deepEqual([back.g.bay.pod_idk[0], back.g.bay.pod_ida[0], back.g.bay.pod_gs[0], back.g.bay.sample_id[0]], [IDK_SLAB, 211, 960277674, 123456789]);
  assert.deepEqual([back.g.trip.seed, back.g.trip.turn, back.g.trip.camps], [1, 7, 1]);
});

test('the codec refuses what it cannot read, and a trimmed list reads back whole', () => {
  const rec = save_new();
  rec.seed = 7;
  rec.rev[319] = 1;
  rec.found_count = 1;
  rec.found[0] = 7;
  const text = codec_write(rec);
  const back = codec_read(text).record;
  assert.equal(back.rev[319], 1);
  assert.equal(back.rev.length, 320);
  assert.equal(back.found[0], 7);
  assert.ok(text.length < 4000, 'a game with little in it is a small text (' + text.length + ' bytes)');
  assert.equal(codec_read('not json').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('[]').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('{"format":' + (SAVE_FORMAT + 1) + '}').err, SAVE_ERR_NEWER);
  assert.equal(codec_read('{"format":0}').err, SAVE_ERR_BROKEN);
  assert.equal(codec_read('{"format":' + SAVE_FORMAT + ',"rev":' + JSON.stringify(Array(321).fill(0)) + '}').err, SAVE_ERR_SIZE);
  assert.equal(codec_read('{"format":' + SAVE_FORMAT + ',"seed":"x"}').err, SAVE_ERR_FIELD);
  assert.equal(codec_read('{"format":' + SAVE_FORMAT + ',"rev":[1.5]}').err, SAVE_ERR_FIELD);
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

test('the last start is saved and read back at home, where start_cell is none (format 43)', () => {
  const game = game_new();
  game_set_out(game, 217, 2);
  const rec = save_new();
  write_map(rec, game);
  const back = game_new();
  load_map(codec_read(codec_write(rec)).record, back);
  assert.equal(back.last_start, 217);
  assert.equal(back.start_cell, -1);
});
