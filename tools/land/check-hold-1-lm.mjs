// The landmarks part of the hold-1 checker (rewrite-land-hold-1-3): land_landmarks (src/land/landmarks.mjs) against the reference's
// landmarksOf(seed, D) (gen7/landmarks.mjs:33): the whole list in order, every field, the Map by cell, and the one region at a time that
// the plans ask (`landmarksOf(seed, D, [slot])` and its entry for a cell).
import { land_landmarks, land_landmark_at } from '../../src/land/landmarks.mjs';
import { LM_WORDS, LM_NAME_WORDS } from '../../src/land/landmarks-k.mjs';
import { MW, MH, ATLAS, RW } from '../../src/land/realm-k.mjs';
import { fail } from './check-terrain-1-util.mjs';

// null, or the first difference between a reference entry and entry k of the port's list.
function entry_diff(want_entry, out, k) {
  const kind = LM_WORDS[out.kind[k]];
  const name = out.name[k] < 0 ? null : LM_NAME_WORDS[out.kind[k]][out.name[k]];
  const tile = out.tx[k] < 0 ? null : { x: out.tx[k], y: out.ty[k] };
  if (want_entry.kind !== kind || want_entry.X !== out.X[k] || want_entry.Y !== out.Y[k]
    || want_entry.name !== name) return fail(`landmark ${k}: ${want_entry.kind} ${want_entry.X},${want_entry.Y} ${want_entry.name}`, k);
  if (want_entry.slot[0] !== out.ax[k] || want_entry.slot[1] !== out.ay[k]) return fail(`landmark ${k} slot`, k);
  if ((want_entry.tile === null) !== (tile === null) || (tile && (want_entry.tile.x !== tile.x
    || want_entry.tile.y !== tile.y))) return fail(`landmark ${k} tile`, k);
  return null;
}

function list_diff(want, out) {
  if (want.length !== out.n) return fail(`landmarks: reference ${want.length}, port ${out.n}`, -1);
  for (let k = 0; k < want.length; k++) {
    const difference = entry_diff(want[k], out, k);
    if (difference) return difference;
  }
  return null;
}

// The map by cell: every cell of the realm holds the entry the reference's Map holds, or none.
function at_diff(want, out) {
  const at = new Map(want.map((want_entry, k) => [want_entry.Y * RW + want_entry.X, k]));
  for (let index = 0; index < out.at.length; index++) {
    if ((at.has(index) ? at.get(index) : -1) !== out.at[index]) return fail('landmark by cell ' + index, index);
  }
  return null;
}

// One region at a time (the plans ask this): the reference's list for the slot and the port's entry of each of its cells.
function region_diff(env, ref, seed, Dr) {
  for (let ay = 0; ay < ATLAS; ay++) {
    for (let ax = 0; ax < ATLAS; ax++) {
      const got = ref.lm.landmarksOf(seed, Dr, [[ax, ay]]);
      for (let cy = 0; cy < MH; cy++) {
        for (let cx = 0; cx < MW; cx++) {
          const slot_x = ax * MW + cx;
          const slot_y = ay * MH + cy;
          const got_entry = got.at.get(slot_x + ',' + slot_y);
          const landmark = land_landmark_at(env.C, env.LM, env.D, slot_x, slot_y);
          if ((got_entry === undefined) !== (landmark < 0) || (got_entry !== undefined
            && (LM_WORDS[env.LM.kind[landmark]] !== got_entry.kind
            || LM_NAME_WORDS[env.LM.kind[landmark]][env.LM.name[landmark]] !== got_entry.name))) {
            return fail(`landmark of cell ${slot_x},${slot_y}`, slot_y * RW + slot_x);
          }
        }
      }
    }
  }
  return null;
}

export function check_landmarks(env, ref, seed) {
  const Dr = ref.place.decorOf(seed);
  const whole = ref.lm.landmarksOf(seed, Dr);
  land_landmarks(env.C, env.LM, env.D, env.list);
  env.notes.push(`landmarks: seed ${seed} ${whole.list.length} of them`);
  return list_diff(whole.list, env.list) || at_diff(whole.list, env.list) || region_diff(env, ref, seed, Dr);
}
