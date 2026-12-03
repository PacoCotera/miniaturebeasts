// The landmarks part of the hold-1 checker (rewrite-land-hold-1-3): land_landmarks (src/land/landmarks.mjs) against the reference's
// landmarksOf(seed, D) (gen7/landmarks.mjs:33): the whole list in order, every field, the Map by cell, and the one region at a time that
// the plans ask (`landmarksOf(seed, D, [slot])` and its entry for a cell).
import { land_landmarks, land_landmark_at } from '../../src/land/landmarks.mjs';
import { LM_WORDS, LM_NAME_WORDS } from '../../src/land/landmarks-k.mjs';
import { MW, MH, ATLAS, RW } from '../../src/land/realm-k.mjs';
import { fail } from './check-terrain-1-util.mjs';

// null, or the first difference between a reference entry and entry k of the port's list.
function entry_diff(p, out, k) {
  const kind = LM_WORDS[out.kind[k]];
  const name = out.name[k] < 0 ? null : LM_NAME_WORDS[out.kind[k]][out.name[k]];
  const tile = out.tx[k] < 0 ? null : { x: out.tx[k], y: out.ty[k] };
  if (p.kind !== kind || p.X !== out.X[k] || p.Y !== out.Y[k]
    || p.name !== name) return fail(`landmark ${k}: ${p.kind} ${p.X},${p.Y} ${p.name}`, k);
  if (p.slot[0] !== out.ax[k] || p.slot[1] !== out.ay[k]) return fail(`landmark ${k} slot`, k);
  if ((p.tile === null) !== (tile === null) || (tile && (p.tile.x !== tile.x || p.tile.y !== tile.y))) return fail(`landmark ${k} tile`, k);
  return null;
}

function list_diff(want, out) {
  if (want.length !== out.n) return fail(`landmarks: reference ${want.length}, port ${out.n}`, -1);
  for (let k = 0; k < want.length; k++) {
    const d = entry_diff(want[k], out, k);
    if (d) return d;
  }
  return null;
}

// The map by cell: every cell of the realm holds the entry the reference's Map holds, or none.
function at_diff(want, out) {
  const at = new Map(want.map((p, k) => [p.Y * RW + p.X, k]));
  for (let c = 0; c < out.at.length; c++) {
    if ((at.has(c) ? at.get(c) : -1) !== out.at[c]) return fail('landmark by cell ' + c, c);
  }
  return null;
}

// One region at a time (the plans ask this): the reference's list for the slot and the port's entry of each of its cells.
function region_diff(E, ref, seed, Dr) {
  for (let ay = 0; ay < ATLAS; ay++) {
    for (let ax = 0; ax < ATLAS; ax++) {
      const got = ref.lm.landmarksOf(seed, Dr, [[ax, ay]]);
      for (let cy = 0; cy < MH; cy++) {
        for (let cx = 0; cx < MW; cx++) {
          const X = ax * MW + cx;
          const Y = ay * MH + cy;
          const p = got.at.get(X + ',' + Y);
          const e = land_landmark_at(E.C, E.LM, E.D, X, Y);
          if ((p === undefined) !== (e < 0) || (p !== undefined && (LM_WORDS[E.LM.kind[e]] !== p.kind
            || LM_NAME_WORDS[E.LM.kind[e]][E.LM.name[e]] !== p.name))) {
            return fail(`landmark of cell ${X},${Y}`, Y * RW + X);
          }
        }
      }
    }
  }
  return null;
}

export function check_landmarks(E, ref, seed) {
  const Dr = ref.place.decorOf(seed);
  const whole = ref.lm.landmarksOf(seed, Dr);
  land_landmarks(E.C, E.LM, E.D, E.list);
  E.notes.push(`landmarks: seed ${seed} ${whole.list.length} of them`);
  return list_diff(whole.list, E.list) || at_diff(whole.list, E.list) || region_diff(E, ref, seed, Dr);
}
