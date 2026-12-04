// The tone part of the terrain-3 checker (rewrite-land-terrain-3-3): land_tone (src/land/tone.mjs) against the reference's toneField,
// on the area of each cell the checker picked.
// The map rules lay no tone (`tone.enabled` is false), so the reference answers zeros for every area; the checker turns the rule on in the
// reference's own rules object and in the port's record (the rule's other numbers as they are), and the area of every cell is compared with
// it on; one area is compared with the rule off (all zero) too.
import { land_tone_new, land_tone } from '../../src/land/tone.mjs';
import { land_cell } from '../../src/land/cell.mjs';
import { diff_typed, fail } from './check-terrain-1-util.mjs';

const AREA_CAP = 26 * 30;

// The reference's rules module (the one place.mjs reads) with the tone switched on or off; answers the port's record for the same rule.
export function tone_rule_set(ref, tone, enabled) {
  ref.rules.tone.enabled = enabled;
  return land_tone_new({ ...tone, enabled }, AREA_CAP);
}

// null, or the first difference of the tone of the area of the cell (X, Y), the rule on.
export function check_tone(env, ref, seed, slot_x, slot_y) {
  const cell = land_cell(env.C, slot_x, slot_y);
  const Tn = env.tone;
  Tn.x0 = cell.x0;
  Tn.y0 = cell.y0;
  Tn.w = cell.w;
  Tn.h = cell.h;
  const want = ref.place.toneField(seed, cell.x0, cell.y0, cell.w, cell.h);
  const t0 = performance.now();
  land_tone(env.C, Tn);
  env.ms.tone += performance.now() - t0;
  env.toneOn += want.reduce((sum, value) => sum + value, 0);
  return diff_typed(Tn.out.subarray(0, cell.w * cell.h), want, `cell ${slot_x},${slot_y}: tone`);
}

// With the rule off both answer zeros.
export function check_tone_off(env, ref, seed, slot_x, slot_y) {
  const off = tone_rule_set(ref, env.json('map-rules.json').tone, false);
  const cell = land_cell(env.C, slot_x, slot_y);
  off.x0 = cell.x0;
  off.y0 = cell.y0;
  off.w = cell.w;
  off.h = cell.h;
  const want = ref.place.toneField(seed, cell.x0, cell.y0, cell.w, cell.h);
  land_tone(env.C, off);
  tone_rule_set(ref, env.json('map-rules.json').tone, true);
  if (want.some((value) => value !== 0)) return fail('the reference lays tone with the rule off', -1);
  return diff_typed(off.out.subarray(0, cell.w * cell.h), want, 'tone with the rule off');
}
