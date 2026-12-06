// The levels-2 checker's pipeline stage: the reference's levelCell is run for some cells with the tap of
// tools/land/check-levels-2-ref.mjs on
// landPipeline; for every tapped call (the arguments windowLevelsMake made, and the flag of a window made with no banks) the reference's
// own
// landPipeline is run again on copies in the same state, and the port's pipeline on the same inputs; the raster, the sites and the closed
// parts the last round found are compared.
import { PK_MAX } from '../../src/land/levels-window-k.mjs';
import { pipe_run } from '../../src/land/levels-window-pipe.mjs';
import { perturbed } from './check-levels-1-adapt.mjs';

const STRESS_CALLS = 40;
const FLIPS = [25, 80, 300, 1000];

function sites_diff(want, info) {
  if (want.length !== info.n[0]) return 'sites count ' + want.length + ' ' + info.n[0];
  for (let k = 0; k < want.length; k++) {
    if (want[k].x !== info.x[k] || want[k].y !== info.y[k] || !!want[k].real !== !!info.real[k] ||
        !!want[k].bank !== !!info.bank[k]) return 'site ' + k;
  }
  return null;
}

function pockets_diff(want, pockets) {
  if (want.length !== pockets.n[0]) return 'pockets count ' + want.length + ' ' + pockets.n[0];
  for (let k = 0; k < want.length; k++) {
    const pocket_index = k;
    if (k >= PK_MAX || want[k].n !== pockets.size[pocket_index] || want[k].raised !== !!pockets.raised[pocket_index]
      || want[k].x0 !== pockets.x0[pocket_index] || want[k].y0 !== pockets.y0[pocket_index]
      || want[k].x1 !== pockets.x1[pocket_index] || want[k].y1 !== pockets.y1[pocket_index]) return 'pocket ' + k;
  }
  return null;
}

// One tapped call: the answer of both, null when equal.
function pipe_compare(reference, opened, args, base, stats) {
  const [levels, slot_x, slot_y, , noRaise, wblock, edge, width, height, gx0, gy0, , skip] = args;
  const info = { sites: [], filled: [], pockets: [], pocketStairs: [], dbg: false };
  const want = reference.landPipeline(levels, slot_x, slot_y, base.slice(), noRaise, wblock, edge, width, height, gx0, gy0, info);
  const window = opened.V.win[skip ? 1 : 0];
  window.X = slot_x;
  window.Y = slot_y;
  window.gx0 = gx0;
  window.gy0 = gy0;
  window.skip = skip ? 1 : 0;
  window.base.set(base);
  window.noRaise.set(noRaise);
  window.wblock.set(wblock);
  window.edge.set(edge);
  window.info.n[0] = 0;
  window.pk.n[0] = 0;
  pipe_run(opened.V, window);
  for (let i = 0; i < width * height; i++) {
    if (want[i] !== window.r[i]) return 'raster tile ' + i + ' of window (' + slot_x + ',' + slot_y + ')' + (skip ? ' no banks' : '');
  }
  stats.filled += info.filled.length;
  stats.necks += (info.necks || []).length;
  stats.pstairs += info.pocketStairs.length;
  stats.islets += (info.islets || []).length;
  stats.deferred += (info.deferred || []).length;
  const sites_difference = sites_diff(info.sites, window.info);
  const pockets_difference = pockets_diff(info.pkr, window.pk);
  return sites_difference || pockets_difference ? (sites_difference || pockets_difference) + ' of window (' + slot_x + ',' + slot_y + ')'
    : null;
}

export function stage_pipeline(ref, opened, cells, stats) {
  let bad = null;
  let busy = false;
  globalThis.LAND_TAP = (name, ...args) => {
    if (busy || bad || name !== 'landPipeline') return;
    // a window with banks asks the banks first: the windows made with none that the verdicts ask are tapped too
    if (!args[12]) ref.levels.banksIn(args[0], args[1], args[2]);
    if (bad) return;
    busy = true;
    try {
      bad = pipe_compare(ref.levels, opened, args, args[3], stats);
      // the first calls are also run on copies of the raster with a few tiles flipped, so the pocket rules the land's own rasters rarely
      // reach (necks, fills, stairs, runs) are met: each copy is one more comparison of the same kind
      for (let flip = 0; flip < FLIPS.length && !bad && stats.pipe < STRESS_CALLS; flip++) {
        bad = pipe_compare(ref.levels, opened, args, perturbed(args[3], FLIPS[flip], stats.pipe * 2 + flip), stats);
        stats.stress++;
      }
      stats.pipe++;
      if (args[12]) stats.pipeSkip++;
    } finally {
      busy = false;
    }
  };
  try {
    for (const [slot_x, slot_y] of cells) ref.levels.levelCell(opened.want, slot_x, slot_y);
  } finally {
    globalThis.LAND_TAP = undefined;
  }
  return bad;
}
