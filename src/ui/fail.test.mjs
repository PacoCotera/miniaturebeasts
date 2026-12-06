// The failure screens and the boot face under them: what each screen says, what ✓ and the other keys do, and the shake of a refused press.
// Run: node --test src/ui/fail.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lv_fake_install } from '../lvgl/lv-fake.mjs';
import { face_build } from './boot-face.mjs';
import { type_clean } from './type.mjs';
import { fail_newer, fail_broken, fail_load, fail_close, fail_key, fail_refuse, fail_frame, FAIL_RELOAD, FAIL_NEW } from './fail.mjs';

const log = lv_fake_install();
face_build(() => 7);

// The texts the labels were last given since the log's `from`-th call.
function said(from) {
  return log.slice(from).filter((call) => call.name === 'label_set_text').map((call) => call.args[1]);
}

// The x the line at the failure's first row (y 289) was last put at since `from`.
function line_x_since(from) {
  const puts = log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[2] === 289);
  return puts.length > 0 ? puts[puts.length - 1].args[1] : null;
}

test('a newer save is kept untouched and ✓ reloads the page', () => {
  const from = log.length;
  fail_newer(null);
  assert.ok(said(from).includes('Newer save · untouched · reload plays it'));
  assert.equal(fail_key(1, 0), FAIL_RELOAD);
});

test('a broken save asks twice before it starts a new world, and says what happens to the old one', () => {
  fail_broken({ short: 'abc1234' });
  const from = log.length;
  assert.equal(fail_key(1, 0), 0, 'the first ✓ only arms');
  assert.ok(said(from).includes('The mibis stay with the old save'));
  assert.equal(fail_key(1, 10), FAIL_NEW);
});

test('a key that is not ✓ refuses, and the arm is cleared', () => {
  fail_broken(null);
  fail_key(1, 0);
  assert.equal(fail_key(0, 5), 0);
  const from = log.length;
  assert.equal(fail_key(1, 10), 0, 'armed again from the start, not asking for the new world at once');
  assert.ok(said(from).includes('The mibis stay with the old save'));
});

test('a land that did not load says so and ✓ reloads', () => {
  const from = log.length;
  fail_load('the art', 'a pack is short', { short: 'abc1234' });
  assert.ok(said(from).includes(type_clean('The land didn’t load · reload')), 'in the type’s own quotes');
  assert.equal(fail_key(1, 0), FAIL_RELOAD);
});

test('a refused press shakes the lines a pixel either side for 160 ms, and not under reduced motion', () => {
  fail_newer(null);
  fail_refuse(1000);
  let from = log.length;
  fail_frame(1000, 0);
  const left = line_x_since(from);
  from = log.length;
  fail_frame(1040, 0);
  const right = line_x_since(from);
  assert.equal(right - left, 2, 'one pixel either side of the middle');
  from = log.length;
  fail_frame(1200, 0);
  assert.equal(line_x_since(from) - left, 1, 'back on the middle once it is over');
  fail_refuse(2000);
  from = log.length;
  fail_frame(2040, 1);
  assert.equal(log.length, from, 'less motion asked for: nothing moves');
});

test('with no failure on the screen a frame does nothing', () => {
  fail_close();
  const from = log.length;
  fail_frame(5000, 0);
  assert.equal(log.length, from);
});
