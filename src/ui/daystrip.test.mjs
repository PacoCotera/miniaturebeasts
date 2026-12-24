// The top bar's day strip and the wild one's name tag when there is none to show. The strip moves a pixel for each 9 light spent, swaps the
// picture its remainder (in thirds of a pixel) asks for, writes the world turn only when the day changes, and does nothing when nothing changed.
// Run: node --test src/ui/daystrip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_H } from '../data/walk.mjs';
import { STRIP_LIGHT_PER_PX, STRIP_LIGHT_PER_VARIANT } from '../data/day.mjs';
import { status_new } from '../rules/status.mjs';
import { daystrip_show } from './daystrip.mjs';
import { nametag_show } from './nametag.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';

const log = screens_fixture();

// The status record at `spent` light on day `days`, in part `part`.
function at(spent, days, part) {
  return { ...status_new(), spent, days, part };
}

// The calls a show of the strip made, by name.
function calls_of(status) {
  const from = log.length;
  daystrip_show(status);
  return log.slice(from);
}

test('the strip moves a pixel for each STRIP_LIGHT_PER_PX light spent', () => {
  calls_of(at(0, 0, 0));
  const before = calls_of(at(STRIP_LIGHT_PER_PX * 10, 0, 0)).filter((call) => call.name === 'obj_set_pos');
  const after = calls_of(at(STRIP_LIGHT_PER_PX * 20, 0, 0)).filter((call) => call.name === 'obj_set_pos');
  assert.equal(before[0].args[1] - after[0].args[1], 10);
});

test('the light left over inside a pixel (a third of it) picks the strip baked for it', () => {
  calls_of(at(0, 0, 0));
  const swaps = calls_of(at(STRIP_LIGHT_PER_VARIANT, 0, 0)).filter((call) => call.name === 'image_set_src');
  assert.equal(swaps.length, 1);
});

test('nothing changed, nothing is written', () => {
  calls_of(at(9, 2, 0));
  assert.equal(calls_of(at(9, 2, 0)).length, 0);
});

test('a new day writes the world turn, one more than the days that have passed', () => {
  calls_of(at(9, 2, 0));
  const from = log.length;
  daystrip_show(at(9, 3, 0));
  assert.deepEqual(said_since(log, from), ['T4']);
});

test('no tag shows when she is not asked for, not in sight or another screen is in front', () => {
  const asked = { self: 0, name_w: 0 };
  for (const [inp, id, on] of [[asked, 3, 0], [asked, -1, 1], [{ self: -1, name_w: 0 }, 3, 1]]) {
    const from = log.length;
    nametag_show(inp, [], id, on);
    const puts = log.slice(from).filter((call) => call.name === 'obj_set_pos');
    assert.ok(puts.length > 0 && puts.every((call) => call.args[2] === SCREEN_H), 'both parts below the screen');
  }
});
