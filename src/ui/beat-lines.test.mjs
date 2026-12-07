// The line a beat his action started says (ui/beat-lines.mjs) and when the message box takes it (rules/notes.mjs): the reference's words
// for
// every kind and plant, only into a free box, and never kept for a later action. Run: node --test src/ui/beat-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beat_say_line } from './beat-lines.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { notes_begin, notes_end } from '../rules/notes.mjs';
import { game_new, game_note_add } from '../state/game.mjs';
import {
  BEAT_GROOM, BEAT_SNIFF, BEAT_GRAZE, BEAT_LOOK, BEAT_SAY_PLANT_SHIFT, PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH,
} from '../data/beat.mjs';
import { MSG_NONE, MSG_BEAT_SAY, MSG_DUSK } from '../data/codes.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';

const ID = 5;
const names = new Uint8Array(10);
names[ID] = 1;
const NAME = loika_name_of(1);

const say = (kind, plant) => beat_say_line({ names, msg_a: ID, msg_b: kind | (plant << BEAT_SAY_PLANT_SHIFT) });

test('every beat says the reference\'s words: her name, then what she does, a plant by its class', () => {
  assert.equal(say(BEAT_GROOM, 0), NAME + ' grooms her tail');
  assert.equal(say(BEAT_LOOK, 0), NAME + ' looks up at you');
  assert.deepEqual([PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH].map((plant) => say(BEAT_GRAZE, plant)), [
    NAME + ' nibbles the flowers', NAME + ' nibbles the clover', NAME + ' nibbles the tall grass',
    NAME + ' nibbles the shrub', NAME + ' nibbles the bush',
  ]);
  assert.deepEqual([PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH].map((plant) => say(BEAT_SNIFF, plant)), [
    NAME + ' sniffs the daisies', NAME + ' sniffs the clover', NAME + ' sniffs the tall grass',
    NAME + ' sniffs the shrub', NAME + ' sniffs the bush',
  ]);
});

// A press that made no note and no message ends with the beat's line, or with another note; the beat's line is spent either way.
function end(change) {
  const g = game_new();
  g.beat.say_id = ID;
  g.beat.say_kind = BEAT_GROOM;
  notes_begin(g);
  change(g);
  notes_end(g);
  return g;
}

test('a free box takes the line of a beat his action started, and the line is spent', () => {
  const g = end(() => {});
  assert.deepEqual([g.msg_kind, g.msg_a, g.msg_b], [MSG_BEAT_SAY, ID, BEAT_GROOM]);
  assert.equal(g.beat.say_id, -1);
});

test('a box that has a note of the press says that, and the line is lost, not kept for the next action', () => {
  const g = end((game) => game_note_add(game, { kind: MSG_DUSK, first: 3, second: 0, pri: NOTE_PRI_DAY, age: 0 }));
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.equal(g.beat.say_id, -1);
  assert.equal(g.held_n, 0);
});

test('an action that started no beat leaves the box as it was', () => {
  const g = game_new();
  notes_begin(g);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NONE);
});
