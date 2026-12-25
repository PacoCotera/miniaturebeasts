// The top bar's counters and plate bars: a rise climbs one a step and flashes, a fall or less motion shows the count at once, the first
// show after a reset reads the game as it stands; a lost plate's bar blinks. Run: node --test src/ui/counters.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNT_STEP_MS } from '../data/effects.mjs';
import { counters_show, counters_reset, counters_busy } from './counters.mjs';
import { plates_show } from './plates.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';

const log = screens_fixture();
const NEVER = [-1, -1, -1];

// The counts the three labels hold after a show at `now`.
function counts_at(mat, now, motion) {
  const from = log.length;
  counters_show(mat, NEVER, now, motion);
  return said_since(log, from);
}

test('the first show after a reset reads the counts as they stand, and nothing is climbing', () => {
  counters_reset();
  assert.deepEqual(counts_at([5, 0, 12], 0, 1), ['5', '0', '12']);
  assert.equal(counters_busy([5, 0, 12], NEVER, 10000), 0);
});

test('a rise climbs one a step, and the counter is busy until it has arrived', () => {
  counters_reset();
  counts_at([0, 0, 0], 0, 1);
  const rising = [3, 0, 0];
  assert.equal(counters_busy(rising, NEVER, 10), 1);
  const first = counts_at(rising, 5000, 1)[0];
  assert.equal(first, '1');
  assert.equal(counts_at(rising, 5000 + COUNT_STEP_MS, 1)[0], '2');
  assert.equal(counts_at(rising, 5000 + 2 * COUNT_STEP_MS, 1)[0], '3');
  assert.equal(counters_busy(rising, NEVER, 5000 + 100000), 0);
});

test('a fall shows at once, and so does a rise when less motion is asked for', () => {
  counters_reset();
  counts_at([9, 0, 0], 0, 1);
  assert.equal(counts_at([2, 0, 0], 100000, 1)[0], '2');
  assert.equal(counts_at([8, 0, 0], 200000, 0)[0], '8');
});

test('a counter that was just paid into stays bracketed for a while', () => {
  counters_reset();
  counts_at([1, 0, 0], 0, 1);
  assert.equal(counters_busy([1, 0, 0], [50, -1, -1], 100), 1);
  assert.equal(counters_busy([1, 0, 0], [50, -1, -1], 100000), 0);
});

// What one show of the plate bars puts, as text.
function plates_put(plates, now, motion) {
  const from = log.length;
  plates_show(plates, now, motion);
  return JSON.stringify(log.slice(from));
}

test('the plate just lost shows its red fill while it blinks, and not once the blink is over', () => {
  const lost = { have: 2, max: 3, lost: 2, at: 1000 };
  assert.notEqual(plates_put(lost, 1000, 1), plates_put(lost, 1000 + 100000, 1));
});

test('the pod slots after the bars are full for the pods held: 0, 1 and 2 pods give 0, 1 and 2 full slots', () => {
  // A full slot is a rect put on the bar (y 8); the empty slot's picture stays at y 6 whatever is held.
  const full_slots = (pods) => {
    const from = log.length;
    plates_show({ have: 3, max: 3, lost: -1, at: -1, pods }, 5000, 1);
    return log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[2] === 8 && call.args[1] >= 62).length;
  };
  assert.deepEqual([0, 1, 2].map(full_slots), [0, 1, 2]);
});

test('before an expedition there are no bars: every plate and pod slot is put below the screen', () => {
  const from = log.length;
  plates_show({ have: 0, max: 0, lost: -1, at: -1 }, 5000, 1);
  const bars = log.slice(from).filter((call) => call.name === 'obj_set_pos');
  assert.ok(bars.length > 0);
  assert.ok(bars.every((call) => call.args[2] >= 600), 'all of them below the 600 px screen');
});
