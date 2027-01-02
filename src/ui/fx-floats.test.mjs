// The chips that float up over a thing taken: "+N" beside the supply's icon, or a pod alone; a chip rises with its age, blinks out at its end
// and is gone after FLOAT_MS; less motion asked for holds it eight pixels up for its whole time. Run: node --test src/ui/fx-floats.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_H } from '../data/walk.mjs';
import { FLOAT_MS, FLOAT_RISE_MS, FLOAT_BLINK_FROM, FLOAT_BLINK_MS } from '../data/effects.mjs';
import { FLOAT_POD } from '../render/fx.mjs';
import { floats_build, floats_show, floats_end } from './fx-floats.mjs';
import { screens_fixture, said_since, hud_pieces } from './screens-fixture.mjs';

const log = screens_fixture();
floats_build(0, hud_pieces, { dsc: 4, w: 12, h: 12 });
const CAM = { x: 0, y: 0 };

// A record with one float of supply `kind` worth `value`, begun at `at` on the tile (x, y).
function one_float(kind, value, at) {
  return { float_n: 1, float_at: [at], float_k: [kind], float_v: [value], float_x: [4], float_y: [9], float_face: [-1] };
}

// The y the first chip's box was put at by a show, or null when it was put below the screen.
function chip_y(fx, now, motion, on = 1) {
  const from = log.length;
  floats_show(fx, CAM, now, motion, on);
  const puts = log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[0] === log[from].args[0]);
  const y = puts[0].args[2];
  return y >= SCREEN_H ? null : y;
}

test('a chip says how many were taken and rises with its age', () => {
  const fx = one_float(0, 3, 1000);
  const from = log.length;
  const low = chip_y(fx, 1000, 1);
  assert.ok(said_since(log, from).includes('+3'));
  const high = chip_y(fx, 1000 + 6 * FLOAT_RISE_MS, 1);
  assert.equal(low - high, 6);
});

test('a chip stops rising at twelve pixels, and a pod’s chip carries no number', () => {
  const fx = one_float(FLOAT_POD, 0, 0);
  const at_twelve = chip_y(fx, 12 * FLOAT_RISE_MS, 1);
  assert.equal(chip_y(fx, 14 * FLOAT_RISE_MS, 1), at_twelve);
  const from = log.length;
  chip_y(fx, 100, 1);
  assert.deepEqual(said_since(log, from), [''], 'the label is empty');
});

test('a chip blinks out near its end and is gone after FLOAT_MS', () => {
  const fx = one_float(1, 2, 0);
  const dark = Math.floor(FLOAT_BLINK_FROM / FLOAT_BLINK_MS) % 2 === 1 ? FLOAT_BLINK_FROM : FLOAT_BLINK_FROM + FLOAT_BLINK_MS;
  assert.equal(chip_y(fx, dark + 1, 1), null, 'in the blink’s dark half');
  assert.notEqual(chip_y(fx, dark + FLOAT_BLINK_MS + 1, 1), null, 'and back in the next');
  assert.equal(chip_y(fx, FLOAT_MS, 1), null);
  assert.equal(chip_y(fx, -5, 1), null, 'not yet begun');
});

test('with less motion asked for the chip stands eight pixels up and shows for its whole time', () => {
  const fx = one_float(2, 1, 0);
  const early = chip_y(fx, 10, 0);
  assert.equal(chip_y(fx, FLOAT_MS - 10, 0), early);
  assert.notEqual(early, null);
});

test('another screen in front puts every chip away', () => {
  assert.equal(chip_y(one_float(0, 1, 0), 100, 1, 0), null);
});

test('with no field camera (a full-screen page in front) a step ends no chip and throws nothing', () => {
  const fx = { ...one_float(FLOAT_POD, 0, 0), float_face: [2] };
  floats_end(fx, { cam: null, now: 100, motion: 1 }, { x: 4, y: 9 });
  assert.equal(fx.float_at[0], 0, 'the chip is left as it was');
});
