// The message box's composers that only join words: the wait's weather, keeping still, the stone family, the walk, the night and the hold.
// Each is checked against the sentence a player reads. Run: node --test src/ui/lines-compose.test.mjs
import { loika_name_of } from '../data/loika-names.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { wait_lines } from './wait-lines.mjs';
import { keep_line, keep_bring_line } from './keep-lines.mjs';
import {
  pieces_took_charge, pieces_took_essence, pieces_read_mark, pieces_press_no_room, pieces_stone_keeps, pieces_mark_ctx,
} from './pieces-lines.mjs';
import {
  walk_call_fruit, walk_call_none, walk_dusk, walk_night, walk_new_day, walk_turn_fruit, walk_turn_storm,
} from './walk-lines.mjs';
import {
  night_fed, night_dusk_fed, night_night_fed, night_took_her, night_woke_set, night_pod_shut, night_case_full, night_put_down,
} from './night-lines.mjs';
import { hold_left_phrase, hold_call_left, hold_push_mat, hold_full } from './hold-lines.mjs';
import { text_cap, MID } from './text.mjs';
import {
  WAIT_STORM_PASSED, WAIT_RAIN_SETS_IN, WAIT_STORM_MOVES, WAIT_WAY_SHIFT, WAIT_WAY_EAST, WAIT_FOG_ROLLS_IN,
} from '../data/wait-words.mjs';
import { WAY_CLOSE } from '../data/walk.mjs';

function status_with(fields) {
  return { ...status_new(), ...fields };
}

test('text_cap capitalises the first letter and leaves an empty text empty', () => {
  assert.equal(text_cap('meadow'), 'Meadow');
  assert.equal(text_cap(''), '');
});

test('a wait names each change of the weather, two parts to a message number, joined by a dot', () => {
  const east = WAIT_STORM_MOVES | (WAIT_WAY_EAST << WAIT_WAY_SHIFT);
  assert.equal(wait_lines(status_with({ msg_a: 0, msg_b: 0 })), '');
  assert.equal(wait_lines(status_with({ msg_a: WAIT_STORM_PASSED })), 'The storm has passed');
  assert.equal(
    wait_lines(status_with({ msg_a: WAIT_RAIN_SETS_IN | (WAIT_FOG_ROLLS_IN << 8), msg_b: east })),
    'The rain sets in' + MID + 'the fog bank rolls in' + MID + 'the storm moves east',
  );
});

test('keeping still says why the hold ended, and the Loika with no hold to offer says what she wants', () => {
  assert.equal(keep_line(status_with({ msg_a: 0 })), 'Kept still · ten light gone');
  assert.equal(keep_bring_line(status_with({ msg_a: 0 })), 'The Loika watches you · bring fruit, or Call');
});

test('the stone family counts its Energy, Essence and Data into its lines', () => {
  const st = status_with({ msg_a: 3 });
  assert.equal(pieces_took_charge(st), '+3 Energy · it goes home in the crate');
  assert.ok(pieces_took_essence(st).includes('3'));
  assert.ok(pieces_read_mark(st).includes('3'));
  assert.ok(pieces_press_no_room(st).includes('3'));
  assert.ok(pieces_stone_keeps(status_with({ msg_a: 1 })).includes('Data'));
  assert.deepEqual(pieces_mark_ctx(3), ['strike mark · +3 Data', '+3 Data']);
});

test('the Call tells the fruit in sight: the count, the way, and the place first when it has just been explored', () => {
  assert.equal(walk_call_fruit(status_with({ msg_a: 1, msg_b: 1 << 1 }), 'meadow'), 'Fruit north');
  assert.equal(walk_call_fruit(status_with({ msg_a: WAY_CLOSE, msg_b: (2 << 1) | 1 }), 'meadow'), 'Meadow · explored · 2 fruit close by');
  assert.equal(walk_call_none(status_new(), 'meadow'), 'Meadow · explored · nothing left to take');
});

test('dusk, night and the new day say how far the change is and where the day starts', () => {
  assert.equal(walk_dusk(status_with({ msg_a: 5 })), 'Dusk. Night in 5 light.');
  assert.ok(walk_night(status_with({ msg_a: 7 })).includes('7'));
  assert.equal(walk_new_day(status_with({ msg_a: 1 })), 'Night passed. A new day: morning.');
});

test('fruit back on one bush is told apart from fruit back on several, in words up to ten and digits past it', () => {
  assert.equal(walk_turn_fruit(status_with({ msg_a: 1 })), 'Fruit is back on one bush.');
  assert.equal(walk_turn_fruit(status_with({ msg_a: 3 })), 'Fruit is back on three bushes.');
  assert.equal(walk_turn_fruit(status_with({ msg_a: 12 })), 'Fruit is back on 12 bushes.');
});

test('the storm\'s line says where it charged stones, and that it reached them when it moved', () => {
  assert.equal(walk_turn_storm(status_with({ msg_a: 0, msg_b: 0 })), 'A storm charged stones in the meadows.');
  assert.equal(walk_turn_storm(status_with({ msg_a: 5, msg_b: 1 })), 'The storm reached stones near the cliff.');
  assert.equal(walk_turn_storm(status_with({ msg_a: 4, msg_b: 0 })), 'A storm charged stones by the river.');
});

test('the night names the Loika by her number, and one sleeper reads differently from several', () => {
  const names = [1];
  const one = status_with({ names, msg_a: 0, msg_b: 1 });
  const several = status_with({ names, msg_a: 0, msg_b: 3 });
  const no_bed = 'takes the fruit from your hand. Tonight she sleeps in her pod, if she is left in peace.';
  assert.ok(night_fed({ ...one, msg_b: 0 }).endsWith(no_bed));
  // with a bed (rules/bed.mjs): 1 + the haunt's word * 4 + the side; the reed bank (1) to the north (0) is 5
  assert.ok(night_fed({ ...one, msg_b: 5 }).endsWith('Tonight she sleeps in the reed bank to the north.'));
  assert.ok(night_fed({ ...one, msg_b: 1 + 0 * 4 + 3 }).endsWith('sleeps on open ground to the east.'));
  assert.ok(night_dusk_fed(one).includes('ate from your hand. Tonight she sleeps in her pod.'));
  assert.notEqual(night_dusk_fed(several), night_dusk_fed(one));
  assert.ok(night_dusk_fed(several).includes('2'), 'the others are counted without her');
  assert.ok(night_night_fed(one).startsWith('Night. '));
  assert.ok(night_took_her(one).endsWith("'s pod · it goes home in the crate"));
  assert.ok(night_woke_set(one).endsWith(' woke where her pod lay'));
});

test('what the Call leaves is a list of kinds with their ways, cut when the line grows past its room', () => {
  assert.equal(hold_left_phrase(0, 1, WAY_CLOSE), 'a pod close by');
  assert.equal(hold_left_phrase(0, 2, 1), '2 pods north');
  const pods_north = status_with({ msg_a: 1 << 1, msg_b: 1 });   // one pod, its way 1, the place not just explored
  assert.equal(hold_call_left(pods_north, 'meadow'), 'A pod north');
  assert.ok(hold_call_left(status_with({ msg_a: (1 << 1) | 1, msg_b: 1 }), 'meadow').startsWith('Meadow · explored · '));
});

test('her shut pod names her first', () => {
  assert.ok(night_pod_shut(status_with({ names: [1], msg_a: 0 })).endsWith(' sleeps. Her pod stays shut till first light.'));
});

test('a full Case gives its reason first, then hers by name or the plain pod; a pod put down says "pod" and "it"', () => {
  const hers = night_case_full(status_with({ names: [1], msg_a: 0 }));
  assert.ok(hers.startsWith('Your Case is full (2 of 2) · ') && hers.endsWith(' sleeps on in her pod'));
  assert.equal(night_case_full(status_with({ msg_a: -1 })), 'Your Case is full (2 of 2) · the pod stays where it is');
  assert.ok(night_put_down(status_with({ names: [1], msg_a: 0 })).endsWith("'s pod · put down"));
  assert.equal(night_put_down(status_with({ msg_a: -1 })), 'The pod · put down');
  // a pod of another land: the name she carries (b), her kind when she has none, whatever the land in play calls her id
  assert.equal(night_put_down(status_with({ names: [1], msg_a: 0, msg_b: 6 * 65536 + 6 * 256 + 5 })), loika_name_of(6 * 256 + 5) + "'s pod · put down");
  assert.equal(night_put_down(status_with({ names: [1], msg_a: 0, msg_b: 6 * 65536 })), "an Azkon's pod · put down");
});

test('a push and a full Probe say how much and of what', () => {
  assert.equal(hold_push_mat(status_with({ msg_a: 4 })), 'Pushed · +4 Essence · it feeds the Station');
  assert.equal(hold_full(status_with({ msg_a: 0 })), 'Your Energy is full (20 of 20) · the Probe holds no more');
});
