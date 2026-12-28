// Unit tests of rules/cassette.mjs: a cassette lies by a known wild one's place once he knows enough of her kind (and not before), ✓
// opens its
// card and a second ✓ takes it into one satchel place, a full satchel leaves it on the ground, and a taken one does not come back.
// Run: node --test src/rules/cassette.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cassettes_after_act, cassettes_check, cassettes_confirm, cassettes_card_close, cassettes_under,
} from './cassette.mjs';
import { front_new, front_at, FRONT_CASSETTE, FRONT_NONE, FRONT_BUSH, FRONT_STONE, FRONT_MARK, FRONT_POD } from './front.mjs';
import { game_new, game_here } from '../state/game.mjs';
import { cassette_set, cassette_at, cassette_carried, cassette_home, cassette_dock_rows, cassette_own } from '../state/cassette.mjs';
import { night_fall } from './night.mjs';
import { status_new, status_fill } from './status.mjs';
import { lines_message } from '../ui/lines.mjs';
import { loika_name, loika_name_of } from '../data/loika-names.mjs';
import { book_add } from '../state/book.mjs';
import { cassette_case_name, cassette_case_lines, cassette_place, cassette_lies_of } from '../ui/cassette-lines.mjs';
import { type_w, type_clean } from '../ui/type.mjs';

import { night_rec_set, night_met_add } from '../state/night.mjs';
import { her_keep_put, her_keep_place } from '../state/her.mjs';
import { hold_sample_put, hold_clear } from '../state/hold.mjs';
import { load_map, write_map } from '../state/restore-map.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SHAKE, REC_NOTED } from '../data/habit.mjs';
import { CASSETTE_BLOCK } from '../data/cassette.mjs';
import { CASSETTE_SP_LOIKA as SP_LOIKA, CASSETTE_SPOT_STONE } from '../data/cassette-kinds.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { CASSETTE_WAITS, CASSETTE_GROUND, CASSETTE_CARRIED, CASSETTE_HOME, CASSETTE_NONE } from '../data/cassette.mjs';
import {
  CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE, MSG_CASSETTE_FULL, MSG_TOOK_CASSETTE, MSG_NIGHT_CASSETTE, MSG_CASSETTE_LIES,
} from '../data/codes.mjs';
import { BOOK_LIES } from '../data/log.mjs';
import { SATCHEL, LAND_MEADOWS } from '../data/hold.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';

const OWNER = 7;
const CELL = 12;

// A wild creature `id` of kind `sp` stands in the place at (x, y), met and named.
function wild(game, id, sp, x = 2, y = 2) {
  const pl = game_here(game), i = pl.cr_n;
  pl.cr_n += 1;
  pl.cr_id[i] = id;
  pl.cr_sp[i] = sp;
  pl.cr_x[i] = x;
  pl.cr_y[i] = y;
  night_met_add(game.night, id, sp * 256 + 1);
}

function field() {
  const game = game_new();
  game.trip.atlas = LAND_MEADOWS;
  game.cell = CELL;
  cassette_set(game.cassette, [{ no: 0, looks: ['shade: light', 'markings: patches'] }]);
  wild(game, OWNER, SP_LOIKA);
  her_keep_place(game.her, OWNER, CELL);
  her_keep_put(game.her, OWNER, PART_NIGHT, 3 * 256 + 4, HINT_BED);   // her bed: tile (4, 3); the cassette lies beside it, on (3, 2)
  return { game, lv: level_make(place_hand(6, 6), Uint8Array.from([0, 1])) };
}

function note(game, habs) {
  for (const hab of habs) night_rec_set(game.night, OWNER, hab, REC_NOTED);
}

test('a cassette waits until all three habits are noted, then lies at her bed', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM]);
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[0], CASSETTE_WAITS);
  note(game, [HAB_SHAKE]);
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[0], CASSETTE_GROUND);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), 0);
});

test('it lies on a free tile beside her bed, never on the bed and never on the place edge', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  her_keep_put(game.her, OWNER, PART_NIGHT, 0, HINT_BED);   // a bed in the corner (0, 0): the rim of the grid is no stand
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[0], CASSETTE_GROUND);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 0, 0), CASSETTE_NONE);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 1, 1), 0);
});

test('one a visit at most: the next waits until he has left the place, then lies on the free tile by its own owner\'s bed', () => {
  const { game, lv } = field();
  cassette_set(game.cassette, [{ no: 0, looks: ['a'] }, { no: 1, looks: ['b'] }]);
  wild(game, OWNER + 1, SP_LOIKA, 3, 3);
  her_keep_place(game.her, OWNER + 1, CELL);
  her_keep_put(game.her, OWNER + 1, PART_NIGHT, 3 * 256 + 4, HINT_BED);   // the same bed
  for (const id of [OWNER, OWNER + 1, OWNER + 2]) {
    for (const hab of [HAB_SLEEP, HAB_CALM, HAB_SHAKE]) night_rec_set(game.night, id, hab, REC_NOTED);
  }
  wild(game, OWNER + 2, SP_LOIKA, 5, 5);   // three Loikas known: the second cassette's step
  cassettes_after_act(game, lv);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), 0);
  assert.equal(game.cassette.state[1], CASSETTE_WAITS);
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[1], CASSETTE_WAITS);   // one a visit at most: the first rides in the satchel, the second waits
  game.cell = CELL + 1;   // he leaves the place and comes back
  cassettes_after_act(game, lv);
  game.cell = CELL;
  cassettes_after_act(game, lv);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), 1);   // the first one is in the satchel: its tile is free again
  assert.equal(game.cassette.owner[1], OWNER + 1);   // by one who owned none
});

test('a cassette lies only by a known one who is here, and waits for the kind\'s step', () => {
  const { game, lv } = field();
  cassette_set(game.cassette, [{ no: 0, looks: ['a'] }, { no: 1, looks: ['b'] }]);
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.owner[0], OWNER);   // the first at one known
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[1], CASSETTE_WAITS);   // the second needs three known
  assert.equal(CASSETTE_BLOCK, 6);
});

test('it lies only in the place her bed is in, and the next act does not move it', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  game.cell = CELL + 1;
  cassettes_after_act(game, lv);
  assert.equal(game.cassette.state[0], CASSETTE_WAITS);
  game.cell = CELL;
  cassettes_after_act(game, lv);
  her_keep_put(game.her, OWNER, PART_NIGHT, 5 * 256 + 5, HINT_BED);
  cassettes_after_act(game, lv);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), 0);
});

test('standing on the cassette with nothing in front, the button is for it', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const front = front_new();
  game.x = 3; game.y = 2;   // on the tile it lies on
  front.kind = FRONT_NONE;
  assert.equal(cassettes_under(game, front), 1);
  assert.equal(front.kind, FRONT_CASSETTE);
  assert.equal(front.slot, 0);
  game.x = 4; game.y = 3;
  front.kind = FRONT_NONE;
  assert.equal(cassettes_under(game, front), 0);
});

test('standing on the cassette, a bush, a stone or a mark in front does not hold it back; a pod does', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const front = front_new();
  game.x = 3; game.y = 2;
  for (const kind of [FRONT_BUSH, FRONT_STONE, FRONT_MARK]) {
    front.kind = kind;
    assert.equal(cassettes_under(game, front), 1);
    assert.equal(front.kind, FRONT_CASSETTE);
  }
  front.kind = FRONT_POD;
  assert.equal(cassettes_under(game, front), 0);
  assert.equal(front.kind, FRONT_POD);
});

test('the front of the tile it lies on is the cassette; ✓ looks, then takes', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const front = front_new();
  front_at(game, lv, 3, 2, front);
  assert.equal(front.kind, FRONT_CASSETTE);
  assert.equal(front.slot, 0);
  front_at(game, lv, 4, 3, front);   // her bed's own tile: nothing lies on it
  assert.equal(front.kind, FRONT_NONE);
  assert.equal(cassettes_check(game, 0), CHECK_LOOK_CASSETTE);
  assert.equal(cassettes_confirm(game, 0), 0);          // the card opens: nothing is spent
  assert.equal(game.cassette.card, 0);
  assert.equal(game.cassette.state[0], CASSETTE_GROUND);
  assert.equal(cassettes_check(game, 0), CHECK_TAKE_CASSETTE);
  assert.equal(cassettes_confirm(game, 0), 1);          // the take spends one action
  assert.equal(game.cassette.state[0], CASSETTE_CARRIED);
  assert.equal(game.msg_kind, MSG_TOOK_CASSETTE);
  assert.equal(game.cassette.card, CASSETTE_NONE);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), CASSETTE_NONE);
  cassettes_after_act(game, lv);   // taken once: it does not come back
  assert.equal(game.cassette.state[0], CASSETTE_CARRIED);
  assert.equal(cassette_carried(game.cassette), 1);
});

test('a cassette lying in one land is not found in another land\'s same cell', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  assert.equal(cassette_at(game.cassette, game.trip.atlas, CELL, 3, 2), 0);
  assert.equal(cassette_at(game.cassette, game.trip.atlas + 1, CELL, 3, 2), CASSETTE_NONE);
  game.trip.atlas += 1;   // he is in another land: nothing lies in front of him in the same cell
  const front = front_new();
  front_at(game, lv, 3, 2, front);
  assert.equal(front.kind, FRONT_NONE);
});

test('the card shuts with its close', () => {
  const { game } = field();
  game.cassette.card = 0;
  cassettes_card_close(game);
  assert.equal(game.cassette.card, CASSETTE_NONE);
});

test('a cassette takes one place of the satchel beside the samples: three kinds and four other cassettes leave the eighth free', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  for (let item = 1; item <= 3; item++) hold_sample_put(game.hold, item, 1, item);
  game.cassette.count = 5;
  for (let k = 1; k <= 4; k++) game.cassette.state[k] = CASSETTE_CARRIED;
  game.cassette.card = 0;
  assert.equal(cassette_carried(game.cassette), 4);
  assert.equal(cassettes_confirm(game, 0), 1);
  assert.equal(cassette_carried(game.cassette), 5);
  assert.notEqual(game.msg_kind, MSG_CASSETTE_FULL);
  assert.equal(SATCHEL, 8);   // 3 kinds of sample and 5 cassettes are the most there are: the "no place" answer waits for a fourth kind
});

test('a cassette in the satchel stays in the record when the hold is cleared at the end and across a save (nothing is lost at the dock)', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  hold_clear(game.hold);
  assert.equal(game.cassette.state[0], CASSETTE_CARRIED);
  const rec = save_new();
  write_map(rec, game);
  const back = game_new();
  cassette_set(back.cassette, [{ no: 0, looks: ['shade: light'] }]);
  load_map(codec_read(codec_write(rec)).record, back);
  assert.equal(back.cassette.state[0], CASSETTE_CARRIED);
  assert.equal(cassette_carried(back.cassette), 1);
});

test('nightfall says one line for a cassette in the satchel, in the walkthrough\'s words, and none for one on the ground', () => {
  const { game, lv } = field();
  night_fall(game, lv, 50);
  assert.equal(game.note_kind.slice(0, game.note_n).includes(MSG_NIGHT_CASSETTE), false);
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  game.note_n = 0;
  night_fall(game, lv, 50);
  const at = game.note_kind.indexOf(MSG_NIGHT_CASSETTE);
  assert.ok(at >= 0 && at < game.note_n);
  const st = { ...status_new(), msg_kind: MSG_NIGHT_CASSETTE, msg_a: game.note_a[at], names: game.night.name_no, cassettes: game.cassette };
  const owner = loika_name(game.night.name_no, OWNER);
  assert.equal(lines_message(st, 'meadow'), "Nightfall · " + owner + "'s cassette rides home in the satchel");
});

test('the check button marks a cassette in front with the amber corners, to look at it and to take it', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const st = status_new();
  game.x = 3; game.y = 3; game.facing = 0;
  status_fill(st, game, lv);
  assert.equal(st.check, CHECK_LOOK_CASSETTE);
  assert.deepEqual([st.mark_x, st.mark_y], [3, 2]);
  game.cassette.card = 0;
  status_fill(st, game, lv);
  assert.equal(st.check, CHECK_TAKE_CASSETTE);
  assert.deepEqual([st.mark_x, st.mark_y], [3, 2]);
});

test('at a dock the carried cassette is handed over with its genes and leaves the satchel; it is kept and written again', () => {
  const { game, lv } = field();
  game.cassette.made[0] = { looks: { 'appearance.coat': 2 } };
  game.trip.seed = 77;
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  const rows = cassette_dock_rows(game.cassette, game.trip.seed);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].no, rows[0].seed, rows[0].owner, rows[0].words], [0, 77, OWNER, ['shade: light', 'markings: patches']]);
  assert.deepEqual(rows[0].cassette, { looks: { 'appearance.coat': 2 } });
  cassette_home(game.cassette);
  assert.equal(game.cassette.state[0], CASSETTE_HOME);
  assert.equal(cassette_carried(game.cassette), 0);
  assert.equal(cassette_dock_rows(game.cassette, game.trip.seed).length, 1);
  const rec = save_new();
  write_map(rec, game);
  const back = game_new();
  cassette_set(back.cassette, [{ no: 0, looks: ['shade: light'] }]);
  load_map(codec_read(codec_write(rec)).record, back);
  assert.equal(back.cassette.state[0], CASSETTE_HOME);
});

test('the dock row says where the cassette was found: its cell stays when it is taken, and the land code names the place', () => {
  const { game, lv } = field();
  game.cassette.made[0] = { looks: { 'appearance.coat': 2 } };
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const cell = game.cassette.cell[0];
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  assert.equal(game.cassette.cell[0], cell);
  const land = new Uint8Array(cell + 1).fill(4); land[cell] = 1;   // a pond
  assert.equal(cassette_dock_rows(game.cassette, 7, land)[0].place, 'pond');
  land[cell] = 4;   // water names no place
  assert.equal('place' in cassette_dock_rows(game.cassette, 7, land)[0], false);
  assert.equal('place' in cassette_dock_rows(game.cassette, 7)[0], false);
});

test('the Case says "A rare cassette" and its lines hold whole parts, the ordinary one packed', () => {
  const game = game_new();
  cassette_set(game.cassette, [
    { no: 0, looks: ['signature size: past big'], rare: true },
    { no: 1, looks: ['leg girth: slim', 'eye spacing: close', 'tail length: short'] },
  ]);
  game.cassette.owner[0] = OWNER;
  game.cassette.owner[1] = OWNER;
  game.cassette.by[0] = 30;   // Gale
  game.cassette.by[1] = 30;
  assert.equal(cassette_case_name(game.cassette, 0), 'A rare cassette · Loika');
  assert.equal(cassette_case_name(game.cassette, 1), 'A cassette · Loika');
  assert.deepEqual(cassette_case_lines(game.cassette, 0, 340), ["by Gale's bed · one copy", 'signature size: past big']);
  const [first, second] = cassette_case_lines(game.cassette, 1, 340);
  assert.equal(first + ' · ' + second, "by Gale's bed · leg girth: slim · eye spacing: close · tail length: short");
  for (const line of [first, second]) assert.ok(type_w(type_clean(line), false, 2) <= 340);
});

test('a cassette that comes to lie is said once, with its owner, in a note and a Log row; never again', () => {
  const { game, lv } = field();
  note(game, [HAB_SLEEP, HAB_CALM]);
  cassettes_after_act(game, lv);
  assert.equal(game.note_kind.slice(0, game.note_n).includes(MSG_CASSETTE_LIES), false);
  assert.equal(game.book.count, 0);
  note(game, [HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const at = game.note_kind.indexOf(MSG_CASSETTE_LIES);
  assert.ok(at >= 0 && at < game.note_n);
  const st = { ...status_new(), msg_kind: MSG_CASSETTE_LIES, msg_a: game.note_a[at], names: game.night.name_no, cassettes: game.cassette };
  assert.equal(lines_message(st, 'meadow'), 'Something lies by ' + loika_name(game.night.name_no, OWNER) + "'s bed");
  assert.equal(game.book.count, 1);
  assert.equal(game.book.kind[0], BOOK_LIES);
  game.note_n = 0;
  cassettes_after_act(game, lv);   // a later visit
  assert.equal(game.note_n, 0);
  assert.equal(game.book.count, 1);
});

test('her name goes with the cassette: it reads the same in another land, over a save, and ids of another land own nothing here', () => {
  const { game, lv } = field();
  game.night.name_no[OWNER] = SP_LOIKA * 256 + 30;
  note(game, [HAB_SLEEP, HAB_CALM, HAB_SHAKE]);
  cassettes_after_act(game, lv);
  const gale = loika_name_of(SP_LOIKA * 256 + 30);
  assert.equal(cassette_place(game.cassette, 0), 'by ' + gale + "'s bed");
  game.cassette.card = 0;
  cassettes_confirm(game, 0);
  game.trip.atlas = LAND_MEADOWS + 1;   // carried over a border: the land in play has other names
  game.night.name_no.fill(0);
  assert.equal(cassette_place(game.cassette, 0), 'by ' + gale + "'s bed");
  const rec = save_new();
  write_map(rec, game);
  const back = game_new();
  cassette_set(back.cassette, [{ no: 0, looks: ['shade: light'] }]);
  load_map(codec_read(codec_write(rec)).record, back);
  assert.equal(cassette_place(back.cassette, 0), 'by ' + gale + "'s bed");
  assert.equal(cassette_dock_rows(back.cassette, 7)[0].name, gale);
});

test('a Tuikis\'s cassette by a plain outcrop says her stone, one by a hole or hollow her burrow', () => {
  const { game } = field();
  cassette_set(game.cassette, [{ no: 36, looks: ['a'] }]);
  const name = 1 * 256 + 30;
  cassette_own(game.cassette, 36, OWNER, CASSETTE_SPOT_STONE, name);
  assert.equal(cassette_place(game.cassette, 36), 'by ' + loika_name_of(name) + "'s stone");
  cassette_own(game.cassette, 36, OWNER, 0, name);
  assert.equal(cassette_place(game.cassette, 36), 'by ' + loika_name_of(name) + "'s burrow");
});

test('an old Log row reads as it did: with no cassette of her land owning it, the row\'s own kept name and kind say the place', () => {
  const { game } = field();
  cassette_set(game.cassette, [{ no: 0, looks: ['a'] }, { no: 6, looks: ['b'] }]);   // an Untuva's cassette is the last, owner -1
  game.cassette.owner[6] = 3;
  const name = SP_LOIKA * 256 + 30;
  book_add(game.book, { kind: BOOK_LIES, day: 1, turn: 0, part: 0, land: 0, atlas: LAND_MEADOWS, name, from: 0, who: OWNER });
  assert.equal(cassette_lies_of(game, 0, name), 'Something lies by ' + loika_name_of(name) + "'s bed");
});

test('the eight kinds: each block has its kind, code and words, and all but the Loika and Untuva a place', async () => {
  const kinds = await import('../data/cassette-kinds.mjs');
  const words = await import('../data/cassette-words.mjs');
  assert.equal(kinds.CASSETTE_BLOCK_SP.length, 8);
  assert.equal(kinds.CASSETTE_BLOCK_CODE.length, 8);
  const places = (await import('../data/round.mjs')).CASSETTE_BLOCK_PLACE;
  assert.equal(places.length, 8);
  for (const sp of kinds.CASSETTE_BLOCK_SP) {
    assert.ok(words.WORD_CASSETTE_KIND[sp] !== undefined && words.WORD_CASSETTE_PLACE[sp] !== undefined, 'words for kind ' + sp);
  }
  assert.deepEqual(places.map((place) => place >= 0), [false, false, true, true, true, true, true, true]);
});
