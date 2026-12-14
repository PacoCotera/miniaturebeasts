// The baked young table (src/data/young.mjs) held to the Station's genome engine: a sample of start seeds and Loika ids is baked again and
// compared with the table, and for 20 Loikas the pod is hatched as the Station hatches it (the individual built from the genome) and the
// tint and eyes it shows are read from that young: the step nearest each is the table's step, which the bars' last two steps hold.
// Run: node --test tools/bake-young.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { CR_MAX } from '../src/data/save-limits.mjs';
import { IDK_NIGHT, POD_DV } from '../src/data/hold.mjs';
import { YOUNG_ROW, YOUNG_ALPHABET, YOUNG_TABLE } from '../src/data/young.mjs';
import { pods_gs } from '../src/rules/pods.mjs';
import { young_step, young_lo, young_width, YOUNG_TINT, YOUNG_EYES } from '../src/rules/young.mjs';
import { podGenome } from '../station/station/src/genome.mjs';
import { loika_frame, frame_steps, young_byte, step_near, shown_of } from './bake-young.mjs';

const frame = loika_frame();
const steps = frame_steps(frame);

test('the table has one row of CR_MAX bytes for each start seed, each byte two steps of seven', () => {
  assert.equal(YOUNG_ROW, CR_MAX);
  assert.equal(YOUNG_TABLE.length, SET_SEEDS.length * YOUNG_ROW);
  assert.equal(steps.tint.length, 7);
  assert.equal(steps.eyes.length, 7);
  for (const char of YOUNG_TABLE) {
    const byte = YOUNG_ALPHABET.indexOf(char);
    assert.ok(byte >= 0 && (byte & 7) < 7 && ((byte >> 3) & 7) < 7);
  }
});

test('a sample baked again is the table\'s', () => {
  for (const seed of [SET_SEEDS[0], SET_SEEDS[17], SET_SEEDS[SET_SEEDS.length - 1]]) {
    const row = SET_SEEDS.indexOf(seed);
    for (let id = 0; id < YOUNG_ROW; id += 53) {
      const baked = YOUNG_ALPHABET.indexOf(YOUNG_TABLE[row * YOUNG_ROW + id]);
      assert.equal(young_byte(frame, steps, seed, id), baked, seed + ' ' + id);
    }
  }
});

test('20 Loikas hatched in the Station show tint and eyes the bars\' last two steps hold', () => {
  for (let k = 0; k < 20; k++) {
    const seed = SET_SEEDS[(k * 7) % SET_SEEDS.length], id = (k * 97 + 3) % YOUNG_ROW;
    const gs = pods_gs(seed, 0, { sp: 0, idk: IDK_NIGHT, ida: id, idb: 0 }, id);
    const young = shown_of(frame, podGenome(frame, gs, POD_DV));
    const shown = [step_near(steps.tint, young.tint), step_near(steps.eyes, young.eyes)];
    [YOUNG_TINT, YOUNG_EYES].forEach((bar, i) => {
      const lo = young_lo(seed, id, bar, 3), width = young_width(3);
      assert.equal(width, 2);
      assert.equal(young_step(seed, id, bar), shown[i], seed + ' ' + id + ' bar ' + bar);
      assert.ok(shown[i] >= lo && shown[i] < lo + width, seed + ' ' + id + ' bar ' + bar + ' last two ' + lo);
    });
  }
});
