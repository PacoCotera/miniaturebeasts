// The wait and the notice of the boot: the pips that finished steps light and the words each screen puts. Run: node --test src/ui/boot-wait.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_TEXT, LAND_COMING } from '../data/boot-words.mjs';
import { face_build, PIPS } from './boot-face.mjs';
import { boot_pips, boot_wait, boot_notice } from './boot.mjs';
import { type_clean } from './type.mjs';
import { lv_fake_install } from '../lvgl/lv-fake.mjs';

const log = lv_fake_install();
face_build(() => 7);

function said_since(from) {
  return log.slice(from).filter((call) => call.name === 'label_set_text').map((call) => call.args[1]);
}

test('the pips follow the finished steps, and never all of them while the wait is on', () => {
  assert.equal(boot_pips(0, 10), 0);
  assert.equal(boot_pips(5, 10), Math.floor(PIPS / 2));
  assert.equal(boot_pips(10, 10), PIPS - 1);
  assert.equal(boot_pips(3, 0), 0, 'no steps to count, none lit');
});

test('the wait says the Probe is reading the land and the notice says the release’s own words', () => {
  let from = log.length;
  boot_wait(3, '');
  assert.ok(said_since(from).includes(type_clean(LAND_COMING)));
  from = log.length;
  boot_notice(null);
  const said = said_since(from);
  for (const line of RESET_TEXT.lines) assert.ok(said.includes(type_clean(line)));
});

test('a notice with more lines grows both ways round the same middle', () => {
  const ys = (lines) => {
    const from = log.length;
    boot_notice(lines);
    return log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[2] > 100 && call.args[2] < 450).map((call) => call.args[2]);
  };
  const two = ys(['one', 'two']);
  const four = ys(['one', 'two', 'three', 'four']);
  assert.ok(Math.min(...four) < Math.min(...two));
  assert.ok(Math.max(...four) > Math.max(...two));
});
