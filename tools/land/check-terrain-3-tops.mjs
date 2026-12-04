// The tops part of the terrain-3 checker (rewrite-land-terrain-3-3): land_tops (src/land/tops.mjs) against the reference's topsOf, on the
// cells of the terrain-2 checker (ten classes).
// For each cell the reference's windowGaps runs with the taps on; its tap at the head of topsOf hands over the terrain, the recipe and the
// path tops. The port's land_tops runs alone on a window laid with them, and its `top` is compared with the reference's; then the whole
// chain (land_window) runs and its `top` is compared too.
import { land_win_origin } from '../../src/land/window.mjs';
import { land_window } from '../../src/land/window-make.mjs';
import { land_tops } from '../../src/land/tops.mjs';
import { TV_PATHTOP } from '../../src/land/terrain-k.mjs';
import { copy_payload } from './check-terrain-2-lay.mjs';
import { fail } from './check-terrain-1-util.mjs';

function top_diff(label, win, want) {
  for (let i = 0; i < want.length; i++) {
    if (win.top[i] !== want[i]) {
      return fail(`${label} at tile ${win.gx0 + (i % win.W)},${win.gy0 + ((i / win.W) | 0)}: reference ${want[i]}, port ${win.top[i]}`, i);
    }
  }
  return null;
}

// The reference's window of the cell with the arguments of its tops: { res, args }.
export function ref_window(place, seed, slot_x, slot_y) {
  let args = null;
  globalThis.LAND_TAP = (kind, label, payload) => {
    if (kind === 'mark' && label === 'topsOf') args = copy_payload(payload);
  };
  const res = place.windowGaps(seed, slot_x, slot_y);
  globalThis.LAND_TAP = null;
  return { res, args };
}

// null, or the first difference of the tops of one cell, alone and in the chain.
export function check_tops(env, ref, slot_x, slot_y) {
  const { res, args } = ref;
  land_win_origin(env.win, slot_x, slot_y);
  env.win.t.set(args.t);
  env.win.recipe.set(args.recipe);
  env.win.pathtop.set(args.pathTop);
  const t0 = performance.now();
  land_tops(env.win);
  env.ms.tops += performance.now() - t0;
  for (let i = 0; i < res.top.length; i++) {
    env.topsOn += res.top[i] === 0 ? 0 : 1;
    env.pathOn += res.top[i] === TV_PATHTOP ? 1 : 0;
  }
  const alone = top_diff(`cell ${slot_x},${slot_y}: tops alone`, env.win, res.top);
  if (alone) return alone;
  land_window(env.C, slot_x, slot_y, env.win);
  return top_diff(`cell ${slot_x},${slot_y}: chain`, env.win, res.top);
}
