// Unit tests of ui/moment-lines.mjs: the words of a meal and a settle, with the kind's name or "creature".
// Run: node --test src/ui/moment-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { meal_eating_line, meal_ate_line, meal_away_line, settled_line } from './moment-lines.mjs';
import { nap_line, nap_pod_line, nap_woken_line, nap_struck_line } from './lines-wild.mjs';
import { UNTUVA_NAMES, NAMES_BY_KIND, loika_name_of } from '../data/loika-names.mjs';
import { type_clean, type_wrap, MSG_ROOM } from './type.mjs';
import { WHERE_WATER, WHERE_SIDE } from '../data/where.mjs';
import { NAP_POD, SETTLED_FULL, SETTLED_NAME } from '../data/codes.mjs';

const MSG_MAX = 3;   // lines a message is wrapped to (ui/screen.mjs)

test('the meal: the kind\'s name when the Station knows it, else "creature"', () => {
  assert.equal(meal_eating_line({ msg_a: 2, msg_b: 1 }), 'The Untuva is eating the fruit');
  assert.equal(meal_eating_line({ msg_a: 2, msg_b: 0 }), 'The creature is eating the fruit');
  assert.equal(meal_ate_line({ msg_a: 2, msg_b: 1 }), 'The Untuva ate your fruit');
});

test('a meal off the screen: "Something ate the fruit" and where', () => {
  assert.equal(meal_away_line({ msg_a: WHERE_WATER }), 'Something ate the fruit by the water');
  assert.equal(meal_away_line({ msg_a: WHERE_SIDE + 4 }), 'Something ate the fruit to the north-east');
});

test('the settle of a kind that does not bond: the Data it paid first; the full tag only when the hold is full', () => {
  assert.equal(settled_line({ msg_a: 1, msg_b: 3 }), '+1 Data · the Tuikis settled');
  assert.equal(settled_line({ msg_a: 1, msg_b: 1 }), '+1 Data · the creature settled');
  assert.equal(settled_line({ msg_a: 1, msg_b: 2 }), 'The Tuikis settled', 'not paid, the hold has room');
  assert.equal(settled_line({ msg_a: 1, msg_b: 2 | SETTLED_FULL }), 'The Tuikis settled · Data full (20 of 20)');
});

test('the settle of a bonded kind names her and says her pod: paid, not paid, hold full; the short tag when the whole does not fit', () => {
  const at = (no, flags) => ({ msg_a: 1, msg_b: flags | (no << SETTLED_NAME) });
  const no = 256 + 3;
  const name = loika_name_of(no);
  const pod = ' settled · she sleeps in her pod tonight';
  assert.equal(settled_line(at(no, 1 | 2)), '+1 Data · ' + name + pod);
  assert.equal(settled_line(at(no, 2)), name + pod);
  assert.equal(settled_line(at(no, 2 | SETTLED_FULL)), name + pod + ' · Data full (20 of 20)');
  // the whole line, with the tag, fits the message box with the longest name of either kind
  for (const sp of [1, 11]) {
    const names = NAMES_BY_KIND[sp];
    const longest = names.reduce((x, y) => (y.length > x.length ? y : x), '');
    const whole = settled_line(at(sp * 256 + names.indexOf(longest) + 1, 1 | 2 | SETTLED_FULL));
    assert.equal(type_wrap(type_clean(whole), MSG_ROOM, MSG_MAX + 1).length <= MSG_MAX, true, whole);
  }
});

test('the nap lines: her name once she has one, else the kind or "creature"', () => {
  const fig = { msg_a: 2, msg_b: 1 | ((2 * 256 + 5) << 1) };   // known, named (the fifth name of the Untuva's table)
  const name = UNTUVA_NAMES[4];
  assert.equal(nap_line({ ...fig, msg_b: fig.msg_b | NAP_POD }), name + ' eats very well, and naps where she ate. Take her up while she sleeps.');
  assert.equal(nap_line(fig), name + ' eats very well, and naps where she ate. Let her sleep.');   // no pod
  assert.equal(nap_pod_line(fig), name + ' wakes and trundles on.');
  assert.equal(nap_woken_line(fig), 'Your step wakes ' + name + '. She trundles off, and leaves no pod.');
  assert.equal(nap_struck_line(fig), 'The strike wakes ' + name + '. She stays put, and leaves no pod.');
  assert.equal(nap_struck_line({ msg_a: 2, msg_b: 0 }), 'The strike wakes the creature. She stays put, and leaves no pod.');
  assert.equal(nap_line({ msg_a: 2, msg_b: 1 }), 'The Untuva eats very well, and naps where she ate. Let her sleep.');
  assert.equal(nap_woken_line({ msg_a: 2, msg_b: 0 }), 'Your step wakes the creature. She trundles off, and leaves no pod.');
});
