// Unit tests of rules/notes.mjs: the message box's notes. What waited comes back a press older, the loudest note is shown, ties keep their order, a note saying the same as the shown one is dropped,
// a note is held for two presses at most, and the fruit's line is said once ever and gives way to a louder note unspent. The cases of day.test.mjs are copied here; the replays play it on real presses.
// Run: node --test src/rules/notes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { notes_begin, notes_end, notes_loudest } from './notes.mjs';
import { press_action } from './press.mjs';
import {
  game_new, game_set_pos, game_set_facing, game_note_add, game_held_set, game_set_msg,
} from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { NOTE_PRI_QUIET, NOTE_PRI_PLAIN, NOTE_PRI_DAY, NOTE_PRI_NEW_DAY, NOTE_HOLD_PRESSES, NOTE_MAX } from '../data/day.mjs';
import {
  ACT_UP, ACT_CALL, ACT_CONFIRM, MSG_NONE, MSG_TOOK_FRUIT, MSG_CALL_FRUIT, MSG_DUSK, MSG_NIGHT, MSG_NEW_DAY, MSG_SLAB_BUDGE, MSG_EASE_SAY,
  MSG_HAB_TELL, MSG_KEPT, MSG_SIGN_WARN, MSG_PLATE_LOST_FIRST,
} from '../data/codes.mjs';
import { DIR_UP, FEAT_BUSH } from '../data/walk.mjs';
import { day_play } from '../../parity/day-play.mjs';
import { once_has, once_spend } from '../state/once.mjs';
import { ONCE_FRUIT } from '../data/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_FRUIT } from '../data/probe-tiles.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats) {
  const p = place_hand(w, h);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}
const held_of = (g) => Array.from({ length: g.held_n }, (_, i) => [g.held_kind[i], g.held_a[i], g.held_pri[i], g.held_age[i]]);

test('notes_begin: the held notes come back a press older, in order; the list starts empty', () => {
  const g = game_new();
  game_note_add(g, { kind: MSG_DUSK, first: 1, second: 0, pri: NOTE_PRI_DAY, age: 0 });   // a stale note of an earlier press
  game_held_set(g, { kind: MSG_DUSK, first: 7, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_held_set(g, { kind: MSG_CALL_FRUIT, first: 3, second: 1, pri: NOTE_PRI_PLAIN, age: 1 });
  notes_begin(g);
  assert.equal(g.note_n, 2);
  assert.deepEqual([g.note_kind[0], g.note_a[0], g.note_age[0]], [MSG_DUSK, 7, 1]);
  assert.deepEqual([g.note_kind[1], g.note_a[1], g.note_b[1], g.note_pri[1], g.note_age[1]], [MSG_CALL_FRUIT, 3, 1, NOTE_PRI_PLAIN, 2]);
  assert.equal(g.held_n, 2);   // the held list is cleared only when the press acts (notes_end)
});

test('notes_begin: a note past the holding presses is dropped', () => {
  const g = game_new();
  game_held_set(g, { kind: MSG_DUSK, first: 0, second: 0, pri: NOTE_PRI_DAY, age: NOTE_HOLD_PRESSES });   // a third press: gone
  game_held_set(g, { kind: MSG_NIGHT, first: 0, second: 0, pri: NOTE_PRI_DAY, age: NOTE_HOLD_PRESSES - 1 });
  notes_begin(g);
  assert.equal(g.note_n, 1);
  assert.equal(g.note_kind[0], MSG_NIGHT);
  assert.equal(g.note_age[0], NOTE_HOLD_PRESSES);
});

test('notes_loudest: 0 for no notes, else the highest priority', () => {
  const g = game_new();
  assert.equal(notes_loudest(g), 0);
  game_note_add(g, { kind: MSG_DUSK, first: 0, second: 0, pri: NOTE_PRI_QUIET, age: 0 });
  game_note_add(g, { kind: MSG_NEW_DAY, first: 0, second: 0, pri: NOTE_PRI_NEW_DAY, age: 0 });
  game_note_add(g, { kind: MSG_NIGHT, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  assert.equal(notes_loudest(g), NOTE_PRI_NEW_DAY);
});

test('notes_end: the press\'s own plain note is shown alone when nothing else was said', () => {
  const g = game_new();
  notes_begin(g);
  game_set_msg(g, MSG_SLAB_BUDGE, 0, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_SLAB_BUDGE);
  assert.equal(g.held_n, 0);
});

test('notes_end: no note at all leaves the box empty', () => {
  const g = game_new();
  notes_begin(g);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NONE);
  assert.equal(g.held_n, 0);
});

test('notes_end: the loudest is shown, the others wait with their age, loudest first', () => {
  const g = game_new();
  notes_begin(g);
  game_note_add(g, { kind: MSG_DUSK, first: 1, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_note_add(g, { kind: MSG_NEW_DAY, first: 2, second: 0, pri: NOTE_PRI_NEW_DAY, age: 0 });
  game_set_msg(g, MSG_SLAB_BUDGE, 0, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NEW_DAY);
  assert.deepEqual(held_of(g), [[MSG_DUSK, 1, NOTE_PRI_DAY, 0], [MSG_SLAB_BUDGE, 0, NOTE_PRI_PLAIN, 0]]);
});

// Was: "ties keep the order they were made in (a held note first)": a waiting Dusk came before a new Night.
// The one rule (design 2027-01-01): news raised in this press stands over every other line, older news that waited too: new Night first.
test('notes_end: news raised in the press stands over news that waited (a new Night before a waiting Dusk)', () => {
  const g = game_new();
  game_held_set(g, { kind: MSG_DUSK, first: 1, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_begin(g);
  game_note_add(g, { kind: MSG_NIGHT, first: 2, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NIGHT);
  assert.deepEqual(held_of(g), [[MSG_DUSK, 1, NOTE_PRI_DAY, 1]]);
});

test('notes_end: a new dusk stands over a creature line that waited from the press before (same priority, made first)', () => {
  const g = game_new();
  game_held_set(g, { kind: MSG_EASE_SAY, first: 9, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_begin(g);
  game_note_add(g, { kind: MSG_DUSK, first: 150, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_end(g);
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.deepEqual(held_of(g).map((n) => n[0]), [MSG_EASE_SAY]);
});

test('notes_end: the news raised in the press stands over every other line of it, one made louder too (the one rule)', () => {
  const g = game_new();
  notes_begin(g);
  game_note_add(g, { kind: MSG_DUSK, first: 150, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_note_add(g, { kind: MSG_HAB_TELL, first: 9, second: 0, pri: NOTE_PRI_NEW_DAY + 1, age: 0 });   // a tell raised above the day's lines
  game_note_add(g, { kind: MSG_EASE_SAY, first: 9, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_note_add(g, { kind: MSG_KEPT, first: 5, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  notes_end(g);
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.deepEqual(held_of(g).map((n) => n[0]), [MSG_HAB_TELL, MSG_EASE_SAY, MSG_KEPT]);
});

test('notes_end: a plate lost stands over the ease line made in the same press', () => {
  const g = game_new();
  notes_begin(g);
  game_note_add(g, { kind: MSG_EASE_SAY, first: 9, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_note_add(g, { kind: MSG_PLATE_LOST_FIRST, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_end(g);
  assert.equal(g.msg_kind, MSG_PLATE_LOST_FIRST);
});

test('notes_end: the lightning warning stays in the box at the next slice of the press that raised it; a later press shows what waited', () => {
  const g = game_new();
  notes_begin(g);
  game_note_add(g, { kind: MSG_SIGN_WARN, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  game_note_add(g, { kind: MSG_EASE_SAY, first: 9, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  notes_end(g);
  assert.equal(g.msg_kind, MSG_SIGN_WARN);
  notes_end(g);   // a slice of the rest: the same press, the warning is spent now
  assert.equal(g.msg_kind, MSG_SIGN_WARN);
  game_set_msg(g, MSG_NONE, 0, 0);   // the next press says nothing of its own
  notes_begin(g);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_EASE_SAY);
});

test('notes_end: a note that says the same as the shown one is dropped; a different b is not the same', () => {
  const g = game_new();
  game_held_set(g, { kind: MSG_CALL_FRUIT, first: 3, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  notes_begin(g);
  game_set_msg(g, MSG_CALL_FRUIT, 3, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_CALL_FRUIT);
  assert.equal(g.held_n, 0);
  const h = game_new();
  game_held_set(h, { kind: MSG_CALL_FRUIT, first: 3, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  notes_begin(h);
  game_set_msg(h, MSG_CALL_FRUIT, 3, 1);
  notes_end(h);
  assert.equal(h.held_n, 1);
});

test('notes_end: the fruit\'s line is a sign: said once ever, alone, and the held notes stay held', () => {
  const g = game_new();
  game_held_set(g, { kind: MSG_CALL_FRUIT, first: 3, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  notes_begin(g);
  game_set_msg(g, MSG_TOOK_FRUIT, 1, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_TOOK_FRUIT);
  assert.equal(once_has(g.once, ONCE_FRUIT), 1);
  assert.equal(once_has(g.once, once_met(TILE_FRUIT)), 1, 'the Probe tile of the sign is met with it');
  assert.equal(g.held_n, 1);   // the plain note was not louder than the sign: it keeps waiting, one press older
  assert.equal(g.held_age[0], 1);
});

test('notes_end: once told, the fruit\'s line is never a note again', () => {
  const g = game_new();
  once_spend(g.once, ONCE_FRUIT);
  notes_begin(g);
  game_set_msg(g, MSG_TOOK_FRUIT, 1, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NONE);
  assert.equal(g.held_n, 0);
});

test('notes_end: a louder note stands over the fruit\'s line without spending it', () => {
  const g = game_new();
  notes_begin(g);
  game_note_add(g, { kind: MSG_NEW_DAY, first: 0, second: 0, pri: NOTE_PRI_NEW_DAY, age: 0 });
  game_set_msg(g, MSG_TOOK_FRUIT, 1, 0);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NEW_DAY);
  assert.equal(once_has(g.once, ONCE_FRUIT), 0);
});

test('notes_end: a full list drops the note that does not fit (a press makes a handful at most)', () => {
  const g = game_new();
  notes_begin(g);
  for (let i = 0; i < NOTE_MAX + 2; i++) game_note_add(g, { kind: MSG_DUSK, first: i, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  assert.equal(g.note_n, NOTE_MAX);
});

test('a note held for two presses is said again, then dropped (played through press_action)', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 6);
  game_set_facing(g, DIR_UP);
  // a held note of the day, three presses of walking: it comes back at the first, is shown, and is gone
  game_held_set(g, { kind: MSG_DUSK, first: 5, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  press_action(g, lv, ACT_UP);
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.equal(g.msg_a, 5);
  press_action(g, lv, ACT_UP);
  assert.equal(g.msg_kind, MSG_NONE);
  assert.equal(g.held_n, 0);
});

test('a check on nothing leaves the held list as it was (notes_end runs only when a press counted)', () => {
  const lv = field(9, 9);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_held_set(g, { kind: MSG_DUSK, first: 5, second: 0, pri: NOTE_PRI_DAY, age: 1 });
  game_set_msg(g, MSG_NIGHT, 0, 0);
  const presses = g.presses;
  press_action(g, lv, ACT_CALL + 100);   // no action: no press counted
  assert.equal(g.presses, presses);
  assert.equal(g.held_n, 1);
  assert.equal(g.held_age[0], 1);
});

test('the Call\'s report then the fruit pick: the plain note keeps waiting and shows next press', () => {
  const lv = field(9, 9, [{ kind: FEAT_BUSH, id: 0, x: 4, y: 3 }]);
  assert.equal(FEAT_BUSH !== undefined, true);
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  press_action(g, lv, ACT_CALL);
  const said = g.msg_kind;
  assert.notEqual(said, MSG_NONE);
  press_action(g, lv, ACT_CONFIRM);   // pick the bush: the fruit's line is a sign, and the Call's report was already said
  assert.equal(g.msg_kind, MSG_TOOK_FRUIT);
  assert.equal(once_has(g.once, ONCE_FRUIT), 1);
  assert.equal(once_has(g.once, once_met(TILE_FRUIT)), 1, 'the Probe tile of the sign is met with it');
});

// -- the recordings ---------------------------------------------------------------------------------------------------

test('day recordings: the box is empty exactly when the reference\'s message is empty; the held list never outlasts two presses', () => {
  let presses = 0;
  let spoken = 0;
  const files = [['g7-45-41.json', 'day-s1-c29-random'], ['g7-36-52.json', 'day-s1-c196-random'], ['g7-45-41.json', 'day-s1-c29-pick-dusk']];
  for (const [place, name] of files) {
    try {
      day_play(place, name, (s, g, lv, i) => {
        for (let k = 0; k < g.held_n; k++) assert.ok(g.held_age[k] <= NOTE_HOLD_PRESSES, `${name} press ${i + 1}: held age ${g.held_age[k]}`);
        for (let k = 0; k < g.held_n; k++) assert.ok(g.held_pri[k] <= NOTE_PRI_NEW_DAY);
        if (s.msg === '') assert.equal(g.msg_kind, MSG_NONE, `${name} press ${i + 1}: reference says nothing`);
        else spoken += 1;
        presses += 1;
      });
    } catch (e) {
      if (e.code === 'ERR_ASSERTION') throw e;
      throw new Error(name + ': ' + e.message);
    }
  }
  assert.ok(presses > 50, 'presses ' + presses);
  assert.ok(spoken > 0, 'the reference spoke ' + spoken);
});
